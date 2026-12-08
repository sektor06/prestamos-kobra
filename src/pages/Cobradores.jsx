import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabaseClient'
import { gestionarCuentas } from '../lib/cuentas'
import { useAuth } from '../context/AuthContext'
import { codificarTokenAcceso } from '../lib/credencialesCobrador'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

export default function Cobradores() {
  const { empresa } = useAuth()
  const [cobradores, setCobradores] = useState([])
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [accesoPrestamosNuevo, setAccesoPrestamosNuevo] = useState(false)
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [accesoAbierto, setAccesoAbierto] = useState(null)

  useEffect(() => {
    cargarDatos()
  }, [])

  async function cargarDatos() {
    setCargando(true)
    const { data: cobradoresData } = await supabase
      .from('perfiles')
      .select('*')
      .eq('rol', 'cobrador')
      .order('nombre_completo')
    setCobradores(cobradoresData || [])
    setCargando(false)
  }

  function mostrarAcceso(nombre, valorQR) {
    setAccesoAbierto({ nombre, valorQR })
  }

  async function crearCobrador(e) {
    e.preventDefault()
    setError('')
    setCreando(true)

    const nombreParaMostrar = nombreNuevo.trim()

    try {
      // La cuenta se crea en el servidor (correo y clave aleatorios). La clave
      // se muestra solo dentro del QR y NO se guarda en ninguna tabla.
      const resultado = await gestionarCuentas('crear_usuario', {
        nombre_completo: nombreParaMostrar,
        rol: 'cobrador',
        acceso_prestamos: accesoPrestamosNuevo,
      })

      setNombreNuevo('')
      setAccesoPrestamosNuevo(false)
      await cargarDatos()

      const token = codificarTokenAcceso({ correo: resultado.email, clave: resultado.clave })
      mostrarAcceso(nombreParaMostrar, `${window.location.origin}${import.meta.env.BASE_URL}acceso?t=${token}`)
    } catch (err) {
      setError(err.message || 'No se pudo crear el cobrador.')
    } finally {
      setCreando(false)
    }
  }

  // Si el cobrador cambia de teléfono o pierde el acceso: se genera una clave
  // nueva y un QR nuevo (el anterior deja de funcionar).
  async function nuevoAccesoDe(cobrador) {
    setError('')
    if (!window.confirm(`¿Generar un QR nuevo para ${cobrador.nombre_completo}? El anterior dejará de funcionar.`)) return

    try {
      const resultado = await gestionarCuentas('restablecer_clave', { user_id: cobrador.id })
      const token = codificarTokenAcceso({ correo: resultado.email, clave: resultado.clave })
      mostrarAcceso(cobrador.nombre_completo, `${window.location.origin}${import.meta.env.BASE_URL}acceso?t=${token}`)
    } catch (err) {
      setError(err.message || `No se pudo generar el acceso de ${cobrador.nombre_completo}.`)
    }
  }

  async function cambiarAccesoPrestamos(cobrador, nuevoValor) {
    setError('')
    // Actualización optimista: se ve el cambio de inmediato en la lista.
    setCobradores((prev) => prev.map((c) => (c.id === cobrador.id ? { ...c, acceso_prestamos: nuevoValor } : c)))

    const { error } = await supabase
      .from('perfiles')
      .update({ acceso_prestamos: nuevoValor })
      .eq('id', cobrador.id)

    if (error) {
      setError(`No se pudo actualizar el permiso de ${cobrador.nombre_completo}.`)
      // Revierte si falló.
      setCobradores((prev) => prev.map((c) => (c.id === cobrador.id ? { ...c, acceso_prestamos: !nuevoValor } : c)))
    }
  }

  if (cargando) {
    return (
      <PanelLayout titulo="Cobradores">
        <div className="pantalla-cargando pantalla-cargando-panel">
          <div className="girador" />
          <span>Cargando cobradores...</span>
        </div>
      </PanelLayout>
    )
  }

  return (
    <PanelLayout titulo="Cobradores">
    <div className="pantalla-cobradores">
      <header>
        <Link to="/empresa" className="enlace-volver">&larr; Mi empresa</Link>
      </header>

      <form onSubmit={crearCobrador} className="form-nuevo-cobrador">
        <label>
          Nombre del cobrador
          <input
            type="text"
            required
            placeholder="Ej. Juan Pérez"
            value={nombreNuevo}
            onChange={(e) => setNombreNuevo(e.target.value)}
          />
        </label>
        <label className="etiqueta-checkbox">
          <input
            type="checkbox"
            checked={accesoPrestamosNuevo}
            onChange={(e) => setAccesoPrestamosNuevo(e.target.checked)}
          />
          Puede crear préstamos (cobrador de confianza / con antigüedad)
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="boton-primario" disabled={creando}>
          {creando ? 'Creando cuenta...' : '+ Crear cobrador'}
        </button>
      </form>

      {accesoAbierto && (
        <div className="tarjeta-empresa">
          <p className="nombre-empresa">{accesoAbierto.nombre}</p>
          <div className="qr-contenedor">
            <QRCodeSVG value={accesoAbierto.valorQR} size={180} />
          </div>
          <p className="nota-gps texto-centrado">
            Pídele a {accesoAbierto.nombre} que escanee este código QR desde su teléfono (con la cámara o con el
            botón "Escanear código QR" en la pantalla de inicio de sesión) — va a entrar directo a la app, sin
            tener que escribir nada. Este QR es de un solo uso: ya no se puede volver a ver, pero puedes generar uno nuevo.
          </p>
          <button type="button" className="boton-secundario boton-ancho" onClick={() => setAccesoAbierto(null)}>
            Cerrar
          </button>
        </div>
      )}

      <h2>Cobradores activos ({cobradores.length})</h2>
      <div className="lista-cobradores">
        {cobradores.length === 0 && (
          <div className="estado-vacio">
            <div className="estado-vacio-icono">{ICONOS.equipo}</div>
            <p className="estado-vacio-titulo">Todavía no hay cobradores</p>
            <p className="estado-vacio-texto">Crea el primero arriba con su nombre y genera su QR de acceso.</p>
          </div>
        )}
        {cobradores.map((c) => (
          <div key={c.id} className="tarjeta-cobrador tarjeta-cobrador-fila">
            <strong>{c.nombre_completo}</strong>
            <label className="etiqueta-checkbox etiqueta-checkbox-compacta">
              <input
                type="checkbox"
                checked={Boolean(c.acceso_prestamos)}
                onChange={(e) => cambiarAccesoPrestamos(c, e.target.checked)}
              />
              Puede crear préstamos
            </label>
            <button type="button" className="boton-secundario" onClick={() => nuevoAccesoDe(c)}>
              Nuevo QR de acceso
            </button>
          </div>
        ))}
      </div>
    </div>
    </PanelLayout>
  )
}
