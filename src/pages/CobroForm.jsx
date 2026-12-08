import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'
import { aplicarPago, determinarTipoPago, calcularMora } from '../lib/aplicarPago'
import { redondear } from '../lib/calculosPrestamo'
import { formatoMoneda, formatoFecha, formatoFechaHoraCompacta } from '../lib/formato'
import { construirReciboESCPOS } from '../lib/escpos'
import {
  conectarImpresora,
  imprimir,
  hayImpresoraConectada,
  nombreImpresoraConectada,
  navegadorSoportaBluetooth,
} from '../lib/impresoraBluetooth'
import ReciboTicket from '../components/ReciboTicket'
import { hoyISO } from '../lib/cierreDia'

export default function CobroForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { perfil, empresa } = useAuth()

  const [prestamo, setPrestamo] = useState(null)
  const [cuotas, setCuotas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const [ubicacion, setUbicacion] = useState(null)
  const [mostrarOtroMonto, setMostrarOtroMonto] = useState(false)
  const [montoPersonalizado, setMontoPersonalizado] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [exito, setExito] = useState(null)
  const [imprimiendo, setImprimiendo] = useState(false)
  const [errorImpresion, setErrorImpresion] = useState('')
  const [impresoraNombre, setImpresoraNombre] = useState(nombreImpresoraConectada())
  const [vistaPreviaAbierta, setVistaPreviaAbierta] = useState(false)
  const [vecesImpreso, setVecesImpreso] = useState(0)

  useEffect(() => {
    cargarDatos()
    capturarUbicacionSilenciosa()
  }, [id])

  async function cargarDatos() {
    setCargando(true)
    const [{ data: prestamoData, error: errorPrestamo }, { data: cuotasData }] = await Promise.all([
      supabase.from('prestamos').select('*, clientes(nombre_completo, cedula, telefono)').eq('id', id).single(),
      supabase
        .from('cuotas')
        .select('*')
        .eq('prestamo_id', id)
        .neq('estado', 'pagada')
        .order('numero_cuota', { ascending: true }),
    ])

    if (errorPrestamo) {
      setError('No se pudo cargar el préstamo.')
    } else {
      setPrestamo(prestamoData)
      setCuotas(cuotasData || [])
    }
    setCargando(false)
  }

  function capturarUbicacionSilenciosa() {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setUbicacion(null),
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const cuotaActual = cuotas[0] || null
  const moraSugerida = calcularMora({
    cuota: cuotaActual,
    fechaHoyISO: hoyISO(),
    diasGracia: prestamo?.dias_gracia || 0,
    porcentajeMora: prestamo?.porcentaje_mora || 0,
  })
  const montoCuotaSugerido = cuotaActual
    ? redondear(cuotaActual.monto_cuota - cuotaActual.monto_pagado)
    : redondear(prestamo?.pago_diario || 0)
  const montoSugerido = redondear(montoCuotaSugerido + moraSugerida)

  async function registrarPago(monto) {
    setError('')
    if (!(monto > 0)) {
      setError('El monto debe ser mayor a 0.')
      return
    }
    if (monto > prestamo.saldo_pendiente + 0.01) {
      setError('El monto no puede ser mayor al saldo pendiente.')
      return
    }

    setProcesando(true)
    try {
      const ahora = new Date()
      const hoy = hoyISO()
      const tipo = determinarTipoPago(monto, cuotaActual, hoy, prestamo?.dias_gracia || 0)
      const { actualizaciones } = aplicarPago(cuotas, monto)

      // 1) Primero se actualizan las cuotas...
      for (const actualizacion of actualizaciones) {
        const { error: errorCuota } = await supabase
          .from('cuotas')
          .update({ monto_pagado: actualizacion.monto_pagado, estado: actualizacion.estado })
          .eq('id', actualizacion.id)
        if (errorCuota) throw errorCuota
      }

      // 2) ...y después se registra el pago. La base de datos asigna sola el
      //    número de recibo y descuenta el saldo del préstamo (y lo marca como
      //    finalizado cuando llega a 0), así el cobrador no puede alterar el saldo.
      const { data: pagoCreado, error: errorPago } = await supabase
        .from('pagos')
        .insert({
          empresa_id: perfil.empresa_id,
          cobrador_id: prestamo.cobrador_id || perfil.id,
          prestamo_id: prestamo.id,
          cuota_id: actualizaciones[0]?.id || null,
          monto,
          tipo,
          usuario_id: perfil.id,
          lat: ubicacion?.lat ?? null,
          lng: ubicacion?.lng ?? null,
          dispositivo: navigator.userAgent,
        })
        .select()
        .single()
      if (errorPago) throw errorPago

      const nuevoSaldo = Math.max(0, redondear(prestamo.saldo_pendiente - monto))

      // Para el recibo necesitamos el estado completo de las cuotas (saldadas,
      // pendientes, atrasadas), no solo las que estaban pendientes al abrir la
      // pantalla — por eso se vuelven a pedir todas, ya actualizadas.
      const { data: todasCuotas } = await supabase
        .from('cuotas')
        .select('*')
        .eq('prestamo_id', prestamo.id)
        .order('numero_cuota', { ascending: true })

      const listaCuotas = todasCuotas || []
      const cuotasSaldadas = listaCuotas.filter((c) => c.estado === 'pagada').length
      const cuotasPendientes = listaCuotas.filter((c) => c.estado !== 'pagada').length
      const cuotasAtrasadas = listaCuotas.filter((c) => c.estado !== 'pagada' && c.fecha_vencimiento <= hoy).length
      const proximaCuota = listaCuotas.find((c) => c.estado !== 'pagada') || null

      setExito({
        monto,
        tipo,
        nuevoSaldo,
        numeroRecibo: pagoCreado?.numero_recibo,
        fecha: ahora.toLocaleDateString('es-DO'),
        hora: ahora.toLocaleTimeString('es-DO'),
        numeroCuotaAbono: cuotaActual?.numero_cuota ?? null,
        montoCuotaAbono: actualizaciones[0]?.monto_pagado ?? null,
        cuotasSaldadas,
        cuotasPendientes,
        cuotasAtrasadas,
        proximaCuotaNumero: proximaCuota?.numero_cuota ?? null,
        proximaCuotaFecha: proximaCuota?.fecha_vencimiento ?? null,
      })
    } catch (err) {
      setError(err.message || 'No se pudo registrar el pago.')
    } finally {
      setProcesando(false)
    }
  }

  async function manejarImprimir() {
    setErrorImpresion('')
    setImprimiendo(true)
    try {
      if (!hayImpresoraConectada()) {
        const nombre = await conectarImpresora()
        setImpresoraNombre(nombre)
      }

      const numeroImpresion = vecesImpreso + 1

      const bytes = construirReciboESCPOS({
        nombreEmpresa: empresa?.nombre_empresa,
        direccionEmpresa: empresa?.direccion,
        telefonoEmpresa: empresa?.telefono,
        nombreCliente: prestamo?.clientes?.nombre_completo,
        numeroPrestamo: prestamo?.id?.slice(0, 8).toUpperCase(),
        montoPrestado: formatoMoneda(prestamo?.monto_prestado),
        fechaInicio: formatoFecha(prestamo?.fecha_inicio),
        fechaFinal: formatoFecha(prestamo?.fecha_final),
        cantidadCuotas: prestamo?.cantidad_cuotas,
        montoCuota: formatoMoneda(prestamo?.pago_diario),
        montoPagado: formatoMoneda(exito.monto),
        saldoPendiente: formatoMoneda(exito.nuevoSaldo),
        numeroCuotaAbono: exito.numeroCuotaAbono,
        montoCuotaAbono: formatoMoneda(exito.montoCuotaAbono),
        cuotasSaldadas: exito.cuotasSaldadas,
        cuotasPendientes: exito.cuotasPendientes,
        cuotasAtrasadas: exito.cuotasAtrasadas,
        proximaCuotaNumero: exito.proximaCuotaNumero,
        proximaCuotaFecha: formatoFecha(exito.proximaCuotaFecha),
        fecha: exito.fecha,
        hora: exito.hora,
        usuario: perfil?.nombre_completo,
        numeroRecibo: exito.numeroRecibo,
        numeroImpresion,
        marcaTiempo: formatoFechaHoraCompacta(new Date()),
      })

      await imprimir(bytes)
      setVecesImpreso(numeroImpresion)
    } catch (err) {
      setErrorImpresion(err.message || 'No se pudo imprimir el recibo.')
    } finally {
      setImprimiendo(false)
    }
  }

  const esCobrador = perfil?.rol === 'cobrador'

  function envolver(nodo, titulo) {
    if (esCobrador) return nodo
    return <PanelLayout titulo={titulo}>{nodo}</PanelLayout>
  }

  if (cargando) {
    return envolver((
      <div className="pantalla-cobro-form">
        <div className="skeleton-bloque skeleton-resumen" />
        <div className="skeleton-bloque skeleton-boton-grande" />
      </div>
    ), 'Cobro')
  }
  if (!prestamo) return envolver(<p className="estado-vacio-texto">Préstamo no encontrado.</p>, 'Cobro')

  if (exito) {
    return envolver((
      <div className="pantalla-cobro-form">
        <div className="confirmacion-cobro">
          <div className="check-exito">{ICONOS.check}</div>
          <h1>Cobro registrado</h1>
          <p>{formatoMoneda(exito.monto)}</p>
          <p className="nota-gps">Nuevo saldo: {formatoMoneda(exito.nuevoSaldo)}</p>
          {exito.numeroRecibo && <p className="nota-gps">Recibo #{exito.numeroRecibo}</p>}

          <button
            type="button"
            className="boton-primario boton-ancho boton-con-icono"
            onClick={() => setVistaPreviaAbierta(true)}
          >
            <span className="boton-icono-inline">{ICONOS.recibo}</span>
            Ver comprobante
          </button>

          <button type="button" className="boton-secundario boton-ancho" onClick={() => navigate('/cobros')}>
            Volver a Cobros
          </button>
        </div>

        {vistaPreviaAbierta && (
          <div className="modal-recibo-fondo" onClick={() => setVistaPreviaAbierta(false)}>
            <div className="modal-recibo" onClick={(e) => e.stopPropagation()}>
              <div className="modal-recibo-header">
                <h2>Vista previa</h2>
                <button
                  type="button"
                  className="boton-cerrar-modal"
                  onClick={() => setVistaPreviaAbierta(false)}
                  aria-label="Cerrar"
                >
                  {ICONOS.cerrar}
                </button>
              </div>

              <ReciboTicket
                empresa={empresa}
                cobradorNombre={perfil?.nombre_completo}
                cliente={prestamo?.clientes}
                prestamo={prestamo}
                pago={exito}
                vecesImpreso={vecesImpreso}
              />

              {navegadorSoportaBluetooth() ? (
                <>
                  <button
                    type="button"
                    className="boton-primario boton-ancho boton-con-icono"
                    disabled={imprimiendo}
                    onClick={manejarImprimir}
                  >
                    <span className="boton-icono-inline">{ICONOS.impresora}</span>
                    {imprimiendo
                      ? 'Imprimiendo...'
                      : impresoraNombre
                        ? `Imprimir en ${impresoraNombre}`
                        : 'Conectar impresora e imprimir'}
                  </button>
                  {errorImpresion && <p className="error">{errorImpresion}</p>}
                </>
              ) : (
                <p className="nota-gps texto-centrado">La impresión Bluetooth no está disponible en este navegador.</p>
              )}
            </div>
          </div>
        )}
      </div>
    ), 'Cobro registrado')
  }

  return envolver((
    <div className="pantalla-cobro-form">
      <header>
        <Link to="/cobros" className="enlace-volver">&larr; Cobros</Link>
      </header>

      <div className="resumen-cobro">
        <h1>{prestamo.clientes?.nombre_completo}</h1>
        <p className="nota-gps">Saldo pendiente: <strong>{formatoMoneda(prestamo.saldo_pendiente)}</strong></p>
        {cuotaActual && (
          <p className="nota-gps">
            Cuota #{cuotaActual.numero_cuota} — vence {cuotaActual.fecha_vencimiento}
            {cuotaActual.estado === 'parcial' && ' (parcial)'}
          </p>
        )}
        {moraSugerida > 0 && (
          <p className="nota-gps nota-gps-activa">Incluye recargo por mora: {formatoMoneda(moraSugerida)}</p>
        )}
        {!ubicacion && (
          <p className="nota-gps nota-gps-activa">
            <span className="boton-icono-inline">{ICONOS.ubicacion}</span>
            Buscando ubicación...
          </p>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      <button
        type="button"
        className="boton-primario boton-cobrar-grande"
        disabled={procesando}
        onClick={() => registrarPago(montoSugerido)}
      >
        {procesando ? 'Procesando...' : `Cobrar ${formatoMoneda(montoSugerido)}`}
      </button>

      {!mostrarOtroMonto ? (
        <button type="button" className="enlace-otro-monto" onClick={() => setMostrarOtroMonto(true)}>
          Cobrar otro monto
        </button>
      ) : (
        <div className="otro-monto">
          <label>
            Monto a cobrar
            <input
              type="number"
              min="0"
              step="0.01"
              value={montoPersonalizado}
              onChange={(e) => setMontoPersonalizado(e.target.value)}
              autoFocus
            />
          </label>
          <button
            type="button"
            className="boton-secundario"
            disabled={procesando}
            onClick={() => registrarPago(Number(montoPersonalizado))}
          >
            Registrar {montoPersonalizado ? formatoMoneda(Number(montoPersonalizado)) : ''}
          </button>
        </div>
      )}
    </div>
    ), prestamo.clientes?.nombre_completo || 'Cobro')
}
