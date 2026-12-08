// Aplica (o quita) los colores de marca de una empresa sobre las variables
// CSS globales de :root (definidas en index.css). Así, sin duplicar ni un
// solo estilo, todo el panel — botones, sidebar, títulos — toma el color de
// esa empresa en vez del verde/azul por defecto de Kobra.
//
// Se llama automáticamente desde AuthContext cada vez que cambia la empresa
// de la sesión (login, logout, cambio de cuenta).

function hexARgb(hex) {
  const limpio = String(hex || '').replace('#', '').trim()
  const expandido = limpio.length === 3 ? limpio.split('').map((c) => c + c).join('') : limpio
  const entero = parseInt(expandido, 16)
  if (Number.isNaN(entero) || expandido.length !== 6) return null
  return { r: (entero >> 16) & 255, g: (entero >> 8) & 255, b: entero & 255 }
}

function oscurecer(hex, cantidad = 0.18) {
  const rgb = hexARgb(hex)
  if (!rgb) return hex
  const ajustar = (v) => Math.max(0, Math.round(v * (1 - cantidad)))
  return `rgb(${ajustar(rgb.r)}, ${ajustar(rgb.g)}, ${ajustar(rgb.b)})`
}

export function aplicarTemaEmpresa(empresa) {
  if (typeof document === 'undefined') return // por si algo llama esto fuera del navegador
  const raiz = document.documentElement.style

  if (!empresa?.color_primario) {
    // Sin color propio: se quita cualquier override y vuelve al verde/azul
    // por defecto de Kobra (los valores originales de index.css).
    raiz.removeProperty('--verde')
    raiz.removeProperty('--verde-oscuro')
    raiz.removeProperty('--sombra-verde')
  } else {
    raiz.setProperty('--verde', empresa.color_primario)
    raiz.setProperty('--verde-oscuro', oscurecer(empresa.color_primario))
    const rgb = hexARgb(empresa.color_primario)
    if (rgb) {
      raiz.setProperty(
        '--sombra-verde',
        `0 10px 24px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.22), 0 2px 6px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`
      )
    }
  }

  if (!empresa?.color_secundario) {
    raiz.removeProperty('--azul-oscuro')
  } else {
    raiz.setProperty('--azul-oscuro', empresa.color_secundario)
  }
}
