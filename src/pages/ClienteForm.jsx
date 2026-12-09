import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { puedeCrearPrestamos } from '../lib/permisos'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

const CLIENTE_VACIO = {
  nombre_completo: '',
  cedula: '',
  telefono: '',
  direccion: '',
  nombre_negocio: '',
  referencia_personal: '',
  referencia_comercial: '',
  estado: 'activo',
  lat: null,
  lng: null,
  foto_url: null,
  cobrador_id: null,
}

export default function ClienteForm() {
  const { perfil } = useAuth()
  const { id } = useParams()
  const editando = Boolean(id)
  const navigate = useNavigate()

  const [cliente, setCliente] = useState(CLIENTE_VACIO)
  const [cobradores, setCobradores] = useState([])
  const [archivoFoto, setArchivoFoto] = useState(null)
  const [previewFoto, setPreviewFoto] = useState(null)
  const [ubicacionEstado, setUbicacionEstado] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(editando)

  useEffect(() => {
    if (editando) cargarCliente()
    cargarCobradores()
    if (!editando && perfil?.rol === 'cobrador') {
      setCliente((prev) => ({ ...prev, cobrador_id: perfil.id }))
    }
  }, [id])

  async function cargarCobradores() {
    const { data } = await supabase.from('perfiles').select('id, nombre_completo').eq('rol', 'cobrador').neq('activo', false)
    setCobradores(data || [])
  }

  async function cargarCliente() {
    const { data, error } = await supabase.from('clientes').select('*').eq('id', id).single()
    if (!error && data) {
      setCliente(data)
      setPreviewFoto(data.foto_url)
    }
    setCargando(false)
  }

  function manejarCambio(campo, valor) {
    setCliente((prev) => ({ ...prev, [campo]: valor }))
  }

  function manejarFoto(e) {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    setArchivoFoto(archivo)
    setPreviewFoto(URL.createObjectURL(archivo))
  }

  function capturarUbicacion() {
    if (!navigator.geolocation) {
      setUbicacionEstado('Este dispositivo no soporta GPS.')
      return
    }
    setUbicacionEstado('Buscando ubicación...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        manejarCambio('lat', pos.coords.latitude)
        manejarCambio('lng', pos.coords.longitude)
        setUbicacionEstado('Ubicación capturada')
      },
      () => setUbicacionEstado('No se pudo obtener la ubicación. Revisa los permisos.'),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  async function subirFoto() {
    if (!archivoFoto) return cliente.foto_url

    const extension = archivoFoto.name.split('.').pop()
    // La carpeta es el id de la empresa (así lo exige la seguridad del almacenamiento) y el
    // nombre es aleatorio: la cédula ya no aparece en la dirección pública de la foto.
    const nombreArchivo = `${perfil.empresa_id}/${crypto.randomUUID()}.${extension}`

    const { error: errorSubida } = await supabase.storage
      .from('fotos-clientes')
      .upload(nombreArchivo, archivoFoto, { upsert: true })

    if (errorSubida) throw errorSubida

    const { data } = supabase.storage.from('fotos-clientes').getPublicUrl(nombreArchivo)
    return data.publicUrl
  }

  async function manejarGuardar(e) {
    e.preventDefault()
    if (perfil?.rol === 'supervisor') return // el supervisor solo mira
    setError('')
    setGuardando(true)

    try {
      const fotoUrl = await subirFoto()
      const datosAGuardar = { ...cliente, foto_url: fotoUrl, empresa_id: perfil.empresa_id }
      delete datosAGuardar.id
      delete datosAGuardar.created_at
      delete datosAGuardar.updated_at

      if (editando) {
        const { error } = await supabase.from('clientes').update(datosAGuardar).eq('id', id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('clientes').insert(datosAGuardar)
        if (error) throw error
      }

      navigate('/clientes')
    } catch (err) {
      setError(err.message || 'No se pudo guardar el cliente.')
    } finally {
      setGuardando(false)
    }
  }

  const esCobrador = perfil?.rol === 'cobrador'

  if (cargando) {
    const spinner = (
      <div className="pantalla-cargando pantalla-cargando-panel">
        <div className="girador" />
        <span>Cargando cliente...</span>
      </div>
    )
    if (esCobrador) return spinner
    return (
      <PanelLayout titulo={editando ? 'Editar cliente' : 'Nuevo cliente'}>
        {spinner}
      </PanelLayout>
    )
  }

  const contenido = (
    <div className="pantalla-cliente-form">
      <header>
        {esCobrador && <h1>{editando ? 'Editar cliente' : 'Nuevo cliente'}</h1>}
        {editando && puedeCrearPrestamos(perfil) && (
          <Link to={`/prestamos/nuevo?cliente=${id}`} className="boton-secundario">
            + Préstamo
          </Link>
        )}
      </header>

      <form onSubmit={manejarGuardar}>
        <div className="campo-foto">
          {previewFoto ? (
            <img src={previewFoto} alt="Foto del cliente" />
          ) : (
            <div className="foto-cliente-vacia grande">Sin foto</div>
          )}
          <label className="boton-secundario">
            Tomar / elegir foto
            <input type="file" accept="image/*" capture="environment" onChange={manejarFoto} hidden />
          </label>
        </div>

        <label>
          Nombre completo *
          <input
            type="text"
            required
            value={cliente.nombre_completo}
            onChange={(e) => manejarCambio('nombre_completo', e.target.value)}
          />
        </label>

        <label>
          Cédula *
          <input
            type="text"
            required
            value={cliente.cedula}
            onChange={(e) => manejarCambio('cedula', e.target.value)}
          />
        </label>

        <label>
          Teléfono
          <input
            type="tel"
            value={cliente.telefono || ''}
            onChange={(e) => manejarCambio('telefono', e.target.value)}
          />
        </label>

        <label>
          Dirección
          <input
            type="text"
            value={cliente.direccion || ''}
            onChange={(e) => manejarCambio('direccion', e.target.value)}
          />
        </label>

        <label>
          Nombre del negocio
          <input
            type="text"
            value={cliente.nombre_negocio || ''}
            onChange={(e) => manejarCambio('nombre_negocio', e.target.value)}
          />
        </label>

        <label>
          Referencia personal
          <input
            type="text"
            value={cliente.referencia_personal || ''}
            onChange={(e) => manejarCambio('referencia_personal', e.target.value)}
          />
        </label>

        <label>
          Referencia comercial
          <input
            type="text"
            value={cliente.referencia_comercial || ''}
            onChange={(e) => manejarCambio('referencia_comercial', e.target.value)}
          />
        </label>

        <label>
          Estado
          <select value={cliente.estado} onChange={(e) => manejarCambio('estado', e.target.value)}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </label>

        <label>
          Cobrador asignado
          <select
            value={cliente.cobrador_id || ''}
            onChange={(e) => manejarCambio('cobrador_id', e.target.value || null)}
          >
            <option value="">Sin asignar</option>
            {cobradores.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre_completo}
              </option>
            ))}
          </select>
        </label>

        <div className="campo-gps">
          <button type="button" className="boton-secundario boton-con-icono" onClick={capturarUbicacion}>
            <span className="boton-icono-inline">{ICONOS.ubicacion}</span>
            Capturar ubicación GPS
          </button>
          {ubicacionEstado && <p className="nota-gps">{ubicacionEstado}</p>}
          {cliente.lat && cliente.lng && (
            <p className="nota-gps">Lat: {cliente.lat.toFixed(5)}, Lng: {cliente.lng.toFixed(5)}</p>
          )}
        </div>

        {error && <p className="error">{error}</p>}

        {perfil?.rol === 'supervisor' ? (
          <p className="nota-gps">Tu usuario es de solo lectura: puedes ver este cliente, pero no cambiarlo.</p>
        ) : (
          <button type="submit" className="boton-primario" disabled={guardando}>
            {guardando ? 'Guardando...' : 'Guardar cliente'}
          </button>
        )}
      </form>
    </div>
  )

  if (esCobrador) return contenido

  return <PanelLayout titulo={editando ? 'Editar cliente' : 'Nuevo cliente'}>{contenido}</PanelLayout>
}
