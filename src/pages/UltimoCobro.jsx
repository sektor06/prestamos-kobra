import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatoMoneda, formatoFecha } from '../lib/formato'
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
import { ICONOS } from '../components/iconos'

// Pantalla "Último cobro": a diferencia de la confirmación que aparece justo
// después de cobrar (CobroForm), esta se puede abrir en cualquier momento
// desde el menú, para volver a ver o reimprimir el último pago registrado
// por este cobrador (ej. si el cliente perdió el recibo).
export default function UltimoCobro() {
  const { perfil, empresa } = useAuth()
  const [cargando, setCargando] = useState(true)
  const [prestamo, setPrestamo] = useState(null)
  const [datosPago, setDatosPago] = useState(null)
  const [error, setError] = useState('')

  const [imprimiendo, setImprimiendo] = useState(false)
  const [errorImpresion, setErrorImpresion] = useState('')
  const [impresoraNombre, setImpresoraNombre] = useState(nombreImpresoraConectada())
  const [vecesImpreso, setVecesImpreso] = useState(0)

  useEffect(() => {
    cargarUltimoCobro()
  }, [])

  async function cargarUltimoCobro() {
    setCargando(true)
    setError('')

    const { data: pago, error: errorPago } = await supabase
      .from('pagos')
      .select('*, prestamos(*, clientes(nombre_completo, cedula, telefono))')
      .eq('usuario_id', perfil.id)
      .order('numero_recibo', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (errorPago) {
      setError('No se pudo cargar el último cobro.')
      setCargando(false)
      return
    }
    if (!pago) {
      setCargando(false)
      return
    }

    const prestamoData = pago.prestamos
    setPrestamo(prestamoData)

    const { data: cuotasData } = await supabase
      .from('cuotas')
      .select('*')
      .eq('prestamo_id', pago.prestamo_id)
      .order('numero_cuota', { ascending: true })

    const lista = cuotasData || []
    const hoy = hoyISO()
    const cuotasSaldadas = lista.filter((c) => c.estado === 'pagada').length
    const cuotasPendientes = lista.filter((c) => c.estado !== 'pagada').length
    const cuotasAtrasadas = lista.filter((c) => c.estado !== 'pagada' && c.fecha_vencimiento <= hoy).length
    const proximaCuota = lista.find((c) => c.estado !== 'pagada') || null
    const cuotaAbono = lista.find((c) => c.id === pago.cuota_id) || null

    setDatosPago({
      monto: pago.monto,
      tipo: pago.tipo,
      nuevoSaldo: prestamoData?.saldo_pendiente,
      numeroRecibo: pago.numero_recibo,
      fecha: formatoFecha(pago.fecha),
      hora: '',
      numeroCuotaAbono: cuotaAbono?.numero_cuota ?? null,
      montoCuotaAbono: cuotaAbono?.monto_pagado ?? null,
      cuotasSaldadas,
      cuotasPendientes,
      cuotasAtrasadas,
      proximaCuotaNumero: proximaCuota?.numero_cuota ?? null,
      proximaCuotaFecha: proximaCuota?.fecha_vencimiento ?? null,
    })
    setCargando(false)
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
      const ahora = new Date()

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
        montoPagado: formatoMoneda(datosPago.monto),
        saldoPendiente: formatoMoneda(datosPago.nuevoSaldo),
        numeroCuotaAbono: datosPago.numeroCuotaAbono,
        montoCuotaAbono: formatoMoneda(datosPago.montoCuotaAbono),
        cuotasSaldadas: datosPago.cuotasSaldadas,
        cuotasPendientes: datosPago.cuotasPendientes,
        cuotasAtrasadas: datosPago.cuotasAtrasadas,
        proximaCuotaNumero: datosPago.proximaCuotaNumero,
        proximaCuotaFecha: formatoFecha(datosPago.proximaCuotaFecha),
        fecha: datosPago.fecha,
        hora: datosPago.hora,
        usuario: perfil?.nombre_completo,
        numeroRecibo: datosPago.numeroRecibo,
        numeroImpresion,
        marcaTiempo: ahora.toISOString(),
      })

      await imprimir(bytes)
      setVecesImpreso(numeroImpresion)
    } catch (err) {
      setErrorImpresion(err.message || 'No se pudo imprimir el recibo.')
    } finally {
      setImprimiendo(false)
    }
  }

  if (cargando) {
    return (
      <div className="pantalla-cobro-form">
        <header>
          <Link to="/" className="enlace-volver">&larr; Inicio</Link>
        </header>
        <div className="skeleton-bloque skeleton-resumen" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="pantalla-cobro-form">
        <header>
          <Link to="/" className="enlace-volver">&larr; Inicio</Link>
        </header>
        <p className="error">{error}</p>
      </div>
    )
  }

  if (!datosPago) {
    return (
      <div className="pantalla-cobro-form">
        <header>
          <Link to="/" className="enlace-volver">&larr; Inicio</Link>
        </header>
        <div className="estado-vacio">
          <div className="estado-vacio-icono">{ICONOS.recibo}</div>
          <p className="estado-vacio-titulo">Todavía no has cobrado nada</p>
          <p className="estado-vacio-texto">Cuando registres tu primer cobro, aquí podrás verlo y reimprimirlo.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="pantalla-cobro-form">
      <header>
        <Link to="/" className="enlace-volver">&larr; Inicio</Link>
      </header>

      <h1 className="titulo-ultimo-cobro">Último cobro</h1>

      <ReciboTicket
        empresa={empresa}
        cobradorNombre={perfil?.nombre_completo}
        cliente={prestamo?.clientes}
        prestamo={prestamo}
        pago={datosPago}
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
  )
}
