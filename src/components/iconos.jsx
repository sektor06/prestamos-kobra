// Set de íconos propio, en línea (sin librerías externas), estilo trazo fino
// consistente con la marca. Reemplaza los emojis que se usaban antes como
// placeholder en el panel de escritorio.

function trazo(props) {
  return {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    ...props,
  }
}

export const ICONOS = {
  dashboard: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  ),
  clientes: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 20c0-3.6 3.1-6.2 7-6.2s7 2.6 7 6.2" />
    </svg>
  ),
  prestamos: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5v9M9.3 15c.4 1 1.4 1.6 2.7 1.6 1.7 0 2.8-.8 2.8-2s-1-1.7-2.8-2c-1.7-.3-2.7-.9-2.7-2 0-1.1 1.1-1.9 2.7-1.9 1.2 0 2.2.5 2.6 1.4" />
    </svg>
  ),
  cobros: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M6 3.5h12v17l-2.3-1.6L14 20.5l-2-1.6-2 1.6-1.7-1.6L6 20.5z" />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
    </svg>
  ),
  cobradores: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <circle cx="10" cy="8" r="3.2" />
      <path d="M4.5 20c0-3.4 2.6-5.8 5.5-5.8" />
      <path d="M15.5 12.5l1.4 1.4 2.8-2.8" />
      <circle cx="17.5" cy="12" r="4.2" />
    </svg>
  ),
  empresa: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <rect x="4.5" y="4" width="10" height="16" rx="1" />
      <path d="M14.5 9.5H19a1 1 0 011 1V20h-5.5" />
      <path d="M7.5 7.5h1M11 7.5h1M7.5 11h1M11 11h1M7.5 14.5h1M11 14.5h1" />
    </svg>
  ),
  salir: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M9 20H5.5A1.5 1.5 0 014 18.5v-13A1.5 1.5 0 015.5 4H9" />
      <path d="M15.5 16l4-4-4-4M19 12H9" />
    </svg>
  ),
  menu: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M4 6.5h16M4 12h16M4 17.5h16" />
    </svg>
  ),
  capital: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9v.01M18 15v.01" />
    </svg>
  ),
  alerta: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M12 3.5l9.5 16.5h-19z" />
      <path d="M12 10v4.2M12 17.2v.01" />
    </svg>
  ),
  agregar: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  ubicacion: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M12 21s-6.7-5.9-6.7-11.1A6.7 6.7 0 0112 3.2a6.7 6.7 0 016.7 6.7C18.7 15.1 12 21 12 21z" />
      <circle cx="12" cy="9.8" r="2.2" />
    </svg>
  ),
  impresora: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M6.5 8.5v-5h11v5" />
      <rect x="3.5" y="8.5" width="17" height="8" rx="1.5" />
      <path d="M6.5 14.5h11v6h-11z" />
      <path d="M7 11.5h.01" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
  buscar: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M20 20l-4.8-4.8" />
    </svg>
  ),
  flecha: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
  camara: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M4 8.5a1.5 1.5 0 011.5-1.5h2l1-2h7l1 2h2A1.5 1.5 0 0120 8.5v9A1.5 1.5 0 0118.5 19h-13A1.5 1.5 0 014 17.5z" />
      <circle cx="12" cy="12.5" r="3.4" />
    </svg>
  ),
  equipo: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <circle cx="8.5" cy="8" r="3" />
      <circle cx="16" cy="9" r="2.4" />
      <path d="M3.5 20c0-3.3 2.4-5.6 5.5-5.6 2 0 3.6.9 4.6 2.4" />
      <path d="M14.2 15c2.3.1 4.3 1.9 4.3 4.6" />
    </svg>
  ),
  celebracion: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M4 20l2.2-7.8L15 3l6 6-9.2 8.8z" />
      <path d="M14 6.5l3.5 3.5M9 20l-5-5" />
      <path d="M18.5 3.5l.01.01M20.5 6.5l.01.01M16 2.5l.01.01" />
    </svg>
  ),
  recibo: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M5.5 3.5h13v17l-2.4-1.6-2.1 1.6-2-1.6-2 1.6-2.1-1.6-2.4 1.6z" />
      <path d="M8.3 8h7.4M8.3 11.3h7.4M8.3 14.6h4.5" />
    </svg>
  ),
  cerrar: (
    <svg viewBox="0 0 24 24" {...trazo()}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
}
