// Conexión a impresoras térmicas Bluetooth (BLE) desde el navegador con Web
// Bluetooth. Solo funciona en Chrome/Edge sobre Android o escritorio — no
// funciona en Safari/iPhone (Apple no soporta Web Bluetooth). Para esos
// casos hace falta la app puente (bridge) que quedó anotada en el roadmap.
//
// Distintas marcas de impresora (Rongta, Goojprt, HPRT, etc.) usan distintos
// UUID de servicio/característica BLE. Aquí se prueban los patrones más
// comunes en impresoras térmicas genéricas — si tu impresora no aparece o no
// conecta, hay que revisar la ficha técnica del fabricante y agregar su UUID
// a esta lista.

const SERVICIOS_CONOCIDOS = [
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // UART transparente ISSC/Microchip, muy común en genéricas
  '000018f0-0000-1000-8000-00805f9b34fb', // patrón alterno visto en varias impresoras térmicas BLE
]

let caracteristicaEscritura = null
let nombreDispositivo = null

export function navegadorSoportaBluetooth() {
  return Boolean(navigator.bluetooth)
}

export async function conectarImpresora() {
  if (!navegadorSoportaBluetooth()) {
    throw new Error('Este navegador no soporta Bluetooth. Usa Chrome en un teléfono Android.')
  }

  const dispositivo = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: SERVICIOS_CONOCIDOS,
  })

  const servidor = await dispositivo.gatt.connect()

  for (const uuidServicio of SERVICIOS_CONOCIDOS) {
    try {
      const servicio = await servidor.getPrimaryService(uuidServicio)
      const caracteristicas = await servicio.getCharacteristics()
      const escritura = caracteristicas.find((c) => c.properties.write || c.properties.writeWithoutResponse)

      if (escritura) {
        caracteristicaEscritura = escritura
        nombreDispositivo = dispositivo.name || 'Impresora'
        return nombreDispositivo
      }
    } catch {
      continue // esta impresora no tiene este servicio, se prueba el siguiente
    }
  }

  throw new Error(
    'Se conectó al dispositivo pero no se encontró un canal de impresión conocido. Puede que este modelo use un UUID distinto — contáctanos con la marca y modelo exactos de la impresora.'
  )
}

export async function imprimir(bytesEscPos) {
  if (!caracteristicaEscritura) {
    throw new Error('No hay ninguna impresora conectada todavía.')
  }

  // Muchas impresoras BLE económicas solo aceptan paquetes pequeños por escritura.
  const TAMANO_PAQUETE = 20
  for (let i = 0; i < bytesEscPos.length; i += TAMANO_PAQUETE) {
    const trozo = bytesEscPos.slice(i, i + TAMANO_PAQUETE)
    if (caracteristicaEscritura.properties.writeWithoutResponse) {
      await caracteristicaEscritura.writeValueWithoutResponse(trozo)
    } else {
      await caracteristicaEscritura.writeValue(trozo)
    }
  }
}

export function hayImpresoraConectada() {
  return Boolean(caracteristicaEscritura)
}

export function nombreImpresoraConectada() {
  return nombreDispositivo
}

// Olvida la impresora conectada en esta sesión del navegador (no borra el
// emparejamiento del sistema operativo, solo la referencia que usa Kobra
// para escribirle bytes). La próxima impresión pedirá elegir de nuevo.
export function desconectarImpresora() {
  caracteristicaEscritura = null
  nombreDispositivo = null
}
