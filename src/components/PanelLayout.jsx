import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LogoEmpresa from './LogoEmpresa'
import { ICONOS } from './iconos'
import { etiquetaTipo } from '../lib/permisos'

const ITEMS_NAV = [
  { to: '/', label: 'Dashboard', icono: 'dashboard', roles: ['administrador', 'supervisor'] },
  { to: '/clientes', label: 'Clientes', icono: 'clientes', roles: ['administrador', 'supervisor', 'prestamista'] },
  { to: '/prestamos', label: 'Préstamos', icono: 'prestamos', roles: ['administrador', 'supervisor', 'prestamista'] },
  { to: '/prestamos/tipos', label: 'Tipos de préstamo', icono: 'prestamos', roles: ['administrador'] },
  { to: '/calculadora', label: 'Calculadora', icono: 'capital', roles: ['administrador', 'supervisor', 'prestamista'] },
  { to: '/cobros', label: 'Cobros', icono: 'cobros', roles: ['administrador', 'supervisor'] },
  { to: '/cuadre', label: 'Cuadre', icono: 'capital', roles: ['administrador', 'supervisor'] },
  { to: '/clientes-primer-pago', label: 'Primer pago', icono: 'celebracion', roles: ['administrador', 'supervisor'] },
  { to: '/empresa/equipo', label: 'Mi equipo', icono: 'cobradores', roles: ['administrador'] },
  { to: '/empresa', label: 'Mi empresa', icono: 'empresa', roles: ['administrador'] },
]

function estaActivo(pathname, to) {
  if (to === '/') return pathname === '/'
  if (to === '/empresa') return pathname === '/empresa'
  return pathname.startsWith(to)
}

function iniciales(nombre) {
  if (!nombre) return '?'
  const partes = nombre.trim().split(/\s+/)
  return ((partes[0]?.[0] || '') + (partes[1]?.[0] || '')).toUpperCase()
}

export default function PanelLayout({ children, titulo }) {
  const { perfil, empresa, cerrarSesion } = useAuth()
  const { pathname } = useLocation()
  const [menuAbierto, setMenuAbierto] = useState(false)

  const items = ITEMS_NAV.filter((item) => item.roles.includes(perfil?.rol))

  return (
    <div className="panel-shell">
      {menuAbierto && <div className="panel-overlay" onClick={() => setMenuAbierto(false)} />}

      <aside className={`panel-sidebar ${menuAbierto ? 'panel-sidebar-abierta' : ''}`}>
        <div className="panel-sidebar-logo">
          <LogoEmpresa empresa={empresa} variante="oscuro" />
        </div>

        <nav className="panel-nav">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`panel-nav-link ${estaActivo(pathname, item.to) ? 'panel-nav-link-activo' : ''}`}
              onClick={() => setMenuAbierto(false)}
            >
              <span className="panel-nav-icono">{ICONOS[item.icono]}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="panel-sidebar-footer">
          <button className="panel-boton-salir" onClick={cerrarSesion}>
            <span className="panel-nav-icono">{ICONOS.salir}</span>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="panel-main">
        <header className="panel-topbar">
          <button
            className="panel-hamburguesa"
            onClick={() => setMenuAbierto(true)}
            aria-label="Abrir menú"
          >
            {ICONOS.menu}
          </button>

          {titulo && <h1 className="panel-titulo-pagina">{titulo}</h1>}

          <div className="panel-usuario">
            <div className="panel-usuario-info">
              <strong>{perfil?.nombre_completo}</strong>
              <span>{empresa?.nombre_empresa} · {etiquetaTipo(perfil?.rol)}</span>
            </div>
            <div className="avatar-circulo">{iniciales(perfil?.nombre_completo)}</div>
          </div>
        </header>

        <div className="panel-contenido">{children}</div>
      </div>
    </div>
  )
}
