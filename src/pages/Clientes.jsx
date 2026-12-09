import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { puedeCrearClientes } from '../lib/permisos'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

export default function Clientes() {
  const navigate = useNavigate()
  const { perfil } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [clientes, setClientes] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    cargarClientes()
  }, [])

  async function cargarClientes() {
    setCargando(true)
    const { data, error } = await supabase
      .from('clientes')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setError('No se pudieron cargar los clientes.')
    } else {
      setClientes(data)
    }
    setCargando(false)
  }

  const filtrados = clientes.filter((c) => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return true
    return (
      c.nombre_completo?.toLowerCase().includes(texto) ||
      c.cedula?.toLowerCase().includes(texto) ||
      c.nombre_negocio?.toLowerCase().includes(texto)
    )
  })

  const buscador = (
    <div className="campo-busqueda-envoltorio">
      <span className="campo-busqueda-icono">{ICONOS.buscar}</span>
      <input
        className="campo-busqueda"
        type="text"
        placeholder="Buscar por nombre, cédula o negocio..."
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
    </div>
  )

  const estadoVacio = (
    <div className="estado-vacio">
      <div className="estado-vacio-icono">{ICONOS.clientes}</div>
      <p className="estado-vacio-titulo">{busqueda ? 'Sin resultados' : 'Todavía no hay clientes'}</p>
      <p className="estado-vacio-texto">
        {busqueda ? 'Prueba con otro nombre, cédula o negocio.' : 'Registra tu primer cliente para empezar.'}
      </p>
    </div>
  )

  if (esCobrador) {
    return (
      <div className="pantalla-clientes">
        <header>
          <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
          <h1>Clientes</h1>
          <Link to="/clientes/nuevo" className="boton-primario">+ Nuevo</Link>
        </header>

        {buscador}

        {error && <p className="error">{error}</p>}

        <div className="lista-clientes">
          {cargando &&
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton-bloque skeleton-tarjeta-cliente" />)}

          {!cargando && filtrados.length === 0 && estadoVacio}

          {!cargando &&
            filtrados.map((c) => (
              <Link to={`/clientes/${c.id}/editar`} key={c.id} className="tarjeta-cliente">
                <div className="foto-cliente">
                  {c.foto_url ? (
                    <img src={c.foto_url} alt={c.nombre_completo} />
                  ) : (
                    <div className="foto-cliente-vacia">{c.nombre_completo?.[0] || '?'}</div>
                  )}
                </div>
                <div className="info-cliente">
                  <strong>{c.nombre_completo}</strong>
                  <span>{c.nombre_negocio || 'Sin negocio registrado'}</span>
                  <span>Cédula: {c.cedula}</span>
                </div>
                <span className={`estado-badge estado-${c.estado}`}>{c.estado}</span>
              </Link>
            ))}
        </div>
      </div>
    )
  }

  return (
    <PanelLayout titulo="Clientes">
      <div className="pantalla-clientes">
        <header>
          <p className="panel-subtitulo">{clientes.length} cliente{clientes.length === 1 ? '' : 's'} registrado{clientes.length === 1 ? '' : 's'}</p>
          {puedeCrearClientes(perfil) && (
            <Link to="/clientes/nuevo" className="boton-primario boton-con-icono">
              <span className="boton-icono-inline">{ICONOS.agregar}</span>
              Nuevo cliente
            </Link>
          )}
        </header>

        {buscador}

        {error && <p className="error">{error}</p>}

        {cargando && <div className="skeleton-bloque skeleton-tabla" />}

        {!cargando && filtrados.length === 0 && estadoVacio}

        {!cargando && filtrados.length > 0 && (
          <div className="tabla-datos-envoltorio">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th></th>
                  <th>Cliente</th>
                  <th>Negocio</th>
                  <th>Cédula</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/clientes/${c.id}/editar`)}>
                    <td>
                      <div className="foto-cliente foto-cliente-tabla">
                        {c.foto_url ? (
                          <img src={c.foto_url} alt={c.nombre_completo} />
                        ) : (
                          <div className="foto-cliente-vacia">{c.nombre_completo?.[0] || '?'}</div>
                        )}
                      </div>
                    </td>
                    <td>
                      <Link to={`/clientes/${c.id}/editar`} className="tabla-enlace-fila">
                        {c.nombre_completo}
                      </Link>
                    </td>
                    <td>{c.nombre_negocio || 'Sin negocio registrado'}</td>
                    <td>{c.cedula}</td>
                    <td>
                      <span className={`estado-badge estado-${c.estado}`}>{c.estado}</span>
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
