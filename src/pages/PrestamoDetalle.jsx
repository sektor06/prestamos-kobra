import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { puedeCobrar } from '../lib/permisos'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { formatoMoneda } from '../lib/formato'
import { FRECUENCIAS_PAGO } from '../lib/calculosPrestamo'
import PanelLayout from '../components/PanelLayout'
import ContratoPrestamo from '../components/ContratoPrestamo'
import { ICONOS } from '../components/iconos'

export default function PrestamoDetalle() {
  const { id } = useParams()
  const { perfil, empresa } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [prestamo, setPrestamo] = useState(null)
  const [cuotas, setCuotas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [contratoAbierto, setContratoAbierto] = useState(false)

  useEffect(() => {
    cargarDatos()
  }, [id])

  async function cargarDatos() {
    setCargando(true)
    const [{ data: prestamoData }, { data: cuotasData }] = await Promise.all([
      supabase
        .from('prestamos')
        .select('*, clientes(nombre_completo, cedula, telefono, direccion, nombre_negocio)')
        .eq('id', id)
        .single(),
      supabase.from('cuotas').select('*').eq('prestamo_id', id).order('numero_cuota'),
    ])
    setPrestamo(prestamoData)
    setCuotas(cuotasData || [])
    setCargando(false)
  }

  function envolver(nodo, titulo) {
    if (esCobrador) return nodo
    return <PanelLayout titulo={titulo}>{nodo}</PanelLayout>
  }

  if (cargando) {
    return envolver(
      <div className="pantalla-cargando pantalla-cargando-panel">
        <div className="girador" />
        <span>Cargando préstamo...</span>
      </div>,
      'Préstamo'
    )
  }
  if (!prestamo) {
    return envolver(
      <div className="estado-vacio">
        <div className="estado-vacio-icono">{ICONOS.alerta}</div>
        <p className="estado-vacio-titulo">Préstamo no encontrado</p>
        <p className="estado-vacio-texto">Puede que haya sido eliminado o el enlace esté incorrecto.</p>
      </div>,
      'Préstamo'
    )
  }

  return envolver(
    <div className="pantalla-prestamo-detalle">
      <header>
        <Link to="/prestamos" className="enlace-volver">&larr; Préstamos</Link>
        {prestamo.estado !== 'finalizado' && puedeCobrar(perfil) && (
          <Link to={`/cobros/${prestamo.id}`} className="boton-primario">Cobrar</Link>
        )}
      </header>

      <div className="resumen-calculo">
        <p>Capital: <strong>{formatoMoneda(prestamo.monto_prestado)}</strong></p>
        <p>Interés: <strong>{formatoMoneda(prestamo.monto_interes)}</strong></p>
        <p>Total: <strong>{formatoMoneda(prestamo.monto_total)}</strong></p>
        <p>Cuota: <strong>{formatoMoneda(prestamo.pago_diario)}</strong></p>
        <p>Modalidad: <strong>{FRECUENCIAS_PAGO[prestamo.frecuencia_pago]?.etiqueta || 'Diario'}</strong></p>
        {prestamo.porcentaje_mora > 0 && (
          <p>Mora: <strong>{prestamo.porcentaje_mora}%</strong> tras {prestamo.dias_gracia || 0} día(s) de gracia</p>
        )}
        <p>Saldo pendiente: <strong>{formatoMoneda(prestamo.saldo_pendiente)}</strong></p>
        <p>
          Estado: <span className={`estado-badge estado-prestamo-${prestamo.estado}`}>{prestamo.estado}</span>
        </p>
      </div>

      <button
        type="button"
        className="boton-secundario boton-ancho boton-con-icono"
        onClick={() => setContratoAbierto(true)}
      >
        <span className="boton-icono-inline">{ICONOS.recibo}</span>
        Reimprimir contrato
      </button>

      <ContratoPrestamo
        abierto={contratoAbierto}
        onCerrar={() => setContratoAbierto(false)}
        empresa={empresa}
        cliente={prestamo.clientes}
        prestamo={prestamo}
      />

      <h2>Cuotas ({cuotas.length})</h2>
      <div className="lista-cuotas">
        {cuotas.map((c) => (
          <div key={c.id} className="fila-cuota">
            <span>#{c.numero_cuota}</span>
            <span>{c.fecha_vencimiento}</span>
            <span>{formatoMoneda(c.monto_cuota)}</span>
            <span className={`estado-badge estado-cuota-${c.estado}`}>{c.estado}</span>
          </div>
        ))}
      </div>
    </div>,
    prestamo.clientes?.nombre_completo || 'Cliente eliminado'
  )
}
