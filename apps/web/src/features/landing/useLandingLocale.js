// features/landing/useLandingLocale.js
// Resolución de idioma ES ↔ EN sin PII para la Landing pública:
//   1. Si corre dentro de <LocaleProvider>, delega en LocaleContext para evitar conflictos con tenants bloqueados
//   2. Preferencia manual guardada en localStorage (`elvia_landing_lang`)
//   3. Idioma del navegador (si es español, respeta ES incluso desde EE. UU. — US Hispanic)
//   4. País de conexión vía GET /api/public/locale (CF-IPCountry / x-country, sin IP)
//   5. Fallback seguro: 'es'
import { useEffect, useState, useCallback, useContext } from 'react'
import i18n from '../../i18n'
import { LocaleReactContext } from '../../context/LocaleStore'
import { ES } from './i18n/es'
import { EN } from './i18n/en'
import { landingApi } from './api'

export const STORAGE_KEY = 'elvia_landing_lang'
const DICT = { es: ES, en: EN }

export function detectBrowserLang(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return null
  const list = Array.isArray(nav.languages) && nav.languages.length
    ? nav.languages
    : (nav.language ? [nav.language] : [])
  const first = String(list[0] || '').toLowerCase()
  if (first.startsWith('es')) return 'es'
  if (first.startsWith('en')) return 'en'
  return null
}

export function resolveInitialLang({ saved = null, browserLang = null, serverDefault = null } = {}) {
  if (saved === 'es' || saved === 'en') return saved
  // Respetar US Hispanic: si el navegador está en español, mantener español aunque el país sea US
  if (browserLang === 'es') return 'es'
  if (serverDefault === 'es' || serverDefault === 'en') return serverDefault
  if (browserLang === 'en') return 'en'
  return 'es'
}

export function useLandingLocale() {
  const localeCtx = useContext(LocaleReactContext)
  const hasProvider = Boolean(localeCtx)

  const [lang, setLangState] = useState(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      return resolveInitialLang({ saved, browserLang: detectBrowserLang() })
    } catch {
      return 'es'
    }
  })

  // Confirmar país vía header edge (/api/public/locale) solo en uso standalone y sin preferencia manual
  useEffect(() => {
    if (hasProvider) return undefined
    let active = true
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      if (saved === 'es' || saved === 'en') return undefined
    } catch { /* noop */ }

    const browserLang = detectBrowserLang()
    if (browserLang === 'es') return undefined

    landingApi.getPublicLocale().then((geo) => {
      if (!active || !geo?.defaultLang) return
      const resolved = resolveInitialLang({ browserLang, serverDefault: geo.defaultLang })
      setLangState(resolved)
    })

    return () => { active = false }
  }, [hasProvider])

  useEffect(() => {
    if (hasProvider) return
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang
    }
    if (i18n.language !== lang) {
      i18n.changeLanguage(lang)
    }
  }, [lang, hasProvider])

  useEffect(() => {
    if (hasProvider || typeof window === 'undefined') return undefined
    const syncExternal = (e) => {
      const next = e?.detail
      if (next === 'es' || next === 'en') {
        setLangState((prev) => (prev === next ? prev : next))
      }
    }
    window.addEventListener('elvia-lang-change', syncExternal)
    return () => window.removeEventListener('elvia-lang-change', syncExternal)
  }, [hasProvider])

  const setLang = useCallback((next) => {
    if (next !== 'es' && next !== 'en') return
    setLangState(next)
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, next)
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('elvia-lang-change', { detail: next }))
    } catch { /* noop */ }
  }, [])

  const toggleLang = useCallback(() => {
    setLang(lang === 'es' ? 'en' : 'es')
  }, [lang, setLang])

  const activeLang = localeCtx ? localeCtx.locale : lang
  return {
    lang: activeLang,
    setLang: localeCtx ? localeCtx.setLocale : setLang,
    toggleLang: localeCtx ? localeCtx.toggleLocale : toggleLang,
    t: DICT[activeLang] || ES,
  }
}
