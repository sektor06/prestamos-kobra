import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../context/AuthContext'
import { FRECUENCIAS_PAGO } from '../lib/calculosPrestamo'
import { formatoMoneda, formatoFecha } from '../lib/formato'
import { exportarYCompartirContratoPDF } from '../lib/contratoPdf'
import { ICONOS } from './iconos'

// Modal con el contrato de préstamo listo para imprimir en papel normal
// (tamaño carta), a diferencia del recibo térmico que usa la impresora
// Bluetooth. Se muestra justo después de guardar un préstamo nuevo, y
// también se puede volver a abrir desde el detalle del préstamo.
//
// Nota: el texto legal es una redacción estándar de pagaré, no un documento
// certificado por un abogado — se recomienda que un abogado lo revise antes
// de usarlo como respaldo legal real de los préstamos.
export default function ContratoPrestamo({ abierto, onCerrar, empresa, cliente, prestamo, nombrePrestamista }) {
  const { perfil } = useAuth()
  const esCobrador = perfil?.rol === 'cobrador'
  const [exportando, setExportando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  if (!abierto) return null

  const frecuencia = FRECUENCIAS_PAGO[prestamo?.frecuencia_pago] || FRECUENCIAS_PAGO.diario
  const fechaImpresion = new Date()

  function manejarImprimir() {
    window.print()
  }

  async function manejarExportar() {
    setMensaje('')
    setError('')
    setExportando(true)
    try {
      const resultado = await exportarYCompartirContratoPDF({ empresa, cliente, prestamo, nombrePrestamista })
      if (!resultado.compartido) {
        setMensaje('Se descargó el PDF. Ábrelo desde tus descargas y compártelo por WhatsApp.')
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(err.message || 'No se pudo exportar el contrato.')
      }
    } finally {
      setExportando(false)
    }
  }

  return createPortal(
    <div className="modal-contrato-fondo" onClick={onCerrar}>
      <div className="modal-contrato" onClick={(e) => e.stopPropagation()}>
        <div className="modal-contrato-header no-imprimir">
          <h2>Contrato de préstamo</h2>
          <button type="button" className="boton-cerrar-modal" onClick={onCerrar} aria-label="Cerrar">
            {ICONOS.cerrar}
          </button>
        </div>

        <div className="contrato-imprimible">
          <p className="contrato-empresa">{empresa?.nombre_empresa || 'Empresa'}</p>
          <p className="contrato-fecha-impresion">
            Fecha impresión: {fechaImpresion.toLocaleDateString('es-DO')} {fechaImpresion.toLocaleTimeString('es-DO')}
          </p>
          <h1 className="contrato-titulo">Contrato de Préstamo de Dinero</h1>

          <p className="contrato-parrafo">
            El Sr./Sra. <strong>{cliente?.nombre_completo}</strong> (Prestatario), mayor de edad, con domicilio en{' '}
            <strong>{cliente?.direccion || 'N/A'}</strong>, Cédula N°: <strong>{cliente?.cedula}</strong>, Negocio:{' '}
            <strong>{cliente?.nombre_negocio || 'N/A'}</strong>, Teléfono: <strong>{cliente?.telefono || 'N/A'}</strong>.
          </p>

          <p className="contrato-datos-prestamo">
            Monto Aprobado: <strong>{formatoMoneda(prestamo?.monto_prestado)}</strong> &nbsp; Modalidad:{' '}
            <strong>{frecuencia.etiqueta}</strong> &nbsp; Plazo: <strong>{prestamo?.cantidad_cuotas} cuotas</strong>
          </p>
          <p className="contrato-datos-prestamo">
            Fecha de inicio: <strong>{formatoFecha(prestamo?.fecha_inicio)}</strong> &nbsp; Fecha estimada de
            finalización: <strong>{formatoFecha(prestamo?.fecha_final)}</strong>
          </p>

          <p className="contrato-parrafo">
            Con la capacidad y legitimación para contratar que recíprocamente se reconocen, las partes han convenido
            otorgar el presente <strong>CONTRATO DE PRÉSTAMO DE DINERO CON INTERESES</strong>, con arreglo a las
            siguientes:
          </p>

          <h2 className="contrato-clausulas-titulo">Cláusulas</h2>

          <p className="contrato-parrafo">
            <strong>PRIMERA:</strong> {nombrePrestamista ? `${nombrePrestamista}, en representación de` : ''}{' '}
            <strong>{empresa?.nombre_empresa}</strong> entrega en este acto al prestatario la suma antes indicada,
            quedando este obligado a devolverla junto con los intereses pactados, conforme a las condiciones de este
            contrato.
          </p>

          <p className="contrato-parrafo">
            <strong>SEGUNDA:</strong> El prestamista y el prestatario declaran su conformidad con el monto y las
            condiciones señaladas. El incumplimiento de los pagos pactados podrá dar lugar a las acciones que
            correspondan conforme a la ley.
          </p>

          <p className="contrato-parrafo">
            Y en prueba de conformidad, ambas partes firman el presente contrato por duplicado, en el lugar y fecha
            indicados.
          </p>

          <div className="contrato-firmas">
            <div className="contrato-firma">
              <div className="contrato-firma-linea" />
              <span>Prestamista firma</span>
            </div>
            <div className="contrato-firma">
              <div className="contrato-firma-linea" />
              <span>Prestatario firma</span>
            </div>
          </div>
        </div>

        <div className="no-imprimir">
          <p className="nota-gps texto-centrado">
            Este es un contrato modelo — te recomendamos que un abogado lo revise antes de usarlo como respaldo legal.
          </p>
          {esCobrador ? (
            <>
              <button
                type="button"
                className="boton-primario boton-ancho boton-con-icono"
                disabled={exportando}
                onClick={manejarExportar}
              >
                <span className="boton-icono-inline">{ICONOS.recibo}</span>
                {exportando ? 'Generando PDF...' : 'Exportar y compartir'}
              </button>
              {mensaje && <p className="nota-gps texto-centrado">{mensaje}</p>}
              {error && <p className="error">{error}</p>}
            </>
          ) : (
            <button type="button" className="boton-primario boton-ancho boton-con-icono" onClick={manejarImprimir}>
              <span className="boton-icono-inline">{ICONOS.impresora}</span>
              Imprimir contrato
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
