import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { puedeCobrar } from '../lib/permisos'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatoMoneda } from '../lib/formato'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

export default function Cobros() {
  const navigate = useNavigate()
  const { perfil } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [prestamos, setPrestamos] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    cargarPrestamosActivos()
  }, [])

  async function cargarPrestamosActivos() {
    setCargando(true)
    const { data, error } = await supabase
      .from('prestamos')
      .select('*, clientes(nombre_completo, cedula, telefono)')
      .in('estado', ['activo', 'atrasado'])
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

  const buscador = (
    <div className="campo-busqueda-envoltorio">
      <span className="campo-busqueda-icono">{ICONOS.buscar}</span>
      <input
        className="campo-busqueda"
        type="text"
        placeholder="Buscar cliente..."
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />
    </div>
  )

  const estadoVacio = (
    <div className="estado-vacio">
      <div className="estado-vacio-icono">{ICONOS.cobros}</div>
      <p className="estado-vacio-titulo">{busqueda ? 'Sin resultados' : 'No hay cobros pendientes'}</p>
      <p className="estado-vacio-texto">
        {busqueda ? 'Prueba con otro nombre o cédula.' : 'Cuando tengas préstamos activos, aparecerán aquí.'}
      </p>
    </div>
  )

  if (esCobrador) {
    return (
      <div className="pantalla-cobros">
        <header>
          <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
          <h1>Cobros</h1>
        </header>

        {buscador}

        {error && <p className="error">{error}</p>}

        <div className="lista-cobros">
          {cargando &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton-bloque skeleton-tarjeta-cobro" />
            ))}

          {!cargando && filtrados.length === 0 && estadoVacio}

          {!cargando &&
            filtrados.map((p) => (
              <Link to={`/cobros/${p.id}`} key={p.id} className="tarjeta-cobro">
                <div className="info-cobro">
                  <strong>{p.clientes?.nombre_completo || 'Cliente eliminado'}</strong>
                  <span>Cuota diaria: {formatoMoneda(p.pago_diario)}</span>
                  <span>Saldo: {formatoMoneda(p.saldo_pendiente)}</span>
                </div>
                <span className="boton-primario boton-cobrar boton-con-icono">
                  Cobrar
                  <span className="boton-icono-inline">{ICONOS.flecha}</span>
                </span>
              </Link>
            ))}
        </div>
      </div>
    )
  }

  return (
    <PanelLayout titulo="Cobros">
      <div className="pantalla-cobros">
        <header>
          <p className="panel-subtitulo">{prestamos.length} préstamo{prestamos.length === 1 ? '' : 's'} en cobro activo</p>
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
                  <th>Cliente</th>
                  <th>Cuota diaria</th>
                  <th>Saldo</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((p) => (
                  <tr key={p.id} onClick={() => puedeCobrar(perfil) && navigate(`/cobros/${p.id}`)}>
                    <td>
                      {puedeCobrar(perfil) ? (
                        <Link to={`/cobros/${p.id}`} className="tabla-enlace-fila">
                          {p.clientes?.nombre_completo || 'Cliente eliminado'}
                        </Link>
                      ) : (
                        <span>{p.clientes?.nombre_completo || 'Cliente eliminado'}</span>
                      )}
                    </td>
                    <td className="celda-monto">{formatoMoneda(p.pago_diario)}</td>
                    <td className="celda-monto">{formatoMoneda(p.saldo_pendiente)}</td>
                    <td className="celda-accion">
                      {puedeCobrar(perfil) && (
                        <Link to={`/cobros/${p.id}`} className="boton-primario boton-cobrar boton-con-icono" onClick={(e) => e.stopPropagation()}>
                          Cobrar
                          <span className="boton-icono-inline">{ICONOS.flecha}</span>
                        </Link>
                      )}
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
