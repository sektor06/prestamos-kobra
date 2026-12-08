import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { decodificarTokenAcceso } from '../lib/credencialesCobrador'
import { guardarCredencialesDispositivo } from '../lib/dispositivo'
import Logo from '../components/Logo'

export default function AccesoQR() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('t') || ''
  const navigate = useNavigate()

  const [estado, setEstado] = useState('entrando') // 'entrando' | 'error'
  const [mensajeError, setMensajeError] = useState('')

  useEffect(() => {
    entrar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function entrar() {
    if (!token) {
      setEstado('error')
      setMensajeError('Este enlace de acceso no es válido.')
      return
    }

    let credenciales
    try {
      credenciales = decodificarTokenAcceso(token)
    } catch {
      setEstado('error')
      setMensajeError('Este código QR no es válido o está dañado.')
      return
    }

    // Si había otra cuenta abierta en este teléfono, la cerramos primero.
    await supabase.auth.signOut()

    const { data: datosLogin, error } = await supabase.auth.signInWithPassword({
      email: credenciales.correo,
      password: credenciales.clave,
    })

    if (error) {
      setEstado('error')
      setMensajeError('No se pudo entrar con este código QR. Pídele al administrador que te genere uno nuevo.')
      return
    }

    // Recordamos, en este dispositivo, cómo volver a entrar mañana sin
    // tener que escanear el QR otra vez — con esto, "cerrar sesión" al
    // final de la jornada puede cerrar la sesión de verdad sin dejarlo
    // sin forma de reentrar.
    const nombre = datosLogin?.user?.user_metadata?.nombre_completo || ''
    guardarCredencialesDispositivo({ correo: credenciales.correo, clave: credenciales.clave, nombre })

    navigate('/')
  }

  if (estado === 'error') {
    return (
      <div className="pantalla-login">
        <h1><Logo tamano="grande" conLema /></h1>
        <p className="error texto-centrado">{mensajeError}</p>
        <Link to="/login" className="boton-primario boton-ancho">Ir a iniciar sesión</Link>
      </div>
    )
  }

  return (
    <div className="pantalla-login">
      <h1><Logo tamano="grande" conLema /></h1>
      <p className="texto-centrado enlace-secundario">Entrando...</p>
    </div>
  )
}
