import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { calcularPrestamo, FRECUENCIAS_PAGO, frecuenciaUsaDomingos } from '../lib/calculosPrestamo'
import { formatoMoneda, formatoFecha } from '../lib/formato'
import { hoyISO } from '../lib/cierreDia'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

// Simulador libre: no guarda nada en la base, solo sirve para explorar
// escenarios ("si presto X a tal tasa, la cuota sería Y") — útil para
// negociar con un cliente antes de crear el préstamo de verdad. Por eso,
// a diferencia de PrestamoForm, aquí nadie tiene el % de interés bloqueado
// — no hay dinero real de por medio todavía.
export default function Calculadora() {
  const { perfil } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const navigate = useNavigate()

  const [tiposPrestamo, setTiposPrestamo] = useState([])
  const [tipoSeleccionadoId, setTipoSeleccionadoId] = useState('')

  const [montoPrestado, setMontoPrestado] = useState('10000')
  const [porcentajeInteres, setPorcentajeInteres] = useState('')
  const [cantidadCuotas, setCantidadCuotas] = useState('')
  const [fechaInicio, setFechaInicio] = useState(() => hoyISO())
  const [frecuenciaPago, setFrecuenciaPago] = useState('diario')
  const [incluirDomingos, setIncluirDomingos] = useState(false)
  const [verCuotas, setVerCuotas] = useState(false)

  useEffect(() => {
    cargarTiposPrestamo()
  }, [])

  async function cargarTiposPrestamo() {
    const { data } = await supabase
      .from('tipos_prestamo')
      .select('*')
      .eq('activo', true)
      .order('created_at', { ascending: true })
    setTiposPrestamo(data || [])
  }

  function manejarSeleccionTipo(idTipo) {
    setTipoSeleccionadoId(idTipo)
    const tipo = tiposPrestamo.find((t) => t.id === idTipo)
    if (!tipo) return
    setFrecuenciaPago(tipo.frecuencia_pago)
    setPorcentajeInteres(String(tipo.porcentaje_interes))
  }

  const usaDomingos = frecuenciaUsaDomingos(frecuenciaPago)
  const camposBloqueados = esCobrador

  let calculo = null
  let errorCalculo = ''
  if (montoPrestado && porcentajeInteres && cantidadCuotas && fechaInicio) {
    try {
      calculo = calcularPrestamo({
        montoPrestado,
        porcentajeInteres,
        cantidadCuotas,
        fechaInicio,
        frecuenciaPago,
        incluirDomingos: usaDomingos ? incluirDomingos : true,
      })
    } catch (err) {
      errorCalculo = err.message
    }
  }

  function usarParaCrearPrestamo() {
    navigate('/prestamos/nuevo', {
      state: {
        prellenado: {
          montoPrestado,
          porcentajeInteres,
          cantidadCuotas,
          fechaInicio,
          frecuenciaPago,
          incluirDomingos,
          tipoId: tipoSeleccionadoId,
        },
      },
    })
  }

  const contenido = (
    <div className="pantalla-prestamo-form">
      {esCobrador && (
        <header>
          <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
          <h1>Calculadora</h1>
        </header>
      )}

      <p className="nota-gps">
        Esto es solo para explorar escenarios — no guarda nada todavía. Cuando estés listo, puedes usar estos mismos
        datos para crear el préstamo real.
      </p>

      <form onSubmit={(e) => e.preventDefault()}>
        {tiposPrestamo.length > 0 && (
          <label>
            Tipo de préstamo{esCobrador ? '' : ' (opcional)'}
            <select value={tipoSeleccionadoId} onChange={(e) => manejarSeleccionTipo(e.target.value)}>
              <option value="">Escribir manualmente...</option>
              {tiposPrestamo.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre} ({t.porcentaje_interes}% — {FRECUENCIAS_PAGO[t.frecuencia_pago]?.etiqueta})
                </option>
              ))}
            </select>
          </label>
        )}
        {esCobrador && tiposPrestamo.length === 0 && (
          <p className="nota-gps">
            Todavía no hay tipos de préstamo configurados — pídele a tu administrador que cree al menos uno.
          </p>
        )}

        <label>
          Monto a prestar
          <input
            type="number"
            min="0"
            step="0.01"
            value={montoPrestado}
            onChange={(e) => setMontoPrestado(e.target.value)}
          />
        </label>

        <label>
          Porcentaje de interés (%)
          <input
            type="number"
            min="0"
            step="0.01"
            value={porcentajeInteres}
            onChange={(e) => setPorcentajeInteres(e.target.value)}
            disabled={camposBloqueados}
          />
        </label>

        <label>
          Cantidad de cuotas
          <input
            type="number"
            min="1"
            step="1"
            value={cantidadCuotas}
            onChange={(e) => setCantidadCuotas(e.target.value)}
          />
        </label>

        <label>
          Modalidad
          <select value={frecuenciaPago} onChange={(e) => setFrecuenciaPago(e.target.value)} disabled={camposBloqueados}>
            {Object.entries(FRECUENCIAS_PAGO).map(([clave, { etiqueta }]) => (
              <option key={clave} value={clave}>
                {etiqueta}
              </option>
            ))}
          </select>
        </label>

        {usaDomingos && (
          <label>
            ¿Incluir domingos?
            <select
              value={incluirDomingos ? 'si' : 'no'}
              onChange={(e) => setIncluirDomingos(e.target.value === 'si')}
              disabled={camposBloqueados}
            >
              <option value="no">No</option>
              <option value="si">Sí</option>
            </select>
          </label>
        )}

        <label>
          Fecha de inicio
          <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
        </label>
      </form>

      {errorCalculo && <p className="error">{errorCalculo}</p>}

      {calculo && (
        <>
          <div className="resumen-calculo">
            <p>Interés: <strong>{formatoMoneda(calculo.montoInteres)}</strong></p>
            <p>Total a pagar: <strong>{formatoMoneda(calculo.montoTotal)}</strong></p>
            <p>Cuota por pago: <strong>{formatoMoneda(calculo.pagoDiario)}</strong></p>
            <p>Fecha final estimada: <strong>{formatoFecha(calculo.fechaFinal)}</strong></p>
          </div>

          <button
            type="button"
            className="boton-secundario boton-ancho"
            onClick={() => setVerCuotas((v) => !v)}
          >
            {verCuotas ? 'Ocultar' : 'Ver'} calendario de cuotas ({calculo.cuotas.length})
          </button>

          {verCuotas && (
            <div className="lista-cuotas">
              {calculo.cuotas.map((c) => (
                <div key={c.numero_cuota} className="fila-cuota">
                  <span>#{c.numero_cuota}</span>
                  <span>{formatoFecha(c.fecha_vencimiento)}</span>
                  <span>{formatoMoneda(c.monto_cuota)}</span>
                </div>
              ))}
            </div>
          )}

          <button type="button" className="boton-primario boton-ancho boton-con-icono" onClick={usarParaCrearPrestamo}>
            <span className="boton-icono-inline">{ICONOS.prestamos}</span>
            Usar estos datos para crear el préstamo real
          </button>
        </>
      )}
    </div>
  )

  if (esCobrador) return contenido

  return <PanelLayout titulo="Calculadora de préstamos">{contenido}</PanelLayout>
}
