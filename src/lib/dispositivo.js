// Recuerda, en ESTE dispositivo/navegador, cómo volver a entrar después de
// cerrar sesión — sin tener que escanear el código QR de nuevo. Esto es
// consistente con el resto del diseño de Kobra: la persona nunca ve ni
// escribe su correo/clave (se generan solos), así que la seguridad depende
// de quién tiene el teléfono en la mano, no de un secreto memorizado. Guardar
// esas credenciales en este dispositivo no cambia ese modelo — solo evita
// tener que pedirle al administrador el QR cada mañana.

const CLAVE_ALMACENAMIENTO = 'kobra_dispositivo'

export function guardarCredencialesDispositivo({ correo, clave, nombre }) {
  try {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify({ correo, clave, nombre }))
  } catch {
    // localStorage puede fallar en modo incógnito o si el almacenamiento está lleno.
    // No es crítico: en el peor caso, la próxima vez pedirá escanear el QR de nuevo.
  }
}

export function obtenerCredencialesDispositivo() {
  try {
    const guardado = localStorage.getItem(CLAVE_ALMACENAMIENTO)
    return guardado ? JSON.parse(guardado) : null
  } catch {
    return null
  }
}

export function olvidarCredencialesDispositivo() {
  try {
    localStorage.removeItem(CLAVE_ALMACENAMIENTO)
  } catch {
    // ignorar
  }
}
