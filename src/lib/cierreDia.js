// Ayuda a decidir si ya "cerró" la jornada de hoy, según la hora que cada
// empresa configuró en "Mi empresa" (por defecto 17:00 si no han puesto
// ninguna). Esto solo puede saltar mientras alguien tenga la app abierta o
// la abra después de esa hora — un PWA no puede dispararse solo con el
// teléfono bloqueado sin un servidor programado (eso quedó pendiente,
// como lo de WhatsApp).

export function yaPasoHoraCierre(horaCierre) {
  if (!horaCierre) return false
  const [horas, minutos] = horaCierre.split(':').map(Number)
  if (Number.isNaN(horas)) return false

  const limite = new Date()
  limite.setHours(horas, minutos || 0, 0, 0)

  return new Date() >= limite
}

// Convierte cualquier Date a 'YYYY-MM-DD' usando la fecha LOCAL del
// dispositivo (no UTC). Es importante: `Date.toISOString()` siempre da la
// fecha en UTC, y República Dominicana está 4 horas detrás — un cobro hecho
// a las 8pm ya cae "al día siguiente" en UTC. Usar los getters locales
// (getFullYear/getMonth/getDate) evita ese corrimiento.
export function fechaLocalISO(fecha = new Date()) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

export function hoyISO() {
  return fechaLocalISO(new Date())
}

// Fecha local de "mañana" (útil para armar rangos [hoy, mañana) sin
// preocuparse por husos horarios ni por cuántos días tiene el mes).
export function mananaISO() {
  const manana = new Date()
  manana.setDate(manana.getDate() + 1)
  return fechaLocalISO(manana)
}

// El instante (como ISO completo en UTC) que corresponde a la MEDIANOCHE
// LOCAL del día indicado. Esto es lo que hay que usar para comparar contra
// columnas timestamptz (como pagos.fecha) — comparar con un simple
// 'YYYY-MM-DD' hace que Postgres asuma medianoche en UTC, que en Rep.
// Dominicana cae 4 horas ANTES de la medianoche real de aquí.
export function inicioDiaLocalUTC(fecha = new Date()) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), 0, 0, 0, 0).toISOString()
}

export function finDiaLocalUTC(fecha = new Date()) {
  const manana = new Date(fecha)
  manana.setDate(manana.getDate() + 1)
  return inicioDiaLocalUTC(manana)
}
