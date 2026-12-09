// Qué puede hacer cada tipo de usuario. La base de datos es la que de verdad lo impone
// (reglas RLS); esto solo decide qué botones y menús se muestran.

export const TIPOS_USUARIO = {
  administrador: 'Administrador',
  supervisor: 'Supervisor',
  prestamista: 'Prestamista',
  cobrador: 'Cobrador',
}

export const DESCRIPCION_TIPO = {
  prestamista: 'Crea y consulta clientes y préstamos. No cobra.',
  cobrador: 'Cobra en la calle y hace su cuadre. Solo ve sus clientes.',
  supervisor: 'Solo mira: resumen, préstamos, cobros y cuadre. No crea ni cambia nada.',
}

export function etiquetaTipo(rol) {
  return TIPOS_USUARIO[rol] || rol
}

export function puedeCrearClientes(perfil) {
  return ['administrador', 'prestamista', 'cobrador'].includes(perfil?.rol)
}

export function puedeCrearPrestamos(perfil) {
  return (
    ['administrador', 'prestamista'].includes(perfil?.rol) ||
    (perfil?.rol === 'cobrador' && Boolean(perfil?.acceso_prestamos))
  )
}

export function puedeCobrar(perfil) {
  return ['administrador', 'cobrador'].includes(perfil?.rol)
}

export function puedeGestionarTipos(perfil) {
  return perfil?.rol === 'administrador'
}
