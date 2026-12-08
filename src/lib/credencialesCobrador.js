// Codifica/decodifica el contenido del QR de acceso (correo + clave). La clave NO se
// guarda en ninguna tabla: solo viaja dentro del QR que se muestra una vez.

export function codificarTokenAcceso({ correo, clave }) {
  const json = JSON.stringify({ correo, clave })
  return btoa(unescape(encodeURIComponent(json)))
}

export function decodificarTokenAcceso(token) {
  const json = decodeURIComponent(escape(atob(token)))
  return JSON.parse(json)
}
