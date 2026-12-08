// Generador de comandos ESC/POS para recibos térmicos.
// Es texto plano (sin acentos, para máxima compatibilidad entre marcas de
// impresora) — la mayoría de impresoras térmicas económicas no manejan bien
// los caracteres con tilde/ñ si no se configura la página de códigos exacta
// del fabricante, así que preferimos quitarlos antes que arriesgar texto corrupto.

const ESC = 0x1b
const GS = 0x1d

const COMANDOS = {
  INICIALIZAR: [ESC, 0x40],
  ALINEAR_IZQUIERDA: [ESC, 0x61, 0x00],
  ALINEAR_CENTRO: [ESC, 0x61, 0x01],
  NEGRITA_ON: [ESC, 0x45, 0x01],
  NEGRITA_OFF: [ESC, 0x45, 0x00],
  DOBLE_ALTO_ON: [GS, 0x21, 0x11],
  DOBLE_ALTO_OFF: [GS, 0x21, 0x00],
  CORTE_PAPEL: [GS, 0x56, 0x00],
}

function quitarAcentos(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x00-\x7F]/g, '?')
}

const ANCHO_TICKET = 32

function separador(caracter = '-') {
  return caracter.repeat(ANCHO_TICKET)
}

class ConstructorRecibo {
  constructor() {
    this.bytes = []
  }

  comando(codigos) {
    this.bytes.push(...codigos)
    return this
  }

  linea(texto = '') {
    const limpio = quitarAcentos(texto)
    for (let i = 0; i < limpio.length; i++) this.bytes.push(limpio.charCodeAt(i))
    this.bytes.push(0x0a)
    return this
  }

  salto(cantidad = 1) {
    for (let i = 0; i < cantidad; i++) this.bytes.push(0x0a)
    return this
  }

  obtenerBytes() {
    return new Uint8Array(this.bytes)
  }
}

export function construirReciboESCPOS(datos) {
  const r = new ConstructorRecibo()

  r.comando(COMANDOS.INICIALIZAR)
  r.comando(COMANDOS.ALINEAR_CENTRO)
  r.comando(COMANDOS.NEGRITA_ON)
  r.comando(COMANDOS.DOBLE_ALTO_ON)
  r.linea(datos.nombreEmpresa || 'Kobra')
  r.comando(COMANDOS.DOBLE_ALTO_OFF)
  r.comando(COMANDOS.NEGRITA_OFF)
  if (datos.direccionEmpresa) r.linea(datos.direccionEmpresa)
  if (datos.telefonoEmpresa) r.linea(`Tel: ${datos.telefonoEmpresa}`)
  r.linea('Recibo de pago')
  r.linea(separador('='))

  r.comando(COMANDOS.ALINEAR_IZQUIERDA)
  r.linea(`Fecha: ${datos.fecha || ''}   Hora: ${datos.hora || ''}`)
  r.linea(`Cobrador: ${datos.usuario || ''}`)
  r.linea(`Cliente: ${datos.nombreCliente || ''}`)
  r.linea(separador())

  r.linea(`Prestamo: ${datos.numeroPrestamo || ''}`)
  r.linea(`Monto: ${datos.montoPrestado || ''}`)
  r.linea(`Fecha inicio: ${datos.fechaInicio || ''}`)
  r.linea(`Fecha fin: ${datos.fechaFinal || ''}`)
  r.linea(`Cant. cuotas: ${datos.cantidadCuotas ?? ''}`)
  r.linea(`Monto cuota: ${datos.montoCuota || ''}`)
  r.linea(separador())

  r.comando(COMANDOS.ALINEAR_CENTRO)
  r.comando(COMANDOS.NEGRITA_ON)
  r.linea('PAGADO')
  r.comando(COMANDOS.DOBLE_ALTO_ON)
  r.linea(datos.montoPagado || '')
  r.comando(COMANDOS.DOBLE_ALTO_OFF)
  r.comando(COMANDOS.NEGRITA_OFF)
  r.comando(COMANDOS.ALINEAR_IZQUIERDA)
  r.linea(separador())

  r.linea(`Saldo pendiente: ${datos.saldoPendiente || ''}`)
  if (datos.numeroCuotaAbono) {
    r.linea(`Abono a cuota: ${datos.numeroCuotaAbono} de ${datos.montoCuotaAbono || ''}`)
  }
  r.linea(`Cuotas saldadas: ${datos.cuotasSaldadas ?? ''}`)
  r.linea(`Cuotas pendientes: ${datos.cuotasPendientes ?? ''}`)
  r.linea(`Cuotas atrasadas: ${datos.cuotasAtrasadas ?? ''}`)
  r.linea(separador())

  if (datos.proximaCuotaNumero) {
    r.comando(COMANDOS.ALINEAR_CENTRO)
    r.linea('Fecha de proxima cuota')
    r.linea(`Cuota: ${datos.proximaCuotaNumero}  Fecha: ${datos.proximaCuotaFecha || ''}`)
    r.comando(COMANDOS.ALINEAR_IZQUIERDA)
    r.linea(separador())
  }

  r.linea(`Recibo #: ${datos.numeroRecibo ?? ''}`)
  r.linea(separador('='))

  r.comando(COMANDOS.ALINEAR_CENTRO)
  r.linea('No somos responsables de pago sin recibo')
  r.linea('Gracias por su pago')
  r.salto(1)
  r.linea(`Impresion #${datos.numeroImpresion ?? 1}`)
  r.linea(datos.marcaTiempo || '')
  r.salto(3)
  r.comando(COMANDOS.CORTE_PAPEL)

  return r.obtenerBytes()
}

// Ticket de cierre de caja del día: resumen para que el cobrador (o el
// administrador) tenga un papel físico con el que cuadrar, además de lo que
// ya se ve en pantalla en "Cuadre".
export function construirCierreESCPOS(datos) {
  const r = new ConstructorRecibo()

  r.comando(COMANDOS.INICIALIZAR)
  r.comando(COMANDOS.ALINEAR_CENTRO)
  r.comando(COMANDOS.NEGRITA_ON)
  r.comando(COMANDOS.DOBLE_ALTO_ON)
  r.linea(datos.nombreEmpresa || 'Kobra')
  r.comando(COMANDOS.DOBLE_ALTO_OFF)
  r.comando(COMANDOS.NEGRITA_OFF)
  r.linea('Cierre de caja')
  r.linea(separador('='))

  r.comando(COMANDOS.ALINEAR_IZQUIERDA)
  r.linea(`Cobrador: ${datos.cobrador || ''}`)
  r.linea(`Fecha: ${datos.fecha || ''}   Hora: ${datos.hora || ''}`)
  r.linea(separador())

  r.comando(COMANDOS.ALINEAR_CENTRO)
  r.comando(COMANDOS.NEGRITA_ON)
  r.linea('TOTAL COBRADO')
  r.comando(COMANDOS.DOBLE_ALTO_ON)
  r.linea(datos.totalCobrado || '')
  r.comando(COMANDOS.DOBLE_ALTO_OFF)
  r.comando(COMANDOS.NEGRITA_OFF)
  r.comando(COMANDOS.ALINEAR_IZQUIERDA)
  r.linea(separador())

  r.linea(`Cobros hechos: ${datos.cantidadCobros ?? ''}`)
  if (datos.totalEsperado) {
    r.linea(`Esperado: ${datos.totalEsperado}`)
  }
  for (const linea of datos.desglose || []) {
    r.linea(linea)
  }
  r.linea(separador())

  for (const fila of datos.filasCobros || []) {
    r.linea(fila)
  }
  r.linea(separador('='))

  r.comando(COMANDOS.ALINEAR_CENTRO)
  r.linea('Cierre confirmado')
  r.salto(3)
  r.comando(COMANDOS.CORTE_PAPEL)

  return r.obtenerBytes()
}

export { quitarAcentos }
