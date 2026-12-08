// Reparte un monto pagado entre las cuotas pendientes/parciales de un
// préstamo, en orden (la más antigua primero). Función pura: no toca
// Supabase ni el DOM, solo recibe datos y devuelve qué hay que actualizar.

import { redondear, formatearFecha } from './calculosPrestamo.js'

export function aplicarPago(cuotasPendientesOrdenadas, montoAPagar) {
  let restante = redondear(montoAPagar)
  const actualizaciones = []

  for (const cuota of cuotasPendientesOrdenadas) {
    if (restante <= 0) break
    if (cuota.estado === 'pagada') continue

    const pendienteCuota = redondear(cuota.monto_cuota - cuota.monto_pagado)
    if (pendienteCuota <= 0) continue

    const aplicado = Math.min(restante, pendienteCuota)
    const nuevoMontoPagado = redondear(cuota.monto_pagado + aplicado)
    const nuevoEstado = nuevoMontoPagado >= cuota.monto_cuota ? 'pagada' : 'parcial'

    actualizaciones.push({
      id: cuota.id,
      monto_pagado: nuevoMontoPagado,
      estado: nuevoEstado,
    })

    restante = redondear(restante - aplicado)
  }

  return {
    actualizaciones,
    sobrante: restante,
  }
}

// Suma `dias` días de calendario a una fecha 'YYYY-MM-DD' y devuelve el
// resultado en el mismo formato de texto, para poder comparar contra otra
// fecha ISO sin pasar por husos horarios.
function sumarDiasISO(fechaISO, dias) {
  const fecha = new Date(fechaISO + 'T00:00:00')
  fecha.setDate(fecha.getDate() + dias)
  return formatearFecha(fecha)
}

// Decide el tipo de pago según el monto contra la cuota que se está
// cobrando y si ya venció (más allá de los días de gracia) o no.
export function determinarTipoPago(monto, cuotaActual, fechaHoyISO, diasGracia = 0) {
  if (!cuotaActual) return 'abono_extraordinario'

  const pendiente = redondear(cuotaActual.monto_cuota - cuotaActual.monto_pagado)
  const montoRedondeado = redondear(monto)

  if (montoRedondeado > pendiente) return 'abono_extraordinario'
  if (montoRedondeado < pendiente) return 'parcial'

  const fechaLimite = sumarDiasISO(cuotaActual.fecha_vencimiento, diasGracia)
  return fechaLimite < fechaHoyISO ? 'atrasado' : 'completo'
}

// Calcula el recargo por mora de una cuota vencida más allá de los días de
// gracia, si el préstamo tiene un % de mora configurado. Es informativo: se
// usa para SUGERIR el monto a cobrar, no se descuenta ni se persiste solo —
// el cobrador ve el desglose y decide cuánto registrar.
export function calcularMora({ cuota, fechaHoyISO, diasGracia = 0, porcentajeMora = 0 }) {
  if (!cuota || cuota.estado === 'pagada') return 0
  if (!(porcentajeMora > 0)) return 0

  const fechaLimite = sumarDiasISO(cuota.fecha_vencimiento, diasGracia)
  if (fechaLimite >= fechaHoyISO) return 0

  const pendiente = redondear(cuota.monto_cuota - cuota.monto_pagado)
  return redondear(pendiente * (porcentajeMora / 100))
}
