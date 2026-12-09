import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { obtenerCredencialesDispositivo, olvidarCredencialesDispositivo } from '../lib/dispositivo'
import Logo from '../components/Logo'
import { ICONOS } from '../components/iconos'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(() => {
    try {
      const aviso = sessionStorage.getItem('kobra_aviso') || ''
      sessionStorage.removeItem('kobra_aviso')
      return aviso
    } catch {
      return ''
    }
  })
  const [enviando, setEnviando] = useState(false)
  const [dispositivoRecordado, setDispositivoRecordado] = useState(() =>
    obtenerCredencialesDispositivo()
  )
  const navigate = useNavigate()

  async function manejarLogin(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)

    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })

    setEnviando(false)

    if (error) {
      setError('Correo o contraseña incorrectos.')
      return
    }

    navigate('/')
  }

  async function entrarConDispositivoRecordado() {
    setError('')
    setEnviando(true)

    const { error } = await supabase.auth.signInWithPassword({
      email: dispositivoRecordado.correo,
      password: dispositivoRecordado.clave,
    })

    setEnviando(false)

    if (error) {
      setError('No se pudo entrar. Prueba escaneando el código QR de nuevo.')
      return
    }

    navigate('/')
  }

  function noSoyYo() {
    olvidarCredencialesDispositivo()
    setDispositivoRecordado(null)
  }

  if (dispositivoRecordado) {
    return (
      <div className="pantalla-login">
        <h1><Logo tamano="grande" conLema /></h1>
        <div className="tarjeta-dispositivo-recordado">
          {dispositivoRecordado.nombre && (
            <p className="texto-centrado saludo-dispositivo">Hola, {dispositivoRecordado.nombre}</p>
          )}
          <button
            type="button"
            className="boton-primario boton-ancho"
            disabled={enviando}
            onClick={entrarConDispositivoRecordado}
          >
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
          {error && <p className="error">{error}</p>}
        </div>
        <button type="button" className="enlace-otro-monto texto-centrado" onClick={noSoyYo}>
          ¿No eres tú? Cambiar de cuenta
        </button>
      </div>
    )
  }

  return (
    <div className="pantalla-login">
      <h1><Logo tamano="grande" conLema /></h1>
      <form onSubmit={manejarLogin}>
        <label>
          Correo
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={enviando}>
          {enviando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
      <p className="texto-centrado enlace-secundario">
        ¿No tienes cuenta? Pídele a tu administrador que te cree una o que te dé su código QR.
      </p>

      <Link to="/escanear" className="boton-secundario boton-ancho boton-escanear boton-escanear-login boton-con-icono">
        <span className="boton-icono-inline">{ICONOS.camara}</span>
        Escanear código QR
      </Link>
    </div>
  )
}
