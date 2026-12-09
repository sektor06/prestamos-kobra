import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { AuthProvider } from './context/AuthContext'
import RutaProtegida from './components/RutaProtegida'
import RutaSuperAdmin from './components/RutaSuperAdmin'
import Login from './pages/Login'
import PanelSuperAdmin from './pages/PanelSuperAdmin'
import EscanearQR from './pages/EscanearQR'
import AccesoQR from './pages/AccesoQR'
import MiEmpresa from './pages/MiEmpresa'
import Equipo from './pages/Equipo'
import Dashboard from './pages/Dashboard'
import Clientes from './pages/Clientes'
import ClienteForm from './pages/ClienteForm'
import Prestamos from './pages/Prestamos'
import TiposPrestamo from './pages/TiposPrestamo'
import Calculadora from './pages/Calculadora'
import PrestamoForm from './pages/PrestamoForm'
import PrestamoDetalle from './pages/PrestamoDetalle'
import Cobros from './pages/Cobros'
import CobroForm from './pages/CobroForm'
import UltimoCobro from './pages/UltimoCobro'
import ClientesPrimerPago from './pages/ClientesPrimerPago'
import Cuadre from './pages/Cuadre'
import Configurar from './pages/Configurar'

// Cada tipo de usuario aterriza donde le corresponde: el prestamista no tiene resumen
// financiero, va directo a sus préstamos.
function Inicio() {
  const { perfil } = useAuth()
  if (perfil?.rol === 'prestamista') return <Navigate to="/prestamos" replace />
  return <Dashboard />
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Navigate to="/login" replace />} />
          <Route path="/onboarding" element={<Navigate to="/login" replace />} />
          <Route path="/escanear" element={<EscanearQR />} />
          <Route path="/acceso" element={<AccesoQR />} />
          <Route
            path="/admin"
            element={
              <RutaSuperAdmin>
                <PanelSuperAdmin />
              </RutaSuperAdmin>
            }
          />
          <Route
            path="/"
            element={
              <RutaProtegida>
                <Inicio />
              </RutaProtegida>
            }
          />
          <Route
            path="/clientes"
            element={
              <RutaProtegida>
                <Clientes />
              </RutaProtegida>
            }
          />
          <Route
            path="/clientes/nuevo"
            element={
              <RutaProtegida rolesPermitidos={['administrador', 'prestamista', 'cobrador']}>
                <ClienteForm />
              </RutaProtegida>
            }
          />
          <Route
            path="/clientes/:id/editar"
            element={
              <RutaProtegida>
                <ClienteForm />
              </RutaProtegida>
            }
          />
          <Route
            path="/prestamos"
            element={
              <RutaProtegida
                rolesPermitidos={['administrador', 'supervisor', 'prestamista', 'cobrador']}
                validar={(perfil) => perfil.rol !== 'cobrador' || perfil.acceso_prestamos}
              >
                <Prestamos />
              </RutaProtegida>
            }
          />
          <Route
            path="/calculadora"
            element={
              <RutaProtegida>
                <Calculadora />
              </RutaProtegida>
            }
          />
          <Route
            path="/prestamos/tipos"
            element={
              <RutaProtegida rolesPermitidos={['administrador']}>
                <TiposPrestamo />
              </RutaProtegida>
            }
          />
          <Route
            path="/prestamos/nuevo"
            element={
              <RutaProtegida
                rolesPermitidos={['administrador', 'prestamista', 'cobrador']}
                validar={(perfil) => perfil.rol !== 'cobrador' || perfil.acceso_prestamos}
              >
                <PrestamoForm />
              </RutaProtegida>
            }
          />
          <Route
            path="/prestamos/:id"
            element={
              <RutaProtegida
                rolesPermitidos={['administrador', 'supervisor', 'prestamista', 'cobrador']}
                validar={(perfil) => perfil.rol !== 'cobrador' || perfil.acceso_prestamos}
              >
                <PrestamoDetalle />
              </RutaProtegida>
            }
          />
          <Route
            path="/cobros"
            element={
              <RutaProtegida rolesPermitidos={['administrador', 'supervisor', 'cobrador']}>
                <Cobros />
              </RutaProtegida>
            }
          />
          <Route
            path="/cobros/:id"
            element={
              <RutaProtegida rolesPermitidos={['administrador', 'cobrador']}>
                <CobroForm />
              </RutaProtegida>
            }
          />
          <Route
            path="/ultimo-cobro"
            element={
              <RutaProtegida rolesPermitidos={['administrador', 'supervisor', 'cobrador']}>
                <UltimoCobro />
              </RutaProtegida>
            }
          />
          <Route
            path="/clientes-primer-pago"
            element={
              <RutaProtegida rolesPermitidos={['administrador', 'supervisor', 'cobrador']}>
                <ClientesPrimerPago />
              </RutaProtegida>
            }
          />
          <Route
            path="/cuadre"
            element={
              <RutaProtegida rolesPermitidos={['administrador', 'supervisor', 'cobrador']}>
                <Cuadre />
              </RutaProtegida>
            }
          />
          <Route
            path="/configurar"
            element={
              <RutaProtegida>
                <Configurar />
              </RutaProtegida>
            }
          />
          <Route
            path="/empresa"
            element={
              <RutaProtegida rolesPermitidos={['administrador']}>
                <MiEmpresa />
              </RutaProtegida>
            }
          />
          <Route
            path="/empresa/equipo"
            element={
              <RutaProtegida rolesPermitidos={['administrador']}>
                <Equipo />
              </RutaProtegida>
            }
          />
          <Route path="/empresa/cobradores" element={<Navigate to="/empresa/equipo" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
