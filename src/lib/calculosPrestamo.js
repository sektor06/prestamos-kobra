// Fórmulas del préstamo, como funciones puras (sin dependencias de React ni Supabase)
// para poder probarlas de forma aislada antes de conectarlas a la interfaz.

// Frecuencias soportadas: cada una define cómo se avanza de una cuota a la
// siguiente. 'dias' avanza calendario simple; 'meses' avanza por mes,
// respetando fin de mes (ver avanzarMeses).
export const FRECUENCIAS_PAGO = {
  diario: { tipo: 'dias', valor: 1, etiqueta: 'Diario' },
  interdiario: { tipo: 'dias', valor: 2, etiqueta: 'Interdiario' },
  semanal: { tipo: 'dias', valor: 7, etiqueta: 'Semanal' },
  quincenal: { tipo: 'dias', valor: 15, etiqueta: 'Quincenal' },
  mensual: { tipo: 'meses', valor: 1, etiqueta: 'Mensual' },
  bimensual: { tipo: 'meses', valor: 2, etiqueta: 'Bimensual' },
  trimestral: { tipo: 'meses', valor: 3, etiqueta: 'Trimestral' },
  semestral: { tipo: 'meses', valor: 6, etiqueta: 'Semestral' },
  anual: { tipo: 'meses', valor: 12, etiqueta: 'Anual' },
}

// El toggle de "incluir domingos" solo tiene sentido en frecuencias cortas
// (diario/interdiario), donde un cobrador pasa físicamente por la ruta.
export function frecuenciaUsaDomingos(frecuenciaPago) {
  return frecuenciaPago === 'diario' || frecuenciaPago === 'interdiario'
}

export function calcularPrestamo({
  montoPrestado,
  porcentajeInteres,
  cantidadCuotas,
  fechaInicio,
  frecuenciaPago = 'diario',
  incluirDomingos = true,
}) {
  const monto = Number(montoPrestado)
  const porcentaje = Number(porcentajeInteres)
  const cuotas = Number(cantidadCuotas)
  const frecuencia = FRECUENCIAS_PAGO[frecuenciaPago]

  if (!(monto > 0)) {
    throw new Error('El monto prestado debe ser mayor a 0.')
  }
  if (!(porcentaje >= 0)) {
    throw new Error('El porcentaje de interés no puede ser negativo.')
  }
  if (!Number.isInteger(cuotas) || cuotas <= 0) {
    throw new Error('La cantidad de cuotas debe ser un número entero mayor a 0.')
  }
  if (!fechaInicio) {
    throw new Error('Falta la fecha de inicio.')
  }
  if (!frecuencia) {
    throw new Error('Frecuencia de pago no reconocida.')
  }

  const montoInteres = redondear(monto * (porcentaje / 100))
  const montoTotal = redondear(monto + montoInteres)
  const pagoDiario = redondear(montoTotal / cuotas)

  const saltarDomingos = frecuenciaUsaDomingos(frecuenciaPago) && !incluirDomingos

  let cursor = new Date(fechaInicio + 'T00:00:00')
  const listaCuotas = []
  let acumulado = 0

  for (let i = 1; i <= cuotas; i++) {
    cursor =
      frecuencia.tipo === 'dias'
        ? avanzarDias(cursor, frecuencia.valor, saltarDomingos)
        : avanzarMeses(cursor, frecuencia.valor)

    let montoCuota = pagoDiario
    if (i === cuotas) {
      // La última cuota absorbe el residuo del redondeo, para que la suma
      // de todas las cuotas cuadre exacto con el monto total.
      montoCuota = redondear(montoTotal - acumulado)
    } else {
      acumulado = redondear(acumulado + pagoDiario)
    }

    listaCuotas.push({
      numero_cuota: i,
      fecha_vencimiento: formatearFecha(cursor),
      monto_cuota: montoCuota,
      monto_pagado: 0,
      estado: 'pendiente',
    })
  }

  return {
    montoInteres,
    montoTotal,
    pagoDiario,
    fechaFinal: listaCuotas[listaCuotas.length - 1].fecha_vencimiento,
    saldoPendiente: montoTotal,
    cuotas: listaCuotas,
  }
}

// Avanza `dias` días de calendario desde `fecha`. Si `saltarDomingos` es
// true, los domingos no cuentan como avance válido (se sigue sumando hasta
// caer en un día distinto de domingo), así ninguna cuota vence en domingo.
export function avanzarDias(fecha, dias, saltarDomingos) {
  const resultado = new Date(fecha)
  let restantes = dias
  while (restantes > 0) {
    resultado.setDate(resultado.getDate() + 1)
    if (!saltarDomingos || resultado.getDay() !== 0) {
      restantes -= 1
    }
  }
  return resultado
}

// Avanza `meses` meses desde `fecha`, respetando fin de mes (ej. 31 de enero
// + 1 mes = 28/29 de febrero, no "3 de marzo" como haría setMonth a secas).
export function avanzarMeses(fecha, meses) {
  const diaOriginal = fecha.getDate()
  const resultado = new Date(fecha)
  resultado.setDate(1)
  resultado.setMonth(resultado.getMonth() + meses)
  const ultimoDiaDelMes = new Date(resultado.getFullYear(), resultado.getMonth() + 1, 0).getDate()
  resultado.setDate(Math.min(diaOriginal, ultimoDiaDelMes))
  return resultado
}

export function redondear(numero) {
  return Math.round((numero + Number.EPSILON) * 100) / 100
}

export function formatearFecha(fecha) {
  const y = fecha.getFullYear()
  const m = String(fecha.getMonth() + 1).padStart(2, '0')
  const d = String(fecha.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
