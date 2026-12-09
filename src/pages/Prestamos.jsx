import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { puedeCrearPrestamos, puedeGestionarTipos } from '../lib/permisos'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatoMoneda } from '../lib/formato'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

export default function Prestamos() {
  const navigate = useNavigate()
  const { perfil } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [prestamos, setPrestamos] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    cargarPrestamos()
  }, [])

  async function cargarPrestamos() {
    setCargando(true)
    const { data, error } = await supabase
      .from('prestamos')
      .select('*, clientes(nombre_completo, cedula)')
      .order('created_at', { ascending: false })

    if (error) {
      setError('No se pudieron cargar los préstamos.')
    } else {
      setPrestamos(data)
    }
    setCargando(false)
  }

  const filtrados = prestamos.filter((p) => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return true
    return (
      p.clientes?.nombre_completo?.toLowerCase().includes(texto) ||
      p.clientes?.cedula?.toLowerCase().includes(texto)
    )
  })

  const estadoVacio = (
    <div className="estado-vacio">
      <div className="estado-vacio-icono">{ICONOS.prestamos}</div>
      <p className="estado-vacio-titulo">{busqueda ? 'Sin resultados' : 'Todavía no hay préstamos'}</p>
      <p className="estado-vacio-texto">
        {busqueda ? 'Prueba con otro nombre o cédula.' : 'Registra el primer préstamo para empezar a darle seguimiento.'}
      </p>
    </div>
  )

  if (esCobrador) {
    return (
      <div className="pantalla-prestamos">
        <header>
          <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
          <h1>Préstamos</h1>
          <Link to="/prestamos/nuevo" className="boton-primario">+ Nuevo</Link>
        </header>

        <div className="campo-busqueda-envoltorio">
          <span className="campo-busqueda-icono">{ICONOS.buscar}</span>
          <input
            className="campo-busqueda"
            type="text"
            placeholder="Buscar cliente o cédula..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        {error && <p className="error">{error}</p>}

        <div className="lista-cobros">
          {cargando &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton-bloque skeleton-tarjeta-cobro" />
            ))}

          {!cargando && filtrados.length === 0 && estadoVacio}

          {!cargando &&
            filtrados.map((p) => (
              <Link to={`/prestamos/${p.id}`} key={p.id} className="tarjeta-cobro">
                <div className="info-cobro">
                  <strong>{p.clientes?.nombre_completo || 'Cliente eliminado'}</strong>
                  <span>Prestado: {formatoMoneda(p.monto_prestado)}</span>
                  <span>Saldo: {formatoMoneda(p.saldo_pendiente)}</span>
                </div>
                <span className={`estado-badge estado-prestamo-${p.estado}`}>{p.estado}</span>
              </Link>
            ))}
        </div>
      </div>
    )
  }

  return (
    <PanelLayout titulo="Préstamos">
      <div className="pantalla-prestamos">
        <header>
          <p className="panel-subtitulo">{prestamos.length} préstamo{prestamos.length === 1 ? '' : 's'} registrado{prestamos.length === 1 ? '' : 's'}</p>
          {puedeGestionarTipos(perfil) && (
            <Link to="/prestamos/tipos" className="boton-secundario boton-con-icono">
              <span className="boton-icono-inline">{ICONOS.empresa}</span>
              Tipos de préstamo
            </Link>
          )}
          {puedeCrearPrestamos(perfil) && (
            <Link to="/prestamos/nuevo" className="boton-primario boton-con-icono">
              <span className="boton-icono-inline">{ICONOS.agregar}</span>
              Nuevo préstamo
            </Link>
          )}
        </header>

        {error && <p className="error">{error}</p>}

        {cargando && <div className="skeleton-bloque skeleton-tabla" />}

        {!cargando && prestamos.length === 0 && estadoVacio}

        {!cargando && prestamos.length > 0 && (
          <div className="tabla-datos-envoltorio">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Prestado</th>
                  <th>Saldo</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {prestamos.map((p) => (
                  <tr key={p.id} onClick={() => navigate(`/prestamos/${p.id}`)}>
                    <td>
                      <Link to={`/prestamos/${p.id}`} className="tabla-enlace-fila">
                        {p.clientes?.nombre_completo || 'Cliente eliminado'}
                      </Link>
                    </td>
                    <td className="celda-monto">{formatoMoneda(p.monto_prestado)}</td>
                    <td className="celda-monto">{formatoMoneda(p.saldo_pendiente)}</td>
                    <td>
                      <span className={`estado-badge estado-prestamo-${p.estado}`}>{p.estado}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PanelLayout>
  )
}
