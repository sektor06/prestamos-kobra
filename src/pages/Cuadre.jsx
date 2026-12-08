import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatoMoneda } from '../lib/formato'
import { redondear } from '../lib/calculosPrestamo'
import { construirCierreESCPOS } from '../lib/escpos'
import { hoyISO, inicioDiaLocalUTC, finDiaLocalUTC } from '../lib/cierreDia'
import {
  conectarImpresora,
  imprimir,
  hayImpresoraConectada,
  nombreImpresoraConectada,
  navegadorSoportaBluetooth,
} from '../lib/impresoraBluetooth'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

const ETIQUETAS_TIPO = {
  completo: 'Completo',
  parcial: 'Parcial',
  atrasado: 'Atrasado',
  abono_extraordinario: 'Abono extra',
}

// Cuadre de caja: cuánto se cobró hoy, contra cuánto se esperaba cobrar
// (según las cuotas que vencen hoy), más el desglose de cada cobro del día.
// Para el cobrador es "su" cuadre (su ruta); para administrador/supervisor
// es el cuadre de toda la empresa en el día.
export default function Cuadre() {
  const { perfil, empresa } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [pagosHoy, setPagosHoy] = useState([])
  const [totalEsperado, setTotalEsperado] = useState(0)
  const [cierreHoy, setCierreHoy] = useState(null)
  const [confirmando, setConfirmando] = useState(false)
  const [impresoraNombre, setImpresoraNombre] = useState(nombreImpresoraConectada())
  const [errorImpresion, setErrorImpresion] = useState('')

  useEffect(() => {
    cargarCuadre()
  }, [])

  async function cargarCuadre() {
    setCargando(true)
    setError('')

    const hoy = hoyISO()

    let consultaPagos = supabase
      .from('pagos')
      .select('*, prestamos(clientes(nombre_completo))')
      .gte('fecha', inicioDiaLocalUTC())
      .lt('fecha', finDiaLocalUTC())

    let consultaCuotas = supabase
      .from('cuotas')
      .select('monto_cuota, prestamos!inner(estado, cobrador_id)')
      .eq('fecha_vencimiento', hoy)
      .eq('prestamos.estado', 'activo')

    if (esCobrador) {
      consultaPagos = consultaPagos.eq('cobrador_id', perfil.id)
      consultaCuotas = consultaCuotas.eq('prestamos.cobrador_id', perfil.id)
    }

    const [{ data: pagos, error: errorPagos }, { data: cuotas, error: errorCuotas }, { data: cierre }] =
      await Promise.all([
        consultaPagos,
        consultaCuotas,
        esCobrador
          ? supabase.from('cierres_caja').select('*').eq('cobrador_id', perfil.id).eq('fecha', hoy).maybeSingle()
          : Promise.resolve({ data: null }),
      ])

    if (esCobrador) setCierreHoy(cierre || null)

    if (errorPagos || errorCuotas) {
      setError('No se pudo cargar el cuadre de hoy.')
    } else {
      setPagosHoy(pagos || [])
      setTotalEsperado(redondear((cuotas || []).reduce((suma, c) => suma + Number(c.monto_cuota), 0)))
    }
    setCargando(false)
  }

  const totalCobrado = redondear(pagosHoy.reduce((suma, p) => suma + Number(p.monto), 0))
  const cobertura = totalEsperado > 0 ? Math.round((totalCobrado / totalEsperado) * 100) : null

  const desglose = pagosHoy.reduce((acc, p) => {
    acc[p.tipo] = (acc[p.tipo] || 0) + 1
    return acc
  }, {})

  async function confirmarCierre() {
    setErrorImpresion('')
    setConfirmando(true)

    const hoy = hoyISO()
    const { data, error: errorUpsert } = await supabase
      .from('cierres_caja')
      .upsert(
        {
          empresa_id: perfil.empresa_id,
          cobrador_id: perfil.id,
          fecha: hoy,
          total_cobrado: totalCobrado,
          cantidad_cobros: pagosHoy.length,
        },
        { onConflict: 'cobrador_id,fecha' }
      )
      .select()
      .single()

    setConfirmando(false)

    if (errorUpsert) {
      setErrorImpresion('No se pudo confirmar el cierre. Intenta de nuevo.')
      return
    }

    setCierreHoy(data)
    await imprimirCierre()
  }

  async function imprimirCierre() {
    setErrorImpresion('')
    try {
      if (!hayImpresoraConectada()) {
        const nombre = await conectarImpresora()
        setImpresoraNombre(nombre)
      }

      const ahora = new Date()
      const bytes = construirCierreESCPOS({
        nombreEmpresa: empresa?.nombre_empresa,
        cobrador: perfil?.nombre_completo,
        fecha: ahora.toLocaleDateString('es-DO'),
        hora: ahora.toLocaleTimeString('es-DO'),
        totalCobrado: formatoMoneda(totalCobrado),
        cantidadCobros: pagosHoy.length,
        totalEsperado: totalEsperado > 0 ? formatoMoneda(totalEsperado) : null,
        desglose: Object.entries(desglose).map(([tipo, cantidad]) => `${cantidad} ${ETIQUETAS_TIPO[tipo] || tipo}`),
        filasCobros: pagosHoy.map((p) => {
          const nombreCliente = p.prestamos?.clientes?.nombre_completo || 'Cliente eliminado'
          return `#${p.numero_recibo ?? '-'} ${nombreCliente} - ${formatoMoneda(p.monto)}`
        }),
      })

      await imprimir(bytes)
    } catch (err) {
      setErrorImpresion(err.message || 'No se pudo imprimir el cierre.')
    }
  }

  const contenidoResumen = cargando ? (
    <p className="panel-cargando">Calculando el cuadre de hoy...</p>
  ) : (
    <>
      <div className="tarjeta-cuadre-total">
        <span className="tarjeta-cuadre-etiqueta">Cobrado hoy</span>
        <strong className="tarjeta-cuadre-valor">{formatoMoneda(totalCobrado)}</strong>
        {totalEsperado > 0 && (
          <span className="tarjeta-cuadre-sub">
            de {formatoMoneda(totalEsperado)} esperado ({cobertura}%)
          </span>
        )}
        <div className="tarjeta-cuadre-badges">
          {Object.entries(desglose).map(([tipo, cantidad]) => (
            <span key={tipo} className="badge-mora">
              {cantidad} {ETIQUETAS_TIPO[tipo] || tipo}
            </span>
          ))}
          {pagosHoy.length === 0 && <span>Todavía no hay cobros registrados hoy.</span>}
        </div>
      </div>

      <h2 className="titulo-seccion-cuadre">Cobros de hoy ({pagosHoy.length})</h2>
      {pagosHoy.length === 0 ? (
        <div className="estado-vacio">
          <div className="estado-vacio-icono">{ICONOS.capital}</div>
          <p className="estado-vacio-titulo">Todavía no hay cobros hoy</p>
          <p className="estado-vacio-texto">A medida que registres cobros, van a aparecer aquí.</p>
        </div>
      ) : (
        <div className="lista-cuadre">
          {pagosHoy.map((p) => (
            <div key={p.id} className="fila-cuadre">
              <span className="fila-cuadre-cliente">{p.prestamos?.clientes?.nombre_completo || 'Cliente eliminado'}</span>
              <span className="fila-cuadre-hora">Recibo #{p.numero_recibo ?? '-'}</span>
              <span
                className={`estado-badge estado-cuota-${
                  p.tipo === 'completo' ? 'pagada' : p.tipo === 'atrasado' ? 'atrasada' : 'parcial'
                }`}
              >
                {ETIQUETAS_TIPO[p.tipo] || p.tipo}
              </span>
              <span className="fila-cuadre-monto">{formatoMoneda(p.monto)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  )

  if (esCobrador) {
    return (
      <div className="pantalla-cobros">
        <header>
          <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
          <h1>Cuadre de hoy</h1>
        </header>
        {error && <p className="error">{error}</p>}
        {contenidoResumen}

        {!cargando && (
          <div className="tarjeta-cierre-dia">
            {cierreHoy ? (
              <>
                <p className="nota-gps texto-centrado">
                  Cierre confirmado a las{' '}
                  {new Date(cierreHoy.creado_en).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })}
                </p>
                {navegadorSoportaBluetooth() && (
                  <button type="button" className="boton-secundario boton-ancho boton-con-icono" onClick={imprimirCierre}>
                    <span className="boton-icono-inline">{ICONOS.impresora}</span>
                    Reimprimir cierre
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="boton-primario boton-ancho boton-con-icono"
                  disabled={confirmando}
                  onClick={confirmarCierre}
                >
                  <span className="boton-icono-inline">{ICONOS.impresora}</span>
                  {confirmando ? 'Confirmando...' : 'Confirmar e imprimir cierre'}
                </button>
                {!navegadorSoportaBluetooth() && (
                  <p className="nota-gps texto-centrado">
                    Este navegador no soporta impresión Bluetooth — el cierre se confirma igual, solo no se puede
                    imprimir desde aquí.
                  </p>
                )}
              </>
            )}
            {errorImpresion && <p className="error">{errorImpresion}</p>}
          </div>
        )}
      </div>
    )
  }

  return (
    <PanelLayout titulo="Cuadre de hoy">
      <div className="pantalla-cobros">
        {error && <p className="error">{error}</p>}
        {contenidoResumen}
      </div>
    </PanelLayout>
  )
}
