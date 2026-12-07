// Guard de inactividad por rol (SOC 2 / OWASP ASVS) con sincronización entre
// pestañas, verificación por reloj real ante pestañas dormidas/cerradas y ventana
// de advertencia de 60 segundos antes del cierre automático.
import { useCallback, useEffect, useRef, useState } from 'react'

export const IDLE_TIMEOUT_MS = {
  admin: 15 * 60 * 1000,       // 15 minutos — Super Admin / Staff interno
  hr: 15 * 60 * 1000,          // 15 minutos — Portal Corporativo RR. HH.
  participant: 30 * 60 * 1000, // 30 minutos — Participantes
}

export const WARNING_WINDOW_MS = 60 * 1000
export const ACTIVITY_THROTTLE_MS = 5 * 1000
export const SESSION_ACTIVITY_EVENT = 'elvia:session-activity'

const DOM_ACTIVITY_EVENTS = [
  'pointerdown',
  'keydown',
  'mousemove',
  'scroll',
  'touchstart',
  'wheel',
]

export function resolveIdleTimeoutMs({ isAdmin = false, isCompanyAdmin = false } = {}) {
  if (isAdmin) return IDLE_TIMEOUT_MS.admin
  if (isCompanyAdmin) return IDLE_TIMEOUT_MS.hr
  return IDLE_TIMEOUT_MS.participant
}

export function getStorageKeys(scope = 'app') {
  const safeScope = String(scope || 'app').trim() || 'app'
  return {
    activityKey: `elvia_session_last_activity_${safeScope}`,
    ownerKey: `elvia_session_owner_${safeScope}`,
  }
}

export function readSessionActivity(scope, userId) {
  if (!userId) return null
  try {
    const { activityKey, ownerKey } = getStorageKeys(scope)
    const storedOwner = localStorage.getItem(ownerKey)
    if (storedOwner !== String(userId)) return null
    const rawTs = localStorage.getItem(activityKey)
    const parsed = Number(rawTs)
    if (!Number.isFinite(parsed) || parsed <= 0) return null
    return parsed
  } catch {
    return null
  }
}

export function markSessionActivity(scope, userId, now = Date.now()) {
  if (!userId) return
  try {
    const { activityKey, ownerKey } = getStorageKeys(scope)
    localStorage.setItem(ownerKey, String(userId))
    localStorage.setItem(activityKey, String(now))
  } catch {
    // Silenciar errores de almacenamiento restringido
  }
}

export function clearSessionActivity(scope) {
  try {
    const { activityKey, ownerKey } = getStorageKeys(scope)
    localStorage.removeItem(ownerKey)
    localStorage.removeItem(activityKey)
  } catch {
    // Silenciar errores de almacenamiento restringido
  }
}

export function isSessionIdleExpired(scope, userId, timeoutMs, now = Date.now()) {
  if (!userId || !Number.isFinite(timeoutMs) || timeoutMs <= 0) return false
  const storedTs = readSessionActivity(scope, userId)
  if (storedTs === null) return false
  return now - storedTs >= timeoutMs
}

export function dispatchSessionActivity() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(SESSION_ACTIVITY_EVENT))
}

export function useIdleSessionTimeout({
  enabled = false,
  scope = 'app',
  userId = null,
  timeoutMs = IDLE_TIMEOUT_MS.participant,
  warningMs = WARNING_WINDOW_MS,
  onTimeout,
}) {
  const [isWarning, setIsWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(1, Math.ceil(warningMs / 1000)))

  const onTimeoutRef = useRef(onTimeout)
  const lastActivityRef = useRef(Date.now())
  const lastWriteThrottleRef = useRef(0)
  const isWarningRef = useRef(false)
  const triggeredRef = useRef(false)

  useEffect(() => {
    onTimeoutRef.current = onTimeout
  }, [onTimeout])

  useEffect(() => {
    if (!enabled || !userId || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      isWarningRef.current = false
      triggeredRef.current = false
      setIsWarning(false)
      setSecondsLeft(Math.max(1, Math.ceil(warningMs / 1000)))
      return undefined
    }

    triggeredRef.current = false
    const nowInit = Date.now()
    const stored = readSessionActivity(scope, userId)

    if (stored !== null && nowInit - stored >= timeoutMs) {
      triggeredRef.current = true
      isWarningRef.current = false
      setIsWarning(false)
      setSecondsLeft(0)
      clearSessionActivity(scope)
      onTimeoutRef.current?.('expired_away')
      return undefined
    }

    if (stored !== null) {
      lastActivityRef.current = stored
    } else {
      lastActivityRef.current = nowInit
      markSessionActivity(scope, userId, nowInit)
    }

    const effectiveWarningMs = Math.min(warningMs, timeoutMs)
    const { activityKey } = getStorageKeys(scope)

    const triggerTimeout = (reason) => {
      if (triggeredRef.current) return
      triggeredRef.current = true
      isWarningRef.current = false
      setIsWarning(false)
      setSecondsLeft(0)
      clearSessionActivity(scope)
      onTimeoutRef.current?.(reason)
    }

    const evaluate = () => {
      if (triggeredRef.current) return
      const storedNow = readSessionActivity(scope, userId)
      if (storedNow !== null && storedNow > lastActivityRef.current) {
        lastActivityRef.current = storedNow
      }

      const elapsed = Date.now() - lastActivityRef.current
      const remaining = timeoutMs - elapsed

      if (remaining <= 0) {
        triggerTimeout('idle_timeout')
        return
      }

      if (remaining <= effectiveWarningMs) {
        isWarningRef.current = true
        setIsWarning(true)
        setSecondsLeft(Math.max(1, Math.ceil(remaining / 1000)))
        return
      }

      if (isWarningRef.current) {
        isWarningRef.current = false
        setIsWarning(false)
      }
      setSecondsLeft(Math.max(1, Math.ceil(effectiveWarningMs / 1000)))
    }

    const handleDomActivity = () => {
      // Mientras el aviso esté abierto, movimientos accidentales NO cierran el modal;
      // solo los botones explícitos, otra pestaña o un heartbeat de actividad real.
      if (triggeredRef.current || isWarningRef.current) return
      const now = Date.now()
      if (now - lastWriteThrottleRef.current < ACTIVITY_THROTTLE_MS) return
      lastWriteThrottleRef.current = now
      lastActivityRef.current = now
      markSessionActivity(scope, userId, now)
    }

    const handleExplicitActivity = () => {
      if (triggeredRef.current) return
      const now = Date.now()
      lastWriteThrottleRef.current = now
      lastActivityRef.current = now
      markSessionActivity(scope, userId, now)
      if (isWarningRef.current) {
        isWarningRef.current = false
        setIsWarning(false)
        setSecondsLeft(Math.max(1, Math.ceil(effectiveWarningMs / 1000)))
      }
    }

    const handleStorage = (event) => {
      if (event.key !== activityKey) return
      const nextTs = readSessionActivity(scope, userId)
      if (nextTs !== null && nextTs > lastActivityRef.current) {
        lastActivityRef.current = nextTs
        isWarningRef.current = false
        setIsWarning(false)
        evaluate()
      }
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return
      evaluate()
    }

    evaluate()

    DOM_ACTIVITY_EVENTS.forEach((evt) => {
      window.addEventListener(evt, handleDomActivity, { passive: true })
    })
    window.addEventListener(SESSION_ACTIVITY_EVENT, handleExplicitActivity)
    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)

    const intervalId = window.setInterval(evaluate, 1000)

    return () => {
      window.clearInterval(intervalId)
      DOM_ACTIVITY_EVENTS.forEach((evt) => {
        window.removeEventListener(evt, handleDomActivity)
      })
      window.removeEventListener(SESSION_ACTIVITY_EVENT, handleExplicitActivity)
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
    }
  }, [enabled, scope, userId, timeoutMs, warningMs])

  const continueSession = useCallback(() => {
    if (!enabled || !userId) return
    const now = Date.now()
    lastWriteThrottleRef.current = now
    lastActivityRef.current = now
    markSessionActivity(scope, userId, now)
    isWarningRef.current = false
    setIsWarning(false)
    setSecondsLeft(Math.max(1, Math.ceil(warningMs / 1000)))
  }, [enabled, scope, userId, warningMs])

  const logoutNow = useCallback(() => {
    if (triggeredRef.current) return
    triggeredRef.current = true
    isWarningRef.current = false
    setIsWarning(false)
    setSecondsLeft(0)
    clearSessionActivity(scope)
    onTimeoutRef.current?.('manual')
  }, [scope])

  return { isWarning, secondsLeft, continueSession, logoutNow }
}
