import { Link, useNavigate } from 'react-router-dom'
import EscanerQR from '../components/EscanerQR'
import Logo from '../components/Logo'

export default function EscanearQR() {
  const navigate = useNavigate()

  function manejarDeteccion(textoEscaneado) {
    try {
      const url = new URL(textoEscaneado)

      // QR de acceso directo (creado por el administrador): entra sin registro.
      const token = url.searchParams.get('t')
      if (url.pathname.startsWith('/acceso') && token) {
        navigate(`/acceso?t=${token}`)
        return
      }
    } catch {
      // no era una URL, seguimos abajo
    }

    // QR no reconocido: se ignora (solo valen los códigos de acceso de Kobra)
  }

  return (
    <div className="pantalla-login">
      <h1><Logo tamano="grande" conLema /></h1>
      <EscanerQR onDetectar={manejarDeteccion} />
      <Link to="/login" className="enlace-otro-monto texto-centrado">
        &larr; Volver
      </Link>
    </div>
  )
}
