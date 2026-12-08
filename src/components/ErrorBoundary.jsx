import { Component } from 'react'

// Evita la pantalla en blanco: si algo falla al dibujar una pantalla, se muestra
// un aviso con el detalle (para poder reportarlo) y un botón para recargar.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Error en la pantalla:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div style={{ padding: 24, maxWidth: 520, margin: '40px auto', fontFamily: 'sans-serif' }}>
        <h2>Algo salió mal</h2>
        <p>La pantalla tuvo un error. Tus datos están a salvo. Recarga e intenta de nuevo.</p>
        <pre style={{ whiteSpace: 'pre-wrap', background: '#f1f5f9', padding: 12, borderRadius: 8, fontSize: 12 }}>
          {String(this.state.error?.message || this.state.error)}
        </pre>
        <button type="button" onClick={() => window.location.reload()} style={{ padding: '10px 16px' }}>
          Recargar
        </button>
      </div>
    )
  }
}
