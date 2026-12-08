import { supabase } from './supabaseClient'

// Las cuentas (empresas, cobradores, supervisores) se crean y se les cambia la
// clave desde la función segura `gestionar-cuentas` del servidor. El navegador
// nunca crea cuentas por su cuenta: así no hace falta dejar abierto el registro
// público ni guardar claves en ninguna tabla.
export async function gestionarCuentas(accion, datos = {}) {
  const { data, error } = await supabase.functions.invoke('gestionar-cuentas', {
    body: { accion, ...datos },
  })

  if (error) {
    // Cuando la función responde con un error HTTP, el detalle viene en el contexto.
    let mensaje = error.message
    try {
      const cuerpo = await error.context?.json?.()
      if (cuerpo?.error) mensaje = cuerpo.error
    } catch {
      // se queda con el mensaje genérico
    }
    throw new Error(mensaje || 'No se pudo completar la operación.')
  }
  if (data?.error) throw new Error(data.error)
  return data
}
