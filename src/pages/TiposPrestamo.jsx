import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { FRECUENCIAS_PAGO } from '../lib/calculosPrestamo'
import PanelLayout from '../components/PanelLayout'
import { ICONOS } from '../components/iconos'

const VALORES_INICIALES = {
  nombre: '',
  frecuencia_pago: 'diario',
  porcentaje_interes: '',
  porcentaje_mora: '0',
  dias_gracia: '0',
}

// Catálogo de "productos" de préstamo de la empresa (ej. "Diario estándar" =
// 40% de interés). Al crear un préstamo, en vez de escribir el % de interés
// a mano, se elige uno de estos tipos — así se evita que alguien lo escriba
// mal o lo cambie sin que el administrador se entere.
export default function TiposPrestamo() {
  const { empresa } = useAuth()
  const [tipos, setTipos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [editando, setEditando] = useState(null) // null = cerrado, {} = nuevo, {...} = editando uno existente
  const [form, setForm] = useState(VALORES_INICIALES)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    cargarTipos()
  }, [])

  async function cargarTipos() {
    setCargando(true)
    const { data, error } = await supabase
      .from('tipos_prestamo')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) setError('No se pudieron cargar los tipos de préstamo.')
    setTipos(data || [])
    setCargando(false)
  }

  function abrirNuevo() {
    setForm(VALORES_INICIALES)
    setEditando({})
  }

  function abrirEdicion(tipo) {
    setForm({
      nombre: tipo.nombre,
      frecuencia_pago: tipo.frecuencia_pago,
      porcentaje_interes: String(tipo.porcentaje_interes),
      porcentaje_mora: String(tipo.porcentaje_mora ?? 0),
      dias_gracia: String(tipo.dias_gracia ?? 0),
    })
    setEditando(tipo)
  }

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setGuardando(true)

    const datos = {
      empresa_id: empresa.id,
      nombre: form.nombre.trim(),
      frecuencia_pago: form.frecuencia_pago,
      porcentaje_interes: Number(form.porcentaje_interes),
      porcentaje_mora: form.porcentaje_mora ? Number(form.porcentaje_mora) : 0,
      dias_gracia: form.dias_gracia ? Number(form.dias_gracia) : 0,
    }

    const consulta = editando?.id
      ? supabase.from('tipos_prestamo').update(datos).eq('id', editando.id)
      : supabase.from('tipos_prestamo').insert(datos)

    const { error: errorGuardar } = await consulta
    setGuardando(false)

    if (errorGuardar) {
      setError(errorGuardar.message || 'No se pudo guardar el tipo de préstamo.')
      return
    }

    setEditando(null)
    await cargarTipos()
  }

  async function alternarActivo(tipo) {
    const { error } = await supabase
      .from('tipos_prestamo')
      .update({ activo: !tipo.activo })
      .eq('id', tipo.id)

    if (!error) {
      setTipos((prev) => prev.map((t) => (t.id === tipo.id ? { ...t, activo: !t.activo } : t)))
    }
  }

  return (
    <PanelLayout titulo="Tipos de préstamo">
      <div className="pantalla-tipos-prestamo">
        <header>
          <p className="panel-subtitulo">
            Define los "productos" de préstamo de tu empresa — al crear un préstamo, se elige uno de estos en vez de
            escribir el interés a mano.
          </p>
          <button type="button" className="boton-primario boton-con-icono" onClick={abrirNuevo}>
            <span className="boton-icono-inline">{ICONOS.agregar}</span>
            Nuevo tipo
          </button>
        </header>

        {error && <p className="error">{error}</p>}

        {cargando ? (
          <div className="skeleton-bloque skeleton-tabla" />
        ) : tipos.length === 0 ? (
          <div className="estado-vacio">
            <div className="estado-vacio-icono">{ICONOS.prestamos}</div>
            <p className="estado-vacio-titulo">Todavía no hay tipos de préstamo</p>
            <p className="estado-vacio-texto">
              Crea el primero (ej. "Diario estándar", 40% de interés) para que tus cobradores no tengan que escribir
              el interés a mano.
            </p>
          </div>
        ) : (
          <div className="tabla-datos-envoltorio">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Modalidad</th>
                  <th>% Interés</th>
                  <th>% Mora</th>
                  <th>Días gracia</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {tipos.map((t) => (
                  <tr key={t.id}>
                    <td>{t.nombre}</td>
                    <td>{FRECUENCIAS_PAGO[t.frecuencia_pago]?.etiqueta || t.frecuencia_pago}</td>
                    <td className="celda-monto">{t.porcentaje_interes}%</td>
                    <td className="celda-monto">{t.porcentaje_mora}%</td>
                    <td className="celda-monto">{t.dias_gracia}</td>
                    <td>
                      <span className={`estado-badge ${t.activo ? 'estado-activo' : 'estado-inactivo'}`}>
                        {t.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="celda-accion">
                      <button type="button" className="boton-secundario" onClick={() => abrirEdicion(t)}>
                        Editar
                      </button>{' '}
                      <button type="button" className="boton-secundario" onClick={() => alternarActivo(t)}>
                        {t.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {editando && (
          <div className="modal-contrato-fondo" onClick={() => setEditando(null)}>
            <div className="modal-contrato" onClick={(e) => e.stopPropagation()}>
              <div className="modal-contrato-header">
                <h2>{editando.id ? 'Editar tipo de préstamo' : 'Nuevo tipo de préstamo'}</h2>
              </div>
              <form onSubmit={guardar} className="form-tipo-prestamo">
                <label>
                  Nombre
                  <input
                    type="text"
                    required
                    placeholder="Ej. Diario estándar"
                    value={form.nombre}
                    onChange={(e) => setForm((prev) => ({ ...prev, nombre: e.target.value }))}
                  />
                </label>
                <label>
                  Modalidad
                  <select
                    value={form.frecuencia_pago}
                    onChange={(e) => setForm((prev) => ({ ...prev, frecuencia_pago: e.target.value }))}
                  >
                    {Object.entries(FRECUENCIAS_PAGO).map(([clave, { etiqueta }]) => (
                      <option key={clave} value={clave}>
                        {etiqueta}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  % de interés
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.porcentaje_interes}
                    onChange={(e) => setForm((prev) => ({ ...prev, porcentaje_interes: e.target.value }))}
                  />
                </label>
                <label>
                  % Mora (opcional)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.porcentaje_mora}
                    onChange={(e) => setForm((prev) => ({ ...prev, porcentaje_mora: e.target.value }))}
                  />
                </label>
                <label>
                  Días de gracia (opcional)
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.dias_gracia}
                    onChange={(e) => setForm((prev) => ({ ...prev, dias_gracia: e.target.value }))}
                  />
                </label>
                {error && <p className="error">{error}</p>}
                <div className="fila-botones-form">
                  <button type="button" className="boton-secundario" onClick={() => setEditando(null)}>
                    Cancelar
                  </button>
                  <button type="submit" className="boton-primario" disabled={guardando}>
                    {guardando ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </PanelLayout>
  )
}
