import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabaseClient'
import { gestionarCuentas } from '../lib/cuentas'
import { useAuth } from '../context/AuthContext'
import { codificarTokenAcceso } from '../lib/credencialesCobrador'
import { TIPOS_USUARIO, DESCRIPCION_TIPO, etiquetaTipo } from '../lib/permisos'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

const TIPOS_CREABLES = ['prestamista', 'cobrador', 'supervisor']

export default function Equipo() {
  const { perfil } = useAuth()
  const [miembros, setMiembros] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState('cobrador')
  const [accesoPrestamos, setAccesoPrestamos] = useState(false)
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [creando, setCreando] = useState(false)

  const [acceso, setAcceso] = useState(null) // credenciales recién generadas
  const [reasignar, setReasignar] = useState(null) // desactivar un cobrador con clientes

  useEffect(() => {
    cargarDatos()
  }, [])

  async function cargarDatos() {
    setCargando(true)
    const { data } = await supabase.from('perfiles').select('*').order('nombre_completo')
    setMiembros(data || [])
    setCargando(false)
  }

  function mostrarAcceso(miembro, email, claveNueva) {
    const token = codificarTokenAcceso({ correo: email, clave: claveNueva })
    setAcceso({
      nombre: miembro.nombre_completo,
      rol: miembro.rol,
      email,
      clave: claveNueva,
      valorQR: `${window.location.origin}${import.meta.env.BASE_URL}acceso?t=${token}`,
    })
  }

  async function crearUsuario(e) {
    e.preventDefault()
    setError('')
    setCreando(true)
    const nombreLimpio = nombre.trim()
    try {
      const r = await gestionarCuentas('crear_usuario', {
        nombre_completo: nombreLimpio,
        rol: tipo,
        acceso_prestamos: tipo === 'cobrador' && accesoPrestamos,
        email: tipo !== 'cobrador' && correo.trim() ? correo.trim() : undefined,
        clave: tipo !== 'cobrador' && clave ? clave : undefined,
      })
      setNombre('')
      setAccesoPrestamos(false)
      setCorreo('')
      setClave('')
      await cargarDatos()
      mostrarAcceso({ nombre_completo: nombreLimpio, rol: tipo }, r.email, r.clave)
    } catch (err) {
      setError(err.message || 'No se pudo crear el usuario.')
    } finally {
      setCreando(false)
    }
  }

  async function nuevoAcceso(m) {
    setError('')
    if (!window.confirm(`¿Generar una contraseña nueva para ${m.nombre_completo}? La anterior dejará de funcionar.`)) return
    try {
      const r = await gestionarCuentas('restablecer_clave', { user_id: m.id })
      mostrarAcceso(m, r.email, r.clave)
    } catch (err) {
      setError(err.message || 'No se pudo generar la contraseña.')
    }
  }

  async function cambiarTipo(m, nuevoRol) {
    setError('')
    const antes = miembros
    setMiembros((prev) =>
      prev.map((x) => (x.id === m.id ? { ...x, rol: nuevoRol, acceso_prestamos: nuevoRol === 'cobrador' ? x.acceso_prestamos : false } : x))
    )
    const { error: err } = await supabase.from('perfiles').update({ rol: nuevoRol }).eq('id', m.id)
    if (err) {
      setMiembros(antes)
      setError(`No se pudo cambiar el tipo de ${m.nombre_completo}.`)
    }
  }

  async function cambiarAccesoPrestamos(m, valor) {
    setError('')
    setMiembros((prev) => prev.map((x) => (x.id === m.id ? { ...x, acceso_prestamos: valor } : x)))
    const { error: err } = await supabase.from('perfiles').update({ acceso_prestamos: valor }).eq('id', m.id)
    if (err) {
      setMiembros((prev) => prev.map((x) => (x.id === m.id ? { ...x, acceso_prestamos: !valor } : x)))
      setError(`No se pudo actualizar el permiso de ${m.nombre_completo}.`)
    }
  }

  async function aplicarEstado(m, activo) {
    await gestionarCuentas('cambiar_estado', { user_id: m.id, activo })
    setMiembros((prev) => prev.map((x) => (x.id === m.id ? { ...x, activo } : x)))
  }

  async function alternarActivo(m) {
    setError('')
    try {
      if (m.activo === false) {
        await aplicarEstado(m, true)
        return
      }
      if (m.rol === 'cobrador') {
        const { count } = await supabase
          .from('clientes')
          .select('id', { count: 'exact', head: true })
          .eq('cobrador_id', m.id)
        if (count > 0) {
          setReasignar({ miembro: m, total: count, destino: '' })
          return
        }
      }
      if (!window.confirm(`¿Desactivar a ${m.nombre_completo}? No podrá entrar hasta que lo actives otra vez.`)) return
      await aplicarEstado(m, false)
    } catch (err) {
      setError(err.message || 'No se pudo cambiar el estado.')
    }
  }

  async function confirmarReasignacion() {
    const { miembro, destino } = reasignar
    setError('')
    try {
      if (destino) {
        const resultados = await Promise.all([
          supabase.from('clientes').update({ cobrador_id: destino }).eq('cobrador_id', miembro.id),
          supabase.from('prestamos').update({ cobrador_id: destino }).eq('cobrador_id', miembro.id),
          supabase.from('cuotas').update({ cobrador_id: destino }).eq('cobrador_id', miembro.id).neq('estado', 'pagada'),
        ])
        const fallo = resultados.find((r) => r.error)
        if (fallo) throw fallo.error
      }
      await aplicarEstado(miembro, false)
      setReasignar(null)
    } catch (err) {
      setError(err.message || 'No se pudo completar el cambio.')
    }
  }

  function copiar(texto) {
    navigator.clipboard?.writeText(texto).catch(() => {})
  }

  const cobradoresActivos = (excluirId) =>
    miembros.filter((x) => x.rol === 'cobrador' && x.activo !== false && x.id !== excluirId)

  if (cargando) {
    return (
      <PanelLayout titulo="Mi equipo">
        <div className="pantalla-cargando pantalla-cargando-panel">
          <div className="girador" />
          <span>Cargando equipo...</span>
        </div>
      </PanelLayout>
    )
  }

  return (
    <PanelLayout titulo="Mi equipo">
      <div className="pantalla-cobradores">
        <header>
          <Link to="/empresa" className="enlace-volver">&larr; Mi empresa</Link>
        </header>

        <form onSubmit={crearUsuario} className="form-nuevo-cobrador">
          <label>
            Nombre del usuario
            <input
              type="text"
              required
              placeholder="Ej. Préstamo 1, Cobro 2 o Juan Pérez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </label>
          <label>
            Tipo de usuario
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS_CREABLES.map((t) => (
                <option key={t} value={t}>{TIPOS_USUARIO[t]}</option>
              ))}
            </select>
          </label>
          <p className="nota-gps">{DESCRIPCION_TIPO[tipo]}</p>

          {tipo === 'cobrador' && (
            <label className="etiqueta-checkbox">
              <input type="checkbox" checked={accesoPrestamos} onChange={(e) => setAccesoPrestamos(e.target.checked)} />
              También puede crear préstamos (cobrador de confianza)
            </label>
          )}

          {tipo !== 'cobrador' && (
            <>
              <label>
                Correo para entrar (opcional)
                <input type="email" placeholder="Si lo dejas vacío, se genera uno" value={correo} onChange={(e) => setCorreo(e.target.value)} />
              </label>
              <label>
                Contraseña (opcional, mínimo 8)
                <input type="text" minLength={8} placeholder="Si la dejas vacía, se genera una segura" value={clave} onChange={(e) => setClave(e.target.value)} />
              </label>
            </>
          )}

          {error && <p className="error">{error}</p>}
          <button type="submit" className="boton-primario" disabled={creando}>
            {creando ? 'Creando cuenta...' : '+ Crear usuario'}
          </button>
        </form>

        {acceso && (
          <div className="tarjeta-empresa">
            <p className="nombre-empresa">{acceso.nombre} · {etiquetaTipo(acceso.rol)}</p>
            <div className="equipo-credenciales">
              <p><strong>Correo:</strong> {acceso.email} <button type="button" className="boton-secundario" onClick={() => copiar(acceso.email)}>Copiar</button></p>
              <p><strong>Contraseña:</strong> {acceso.clave} <button type="button" className="boton-secundario" onClick={() => copiar(acceso.clave)}>Copiar</button></p>
            </div>
            {acceso.rol === 'cobrador' && (
              <>
                <div className="qr-contenedor">
                  <QRCodeSVG value={acceso.valorQR} size={180} />
                </div>
                <p className="nota-gps texto-centrado">
                  El cobrador puede escanear este código desde su teléfono y entra directo, sin escribir nada.
                </p>
              </>
            )}
            <p className="nota-gps texto-centrado">
              Anótalo ahora: la contraseña no se puede volver a ver. Si se pierde, genera una nueva.
            </p>
            <button type="button" className="boton-secundario boton-ancho" onClick={() => setAcceso(null)}>Cerrar</button>
          </div>
        )}

        {reasignar && (
          <div className="tarjeta-empresa">
            <p className="nombre-empresa">{reasignar.miembro.nombre_completo} tiene {reasignar.total} cliente{reasignar.total === 1 ? '' : 's'} asignado{reasignar.total === 1 ? '' : 's'}</p>
            <label>
              ¿A quién pasas sus clientes, préstamos y cuotas pendientes?
              <select value={reasignar.destino} onChange={(e) => setReasignar({ ...reasignar, destino: e.target.value })}>
                <option value="">No cambiar (se quedan con él)</option>
                {cobradoresActivos(reasignar.miembro.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre_completo}</option>
                ))}
              </select>
            </label>
            <button type="button" className="boton-primario boton-ancho" onClick={confirmarReasignacion}>
              Desactivar a {reasignar.miembro.nombre_completo}
            </button>
            <button type="button" className="boton-secundario boton-ancho" onClick={() => setReasignar(null)}>Cancelar</button>
          </div>
        )}

        <h2>Equipo ({miembros.length})</h2>
        <div className="lista-cobradores">
          {miembros.length === 0 && (
            <div className="estado-vacio">
              <div className="estado-vacio-icono">{ICONOS.equipo}</div>
              <p className="estado-vacio-titulo">Todavía no hay usuarios</p>
            </div>
          )}
          {miembros.map((m) => {
            const esYo = m.id === perfil.id
            const esAdmin = m.rol === 'administrador'
            const inactivo = m.activo === false
            return (
              <div key={m.id} className={`tarjeta-cobrador equipo-fila ${inactivo ? 'equipo-inactivo' : ''}`}>
                <div className="equipo-nombre">
                  <strong>{m.nombre_completo}{esYo ? ' (tú)' : ''}</strong>
                  <span className="equipo-tipo">{etiquetaTipo(m.rol)}{inactivo ? ' · Desactivado' : ''}</span>
                </div>

                {!esAdmin && (
                  <div className="equipo-controles">
                    <select value={m.rol} onChange={(e) => cambiarTipo(m, e.target.value)} aria-label={`Tipo de ${m.nombre_completo}`}>
                      {TIPOS_CREABLES.map((t) => (
                        <option key={t} value={t}>{TIPOS_USUARIO[t]}</option>
                      ))}
                    </select>
                    {m.rol === 'cobrador' && (
                      <label className="etiqueta-checkbox etiqueta-checkbox-compacta">
                        <input type="checkbox" checked={Boolean(m.acceso_prestamos)} onChange={(e) => cambiarAccesoPrestamos(m, e.target.checked)} />
                        Puede crear préstamos
                      </label>
                    )}
                    <button type="button" className="boton-secundario" onClick={() => nuevoAcceso(m)}>
                      {m.rol === 'cobrador' ? 'Nuevo QR de acceso' : 'Nueva contraseña'}
                    </button>
                    <button type="button" className="boton-secundario" onClick={() => alternarActivo(m)}>
                      {inactivo ? 'Activar' : 'Desactivar'}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </PanelLayout>
  )
}
