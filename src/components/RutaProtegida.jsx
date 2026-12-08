import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RutaProtegida({ children, rolesPermitidos, validar }) {
  const { session, perfil, cargando } = useAuth()

  if (cargando) {
    return (
      <div className="pantalla-cargando">
        <div className="girador" />
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />

  if (perfil?.es_super_admin && !perfil?.empresa_id) {
    return <Navigate to="/admin" replace />
  }

  if (rolesPermitidos && perfil && !rolesPermitidos.includes(perfil.rol)) {
    return <Navigate to="/" replace />
  }

  if (validar && perfil && !validar(perfil)) {
    return <Navigate to="/" replace />
  }

  return children
}
