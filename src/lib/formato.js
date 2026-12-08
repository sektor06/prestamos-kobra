// OJO: antes usábamos { style: 'currency', currency: 'DOP' } y dejábamos que
// Intl.NumberFormat eligiera el símbolo. En algunos Android/WebView eso
// devuelve "DOP" + un espacio no estándar en vez de "RD$", y ese carácter no
// ASCII terminaba imprimiéndose como "?" en el recibo térmico (que limpia
// tildes/ñ a propósito, ver escpos.js). Por eso ahora se fija "RD$" siempre
// y solo se usa Intl para el formato de los números (agrupado de miles y
// decimales), que sí es estable entre dispositivos.
export function formatoMoneda(numero) {
  const monto = new Intl.NumberFormat('es-DO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numero ?? 0)
  return `RD$${monto}`
}

// Convierte una fecha guardada como 'YYYY-MM-DD' a 'DD/MM/YYYY'. Se arma el
// texto a mano (sin pasar por Date) para evitar el corrimiento de un día que
// pasa cuando el navegador interpreta esa fecha como UTC.
export function formatoFecha(fechaISO) {
  if (!fechaISO) return ''
  const [anio, mes, dia] = fechaISO.slice(0, 10).split('-')
  return `${dia}/${mes}/${anio}`
}

// Marca de tiempo compacta 'YYYY-MM-DD HH:MM:SS' para el pie del recibo.
export function formatoFechaHoraCompacta(fecha) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())} ${pad(fecha.getHours())}:${pad(fecha.getMinutes())}:${pad(fecha.getSeconds())}`
}
