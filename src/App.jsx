import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import RutaProtegida from './components/RutaProtegida'
import RutaSuperAdmin from './components/RutaSuperAdmin'
import Login from './pages/Login'
import PanelSuperAdmin from './pages/PanelSuperAdmin'
import EscanearQR from './pages/EscanearQR'
import AccesoQR from './pages/AccesoQR'
import MiEmpresa from './pages/MiEmpresa'
import Cobradores from './pages/Cobradores'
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
                <Dashboard />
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
              <RutaProtegida>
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
                rolesPermitidos={['administrador', 'supervisor', 'cobrador']}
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
              <RutaProtegida rolesPermitidos={['administrador', 'supervisor']}>
                <TiposPrestamo />
              </RutaProtegida>
            }
          />
          <Route
            path="/prestamos/nuevo"
            element={
              <RutaProtegida
                rolesPermitidos={['administrador', 'supervisor', 'cobrador']}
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
                rolesPermitidos={['administrador', 'supervisor', 'cobrador']}
                validar={(perfil) => perfil.rol !== 'cobrador' || perfil.acceso_prestamos}
              >
                <PrestamoDetalle />
              </RutaProtegida>
            }
          />
          <Route
            path="/cobros"
            element={
              <RutaProtegida>
                <Cobros />
              </RutaProtegida>
            }
          />
          <Route
            path="/cobros/:id"
            element={
              <RutaProtegida>
                <CobroForm />
              </RutaProtegida>
            }
          />
          <Route
            path="/ultimo-cobro"
            element={
              <RutaProtegida>
                <UltimoCobro />
              </RutaProtegida>
            }
          />
          <Route
            path="/clientes-primer-pago"
            element={
              <RutaProtegida>
                <ClientesPrimerPago />
              </RutaProtegida>
            }
          />
          <Route
            path="/cuadre"
            element={
              <RutaProtegida>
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
            path="/empresa/cobradores"
            element={
              <RutaProtegida rolesPermitidos={['administrador']}>
                <Cobradores />
              </RutaProtegida>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
