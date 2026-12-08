import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RutaSuperAdmin({ children }) {
  const { session, perfil, cargando } = useAuth()

  if (cargando) {
    return (
      <div className="pantalla-cargando">
        <div className="girador" />
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  if (!perfil?.es_super_admin) return <Navigate to="/" replace />

  return children
}
