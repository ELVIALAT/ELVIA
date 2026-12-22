import { useState, useEffect, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconContext } from '@phosphor-icons/react'
import Header from './components/common/Header'
import Sidebar from './components/common/Sidebar'
import CookieConsent from './components/common/CookieConsent'
import SessionTimeoutModal from './components/common/SessionTimeoutModal'
import AiChatBot from './components/chat/AiChatBot'
import ExitPulseReminderModal from './features/placements/ExitPulseReminderModal'
import ErrorBoundary from './components/common/ErrorBoundary'
import { useAuth } from './context/AuthContext'
import { useProfile } from './context/ProfileContext'
import { useIdleSessionTimeout, resolveIdleTimeoutMs } from './hooks/useIdleSessionTimeout'
import toast, { Toaster } from 'react-hot-toast'
import { ROUTES } from './routes/registry'
import {
  classifyLayout,
  evaluatePublicRoute,
  evaluateOnboarding,
  evaluateBienvenida,
  shouldShowCandidateChat,
} from './routes/decisions'

// ResetPassword se importa también aquí (además del registry) para el bloqueo nuclear
// de abajo, que lo renderiza fuera del <Suspense>/<Routes> normal.
const ResetPassword = lazy(() => import('./pages/ResetPassword'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-surface">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

// Traduce la decisión pura (routes/decisions.js) a lo que renderiza un guard.
function applyDecision(decision, children) {
  if (decision.type === 'wait') return null
  if (decision.type === 'redirect') return <Navigate to={decision.to} replace />
  return children
}

// Lee el modo recovery de las fuentes side-effectful (sessionStorage + hash + flag).
function useRecoveryMode() {
  const { isRecovering } = useAuth()
  const location = useLocation()
  return sessionStorage.getItem('elvia_recovery_mode') === 'true'
    || isRecovering
    || location.hash.includes('type=recovery')
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth()
  const { onboardingPendiente, featuresDesbloqueadas, perfilCargado, isCompanyAdmin, isAdmin } = useProfile()
  const location = useLocation()
  const isRecoveryMode = useRecoveryMode()

  return applyDecision(evaluatePublicRoute({
    loading, perfilCargado, isRecoveryMode,
    hasAccessTokenHash: location.hash.includes('access_token'),
    user, isCompanyAdmin, isAdmin, onboardingPendiente, featuresDesbloqueadas,
    pathname: location.pathname,
  }), children)
}

function OnboardingGuard({ children }) {
  const { loading } = useAuth()
  const { onboardingPendiente, featuresDesbloqueadas, isCompanyAdmin, isAdmin, jpLoaded, perfilCargado } = useProfile()
  const location = useLocation()
  const isRecoveryMode = useRecoveryMode()

  let allowCompetencyBridge = false
  const lowerPath = location.pathname.toLowerCase()
  const searchParams = new URLSearchParams(location.search)
  if (lowerPath === '/entrevista') {
    if (searchParams.get('competency') || searchParams.get('assessment')) {
      allowCompetencyBridge = true
    } else {
      try {
        const raw = sessionStorage.getItem('entrevista_prefill')
        const parsed = raw ? JSON.parse(raw) : null
        allowCompetencyBridge = Boolean(parsed?.competencyId || parsed?.assessmentId)
      } catch {
        allowCompetencyBridge = false
      }
    }
  } else if (lowerPath === '/biblioteca') {
    allowCompetencyBridge = String(searchParams.get('guide') || '').startsWith('guide-')
  }

  return applyDecision(evaluateOnboarding({
    loading, pathname: location.pathname, isRecoveryMode,
    isCompanyAdmin, isAdmin, jpLoaded, perfilCargado, onboardingPendiente, featuresDesbloqueadas,
    allowCompetencyBridge,
  }), children)
}

function PrivateRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (!user) {
    return <Navigate to="/auth" replace />
  }
  return <OnboardingGuard>{children}</OnboardingGuard>
}

function BienvenidaRoute({ children }) {
  const { user, loading } = useAuth()
  const { onboardingPendiente, perfilCargado } = useProfile()
  return applyDecision(evaluateBienvenida({ loading, perfilCargado, user, onboardingPendiente }), children)
}

const GUARDS = { public: PublicRoute, private: PrivateRoute, bienvenida: BienvenidaRoute }

// Construye el elemento de una entrada del registry: redirect, o componente (con sus
// props) envuelto en su guard si tiene uno.
function buildElement(route) {
  if (route.redirectTo) return <Navigate to={route.redirectTo} replace />
  const Component = route.Component
  let element = <Component {...(route.props || {})} />
  const Guard = GUARDS[route.guard]
  if (Guard) element = <Guard>{element}</Guard>
  return element
}

// Layout con sidebar para páginas de app
function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  return (
    <div className="min-h-screen bg-surface">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex flex-col min-h-screen md:pl-64">
        <Header onMenuToggle={() => setSidebarOpen(o => !o)} />
        <main className="flex-1 bg-surface pb-24 md:pb-8">
          {children}
        </main>
      </div>
      <AiChatBot />
      <ExitPulseReminderModal />
    </div>
  )
}

// Layout limpio para Landing, Auth, Activación y Consola HR (sin chatbot en flujos previos al ingreso ni administración)
function FullLayout({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      {children}
      {user && shouldShowCandidateChat(location.pathname) && <AiChatBot />}
    </div>
  )
}

const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000

function SessionTimeoutGuard() {
  const { user, session, logout, isRecovering } = useAuth()
  const { isAdmin, isCompanyAdmin, perfilCargado } = useProfile()
  const location = useLocation()
  const navigate = useNavigate()
  const { t } = useTranslation('common')

  const lowerPath = location.pathname.toLowerCase()
  const isRecoveryPath = lowerPath.startsWith('/reset-password')
  const isActivacionPath = lowerPath.endsWith('/activar')
  const isAdminPath = lowerPath.startsWith('/admin')

  const enabled = Boolean(
    user?.id &&
    perfilCargado &&
    !isRecovering &&
    !isRecoveryPath &&
    !isActivacionPath &&
    !isAdminPath
  )
  const timeoutMs = resolveIdleTimeoutMs({ isAdmin, isCompanyAdmin })

  const handleTimeout = async (reason) => {
    const wasHr = isCompanyAdmin || lowerPath.startsWith('/empresa-admin')
    await logout()
    if (reason !== 'manual') {
      toast(t('sessionTimeout.closedByInactivity'), { duration: 6000 })
    }
    navigate(wasHr ? '/acceso-empresas' : '/auth', { replace: true })
  }

  const { isWarning, secondsLeft, continueSession, logoutNow } = useIdleSessionTimeout({
    enabled,
    scope: 'app',
    userId: user?.id ?? null,
    timeoutMs,
    onTimeout: handleTimeout,
  })

  useEffect(() => {
    const canHeartbeat = enabled && !isAdmin && Boolean(session?.access_token)
    if (!canHeartbeat) return undefined
    const rawBase = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
    const apiUrl = /^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`

    const sendHeartbeat = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      fetch(`${apiUrl}/api/events/session-heartbeat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ minutes: 5 }),
      }).catch(() => {})
    }

    const intervalId = window.setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS)
    return () => window.clearInterval(intervalId)
  }, [enabled, isAdmin, isCompanyAdmin, session?.access_token])

  return (
    <SessionTimeoutModal
      open={isWarning}
      secondsLeft={secondsLeft}
      onContinue={continueSession}
      onLogout={logoutNow}
    />
  )
}

function LiveTelemetryTracker() {
  const { session } = useAuth()
  const location = useLocation()

  useEffect(() => {
    const token = session?.access_token
    const pathname = location.pathname || '/'
    if (!token || pathname.startsWith('/admin')) return undefined
    const rawBase = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
    const apiUrl = /^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`

    const now = Date.now()
    if (
      window.__elviaLastPvPath === pathname &&
      window.__elviaLastPvAt &&
      now - window.__elviaLastPvAt < 10000
    ) {
      return undefined
    }
    window.__elviaLastPvPath = pathname
    window.__elviaLastPvAt = now

    fetch(`${apiUrl}/api/events/page-view`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ page: pathname }),
    }).catch(() => {})
    return undefined
  }, [location.pathname, session?.access_token])

  useEffect(() => {
    const rawBase = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
    const apiUrl = /^https?:\/\//i.test(rawBase) ? rawBase : `https://${rawBase}`
    const seen = new Map()

    const reportError = (message, errorCode) => {
      const msg = String(message || '').trim()
      if (!msg) return
      if (/ResizeObserver loop|Script error\.|extension/i.test(msg)) return
      const now = Date.now()
      const key = msg.slice(0, 120)
      if (seen.has(key) && now - seen.get(key) < 60000) return
      seen.set(key, now)

      const headers = { 'Content-Type': 'application/json' }
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
      fetch(`${apiUrl}/api/events/client-error`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          route: window.location.pathname || '/',
          message: msg.slice(0, 400),
          errorCode: errorCode || 'JS_ERROR',
        }),
      }).catch(() => {})
    }

    const onError = (ev) => reportError(ev?.message || ev?.error?.message, ev?.error?.name || 'WINDOW_ERROR')
    const onRejection = (ev) => {
      const reason = ev?.reason
      const msg = typeof reason === 'string' ? reason : reason?.message
      reportError(msg, reason?.name || 'UNHANDLED_REJECTION')
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [session?.access_token])

  return null
}

export default function App() {
  const { isRecovering } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // ── BLOQUEO Y REDIRECCIÓN DE SEGURIDAD (NUCLEAR) ──
  // 1. Si aterrizamos en cualquier parte (?forgot=1, /, etc) con un token de recuperación,
  // forzamos la navegación a la ruta dedicada.
  useEffect(() => {
    const isRecoveryMode = sessionStorage.getItem('elvia_recovery_mode') === 'true' || isRecovering || location.hash.includes('type=recovery')
    // /activar pages handle their own recovery tokens (B2B activation flow)
    const isActivacionPath = location.pathname.toLowerCase().endsWith('/activar')
    if (isRecoveryMode && !location.pathname.startsWith('/reset-password') && !isActivacionPath) {
      const savedHash = sessionStorage.getItem('elvia_recovery_hash') || ''
      navigate('/reset-password' + (location.hash || savedHash), { replace: true })
    }
  }, [location, navigate, isRecovering])

  // 2. Si ya estamos en la ruta correcta, BLOQUEAR para que nada nos saque.
  if (location.pathname.toLowerCase().startsWith('/reset-password')) {
    return (
      <div className="min-h-screen bg-surface">
        <ResetPassword />
      </div>
    )
  }

  const isFullLayout = classifyLayout(location.pathname) === 'full'

  const routes = (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {ROUTES.map((route) => (
          <Route key={route.path} path={route.path} element={buildElement(route)} />
        ))}
      </Routes>
    </Suspense>
  )

  return (
    <IconContext.Provider value={{ weight: 'duotone' }}>
      <ErrorBoundary>
        <>
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: '#111827',
                color: '#fff',
                border: '1px solid #1f2937',
                borderRadius: '1rem',
                fontSize: '13px',
                fontFamily: "'Elms Sans', system-ui, sans-serif"
              },
              success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
              error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } }
            }}
          />
          {isFullLayout ? <FullLayout>{routes}</FullLayout> : <AppLayout>{routes}</AppLayout>}
          <SessionTimeoutGuard />
          <LiveTelemetryTracker />
          <CookieConsent />
        </>
      </ErrorBoundary>
    </IconContext.Provider>
  )
}
