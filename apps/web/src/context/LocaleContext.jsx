import { useCallback, useEffect, useMemo, useState } from 'react'
import i18n from '../i18n'
import { useAuth } from './AuthContext'
import { useProfile } from './ProfileContext'
import { useTenant } from './TenantContext'
import { profileApi } from '../features/profile/api'
import { landingApi } from '../features/landing/api'
import { detectBrowserLang, STORAGE_KEY } from '../features/landing/useLandingLocale'
import {
  SUPPORTED_LOCALES,
  normalizeLocale,
  resolveEffectiveLocale,
  LocaleReactContext,
  useLocale,
} from './LocaleStore'

export { SUPPORTED_LOCALES, normalizeLocale, resolveEffectiveLocale, useLocale }

function readStoredLocale() {
  try {
    if (typeof localStorage === 'undefined') return null
    return normalizeLocale(localStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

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

  useEffect(() => {
    setOptimisticUserLocale(null)
  }, [user?.id, perfil?.preferred_locale])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onLangChange = (event) => {
      const next = normalizeLocale(event?.detail)
      if (next) setManualLocale((prev) => (prev === next ? prev : next))
    }
    window.addEventListener('elvia-lang-change', onLangChange)
    return () => window.removeEventListener('elvia-lang-change', onLangChange)
  }, [])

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
    <LocaleReactContext.Provider value={value}>
      {children}
    </LocaleReactContext.Provider>
  )
}
