import iconoKobra from '../assets/icono-kobra.png'

export default function Logo({ tamano = 'normal', variante = 'oscuro', conLema = false }) {
  return (
    <span className={`wordmark wordmark-${tamano} wordmark-${variante}`}>
      <img src={iconoKobra} alt="Kobra.app" className="wordmark-icono" />
      <span className="wordmark-texto">
        <span className="wordmark-linea">
          <span className="wordmark-kobra">Kobra</span>
          <span className="wordmark-app">.app</span>
        </span>
        {conLema && <span className="wordmark-lema">Préstamos · Cobros · Control total</span>}
      </span>
    </span>
  )
}
