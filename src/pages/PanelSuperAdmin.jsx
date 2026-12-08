import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { QRCodeSVG } from 'qrcode.react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import { gestionarCuentas } from '../lib/cuentas'
import { codificarTokenAcceso } from '../lib/credencialesCobrador'
import Logo from '../components/Logo'

const COLORES_PLAN = ['#16A34A', '#38BDF8', '#A78BFA', '#F59E0B', '#94A3B8']

// Sugerencia de clave segura y fácil de leer/dictar por teléfono (evita
// caracteres ambiguos como 0/O, 1/I/l).
function sugerirClave() {
  const caracteres = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  let clave = ''
  for (let i = 0; i < 10; i++) {
    clave += caracteres[Math.floor(Math.random() * caracteres.length)]
  }
  return clave
}

// Catálogo de módulos/funciones que se pueden activar o desactivar por
// empresa. Por ahora esto solo se GUARDA y se VE aquí — todavía no hay
// ningún punto del resto de la app que revise este valor para mostrar u
// ocultar la función correspondiente. Es el primer paso (visibilidad);
// hacer que cada módulo realmente encienda/apague su función en el resto de
// Kobra es un trabajo aparte, más grande, para cuando lo necesites.
const MODULOS_DISPONIBLES = [
  { clave: 'impresion_termica', etiqueta: 'Impresión térmica (Bluetooth)' },
  { clave: 'contrato_imprimible', etiqueta: 'Contrato / pagaré imprimible' },
  { clave: 'exportar_whatsapp', etiqueta: 'Exportar contrato por WhatsApp' },
  { clave: 'cuadre', etiqueta: 'Cuadre de caja' },
  { clave: 'primer_pago', etiqueta: 'Clientes primer pago' },
]

function construirEmpresasPorMes(empresas) {
  const meses = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date()
    d.setDate(1)
    d.setMonth(d.getMonth() - i)
    const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const etiquetaCruda = d.toLocaleDateString('es-DO', { month: 'short' }).replace('.', '')
    const etiqueta = etiquetaCruda.charAt(0).toUpperCase() + etiquetaCruda.slice(1)
    meses.push({ clave, mes: etiqueta, total: 0 })
  }
  empresas.forEach((e) => {
    const d = new Date(e.created_at)
    const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const mes = meses.find((m) => m.clave === clave)
    if (mes) mes.total += 1
  })
  return meses
}

function construirDistribucionPlanes(empresas) {
  const conteo = {}
  empresas.forEach((e) => {
    const plan = e.plan || 'gratis'
    conteo[plan] = (conteo[plan] || 0) + 1
  })
  return Object.entries(conteo).map(([plan, cantidad], i) => ({
    name: plan,
    value: cantidad,
    color: COLORES_PLAN[i % COLORES_PLAN.length],
  }))
}

export default function PanelSuperAdmin() {
  const { perfil, cerrarSesion } = useAuth()
  const [empresas, setEmpresas] = useState([])
    const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [nombreNuevaEmpresa, setNombreNuevaEmpresa] = useState('')
  const [rncNuevaEmpresa, setRncNuevaEmpresa] = useState('')
  const [nombreEncargadoNuevaEmpresa, setNombreEncargadoNuevaEmpresa] = useState('')
  const [direccionNuevaEmpresa, setDireccionNuevaEmpresa] = useState('')
  const [telefonoNuevaEmpresa, setTelefonoNuevaEmpresa] = useState('')
  const [correoNuevaEmpresa, setCorreoNuevaEmpresa] = useState('')
  const [claveNuevaEmpresa, setClaveNuevaEmpresa] = useState('')
  const [creandoEmpresa, setCreandoEmpresa] = useState(false)
  const [accesoAbierto, setAccesoAbierto] = useState(null)
  const [empresaModulos, setEmpresaModulos] = useState(null) // empresa cuyo panel de módulos está abierto

  useEffect(() => {
    cargarDatos()
  }, [])

  async function cargarDatos() {
    setCargando(true)
    setError('')

    // OJO: a propósito, este panel ya NO consulta clientes, préstamos ni
    // pagos de ninguna empresa — como plataforma, no vemos el negocio de
    // nuestros clientes, solo administramos el acceso. La función del servidor
    // devuelve solo estado de cuenta: plan, activa/inactiva, módulos, nº de
    // usuarios y último acceso.
    const { data, error: errorEmpresas } = await supabase.rpc('superadmin_resumen_empresas')

    if (errorEmpresas) {
      setError('No se pudieron cargar las empresas.')
    } else {
      setEmpresas(data || [])
    }
    setCargando(false)
  }

  async function alternarActivo(empresa) {
    const { error } = await supabase
      .from('empresas')
      .update({ activo: !empresa.activo })
      .eq('id', empresa.id)

    if (!error) {
      setEmpresas((prev) =>
        prev.map((e) => (e.id === empresa.id ? { ...e, activo: !e.activo } : e))
      )
    }
  }

  async function crearEmpresa(e) {
    e.preventDefault()
    setError('')

    if (claveNuevaEmpresa.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    setCreandoEmpresa(true)

    const nombreParaMostrar = nombreNuevaEmpresa.trim()
    const correo = correoNuevaEmpresa.trim().toLowerCase()
    const clave = claveNuevaEmpresa

    try {
      // La cuenta y la empresa se crean juntas en el servidor, con el correo y
      // la clave que TÚ elegiste, para que se las pases a la empresa. Ellos
      // pueden cambiar la clave después (y tú dejas de conocerla).
      await gestionarCuentas('crear_empresa', {
        nombre_empresa: nombreParaMostrar,
        email: correo,
        clave,
        rnc: rncNuevaEmpresa.trim() || null,
        nombre_encargado: nombreEncargadoNuevaEmpresa.trim() || null,
        direccion: direccionNuevaEmpresa.trim() || null,
        telefono: telefonoNuevaEmpresa.trim() || null,
      })

      setNombreNuevaEmpresa('')
      setRncNuevaEmpresa('')
      setNombreEncargadoNuevaEmpresa('')
      setDireccionNuevaEmpresa('')
      setTelefonoNuevaEmpresa('')
      setCorreoNuevaEmpresa('')
      setClaveNuevaEmpresa('')
      await cargarDatos()

      const token = codificarTokenAcceso({ correo, clave })
      setAccesoAbierto({
        nombre: nombreParaMostrar,
        correo,
        clave,
        valorQR: `${window.location.origin}${import.meta.env.BASE_URL}acceso?t=${token}`,
      })
    } catch (err) {
      setError(err.message || 'No se pudo crear la empresa.')
    } finally {
      setCreandoEmpresa(false)
    }
  }

  // Genera una contraseña nueva para el administrador de la empresa (por si la
  // olvidó). La clave anterior deja de funcionar; la nueva se muestra una sola vez.
  async function nuevaClaveDe(empresa) {
    setError('')
    if (!window.confirm(`¿Generar una contraseña nueva para el administrador de ${empresa.nombre_empresa}? La anterior dejará de funcionar.`)) return
    try {
      const resultado = await gestionarCuentas('restablecer_clave', { empresa_id: empresa.id })
      const token = codificarTokenAcceso({ correo: resultado.email, clave: resultado.clave })
      setAccesoAbierto({
        nombre: empresa.nombre_empresa,
        correo: resultado.email,
        clave: resultado.clave,
        valorQR: `${window.location.origin}${import.meta.env.BASE_URL}acceso?t=${token}`,
      })
    } catch (err) {
      setError(err.message || 'No se pudo generar la contraseña.')
    }
  }

  function abrirModulos(empresa) {
    setEmpresaModulos(empresa)
  }

  async function guardarModulos(nuevosModulos) {
    if (!empresaModulos) return
    const { error } = await supabase
      .from('empresas')
      .update({ modulos: nuevosModulos })
      .eq('id', empresaModulos.id)

    if (!error) {
      setEmpresas((prev) =>
        prev.map((e) => (e.id === empresaModulos.id ? { ...e, modulos: nuevosModulos } : e))
      )
      setEmpresaModulos(null)
    } else {
      setError('No se pudo guardar los módulos.')
    }
  }

  const kpis = useMemo(() => {
    const empresasActivas = empresas.filter((e) => e.activo).length
    return { totalEmpresas: empresas.length, empresasActivas }
  }, [empresas])

  const empresasPorMes = useMemo(() => construirEmpresasPorMes(empresas), [empresas])
  const distribucionPlanes = useMemo(() => construirDistribucionPlanes(empresas), [empresas])

  const empresasFiltradas = empresas.filter((e) =>
    e.nombre_empresa.toLowerCase().includes(busqueda.trim().toLowerCase())
  )

  function formatoUltimoAcceso(marca) {
    if (!marca) return 'Nunca'
    return new Date(marca).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  return (
    <div className="plataforma-shell">
      <header className="plataforma-topbar">
        <h1><Logo variante="claro" /> <span className="etiqueta-super-admin">Plataforma</span></h1>
        <div className="plataforma-usuario">
          <span>{perfil?.nombre_completo}</span>
          <button className="plataforma-boton-salir" onClick={cerrarSesion}>Cerrar sesión</button>
        </div>
      </header>

      <div className="plataforma-contenido">
        {error && <p className="error">{error}</p>}

        {cargando ? (
          <div className="plataforma-cargando">
            <div className="girador" />
            <span>Cargando panel...</span>
          </div>
        ) : (
          <>
            <div className="plataforma-kpi-grid">
              <div className="plataforma-kpi">
                <span className="plataforma-kpi-etiqueta">Empresas totales</span>
                <strong className="plataforma-kpi-valor">{kpis.totalEmpresas}</strong>
              </div>
              <div className="plataforma-kpi">
                <span className="plataforma-kpi-etiqueta">Empresas activas</span>
                <strong className="plataforma-kpi-valor plataforma-kpi-verde">{kpis.empresasActivas}</strong>
              </div>
            </div>

            <div className="plataforma-tarjeta">
              <h2>Crear nueva empresa</h2>
              <form onSubmit={crearEmpresa} className="plataforma-form-empresa">
                <label>
                  Nombre de la empresa
                  <input
                    type="text"
                    required
                    placeholder="Ej. Préstamos Pérez"
                    value={nombreNuevaEmpresa}
                    onChange={(e) => setNombreNuevaEmpresa(e.target.value)}
                  />
                </label>
                <label>
                  Nombre del encargado (opcional)
                  <input
                    type="text"
                    placeholder="Ej. Juan Pérez"
                    value={nombreEncargadoNuevaEmpresa}
                    onChange={(e) => setNombreEncargadoNuevaEmpresa(e.target.value)}
                  />
                </label>
                <label>
                  RNC / Cédula (opcional)
                  <input
                    type="text"
                    placeholder="Ej. 130-12345-6"
                    value={rncNuevaEmpresa}
                    onChange={(e) => setRncNuevaEmpresa(e.target.value)}
                  />
                </label>
                <label>
                  Dirección (opcional)
                  <input
                    type="text"
                    placeholder="Ej. Calle Duarte #12, Santiago"
                    value={direccionNuevaEmpresa}
                    onChange={(e) => setDireccionNuevaEmpresa(e.target.value)}
                  />
                </label>
                <label>
                  Teléfono (opcional)
                  <input
                    type="tel"
                    placeholder="Ej. 849-585-8871"
                    value={telefonoNuevaEmpresa}
                    onChange={(e) => setTelefonoNuevaEmpresa(e.target.value)}
                  />
                </label>

                <hr className="plataforma-separador" />

                <label>
                  Correo de acceso
                  <input
                    type="email"
                    required
                    placeholder="Ej. contacto@prestamosperez.com"
                    value={correoNuevaEmpresa}
                    onChange={(e) => setCorreoNuevaEmpresa(e.target.value)}
                  />
                </label>
                <label>
                  Contraseña inicial
                  <div className="fila-clave-sugerida">
                    <input
                      type="text"
                      required
                      minLength={8}
                      placeholder="Mínimo 8 caracteres"
                      value={claveNuevaEmpresa}
                      onChange={(e) => setClaveNuevaEmpresa(e.target.value)}
                    />
                    <button
                      type="button"
                      className="plataforma-boton-toggle"
                      onClick={() => setClaveNuevaEmpresa(sugerirClave())}
                    >
                      Sugerir
                    </button>
                  </div>
                </label>
                <p className="plataforma-vacio">
                  Este correo y esta contraseña quedan visibles aquí para que se los pases tú directamente a la
                  empresa. Ellos van a poder cambiar la contraseña después desde "Mi empresa", a una que tú ya no
                  vas a conocer.
                </p>

                {error && <p className="error">{error}</p>}
                <button type="submit" className="plataforma-boton-toggle" disabled={creandoEmpresa}>
                  {creandoEmpresa ? 'Creando...' : '+ Crear empresa'}
                </button>
              </form>
            </div>

            {accesoAbierto && (
              <div className="plataforma-tarjeta plataforma-tarjeta-qr">
                <p className="plataforma-qr-nombre">{accesoAbierto.nombre}</p>
                <div className="tarjeta-credenciales-empresa">
                  <p><strong>Correo:</strong> {accesoAbierto.correo}</p>
                  <p><strong>Contraseña:</strong> {accesoAbierto.clave}</p>
                </div>
                <p className="plataforma-vacio texto-centrado">
                  Pásale este correo y contraseña a "{accesoAbierto.nombre}" para que entre desde{' '}
                  <Link to="/login" target="_blank" rel="noopener noreferrer">
                    la pantalla de acceso normal
                  </Link>
                  , o que escanee este QR para entrar directo:
                </p>
                <div className="qr-contenedor">
                  <QRCodeSVG value={accesoAbierto.valorQR} size={180} />
                </div>
                <button type="button" className="plataforma-boton-toggle" onClick={() => setAccesoAbierto(null)}>
                  Cerrar
                </button>
              </div>
            )}

            <div className="plataforma-grid-2">
              <div className="plataforma-tarjeta">
                <h2>Empresas registradas por mes</h2>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={empresasPorMes}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="mes" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'white' }} />
                    <Bar dataKey="total" fill="#16A34A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="plataforma-tarjeta">
                <h2>Empresas por plan</h2>
                {distribucionPlanes.length === 0 ? (
                  <p className="plataforma-vacio">Todavía no hay empresas registradas.</p>
                ) : (
                  <div className="donut-contenedor">
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie data={distribucionPlanes} dataKey="value" nameKey="name" innerRadius={50} outerRadius={75} paddingAngle={2}>
                          {distribucionPlanes.map((entrada) => (
                            <Cell key={entrada.name} fill={entrada.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'white' }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <ul className="donut-leyenda donut-leyenda-oscura">
                      {distribucionPlanes.map((entrada) => (
                        <li key={entrada.name}>
                          <span className="donut-punto" style={{ background: entrada.color }} />
                          {entrada.name}: {entrada.value}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <div className="plataforma-tarjeta">
              <div className="plataforma-tabla-header">
                <h2>Empresas registradas ({empresasFiltradas.length})</h2>
                <input
                  className="plataforma-busqueda"
                  type="text"
                  placeholder="Buscar empresa..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </div>

              {empresasFiltradas.length === 0 ? (
                <p className="plataforma-vacio">No hay empresas que coincidan.</p>
              ) : (
                <div className="plataforma-tabla-scroll">
                  <table className="plataforma-tabla">
                    <thead>
                      <tr>
                        <th>Empresa</th>
                        <th>Plan</th>
                        <th>Módulos activos</th>
                        <th>Último acceso</th>
                        <th>Estado</th>
                        <th>Creada</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {empresasFiltradas.map((empresa) => {
                        const modulos = empresa.modulos || {}
                        const cantidadActivos = MODULOS_DISPONIBLES.filter((m) => modulos[m.clave] !== false).length
                        return (
                          <tr key={empresa.id}>
                            <td className="plataforma-celda-nombre">{empresa.nombre_empresa}</td>
                            <td className="plataforma-cifra">{empresa.plan || 'gratis'}</td>
                            <td className="plataforma-cifra">
                              <button type="button" className="plataforma-boton-toggle" onClick={() => abrirModulos(empresa)}>
                                {cantidadActivos}/{MODULOS_DISPONIBLES.length}
                              </button>
                            </td>
                            <td className="plataforma-cifra">{formatoUltimoAcceso(empresa.ultimo_acceso)}</td>
                            <td>
                              <span className={`badge-plataforma ${empresa.activo ? 'badge-plataforma-activo' : 'badge-plataforma-inactivo'}`}>
                                {empresa.activo ? 'Activa' : 'Inactiva'}
                              </span>
                            </td>
                            <td className="plataforma-cifra">{new Date(empresa.created_at).toLocaleDateString('es-DO')}</td>
                            <td className="plataforma-celda-acciones">
                              <button type="button" className="plataforma-boton-toggle" onClick={() => nuevaClaveDe(empresa)}>
                                Nueva clave
                              </button>
                              <button
                                type="button"
                                className="plataforma-boton-toggle"
                                onClick={() => alternarActivo(empresa)}
                              >
                                {empresa.activo ? 'Desactivar' : 'Activar'}
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {empresaModulos && (
        <ModalModulos
          empresa={empresaModulos}
          onCerrar={() => setEmpresaModulos(null)}
          onGuardar={guardarModulos}
        />
      )}
    </div>
  )
}

function ModalModulos({ empresa, onCerrar, onGuardar }) {
  const [modulos, setModulos] = useState(() => {
    const iniciales = {}
    for (const m of MODULOS_DISPONIBLES) {
      iniciales[m.clave] = empresa.modulos?.[m.clave] !== false
    }
    return iniciales
  })

  return (
    <div className="modal-contrato-fondo" onClick={onCerrar}>
      <div className="modal-contrato" onClick={(e) => e.stopPropagation()}>
        <div className="modal-contrato-header">
          <h2>Módulos de {empresa.nombre_empresa}</h2>
        </div>
        <p className="plataforma-vacio">
          Esto por ahora solo se guarda y se ve aquí — todavía no hace que la función se apague de verdad en el
          resto de la app.
        </p>
        {MODULOS_DISPONIBLES.map((m) => (
          <label key={m.clave} className="etiqueta-checkbox">
            <input
              type="checkbox"
              checked={modulos[m.clave]}
              onChange={(e) => setModulos((prev) => ({ ...prev, [m.clave]: e.target.checked }))}
            />
            {m.etiqueta}
          </label>
        ))}
        <button type="button" className="boton-primario boton-ancho" onClick={() => onGuardar(modulos)}>
          Guardar
        </button>
        <button type="button" className="boton-secundario boton-ancho" onClick={onCerrar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
