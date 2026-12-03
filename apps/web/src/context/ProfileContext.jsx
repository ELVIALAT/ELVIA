// Estado del PERFIL del usuario y datos derivados: roles, multi-tenancy y progreso
// del Gerente de Búsqueda.
//
// Separado de AuthContext a propósito: la sesión (token) se refresca seguido, pero
// el perfil casi nunca cambia. Al vivir en su propio Provider, un refresh de token
// NO re-renderiza a los consumidores de perfil. Este contexto solo se actualiza
// cuando cambia el usuario (login/logout) o se recarga el perfil explícitamente.
import { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react'
import toast from 'react-hot-toast'
import { careerProjectApi } from '../features/career-project/api'
import { supabase } from '../services/authService' // solo auth (getUser / onAuthStateChange); las queries van por profileApi
import { profileApi } from '../features/profile/api'
import { calcularProgreso } from '../utils/progresoLaboral'
import { useAuth } from './AuthContext'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001'

// Intenta canjear el código de acceso que el usuario dejó en localStorage antes de
// loguearse. No bloqueante: si falla por red lo dejamos para el próximo intento; si
// el código es inválido/agotado lo limpiamos para no reintentar en bucle.
async function redimirCodigoPendiente(token, refreshFn) {
  const code = localStorage.getItem('pending_access_code')
  if (!code) return
  try {
    const res = await fetch(`${API}/api/codes/redeem`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ code }),
    })
    if (res.ok) {
      localStorage.removeItem('pending_access_code')
      refreshFn()  // recargar perfil para reflejar el nuevo acceso
    }
    if (!res.ok && res.status !== 500) {
      localStorage.removeItem('pending_access_code')
    }
  } catch {
    // Silenciar errores de red — no son críticos para el flujo de login
  }
}

const ProfileContext = createContext(null)

export function ProfileProvider({ children }) {
  const { user, loading } = useAuth()
  const [perfil, setPerfil]                   = useState(null)
  const [loadedPerfilFor, setLoadedPerfilFor] = useState(null)
  const [jpData, setJpData]                   = useState(null)
  const [loadedJpFor, setLoadedJpFor]         = useState(null)

  // Derivado síncronamente desde user.id para eliminar el frame de carrera entre
  // AuthContext (loading->false, user!=null) y el useEffect que lanza fetchPerfil/fetchJpData.
  // Evita falsos redirects a /bienvenida en deep-links como /perfil o /reporte-visual/:id.
  const perfilCargado = !loading && (!user ? true : loadedPerfilFor === user.id)
  const jpLoaded      = !loading && (!user ? true : loadedJpFor === user.id)

  const fetchPerfil = useCallback(async (userId, email) => {
    const { data } = await profileApi.getProfile(userId)
    if (data) {
      let perfActualizado = { ...data }

      // Si no tiene nombre1, intentar recuperarlo de los metadatos del registro
      if (!data.nombre1) {
        const { data: { user: authUser } } = await supabase.auth.getUser()
        const meta = authUser?.user_metadata || {}
        if (meta.nombre1 || meta.apellido1) {
          const nombreCompleto = [meta.nombre1, meta.apellido1].filter(Boolean).join(' ')
          const updates = {
            nombre1:     meta.nombre1    || null,
            apellido1:   meta.apellido1  || null,
            indicativo1: meta.indicativo1 || null,
            telefono1:   meta.telefono1  || null,
            nombre:      nombreCompleto  || null,
          }
          await profileApi.updateProfile(userId, updates)
          perfActualizado = { ...perfActualizado, ...updates }
        }
      }

      if (email && !data.email_principal) {
        await profileApi.updateProfile(userId, { email_principal: email })
        perfActualizado.email_principal = email
      }

      setPerfil(perfActualizado)
    }
    setLoadedPerfilFor(userId)
  }, [])

  const fetchJpData = useCallback(async (userId) => {
    const { data } = await profileApi.getJobSearchProfile(userId)
    setJpData(data?.job_search_profile || null)
    setLoadedJpFor(userId)
  }, [])

  // Carga el perfil cuando cambia el USUARIO (login/logout/reload). Clave: depende de
  // `user?.id`, no de la sesión. En un refresh de token AuthContext mantiene la
  // referencia de `user` estable, así que este efecto NO se redispara — preservando
  // formularios en progreso (ProyectoLaboral, CVWizard, etc.) igual que antes.
  useEffect(() => {
    if (!user) {
      setPerfil(null); setLoadedPerfilFor(null)
      setJpData(null); setLoadedJpFor(null)
      return
    }
    fetchPerfil(user.id, user.email)
    fetchJpData(user.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Canje del código de acceso pendiente: SOLO en un login real (evento SIGNED_IN),
  // NO en la rehidratación de sesión de un reload. Replica el gating del modelo
  // original, que lo disparaba dentro de onAuthStateChange con _event === 'SIGNED_IN'
  // y la sesión fresca del evento. Mantenerlo aquí (no en el efecto de carga keyed por
  // user.id) evita reintentar el canje en cada F5 con sesión persistida.
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === 'SIGNED_IN' && session?.access_token && session.user) {
        redimirCodigoPendiente(
          session.access_token,
          () => fetchPerfil(session.user.id, session.user.email),
        )
      }
    })
    return () => subscription.unsubscribe()
  }, [fetchPerfil])

  const refreshJpData = useCallback(async () => {
    if (!user) return
    await fetchJpData(user.id)
  }, [user, fetchJpData])
  const refreshPerfil = useCallback((uid) => fetchPerfil(uid || user?.id), [fetchPerfil, user])
  const refreshUsage  = useCallback(()    => user && fetchPerfil(user.id), [fetchPerfil, user])

  const onboardingPendiente = useMemo(
    () => !loading && perfilCargado && !!user && (!perfil || !perfil.nombre1),
    [loading, perfilCargado, user, perfil],
  )
  const bienvenidaPendiente = useMemo(
    () => !loading && !!user && user.user_metadata?.bienvenida_pendiente === true,
    [loading, user],
  )

  // Progreso del Gerente de Búsqueda (0-100) — disponible globalmente
  const progresoLaboral = useMemo(() => {
    if (!jpLoaded || !perfil) return 0
    return calcularProgreso(jpData, perfil)
  }, [jpData, perfil, jpLoaded])

  // Features se desbloquean al completar Autoconocimiento al 100% (flujo educativo).
  const featuresDesbloqueadas = progresoLaboral >= 100

  // El último pilar también puede completarse al guardar el CV en otra pantalla.
  const progresoAnterior = useRef(null)
  useEffect(() => {
    if (!user || !perfilCargado || !jpLoaded || !perfil) return
    const anterior = progresoAnterior.current
    progresoAnterior.current = { userId: user.id, completo: featuresDesbloqueadas }
    if (anterior?.userId !== user.id || anterior.completo || !featuresDesbloqueadas) return
    careerProjectApi.generarInfografia(user.id)
      .then(() => toast.success('Tu infografía ejecutiva está lista en Mis Documentos.'))
      .catch(() => toast.error('Puedes volver a generar tu infografía desde el Proyecto Laboral.'))
  }, [user, perfilCargado, jpLoaded, perfil, featuresDesbloqueadas])

  // Finanzas Personales en el menú se habilita tras guardar el diagnóstico inicial en Autoconocimiento
  // (o si el usuario ya tenía completado el 100% antes de esta actualización).
  const finanzasDesbloqueadas = Boolean(
    jpData?.finanzas?.completado || jpData?.finanzas?.optOut || featuresDesbloqueadas
  )

  // Roles y multi-tenancy
  const role = perfil?.role || 'user'
  const companyId = perfil?.company_id || null
  const isAdmin = perfil?.role === 'super_admin'
  const isCompanyAdmin = perfil?.role === 'company_admin'

  const value = useMemo(() => ({
    perfil, perfilCargado, jpData, jpLoaded,
    refreshPerfil, refreshUsage, refreshJpData,
    onboardingPendiente, bienvenidaPendiente,
    progresoLaboral, featuresDesbloqueadas, finanzasDesbloqueadas,
    role, companyId, isAdmin, isCompanyAdmin,
  }), [
    perfil, perfilCargado, jpData, jpLoaded,
    refreshPerfil, refreshUsage, refreshJpData,
    onboardingPendiente, bienvenidaPendiente,
    progresoLaboral, featuresDesbloqueadas, finanzasDesbloqueadas,
    role, companyId, isAdmin, isCompanyAdmin,
  ])

  return (
    <ProfileContext.Provider value={value}>
      {children}
    </ProfileContext.Provider>
  )
}

export const useProfile = () => {
  const ctx = useContext(ProfileContext)
  if (!ctx) throw new Error('useProfile debe usarse dentro de ProfileProvider')
  return ctx
}
