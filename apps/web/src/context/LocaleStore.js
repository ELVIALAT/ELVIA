import { createContext, useContext } from 'react'
import i18n from '../i18n'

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

export const LocaleReactContext = createContext(null)

export function useLocale() {
  const ctx = useContext(LocaleReactContext)
  if (ctx) return ctx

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
