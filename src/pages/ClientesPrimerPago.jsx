import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatoMoneda, formatoFecha } from '../lib/formato'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'
import { hoyISO } from '../lib/cierreDia'

// Lista los préstamos activos cuya primera cuota todavía no está pagada del
// todo (numero_cuota = 1, estado distinto de 'pagada'). Son los clientes que
// necesitan ese primer contacto de cobro — el más importante para afianzar
// la relación con un cliente nuevo.
export default function ClientesPrimerPago() {
  const navigate = useNavigate()
  const { perfil } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [filas, setFilas] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    cargarPrimerosPagos()
  }, [])

  async function cargarPrimerosPagos() {
    setCargando(true)
    const { data, error } = await supabase
      .from('cuotas')
      .select('*, prestamos!inner(id, estado, monto_prestado, saldo_pendiente, pago_diario, clientes(nombre_completo, cedula, telefono))')
      .eq('numero_cuota', 1)
      .neq('estado', 'pagada')
      .eq('prestamos.estado', 'activo')
      .order('fecha_vencimiento', { ascending: true })

    if (error) {
      setError('No se pudieron cargar los clientes de primer pago.')
    } else {
      setFilas(data || [])
    }
    setCargando(false)
  }

  const hoy = hoyISO()

  const filtrados = filas.filter((f) => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return true
    return (
      f.prestamos?.clientes?.nombre_completo?.toLowerCase().includes(texto) ||
      f.prestamos?.clientes?.cedula?.toLowerCase().includes(texto)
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
      <div className="estado-vacio-icono">{ICONOS.clientes}</div>
      <p className="estado-vacio-titulo">{busqueda ? 'Sin resultados' : 'No hay clientes en primer pago'}</p>
      <p className="estado-vacio-texto">
        {busqueda ? 'Prueba con otro nombre o cédula.' : 'Cuando un préstamo nuevo espere su primera cuota, aparecerá aquí.'}
      </p>
    </div>
  )

  if (esCobrador) {
    return (
      <div className="pantalla-cobros">
        <header>
          <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
          <h1>Clientes primer pago</h1>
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
            filtrados.map((f) => (
              <Link to={`/cobros/${f.prestamos.id}`} key={f.id} className="tarjeta-cobro">
                <div className="info-cobro">
                  <strong>{f.prestamos?.clientes?.nombre_completo || 'Cliente eliminado'}</strong>
                  <span>Cuota 1: {formatoMoneda(f.monto_cuota)}</span>
                  {f.fecha_vencimiento <= hoy ? (
                    <span className="badge-mora">Vence {formatoFecha(f.fecha_vencimiento)}</span>
                  ) : (
                    <span>Vence: {formatoFecha(f.fecha_vencimiento)}</span>
                  )}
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
    <PanelLayout titulo="Clientes primer pago">
      <div className="pantalla-cobros">
        <header>
          <p className="panel-subtitulo">
            {filas.length} cliente{filas.length === 1 ? '' : 's'} esperando su primera cuota
          </p>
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
                  <th>Cuota 1</th>
                  <th>Vence</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((f) => (
                  <tr key={f.id} onClick={() => navigate(`/cobros/${f.prestamos.id}`)}>
                    <td>
                      <Link to={`/cobros/${f.prestamos.id}`} className="tabla-enlace-fila">
                        {f.prestamos?.clientes?.nombre_completo || 'Cliente eliminado'}
                      </Link>
                    </td>
                    <td className="celda-monto">{formatoMoneda(f.monto_cuota)}</td>
                    <td>
                      {f.fecha_vencimiento <= hoy ? (
                        <span className="badge-mora">{formatoFecha(f.fecha_vencimiento)}</span>
                      ) : (
                        formatoFecha(f.fecha_vencimiento)
                      )}
                    </td>
                    <td className="celda-accion">
                      <Link
                        to={`/cobros/${f.prestamos.id}`}
                        className="boton-primario boton-cobrar boton-con-icono"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Cobrar
                        <span className="boton-icono-inline">{ICONOS.flecha}</span>
                      </Link>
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
