import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { calcularPrestamo, FRECUENCIAS_PAGO, frecuenciaUsaDomingos } from '../lib/calculosPrestamo'
import { formatoMoneda } from '../lib/formato'
import PanelLayout from '../components/PanelLayout'
import ContratoPrestamo from '../components/ContratoPrestamo'
import { hoyISO } from '../lib/cierreDia'

export default function PrestamoForm() {
  const { perfil, empresa } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const prellenado = location.state?.prellenado || null
  const clienteIdInicial = searchParams.get('cliente')
  const navigate = useNavigate()

  const [clienteSeleccionado, setClienteSeleccionado] = useState(null)
  const [busquedaCliente, setBusquedaCliente] = useState('')
  const [resultadosClientes, setResultadosClientes] = useState([])

  const [montoPrestado, setMontoPrestado] = useState(prellenado?.montoPrestado || '')
  const [porcentajeInteres, setPorcentajeInteres] = useState(prellenado?.porcentajeInteres || '')
  const [cantidadCuotas, setCantidadCuotas] = useState(prellenado?.cantidadCuotas || '')
  const [fechaInicio, setFechaInicio] = useState(() => prellenado?.fechaInicio || hoyISO())
  const [frecuenciaPago, setFrecuenciaPago] = useState(prellenado?.frecuenciaPago || 'diario')
  const [incluirDomingos, setIncluirDomingos] = useState(prellenado?.incluirDomingos || false)
  const [porcentajeMora, setPorcentajeMora] = useState('')
  const [diasGracia, setDiasGracia] = useState('0')

  const [tiposPrestamo, setTiposPrestamo] = useState([])
  const [tipoSeleccionadoId, setTipoSeleccionadoId] = useState(prellenado?.tipoId || '')

  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [contratoAbierto, setContratoAbierto] = useState(false)
  const [prestamoGuardado, setPrestamoGuardado] = useState(null)

  useEffect(() => {
    if (clienteIdInicial) cargarClientePorId(clienteIdInicial)
  }, [clienteIdInicial])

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

  async function cargarClientePorId(id) {
    const { data } = await supabase
      .from('clientes')
      .select('id, nombre_completo, cedula, cobrador_id, direccion, telefono, nombre_negocio')
      .eq('id', id)
      .single()
    if (data) setClienteSeleccionado(data)
  }

  useEffect(() => {
    if (!busquedaCliente.trim()) {
      setResultadosClientes([])
      return
    }
    const temporizador = setTimeout(buscarClientes, 300)
    return () => clearTimeout(temporizador)
  }, [busquedaCliente])

  async function buscarClientes() {
    const { data } = await supabase
      .from('clientes')
      .select('id, nombre_completo, cedula, cobrador_id, direccion, telefono, nombre_negocio')
      .ilike('nombre_completo', `%${busquedaCliente}%`)
      .limit(10)
    setResultadosClientes(data || [])
  }

  const usaDomingos = frecuenciaUsaDomingos(frecuenciaPago)

  // El cobrador nunca escribe el % de interés (ni modalidad/mora/gracia) a
  // mano — siempre tiene que venir de un tipo de préstamo que armó su
  // administrador. Así se evita que alguien baje la tasa sin que el dueño
  // de la empresa se entere. Administrador/supervisor sí pueden seguir
  // ajustando los valores a mano, elijan o no un tipo primero.
  const camposBloqueados = esCobrador

  function manejarSeleccionTipo(idTipo) {
    setTipoSeleccionadoId(idTipo)
    const tipo = tiposPrestamo.find((t) => t.id === idTipo)
    if (!tipo) return
    setFrecuenciaPago(tipo.frecuencia_pago)
    setPorcentajeInteres(String(tipo.porcentaje_interes))
    setPorcentajeMora(String(tipo.porcentaje_mora ?? 0))
    setDiasGracia(String(tipo.dias_gracia ?? 0))
  }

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

  async function manejarGuardar(e) {
    e.preventDefault()
    setError('')

    if (!clienteSeleccionado) {
      setError('Selecciona un cliente antes de guardar.')
      return
    }
    if (!calculo) {
      setError(errorCalculo || 'Completa todos los campos del préstamo.')
      return
    }

    setGuardando(true)
    try {
      const { data: prestamo, error: errorPrestamo } = await supabase
        .from('prestamos')
        .insert({
          empresa_id: perfil.empresa_id,
          cobrador_id: clienteSeleccionado.cobrador_id || null,
          cliente_id: clienteSeleccionado.id,
          monto_prestado: Number(montoPrestado),
          porcentaje_interes: Number(porcentajeInteres),
          monto_interes: calculo.montoInteres,
          monto_total: calculo.montoTotal,
          cantidad_cuotas: Number(cantidadCuotas),
          pago_diario: calculo.pagoDiario,
          fecha_inicio: fechaInicio,
          fecha_final: calculo.fechaFinal,
          saldo_pendiente: calculo.saldoPendiente,
          estado: 'activo',
          frecuencia_pago: frecuenciaPago,
          incluye_domingos: usaDomingos ? incluirDomingos : true,
          porcentaje_mora: porcentajeMora ? Number(porcentajeMora) : 0,
          dias_gracia: diasGracia ? Number(diasGracia) : 0,
        })
        .select()
        .single()

      if (errorPrestamo) throw errorPrestamo

      const cuotasAInsertar = calculo.cuotas.map((c) => ({
        ...c,
        prestamo_id: prestamo.id,
        empresa_id: perfil.empresa_id,
        cobrador_id: clienteSeleccionado.cobrador_id || null,
      }))
      const { error: errorCuotas } = await supabase.from('cuotas').insert(cuotasAInsertar)
      if (errorCuotas) throw errorCuotas

      // En vez de navegar directo al detalle, mostramos el contrato para
      // imprimir y que firmen cliente y prestamista, tal como en el sistema
      // de referencia.
      setPrestamoGuardado(prestamo)
      setContratoAbierto(true)
    } catch (err) {
      setError(err.message || 'No se pudo guardar el préstamo.')
    } finally {
      setGuardando(false)
    }
  }

  const contenido = (
    <div className="pantalla-prestamo-form">
      <header>
        <Link to="/prestamos" className="enlace-volver">&larr; Préstamos</Link>
        {esCobrador && <h1>Nuevo préstamo</h1>}
      </header>

      <form onSubmit={manejarGuardar}>
        {!clienteSeleccionado ? (
          <div className="selector-cliente">
            <label>
              Buscar cliente
              <input
                type="text"
                placeholder="Nombre del cliente..."
                value={busquedaCliente}
                onChange={(e) => setBusquedaCliente(e.target.value)}
              />
            </label>
            {resultadosClientes.length > 0 && (
              <ul className="resultados-cliente">
                {resultadosClientes.map((c) => (
                  <li key={c.id} onClick={() => setClienteSeleccionado(c)}>
                    {c.nombre_completo} — {c.cedula}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="cliente-elegido">
            <span>Cliente: <strong>{clienteSeleccionado.nombre_completo}</strong></span>
            <button type="button" className="boton-secundario" onClick={() => setClienteSeleccionado(null)}>
              Cambiar
            </button>
          </div>
        )}

        {tiposPrestamo.length > 0 && (
          <label>
            Tipo de préstamo
            <select value={tipoSeleccionadoId} onChange={(e) => manejarSeleccionTipo(e.target.value)} required={esCobrador}>
              <option value="">Selecciona un tipo...</option>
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
            Todavía no hay tipos de préstamo configurados. Pídele a tu administrador que cree al menos uno antes de
            poder crear préstamos.
          </p>
        )}

        <label>
          Monto prestado (capital)
          <input
            type="number"
            min="0"
            step="0.01"
            value={montoPrestado}
            onChange={(e) => setMontoPrestado(e.target.value)}
            required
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
            required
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
            required
          />
        </label>

        <label>
          Modalidad (frecuencia de pago)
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
          % Mora (recargo por atraso)
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
            value={porcentajeMora}
            onChange={(e) => setPorcentajeMora(e.target.value)}
            disabled={camposBloqueados}
          />
        </label>

        <label>
          Días de gracia
          <input
            type="number"
            min="0"
            step="1"
            value={diasGracia}
            onChange={(e) => setDiasGracia(e.target.value)}
            disabled={camposBloqueados}
          />
        </label>

        <label>
          Fecha de inicio
          <input
            type="date"
            value={fechaInicio}
            onChange={(e) => setFechaInicio(e.target.value)}
            required
          />
        </label>

        {calculo && (
          <div className="resumen-calculo">
            <p>Interés: <strong>{formatoMoneda(calculo.montoInteres)}</strong></p>
            <p>Total a pagar: <strong>{formatoMoneda(calculo.montoTotal)}</strong></p>
            <p>Cuota diaria: <strong>{formatoMoneda(calculo.pagoDiario)}</strong></p>
            <p>Fecha final estimada: <strong>{calculo.fechaFinal}</strong></p>
          </div>
        )}
        {errorCalculo && <p className="error">{errorCalculo}</p>}
        {error && <p className="error">{error}</p>}

        <button type="submit" className="boton-primario" disabled={guardando || !calculo}>
          {guardando ? 'Guardando...' : 'Crear préstamo'}
        </button>
      </form>

      <ContratoPrestamo
        abierto={contratoAbierto}
        onCerrar={() => {
          setContratoAbierto(false)
          if (prestamoGuardado) navigate(`/prestamos/${prestamoGuardado.id}`)
        }}
        empresa={empresa}
        cliente={clienteSeleccionado}
        prestamo={prestamoGuardado}
        nombrePrestamista={perfil?.nombre_completo}
      />
    </div>
  )

  if (esCobrador) return contenido

  return <PanelLayout titulo="Nuevo préstamo">{contenido}</PanelLayout>
}
