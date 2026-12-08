import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import { aplicarTemaEmpresa } from '../lib/tema'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

export default function MiEmpresa() {
  const { empresa, refrescarPerfil } = useAuth()
  const [searchParams] = useSearchParams()
  const esBienvenida = searchParams.get('bienvenida') === '1'

  const [editando, setEditando] = useState(false)
  const [nombreEmpresa, setNombreEmpresa] = useState('')
  const [nombreEncargado, setNombreEncargado] = useState('')
  const [rnc, setRnc] = useState('')
  const [direccionEmpresa, setDireccionEmpresa] = useState('')
  const [telefonoEmpresa, setTelefonoEmpresa] = useState('')
  const [colorPrimario, setColorPrimario] = useState('#16A34A')
  const [colorSecundario, setColorSecundario] = useState('#0F172A')
  const [horaCierre, setHoraCierre] = useState('17:00')
  const [archivoLogo, setArchivoLogo] = useState(null)
  const [previewLogo, setPreviewLogo] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const [cambiandoClave, setCambiandoClave] = useState(false)
  const [claveNueva, setClaveNueva] = useState('')
  const [claveNuevaConfirmar, setClaveNuevaConfirmar] = useState('')
  const [mensajeClave, setMensajeClave] = useState('')
  const [errorClave, setErrorClave] = useState('')
  const [guardandoClave, setGuardandoClave] = useState(false)

  if (!empresa) {
    return (
      <PanelLayout titulo="Mi empresa">
        <div className="pantalla-cargando pantalla-cargando-panel">
          <div className="girador" />
          <span>Cargando tu empresa...</span>
        </div>
      </PanelLayout>
    )
  }

  async function cambiarClave(e) {
    e.preventDefault()
    setErrorClave('')
    setMensajeClave('')

    if (claveNueva.length < 8) {
      setErrorClave('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (claveNueva !== claveNuevaConfirmar) {
      setErrorClave('Las dos contraseñas no coinciden.')
      return
    }

    setGuardandoClave(true)
    const { error: errorUpdate } = await supabase.auth.updateUser({ password: claveNueva })
    setGuardandoClave(false)

    if (errorUpdate) {
      setErrorClave(errorUpdate.message || 'No se pudo cambiar la contraseña.')
      return
    }

    setMensajeClave('Contraseña actualizada. La próxima vez que entres, usa la nueva.')
    setClaveNueva('')
    setClaveNuevaConfirmar('')
    setCambiandoClave(false)
  }

  function abrirEdicion() {
    setNombreEmpresa(empresa.nombre_empresa || '')
    setNombreEncargado(empresa.nombre_encargado || '')
    setRnc(empresa.rnc || '')
    setDireccionEmpresa(empresa.direccion || '')
    setTelefonoEmpresa(empresa.telefono || '')
    setColorPrimario(empresa.color_primario || '#16A34A')
    setColorSecundario(empresa.color_secundario || '#0F172A')
    setHoraCierre(empresa.hora_cierre || '17:00')
    setArchivoLogo(null)
    setPreviewLogo(null)
    setError('')
    setEditando(true)
  }

  function manejarSeleccionLogo(e) {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    setArchivoLogo(archivo)
    setPreviewLogo(URL.createObjectURL(archivo))
  }

  async function subirLogo() {
    if (!archivoLogo) return empresa.logo_url

    const extension = archivoLogo.name.split('.').pop()
    const nombreArchivo = `${empresa.id}/logo-${Date.now()}.${extension}`

    const { error: errorSubida } = await supabase.storage
      .from('logos-empresas')
      .upload(nombreArchivo, archivoLogo, { upsert: true })

    if (errorSubida) throw errorSubida

    const { data } = supabase.storage.from('logos-empresas').getPublicUrl(nombreArchivo)
    return data.publicUrl
  }

  async function guardarDatos(e) {
    e.preventDefault()
    setError('')
    setGuardando(true)

    try {
      const logoUrl = await subirLogo()

      const { data: empresaActualizada, error: errorUpdate } = await supabase
        .from('empresas')
        .update({
          nombre_empresa: nombreEmpresa,
          nombre_encargado: nombreEncargado.trim() || null,
          rnc: rnc.trim() || null,
          direccion: direccionEmpresa.trim() || null,
          telefono: telefonoEmpresa.trim() || null,
          color_primario: colorPrimario,
          color_secundario: colorSecundario,
          logo_url: logoUrl,
          hora_cierre: horaCierre,
        })
        .eq('id', empresa.id)
        .select()
        .single()

      if (errorUpdate) throw errorUpdate

      // Aplica el nuevo color/logo de una vez, sin esperar a que recargue
      // toda la sesión.
      aplicarTemaEmpresa(empresaActualizada)
      await refrescarPerfil()
      setEditando(false)
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los datos.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <PanelLayout titulo="Mi empresa">
      <div className="pantalla-empresa">
        {esBienvenida && (
          <div className="banner-bienvenida">
            ¡Tu empresa "{empresa.nombre_empresa}" está lista! Ahora crea a tus cobradores para que empiecen a
            cobrar en la calle.
          </div>
        )}

        {!editando ? (
          <div className="tarjeta-empresa">
            {empresa.logo_url && (
              <img src={empresa.logo_url} alt={empresa.nombre_empresa} className="logo-empresa-preview" />
            )}
            <p className="nombre-empresa">{empresa.nombre_empresa}</p>

            {(empresa.direccion || empresa.telefono || empresa.nombre_encargado || empresa.rnc) ? (
              <div className="datos-empresa">
                {empresa.nombre_encargado && <p>Encargado: {empresa.nombre_encargado}</p>}
                {empresa.rnc && <p>RNC: {empresa.rnc}</p>}
                {empresa.direccion && <p>{empresa.direccion}</p>}
                {empresa.telefono && <p>Tel: {empresa.telefono}</p>}
              </div>
            ) : (
              <p className="nota-gps">
                Todavía no has agregado la dirección ni el teléfono de tu empresa — aparecen en el encabezado de los
                recibos impresos.
              </p>
            )}

            <div className="fila-colores-preview">
              <span className="pastilla-color" style={{ background: empresa.color_primario || '#16A34A' }} />
              <span className="pastilla-color" style={{ background: empresa.color_secundario || '#0F172A' }} />
              <span className="nota-gps">
                {empresa.color_primario ? 'Tus colores de marca' : 'Usando los colores por defecto de Kobra'}
              </span>
            </div>

            <p className="nota-gps">Hora de cierre de jornada: {empresa.hora_cierre || '17:00'}</p>

            <button type="button" className="boton-secundario boton-ancho boton-con-icono" onClick={abrirEdicion}>
              <span className="boton-icono-inline">{ICONOS.empresa}</span>
              Editar datos de la empresa
            </button>

            <Link to="/empresa/cobradores" className="boton-primario boton-ancho boton-con-icono">
              <span className="boton-icono-inline">{ICONOS.equipo}</span>
              Gestionar cobradores
            </Link>

            <hr className="separador-tarjeta-empresa" />

            {!cambiandoClave ? (
              <button
                type="button"
                className="boton-secundario boton-ancho boton-con-icono"
                onClick={() => {
                  setCambiandoClave(true)
                  setMensajeClave('')
                  setErrorClave('')
                }}
              >
                <span className="boton-icono-inline">{ICONOS.check}</span>
                Cambiar mi contraseña
              </button>
            ) : (
              <form onSubmit={cambiarClave} className="form-cambiar-clave">
                <label>
                  Contraseña nueva
                  <input
                    type="password"
                    minLength={8}
                    required
                    value={claveNueva}
                    onChange={(e) => setClaveNueva(e.target.value)}
                  />
                </label>
                <label>
                  Confirmar contraseña nueva
                  <input
                    type="password"
                    minLength={8}
                    required
                    value={claveNuevaConfirmar}
                    onChange={(e) => setClaveNuevaConfirmar(e.target.value)}
                  />
                </label>
                {errorClave && <p className="error">{errorClave}</p>}
                <div className="fila-botones-form">
                  <button type="button" className="boton-secundario" onClick={() => setCambiandoClave(false)}>
                    Cancelar
                  </button>
                  <button type="submit" className="boton-primario" disabled={guardandoClave}>
                    {guardandoClave ? 'Guardando...' : 'Guardar contraseña'}
                  </button>
                </div>
              </form>
            )}
            {mensajeClave && <p className="nota-gps texto-centrado">{mensajeClave}</p>}
          </div>
        ) : (
          <form className="tarjeta-empresa tarjeta-empresa-form" onSubmit={guardarDatos}>
            <label>
              Nombre de la empresa
              <input
                type="text"
                required
                value={nombreEmpresa}
                onChange={(e) => setNombreEmpresa(e.target.value)}
              />
            </label>
            <label>
              Nombre del encargado
              <input
                type="text"
                placeholder="Ej. Juan Pérez"
                value={nombreEncargado}
                onChange={(e) => setNombreEncargado(e.target.value)}
              />
            </label>
            <label>
              RNC / Cédula
              <input
                type="text"
                placeholder="Ej. 130-12345-6"
                value={rnc}
                onChange={(e) => setRnc(e.target.value)}
              />
            </label>
            <label>
              Dirección
              <input
                type="text"
                placeholder="Ej. Calle Duarte #12, Santiago"
                value={direccionEmpresa}
                onChange={(e) => setDireccionEmpresa(e.target.value)}
              />
            </label>
            <label>
              Teléfono
              <input
                type="tel"
                placeholder="Ej. 849-585-8871"
                value={telefonoEmpresa}
                onChange={(e) => setTelefonoEmpresa(e.target.value)}
              />
            </label>

            <label>
              Logo de la empresa
              <input type="file" accept="image/*" onChange={manejarSeleccionLogo} />
            </label>
            {(previewLogo || empresa.logo_url) && (
              <img src={previewLogo || empresa.logo_url} alt="Vista previa del logo" className="logo-empresa-preview" />
            )}

            <div className="fila-colores-form">
              <label>
                Color primario
                <input type="color" value={colorPrimario} onChange={(e) => setColorPrimario(e.target.value)} />
              </label>
              <label>
                Color secundario
                <input type="color" value={colorSecundario} onChange={(e) => setColorSecundario(e.target.value)} />
              </label>
            </div>
            <p className="nota-gps">
              Estos colores reemplazan el verde/azul por defecto de Kobra en todo tu panel — botones, menú lateral y
              títulos.
            </p>

            <label>
              Hora de cierre de jornada
              <input type="time" value={horaCierre} onChange={(e) => setHoraCierre(e.target.value)} />
            </label>
            <p className="nota-gps">
              Después de esta hora, a tus cobradores les va a aparecer el aviso de fin de jornada para confirmar e
              imprimir su cierre de caja.
            </p>

            <p className="nota-gps">Esta información aparece en el encabezado de los recibos impresos.</p>
            {error && <p className="error">{error}</p>}
            <div className="fila-botones-form">
              <button type="button" className="boton-secundario" disabled={guardando} onClick={() => setEditando(false)}>
                Cancelar
              </button>
              <button type="submit" className="boton-primario" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </PanelLayout>
  )
}
