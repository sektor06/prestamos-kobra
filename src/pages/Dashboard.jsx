import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { useAuth } from '../context/AuthContext'
import { puedeCrearClientes, puedeCrearPrestamos, puedeCobrar } from '../lib/permisos'
import { supabase } from '../lib/supabaseClient'
import { formatoMoneda } from '../lib/formato'
import { yaPasoHoraCierre, hoyISO, fechaLocalISO, inicioDiaLocalUTC, finDiaLocalUTC } from '../lib/cierreDia'
import LogoEmpresa from '../components/LogoEmpresa'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

const COLORES_ESTADO = {
  activo: '#16A34A',
  atrasado: '#DC2626',
  finalizado: '#0F172A',
  cancelado: '#94A3B8',
}

const ETIQUETAS_ESTADO = {
  activo: 'Activos',
  atrasado: 'Atrasados',
  finalizado: 'Finalizados',
  cancelado: 'Cancelados',
}

function saludoSegunHora() {
  const hora = new Date().getHours()
  if (hora < 12) return 'Buenos días'
  if (hora < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

function construirSerie7Dias(pagos) {
  const dias = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const iso = fechaLocalISO(d)
    const etiquetaCruda = d.toLocaleDateString('es-DO', { weekday: 'short' }).replace('.', '')
    const etiqueta = etiquetaCruda.charAt(0).toUpperCase() + etiquetaCruda.slice(1)
    dias.push({ iso, dia: etiqueta, total: 0 })
  }
  pagos.forEach((p) => {
    // p.fecha es un timestamptz en UTC — hay que pasarlo por la fecha LOCAL
    // antes de compararlo, si no, los cobros de la noche (hora de RD) caen
    // agrupados en el día siguiente.
    const iso = fechaLocalISO(new Date(p.fecha))
    const dia = dias.find((d) => d.iso === iso)
    if (dia) dia.total += Number(p.monto || 0)
  })
  return dias
}

function construirDistribucionEstados(prestamos) {
  const conteo = {}
  prestamos.forEach((p) => {
    conteo[p.estado] = (conteo[p.estado] || 0) + 1
  })
  return Object.entries(conteo)
    .filter(([, cantidad]) => cantidad > 0)
    .map(([estado, cantidad]) => ({
      name: ETIQUETAS_ESTADO[estado] || estado,
      value: cantidad,
      color: COLORES_ESTADO[estado] || '#94A3B8',
    }))
}

function diasDeAtraso(fechaVencimiento) {
  const venc = new Date(fechaVencimiento)
  const hoy = new Date(hoyISO())
  const diff = Math.round((hoy - venc) / (1000 * 60 * 60 * 24))
  return diff
}

export default function Dashboard() {
  const { perfil, empresa, cerrarSesion } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'

  const [cargando, setCargando] = useState(true)
  const [kpis, setKpis] = useState({
    capitalEnCalle: 0,
    cobradoHoy: 0,
    clientesActivos: 0,
    prestamosVigentes: 0,
    prestamosEnMora: 0,
  })
  const [serie7Dias, setSerie7Dias] = useState([])
  const [distribucionEstados, setDistribucionEstados] = useState([])
  const [ultimosCobros, setUltimosCobros] = useState([])
  const [cuotasAtrasadas, setCuotasAtrasadas] = useState([])

  const [cargandoCobrador, setCargandoCobrador] = useState(true)
  const [resumenCobrador, setResumenCobrador] = useState({ cobradoHoy: 0, cobrosHechos: 0, cuotasPendientesHoy: 0 })
  const [avisoCierre, setAvisoCierre] = useState(false)

  useEffect(() => {
    if (esCobrador || !perfil) return
    cargarDatos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.rol])

  useEffect(() => {
    if (!esCobrador || !perfil) return
    cargarResumenCobrador()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.rol])

  async function cargarResumenCobrador() {
    setCargandoCobrador(true)
    const hoy = hoyISO()

    const [pagosHoyRes, cuotasHoyRes, cierreHoyRes] = await Promise.all([
      supabase.from('pagos').select('monto').gte('fecha', inicioDiaLocalUTC()).lt('fecha', finDiaLocalUTC()),
      supabase.from('cuotas').select('id').eq('estado', 'pendiente').lte('fecha_vencimiento', hoy),
      supabase.from('cierres_caja').select('id').eq('cobrador_id', perfil.id).eq('fecha', hoy).maybeSingle(),
    ])

    const pagosHoy = pagosHoyRes.data || []

    setResumenCobrador({
      cobradoHoy: pagosHoy.reduce((suma, p) => suma + Number(p.monto || 0), 0),
      cobrosHechos: pagosHoy.length,
      cuotasPendientesHoy: (cuotasHoyRes.data || []).length,
    })

    const yaSeConfirmoHoy = Boolean(cierreHoyRes.data)
    setAvisoCierre(!yaSeConfirmoHoy && yaPasoHoraCierre(empresa?.hora_cierre || '17:00'))

    setCargandoCobrador(false)
  }

  async function cargarDatos() {
    setCargando(true)

    const hoy = hoyISO()
    const hace7 = new Date()
    hace7.setDate(hace7.getDate() - 6)

    const [clientesRes, prestamosRes, pagos7Res, ultimosCobrosRes, cuotasRes] = await Promise.all([
      supabase.from('clientes').select('id', { count: 'exact', head: true }).eq('estado', 'activo'),
      supabase.from('prestamos').select('id, saldo_pendiente, estado'),
      supabase.from('pagos').select('monto, fecha').gte('fecha', inicioDiaLocalUTC(hace7)),
      supabase
        .from('pagos')
        .select('id, monto, fecha, prestamos(clientes(nombre_completo))')
        .order('fecha', { ascending: false })
        .limit(5),
      supabase
        .from('cuotas')
        .select('id, prestamo_id, monto_cuota, fecha_vencimiento, prestamos(clientes(nombre_completo))')
        .eq('estado', 'pendiente')
        .lte('fecha_vencimiento', hoy)
        .order('fecha_vencimiento', { ascending: true })
        .limit(6),
    ])

    const prestamos = prestamosRes.data || []
    const pagos7 = pagos7Res.data || []

    const capitalEnCalle = prestamos
      .filter((p) => p.estado === 'activo' || p.estado === 'atrasado')
      .reduce((suma, p) => suma + Number(p.saldo_pendiente || 0), 0)

    const cobradoHoy = pagos7
      .filter((p) => fechaLocalISO(new Date(p.fecha)) === hoy)
      .reduce((suma, p) => suma + Number(p.monto || 0), 0)

    const cuotas = cuotasRes.data || []

    setKpis({
      capitalEnCalle,
      cobradoHoy,
      clientesActivos: clientesRes.count || 0,
      prestamosVigentes: prestamos.filter((p) => p.estado === 'activo').length,
      prestamosEnMora: new Set(cuotas.map((c) => c.prestamo_id)).size,
    })

    setSerie7Dias(construirSerie7Dias(pagos7))
    setDistribucionEstados(construirDistribucionEstados(prestamos))
    setUltimosCobros(ultimosCobrosRes.data || [])
    setCuotasAtrasadas(cuotas)

    setCargando(false)
  }

  const primerNombre = perfil?.nombre_completo?.split(' ')[0] || ''

  if (esCobrador) {
    return (
      <div className="pantalla-dashboard-movil">
        <header className="dashboard-movil-header">
          <LogoEmpresa empresa={empresa} />
          <button className="boton-icono-salir" onClick={cerrarSesion} aria-label="Cerrar sesión">
            {ICONOS.salir}
          </button>
        </header>

        <div className="dashboard-movil-saludo">
          <h1>{saludoSegunHora()}, {primerNombre}</h1>
          <p>{empresa?.nombre_empresa}</p>
        </div>

        {avisoCierre && (
          <div className="banner-cierre-dia">
            <span className="banner-cierre-dia-icono">{ICONOS.capital}</span>
            <div>
              <strong>Tu jornada terminó</strong>
              <p>Confirma e imprime el cierre de caja de hoy.</p>
            </div>
            <Link to="/cuadre" className="boton-primario boton-con-icono">
              Ver mi cierre
            </Link>
          </div>
        )}

        <div className="dashboard-movil-stat">
          <div>
            <span className="dashboard-movil-stat-etiqueta">Cobrado hoy</span>
            <strong className="dashboard-movil-stat-valor">
              {cargandoCobrador ? '···' : formatoMoneda(resumenCobrador.cobradoHoy)}
            </strong>
          </div>
          <div className="dashboard-movil-stat-secundaria">
            <span>{cargandoCobrador ? '···' : resumenCobrador.cobrosHechos} cobro{resumenCobrador.cobrosHechos === 1 ? '' : 's'} hecho{resumenCobrador.cobrosHechos === 1 ? '' : 's'}</span>
            {resumenCobrador.cuotasPendientesHoy > 0 && (
              <span className="badge-mora">{resumenCobrador.cuotasPendientesHoy} por cobrar hoy</span>
            )}
          </div>
        </div>

        <nav className="menu-dashboard">
          <Link to="/cobros" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.cobros}</span>
            Cobros
          </Link>
          {perfil?.acceso_prestamos && (
            <Link to="/prestamos" className="tarjeta-menu">
              <span className="tarjeta-menu-icono">{ICONOS.prestamos}</span>
              Préstamos
            </Link>
          )}
          <Link to="/clientes" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.clientes}</span>
            Mis clientes
          </Link>
          <Link to="/cuadre" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.capital}</span>
            Cuadre
          </Link>
          <Link to="/ultimo-cobro" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.recibo}</span>
            Último cobro
          </Link>
          <Link to="/clientes-primer-pago" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.celebracion}</span>
            Primer pago
          </Link>
          <Link to="/configurar" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.empresa}</span>
            Configurar
          </Link>
          <Link to="/calculadora" className="tarjeta-menu">
            <span className="tarjeta-menu-icono">{ICONOS.capital}</span>
            Calculadora
          </Link>
        </nav>
      </div>
    )
  }

  return (
    <PanelLayout>
      <div className="panel-saludo">
        <h1>{saludoSegunHora()}, {primerNombre}</h1>
        <p>Este es el resumen de {empresa?.nombre_empresa || 'tu negocio'} hoy.</p>
      </div>

      <div className="acciones-rapidas">
        {puedeCrearClientes(perfil) && (
          <Link to="/clientes/nuevo" className="accion-rapida">
            <span className="accion-rapida-icono">{ICONOS.clientes}</span> Nuevo cliente
          </Link>
        )}
        {puedeCrearPrestamos(perfil) && (
          <Link to="/prestamos/nuevo" className="accion-rapida">
            <span className="accion-rapida-icono">{ICONOS.prestamos}</span> Nuevo préstamo
          </Link>
        )}
        {puedeCobrar(perfil) && (
          <Link to="/cobros" className="accion-rapida">
            <span className="accion-rapida-icono">{ICONOS.cobros}</span> Registrar cobro
          </Link>
        )}
      </div>

      {cargando ? (
        <p className="panel-cargando">Cargando resumen...</p>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-tarjeta">
              <span className="kpi-icono kpi-icono-verde">{ICONOS.capital}</span>
              <div>
                <span className="kpi-etiqueta">Capital en la calle</span>
                <strong className="kpi-valor">{formatoMoneda(kpis.capitalEnCalle)}</strong>
              </div>
            </div>
            <div className="kpi-tarjeta">
              <span className="kpi-icono kpi-icono-verde">{ICONOS.cobros}</span>
              <div>
                <span className="kpi-etiqueta">Cobrado hoy</span>
                <strong className="kpi-valor">{formatoMoneda(kpis.cobradoHoy)}</strong>
              </div>
            </div>
            <div className="kpi-tarjeta">
              <span className="kpi-icono kpi-icono-azul">{ICONOS.clientes}</span>
              <div>
                <span className="kpi-etiqueta">Clientes activos</span>
                <strong className="kpi-valor">{kpis.clientesActivos}</strong>
              </div>
            </div>
            <div className="kpi-tarjeta">
              <span className="kpi-icono kpi-icono-azul">{ICONOS.prestamos}</span>
              <div>
                <span className="kpi-etiqueta">Préstamos vigentes</span>
                <strong className="kpi-valor">{kpis.prestamosVigentes}</strong>
              </div>
            </div>
            <div className="kpi-tarjeta">
              <span className="kpi-icono kpi-icono-rojo">{ICONOS.alerta}</span>
              <div>
                <span className="kpi-etiqueta">En mora</span>
                <strong className="kpi-valor">{kpis.prestamosEnMora}</strong>
              </div>
            </div>
          </div>

          <div className="panel-grid-2">
            <div className="tarjeta-panel">
              <h2>Cobros últimos 7 días</h2>
              {serie7Dias.every((d) => d.total === 0) ? (
                <p className="panel-vacio">Todavía no hay cobros registrados esta semana.</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={serie7Dias}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="dia" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip formatter={(valor) => formatoMoneda(valor)} />
                    <Line type="monotone" dataKey="total" stroke="#16A34A" strokeWidth={3} dot={{ r: 4, fill: '#16A34A' }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="tarjeta-panel">
              <h2>Préstamos por estado</h2>
              {distribucionEstados.length === 0 ? (
                <p className="panel-vacio">Todavía no hay préstamos registrados.</p>
              ) : (
                <div className="donut-contenedor">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={distribucionEstados}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={2}
                      >
                        {distribucionEstados.map((entrada) => (
                          <Cell key={entrada.name} fill={entrada.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="donut-leyenda">
                    {distribucionEstados.map((entrada) => (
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

          <div className="panel-grid-2">
            <div className="tarjeta-panel">
              <h2>Últimos cobros</h2>
              {ultimosCobros.length === 0 ? (
                <p className="panel-vacio">Todavía no se ha registrado ningún cobro.</p>
              ) : (
                <ul className="lista-resumen">
                  {ultimosCobros.map((p) => (
                    <li key={p.id}>
                      <span>{p.prestamos?.clientes?.nombre_completo || 'Cliente eliminado'}</span>
                      <strong>{formatoMoneda(p.monto)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="tarjeta-panel">
              <h2>Cuotas atrasadas</h2>
              {cuotasAtrasadas.length === 0 ? (
                <p className="panel-vacio panel-vacio-con-icono">
                  <span className="boton-icono-inline">{ICONOS.celebracion}</span>
                  No hay cuotas atrasadas.
                </p>
              ) : (
                <ul className="lista-resumen">
                  {cuotasAtrasadas.map((c) => {
                    const atraso = diasDeAtraso(c.fecha_vencimiento)
                    return (
                      <li key={c.id}>
                        <span>{c.prestamos?.clientes?.nombre_completo || 'Cliente eliminado'}</span>
                        <span className="badge-mora">{atraso === 0 ? 'Hoy' : `${atraso} días`}</span>
                        <strong>{formatoMoneda(c.monto_cuota)}</strong>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </PanelLayout>
  )
}
