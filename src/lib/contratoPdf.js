import { jsPDF } from 'jspdf'
import { FRECUENCIAS_PAGO } from './calculosPrestamo'
import { formatoMoneda, formatoFecha } from './formato'

// Genera el mismo contrato que se ve en pantalla (ContratoPrestamo.jsx) pero
// como PDF real, para poder exportarlo y compartirlo por WhatsApp desde el
// celular del cobrador — en la calle no hay impresora conectada, así que en
// vez de "imprimir" se exporta el PDF y la oficina lo imprime allá.
function generarContratoPDF({ empresa, cliente, prestamo, nombrePrestamista }) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const margen = 56
  const anchoPagina = doc.internal.pageSize.getWidth()
  const anchoUtil = anchoPagina - margen * 2
  let y = margen

  const frecuencia = FRECUENCIAS_PAGO[prestamo?.frecuencia_pago] || FRECUENCIAS_PAGO.diario
  const ahora = new Date()

  function texto(contenido, { negrita = false, tamano = 10, centrado = false, color = '#1F2937' } = {}) {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal')
    doc.setFontSize(tamano)
    doc.setTextColor(color)
    doc.text(contenido, centrado ? anchoPagina / 2 : margen, y, centrado ? { align: 'center' } : undefined)
  }

  function parrafo(contenido, { tamano = 10 } = {}) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(tamano)
    doc.setTextColor('#1F2937')
    const lineas = doc.splitTextToSize(contenido, anchoUtil)
    doc.text(lineas, margen, y)
    y += lineas.length * (tamano * 1.35)
  }

  texto(empresa?.nombre_empresa?.toUpperCase() || 'EMPRESA', { negrita: true, tamano: 15, centrado: true })
  y += 16
  texto(`Fecha impresión: ${ahora.toLocaleDateString('es-DO')} ${ahora.toLocaleTimeString('es-DO')}`, {
    tamano: 8,
    centrado: true,
    color: '#64748B',
  })
  y += 22
  texto('Contrato de Préstamo de Dinero', { negrita: true, tamano: 13, centrado: true })
  y += 26

  parrafo(
    `El Sr./Sra. ${cliente?.nombre_completo || ''} (Prestatario), mayor de edad, con domicilio en ${cliente?.direccion || 'N/A'}, Cédula N°: ${cliente?.cedula || ''}, Negocio: ${cliente?.nombre_negocio || 'N/A'}, Teléfono: ${cliente?.telefono || 'N/A'}.`
  )
  y += 10

  parrafo(
    `Monto Aprobado: ${formatoMoneda(prestamo?.monto_prestado)}    Modalidad: ${frecuencia.etiqueta}    Plazo: ${prestamo?.cantidad_cuotas} cuotas`
  )
  parrafo(
    `Fecha de inicio: ${formatoFecha(prestamo?.fecha_inicio)}    Fecha estimada de finalización: ${formatoFecha(prestamo?.fecha_final)}`
  )
  y += 10

  parrafo(
    'Con la capacidad y legitimación para contratar que recíprocamente se reconocen, las partes han convenido otorgar el presente CONTRATO DE PRÉSTAMO DE DINERO CON INTERESES, con arreglo a las siguientes:'
  )
  y += 10

  texto('Cláusulas', { negrita: true, tamano: 11, centrado: true })
  y += 20

  parrafo(
    `PRIMERA: ${nombrePrestamista ? `${nombrePrestamista}, en representación de ` : ''}${empresa?.nombre_empresa || ''} entrega en este acto al prestatario la suma antes indicada, quedando este obligado a devolverla junto con los intereses pactados, conforme a las condiciones de este contrato.`
  )
  y += 10

  parrafo(
    'SEGUNDA: El prestamista y el prestatario declaran su conformidad con el monto y las condiciones señaladas. El incumplimiento de los pagos pactados podrá dar lugar a las acciones que correspondan conforme a la ley.'
  )
  y += 10

  parrafo(
    'Y en prueba de conformidad, ambas partes firman el presente contrato por duplicado, en el lugar y fecha indicados.'
  )

  y += 60
  const mitad = anchoUtil / 2
  doc.setDrawColor('#94A3B8')
  doc.line(margen, y, margen + mitad - 20, y)
  doc.line(margen + mitad + 20, y, margen + anchoUtil, y)
  y += 14
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor('#64748B')
  doc.text('Prestamista firma', margen + (mitad - 20) / 2, y, { align: 'center' })
  doc.text('Prestatario firma', margen + mitad + 20 + (mitad - 20) / 2, y, { align: 'center' })

  return doc
}

function nombreArchivoContrato(cliente) {
  const nombre = (cliente?.nombre_completo || 'cliente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // quita tildes/diéresis manteniendo la letra base (é -> e, ñ -> n)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `contrato-${nombre || 'cliente'}.pdf`
}

// Genera el PDF y, si el navegador lo soporta (Chrome en Android), abre
// directo el panel nativo de "Compartir" con el PDF adjunto — desde ahí el
// cobrador elige WhatsApp y se lo manda a la oficina. Si el navegador no
// soporta compartir archivos (ej. algunos navegadores de escritorio o
// versiones viejas de iOS), en vez de eso descarga el PDF para compartirlo
// manualmente.
export async function exportarYCompartirContratoPDF({ empresa, cliente, prestamo, nombrePrestamista }) {
  const doc = generarContratoPDF({ empresa, cliente, prestamo, nombrePrestamista })
  const nombreArchivo = nombreArchivoContrato(cliente)
  const blob = doc.output('blob')

  if (navigator.share && navigator.canShare) {
    const archivo = new File([blob], nombreArchivo, { type: 'application/pdf' })
    if (navigator.canShare({ files: [archivo] })) {
      await navigator.share({
        files: [archivo],
        title: 'Contrato de préstamo',
        text: `Contrato de préstamo — ${cliente?.nombre_completo || ''}`,
      })
      return { compartido: true }
    }
  }

  doc.save(nombreArchivo)
  return { compartido: false }
}
