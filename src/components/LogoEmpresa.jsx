import Logo from './Logo'

// Muestra el logo propio de la empresa (subido en "Mi empresa") en vez del
// wordmark de Kobra, en las pantallas donde el usuario ya está identificado
// con una empresa (sidebar del panel, encabezado móvil del cobrador). Antes
// de iniciar sesión, o si la empresa todavía no subió su logo, se ve el de
// Kobra normal — no hay nada que romper ahí.
export default function LogoEmpresa({ empresa, tamano = 'normal', variante = 'oscuro' }) {
  if (!empresa?.logo_url) {
    return <Logo tamano={tamano} variante={variante} />
  }

  return (
    <span className={`wordmark wordmark-${tamano} wordmark-${variante}`}>
      <img src={empresa.logo_url} alt={empresa.nombre_empresa || 'Logo'} className="wordmark-icono logo-empresa-imagen" />
      <span className="wordmark-texto">
        <span className="wordmark-linea">
          <span className="wordmark-kobra">{empresa.nombre_empresa}</span>
        </span>
      </span>
    </span>
  )
}
