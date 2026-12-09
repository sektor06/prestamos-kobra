import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { aplicarTemaEmpresa } from '../lib/tema'

const AuthContext = createContext(null)

// Deja un mensaje para que la pantalla de inicio de sesión lo muestre una vez.
function avisarEnLogin(mensaje) {
  try {
    sessionStorage.setItem('kobra_aviso', mensaje)
  } catch {
    // sin almacenamiento: no pasa nada, solo no se verá el aviso
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [empresa, setEmpresa] = useState(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) cargarPerfil(session.user.id)
      else setCargando(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nuevaSession) => {
      setSession(nuevaSession)
      if (nuevaSession) {
        cargarPerfil(nuevaSession.user.id)
      } else {
        setPerfil(null)
        setEmpresa(null)
        setCargando(false)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  async function cargarPerfil(userId) {
    // El super-admin de la plataforma no pertenece a ninguna empresa: vive en
    // la tabla `superadmins` y no tiene fila en `perfiles`.
    const { data: filaSuper } = await supabase
      .from('superadmins')
      .select('id, nombre, email')
      .eq('id', userId)
      .maybeSingle()

    if (filaSuper) {
      setPerfil({
        id: filaSuper.id,
        nombre_completo: filaSuper.nombre,
        email: filaSuper.email,
        rol: 'super_admin',
        es_super_admin: true,
        empresa_id: null,
      })
      setEmpresa(null)
      setCargando(false)
      return
    }

    const { data: perfilData, error } = await supabase
      .from('perfiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (error || !perfilData) {
      // Sesión válida pero sin perfil (cuenta incompleta): se cierra para no
      // dejar a nadie en un estado a medias.
      avisarEnLogin('Esta cuenta no está disponible. Habla con tu administrador.')
      await supabase.auth.signOut()
      setPerfil(null)
      setEmpresa(null)
      setCargando(false)
      return
    }

    // Usuario desactivado por su administrador: no entra.
    if (perfilData.activo === false) {
      avisarEnLogin('Tu cuenta está desactivada. Habla con tu administrador.')
      await supabase.auth.signOut()
      setPerfil(null)
      setEmpresa(null)
      setCargando(false)
      return
    }

    setPerfil({ ...perfilData, es_super_admin: false })

    // Marca de "último acceso" para el panel de super-admin (sin ver nada del
    // negocio de la empresa). No se espera ni importa si falla.
    supabase.rpc('registrar_acceso').then(() => {}, () => {})

    const { data: empresaData } = await supabase
      .from('empresas')
      .select('*')
      .eq('id', perfilData.empresa_id)
      .single()

    // Empresa desactivada: no se deja entrar a nadie de esa empresa. (Si la base no devuelve
    // la empresa es porque está desactivada: ya no da acceso a nadie de ella.)
    if (!empresaData || empresaData.activo === false) {
      avisarEnLogin('El acceso de tu empresa está desactivado. Contacta a Kobra.')
      await supabase.auth.signOut()
      setPerfil(null)
      setEmpresa(null)
      setCargando(false)
      return
    }

    setEmpresa(empresaData || null)
    setCargando(false)
  }

  useEffect(() => {
    aplicarTemaEmpresa(empresa)
  }, [empresa])

  // Diseño por tipo de usuario: el cobrador (calle, celular) usa el tema "Caribe"; el resto,
  // incluido el inicio de sesión, el tema "Fintech Claro".
  useEffect(() => {
    document.documentElement.dataset.tema = perfil?.rol === 'cobrador' ? 'cobrador' : 'panel'
  }, [perfil?.rol])

  async function refrescarPerfil() {
    if (session) await cargarPerfil(session.user.id)
  }

  // Ya no hay auto-registro: las cuentas las crea el super-admin o el administrador.
  const necesitaOnboarding = false

  const value = {
    session,
    perfil,
    empresa,
    cargando,
    necesitaOnboarding,
    refrescarPerfil,
    cerrarSesion: () => supabase.auth.signOut(),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
