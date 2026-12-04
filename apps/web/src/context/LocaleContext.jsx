import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import i18n from '../i18n'
import { useAuth } from './AuthContext'
import { useProfile } from './ProfileContext'
import { useTenant } from './TenantContext'
import { profileApi } from '../features/profile/api'
import { landingApi } from '../features/landing/api'
import { detectBrowserLang, STORAGE_KEY } from '../features/landing/useLandingLocale'

export const SUPPORTED_LOCALES = ['es', 'en']

export function normalizeLocale(val) {
  return val === 'es' || val === 'en' ? val : null
}

/**
 * Precedencia híbrida global ELVIA:
 *   1. Si el tenant bloquea override (allowUserOverride === false) -> tenantDefaultLocale
 *   2. Preferencia explícita del usuario en DB (profiles.preferred_locale)
 *   3. Preferencia manual en localStorage (elvia_landing_lang)
 *   4. Idioma predeterminado del tenant (companies.default_locale) cuando hay contexto de tenant
 *   5. Idioma del navegador (respetando US Hispanic: navegador ES > geo US)
 *   6. País de conexión (/api/public/locale)
 *   7. Fallback seguro: 'es'
 */
export function resolveEffectiveLocale({
  userPreferredLocale = null,
  manualLocale = null,
  tenantDefaultLocale = null,
  allowUserOverride = true,
  hasTenantContext = false,
  browserLang = null,
  geoDefaultLang = null,
} = {}) {
  const tenantLocale = normalizeLocale(tenantDefaultLocale) || 'es'
  if (hasTenantContext && allowUserOverride === false) {
    return tenantLocale
  }

  const userPref = normalizeLocale(userPreferredLocale)
  if (userPref) return userPref

  const manual = normalizeLocale(manualLocale)
  if (manual) return manual

  if (hasTenantContext && normalizeLocale(tenantDefaultLocale)) {
    return tenantLocale
  }

  if (browserLang === 'es') return 'es'

  const geo = normalizeLocale(geoDefaultLang)
  if (geo) return geo

  if (browserLang === 'en') return 'en'
  return 'es'
}

function readStoredLocale() {
  try {
    if (typeof localStorage === 'undefined') return null
    return normalizeLocale(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

const LocaleContext = createContext(null)

export function LocaleProvider({ children }) {
  const { user } = useAuth()
  const { perfil, refreshPerfil } = useProfile()
  const { tenant } = useTenant()

  const [manualLocale, setManualLocale] = useState(readStoredLocale)
  const [optimisticUserLocale, setOptimisticUserLocale] = useState(null)
  const [geoDefaultLang, setGeoDefaultLang] = useState(null)
  const [savingLocale, setSavingLocale] = useState(false)

  const hasTenantContext = Boolean(tenant?.id)
  const tenantDefaultLocale = normalizeLocale(tenant?.default_locale) || 'es'
  const canUserOverride = !hasTenantContext || tenant?.allow_user_locale_override !== false

  // Reset optimistic user locale once user changes or profile refreshes with persisted value
  useEffect(() => {
    setOptimisticUserLocale(null)
  }, [user?.id, perfil?.preferred_locale])

  // Sync manual choices dispatched by standalone useLandingLocale toggles
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onLangChange = (event) => {
      const next = normalizeLocale(event?.detail)
      if (next) setManualLocale((prev) => (prev === next ? prev : next))
    }
    window.addEventListener('elvia-lang-change', onLangChange)
    return () => window.removeEventListener('elvia-lang-change', onLangChange)
  }, [])

  // Geo lookup only when no tenant, no explicit preference, and browser isn't Spanish
  useEffect(() => {
    let active = true
    if (hasTenantContext) return undefined
    if (normalizeLocale(perfil?.preferred_locale) || manualLocale) return undefined
    if (detectBrowserLang() === 'es') return undefined

    landingApi.getPublicLocale().then((geo) => {
      if (!active) return
      const next = normalizeLocale(geo?.defaultLang)
      if (next) setGeoDefaultLang(next)
    }).catch(() => {})

    return () => { active = false }
  }, [hasTenantContext, perfil?.preferred_locale, manualLocale])

  const browserLang = useMemo(() => detectBrowserLang(), [])
  const effectiveUserLocale = normalizeLocale(optimisticUserLocale || perfil?.preferred_locale)

  const locale = useMemo(() => resolveEffectiveLocale({
    userPreferredLocale: effectiveUserLocale,
    manualLocale,
    tenantDefaultLocale,
    allowUserOverride: canUserOverride,
    hasTenantContext,
    browserLang,
    geoDefaultLang,
  }), [
    effectiveUserLocale,
    manualLocale,
    tenantDefaultLocale,
    canUserOverride,
    hasTenantContext,
    browserLang,
    geoDefaultLang,
  ])

  // Keep i18next and <html lang> synchronized whenever effective locale changes
  useEffect(() => {
    if (i18n.language !== locale) {
      i18n.changeLanguage(locale)
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale
    }
  }, [locale])

  const setLocale = useCallback(async (nextLocale) => {
    const clean = normalizeLocale(nextLocale)
    if (!clean || !canUserOverride) return { ok: false, blocked: !canUserOverride }

    setManualLocale(clean)
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, clean)
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('elvia-lang-change', { detail: clean }))
      }
    } catch { /* noop */ }

    if (user?.id) {
      setOptimisticUserLocale(clean)
      setSavingLocale(true)
      try {
        const res = await profileApi.updateProfile(user.id, { preferred_locale: clean })
        if (res?.error) {
          return { ok: false, error: res.error }
        }
        refreshPerfil?.()
      } catch (err) {
        return { ok: false, error: err }
      } finally {
        setSavingLocale(false)
      }
    }

    return { ok: true }
  }, [canUserOverride, user?.id, refreshPerfil])

  const toggleLocale = useCallback(() => {
    return setLocale(locale === 'es' ? 'en' : 'es')
  }, [locale, setLocale])

  const value = useMemo(() => ({
    locale,
    setLocale,
    toggleLocale,
    canUserOverride,
    tenantDefaultLocale,
    savingLocale,
  }), [locale, setLocale, toggleLocale, canUserOverride, tenantDefaultLocale, savingLocale])

  return (
    <LocaleContext.Provider value={value}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  const ctx = useContext(LocaleContext)
  if (ctx) return ctx

  // Safe standalone fallback so tests rendering components outside <LocaleProvider> still work cleanly
  const current = normalizeLocale(i18n.language) || 'es'
  return {
    locale: current,
    canUserOverride: true,
    tenantDefaultLocale: 'es',
    savingLocale: false,
    setLocale: async (next) => {
      const clean = normalizeLocale(next)
      if (!clean) return { ok: false }
      await i18n.changeLanguage(clean)
      return { ok: true }
    },
    toggleLocale: async () => {
      const next = (normalizeLocale(i18n.language) || 'es') === 'es' ? 'en' : 'es'
      await i18n.changeLanguage(next)
      return { ok: true }
    },
  }
}
