// features/landing/useLandingLocale.js
// Resolución de idioma ES ↔ EN sin PII para la Landing pública:
//   1. Preferencia manual guardada en localStorage (`elvia_landing_lang`)
//   2. Idioma del navegador (si es español, respeta ES incluso desde EE. UU. — US Hispanic)
//   3. País de conexión vía GET /api/public/locale (CF-IPCountry / x-country, sin IP)
//   4. Fallback seguro: 'es'
import { useEffect, useState, useCallback } from 'react'
import i18n from '../../i18n'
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
  const [lang, setLangState] = useState(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      return resolveInitialLang({ saved, browserLang: detectBrowserLang() })
    } catch {
      return 'es'
    }
  })

  // Confirmar país vía header edge (/api/public/locale) solo si el usuario no fijó preferencia manual
  useEffect(() => {
    let active = true
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      if (saved === 'es' || saved === 'en') return undefined
    } catch { /* noop */ }

    const browserLang = detectBrowserLang()
    // Si el navegador ya está en español (LATAM o US Hispanic), no sobreescribir
    if (browserLang === 'es') return undefined

    landingApi.getPublicLocale().then((geo) => {
      if (!active || !geo?.defaultLang) return
      const resolved = resolveInitialLang({ browserLang, serverDefault: geo.defaultLang })
      setLangState(resolved)
    })

    return () => { active = false }
  }, [])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang
    }
    if (i18n.language !== lang) {
      i18n.changeLanguage(lang)
    }
  }, [lang])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const syncExternal = (e) => {
      const next = e?.detail
      if (next === 'es' || next === 'en') {
        setLangState((prev) => (prev === next ? prev : next))
      }
    }
    window.addEventListener('elvia-lang-change', syncExternal)
    return () => window.removeEventListener('elvia-lang-change', syncExternal)
  }, [])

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

  return {
    lang,
    setLang,
    toggleLang,
    t: DICT[lang] || ES,
  }
}
