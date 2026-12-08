import { formatoMoneda, formatoFecha } from '../lib/formato'

// Ticket de recibo de pago, reutilizable: se usa tanto en la confirmación
// justo después de cobrar (CobroForm) como en "Último cobro" (para
// verlo/reimprimirlo en cualquier momento, no solo justo después de cobrar).
export default function ReciboTicket({ empresa, cobradorNombre, cliente, prestamo, pago, vecesImpreso = 0 }) {
  return (
    <div className="ticket-recibo">
      <p className="ticket-empresa">{empresa?.nombre_empresa || 'Kobra'}</p>
      {empresa?.direccion && <p className="ticket-dato-empresa">{empresa.direccion}</p>}
      {empresa?.telefono && <p className="ticket-dato-empresa">Tel: {empresa.telefono}</p>}
      <p className="ticket-subtitulo">Recibo de pago</p>
      <div className="ticket-separador ticket-separador-doble" />

      <p>Fecha: {pago.fecha}   Hora: {pago.hora}</p>
      <p>Cobrador: {cobradorNombre}</p>
      <p>Cliente: {cliente?.nombre_completo || ''}</p>
      <div className="ticket-separador" />

      <p>Prestamo: {prestamo?.id?.slice(0, 8).toUpperCase() || ''}</p>
      <p>Monto: {formatoMoneda(prestamo?.monto_prestado)}</p>
      <p>Fecha inicio: {formatoFecha(prestamo?.fecha_inicio)}</p>
      <p>Fecha fin: {formatoFecha(prestamo?.fecha_final)}</p>
      <p>Cant. cuotas: {prestamo?.cantidad_cuotas ?? ''}</p>
      <p>Monto cuota: {formatoMoneda(prestamo?.pago_diario)}</p>
      <div className="ticket-separador" />

      <p className="ticket-pagado-etiqueta">PAGADO</p>
      <p className="ticket-monto">{formatoMoneda(pago.monto)}</p>
      <div className="ticket-separador" />

      <p>Saldo pendiente: {formatoMoneda(pago.nuevoSaldo)}</p>
      {pago.numeroCuotaAbono && (
        <p>Abono a cuota: {pago.numeroCuotaAbono} de {formatoMoneda(pago.montoCuotaAbono)}</p>
      )}
      <p>Cuotas saldadas: {pago.cuotasSaldadas ?? ''}</p>
      <p>Cuotas pendientes: {pago.cuotasPendientes ?? ''}</p>
      <p>Cuotas atrasadas: {pago.cuotasAtrasadas ?? ''}</p>
      <div className="ticket-separador" />

      {pago.proximaCuotaNumero && (
        <>
          <p className="ticket-subtitulo">Fecha de proxima cuota</p>
          <p className="ticket-centrado">
            Cuota: {pago.proximaCuotaNumero}  Fecha: {formatoFecha(pago.proximaCuotaFecha)}
          </p>
          <div className="ticket-separador" />
        </>
      )}

      <p>Recibo #: {pago.numeroRecibo ?? ''}</p>
      <div className="ticket-separador ticket-separador-doble" />

      <p className="ticket-gracias">No somos responsables de pago sin recibo</p>
      <p className="ticket-gracias">Gracias por su pago</p>
      <p className="ticket-dato-empresa ticket-centrado">Impresión #{vecesImpreso + 1}</p>
    </div>
  )
}
