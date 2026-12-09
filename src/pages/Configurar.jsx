import { useState } from 'react'
import { Link } from 'react-router-dom'
import { etiquetaTipo } from '../lib/permisos'
import { useAuth } from '../context/AuthContext'
import {
  conectarImpresora,
  desconectarImpresora,
  hayImpresoraConectada,
  nombreImpresoraConectada,
  navegadorSoportaBluetooth,
} from '../lib/impresoraBluetooth'
import { ICONOS } from '../components/iconos'

export default function Configurar() {
  const { perfil, empresa, cerrarSesion } = useAuth()
  const [impresoraNombre, setImpresoraNombre] = useState(nombreImpresoraConectada())
  const [conectando, setConectando] = useState(false)
  const [error, setError] = useState('')

  async function manejarConectar() {
    setError('')
    setConectando(true)
    try {
      const nombre = await conectarImpresora()
      setImpresoraNombre(nombre)
    } catch (err) {
      setError(err.message || 'No se pudo conectar la impresora.')
    } finally {
      setConectando(false)
    }
  }

  function manejarDesconectar() {
    desconectarImpresora()
    setImpresoraNombre(null)
  }

  return (
    <div className="pantalla-configurar">
      <header>
        <Link to="/" className="enlace-volver">&larr; Dashboard</Link>
        <h1>Configurar</h1>
      </header>

      <section className="tarjeta-config">
        <h2>Impresora térmica</h2>
        {navegadorSoportaBluetooth() ? (
          <>
            <p className="nota-gps">
              {hayImpresoraConectada() ? `Conectada: ${impresoraNombre}` : 'Ninguna impresora conectada todavía.'}
            </p>
            {hayImpresoraConectada() ? (
              <button type="button" className="boton-secundario boton-ancho" onClick={manejarDesconectar}>
                Olvidar impresora
              </button>
            ) : (
              <button
                type="button"
                className="boton-primario boton-ancho boton-con-icono"
                disabled={conectando}
                onClick={manejarConectar}
              >
                <span className="boton-icono-inline">{ICONOS.impresora}</span>
                {conectando ? 'Conectando...' : 'Conectar impresora'}
              </button>
            )}
            {error && <p className="error">{error}</p>}
          </>
        ) : (
          <p className="nota-gps">
            Este navegador no soporta impresión Bluetooth. Usa Chrome en un teléfono Android.
          </p>
        )}
      </section>

      <section className="tarjeta-config">
        <h2>Mi cuenta</h2>
        <p><strong>{perfil?.nombre_completo}</strong></p>
        <p className="nota-gps">{empresa?.nombre_empresa} · {etiquetaTipo(perfil?.rol)}</p>
      </section>

      <button type="button" className="boton-secundario boton-ancho boton-con-icono" onClick={cerrarSesion}>
        <span className="boton-icono-inline">{ICONOS.salir}</span>
        Cerrar sesión
      </button>
    </div>
  )
}
