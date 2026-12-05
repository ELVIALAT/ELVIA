// @vitest-environment jsdom
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { RESOURCES } from '../i18n'
import i18n from '../i18n'

const authState = { user: null }
const profileState = { perfil: null, refreshPerfil: vi.fn() }
const tenantState = { tenant: { id: null, default_locale: 'es', allow_user_locale_override: true } }
const updateProfileMock = vi.fn()
const getPublicLocaleMock = vi.fn(async () => null)

vi.mock('./AuthContext', () => ({ useAuth: () => authState }))
vi.mock('./ProfileContext', () => ({ useProfile: () => profileState }))
vi.mock('./TenantContext', () => ({ useTenant: () => tenantState }))
vi.mock('../features/profile/api', () => ({
  profileApi: { updateProfile: (...args) => updateProfileMock(...args) },
}))
vi.mock('../features/landing/api', () => ({
  landingApi: { getPublicLocale: () => getPublicLocaleMock() },
}))

import { LocaleProvider, useLocale, resolveEffectiveLocale } from './LocaleContext'
import { useLandingLocale, STORAGE_KEY } from '../features/landing/useLandingLocale'
import LanguageSwitch from '../components/common/LanguageSwitch'

function collectLeafKeys(obj, prefix = '') {
  const keys = []
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, path))
    } else {
      keys.push(path)
    }
  }
  return keys.sort()
}

function collectLeafValues(obj) {
  const vals = []
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      vals.push(...collectLeafValues(v))
    } else {
      vals.push(String(v))
    }
  }
  return vals
}

function Probe() {
  const { locale, canUserOverride, tenantDefaultLocale, setLocale } = useLocale()
  const { lang: landingLang } = useLandingLocale()
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="landingLang">{landingLang}</span>
      <span data-testid="override">{String(canUserOverride)}</span>
      <span data-testid="tenantDefault">{tenantDefaultLocale}</span>
      <button type="button" onClick={() => setLocale('es')}>force-es</button>
      <LanguageSwitch />
    </div>
  )
}

describe('resolveEffectiveLocale — precedencia híbrida', () => {
  test('tenant bloqueado (allowUserOverride: false) ignora preferencia de usuario y storage', () => {
    expect(resolveEffectiveLocale({
      userPreferredLocale: 'en',
      manualLocale: 'en',
      tenantDefaultLocale: 'es',
      allowUserOverride: false,
      hasTenantContext: true,
      browserLang: 'en',
      geoDefaultLang: 'en',
    })).toBe('es')

    expect(resolveEffectiveLocale({
      userPreferredLocale: 'es',
      manualLocale: 'es',
      tenantDefaultLocale: 'en',
      allowUserOverride: false,
      hasTenantContext: true,
      browserLang: 'es',
    })).toBe('en')
  })

  test('preferencia del usuario en DB gana sobre tenant default, browser y geo cuando override está permitido', () => {
    expect(resolveEffectiveLocale({
      userPreferredLocale: 'en',
      manualLocale: 'es',
      tenantDefaultLocale: 'es',
      allowUserOverride: true,
      hasTenantContext: true,
      browserLang: 'es',
      geoDefaultLang: 'es',
    })).toBe('en')
  })

  test('tenant default gana sobre navegador y geo para usuarios sin preferencia manual', () => {
    expect(resolveEffectiveLocale({
      userPreferredLocale: null,
      manualLocale: null,
      tenantDefaultLocale: 'en',
      allowUserOverride: true,
      hasTenantContext: true,
      browserLang: 'es',
      geoDefaultLang: 'es',
    })).toBe('en')
  })

  test('US Hispanic: navegador en español supera geolocalización US en B2C sin preferencia manual', () => {
    expect(resolveEffectiveLocale({
      userPreferredLocale: null,
      manualLocale: null,
      tenantDefaultLocale: 'es',
      allowUserOverride: true,
      hasTenantContext: false,
      browserLang: 'es',
      geoDefaultLang: 'en',
    })).toBe('es')
  })
})

describe('LocaleProvider y paridad ES/EN', () => {
  beforeEach(() => {
    localStorage.clear()
    authState.user = null
    profileState.perfil = null
    profileState.refreshPerfil = vi.fn()
    tenantState.tenant = { id: null, default_locale: 'es', allow_user_locale_override: true }
    updateProfileMock.mockReset()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    i18n.changeLanguage('es')
    if (typeof document !== 'undefined') document.documentElement.lang = 'es'
  })

  test('usuario autenticado con override habilitado guarda preferred_locale en DB al cambiar idioma', async () => {
    authState.user = { id: 'usr-1' }
    profileState.perfil = { id: 'usr-1', preferred_locale: null }
    tenantState.tenant = { id: 'co-1', default_locale: 'es', allow_user_locale_override: true }
    updateProfileMock.mockResolvedValue({ error: null })

    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    )

    expect(screen.getByTestId('locale').textContent).toBe('es')
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))

    await waitFor(() => expect(updateProfileMock).toHaveBeenCalledWith('usr-1', { preferred_locale: 'en' }))
    expect(screen.getByTestId('locale').textContent).toBe('en')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  test('cuando el tenant bloquea cambio, LanguageSwitch no se renderiza y respeta tenant.default_locale', () => {
    authState.user = { id: 'usr-2' }
    profileState.perfil = { id: 'usr-2', preferred_locale: 'es' }
    tenantState.tenant = { id: 'co-us', default_locale: 'en', allow_user_locale_override: false }

    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>
    )

    expect(screen.getByTestId('locale').textContent).toBe('en')
    expect(screen.getByTestId('landingLang').textContent).toBe('en')
    expect(screen.getByTestId('override').textContent).toBe('false')
    expect(screen.queryByRole('button', { name: 'ES' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'force-es' }))
    expect(updateProfileMock).not.toHaveBeenCalled()
    expect(screen.getByTestId('locale').textContent).toBe('en')
    expect(screen.getByTestId('landingLang').textContent).toBe('en')
  })

  test('todos los namespaces ES y EN tienen exactamente las mismas llaves, español neutro (sin voseo/vosotros) y cero ELVIA®/Optima', () => {
    const namespaces = Object.keys(RESOURCES.es)
    expect(Object.keys(RESOURCES.en).sort()).toEqual(namespaces.sort())
    const voseoOrPeninsularRe = /(?<![\p{L}])(vos|podés|tenés|contás|necesitás|querés|sabés|hacés|debés|venís|decís|sentís|mirá|fijate|ingresá|cargá|enviá|revisá|hablá|acá|vosotros|podéis|tenéis|necesitáis)(?![\p{L}])/iu
    const legacyBrandRe = /\bOptima\b/i

    for (const ns of namespaces) {
      const esKeys = collectLeafKeys(RESOURCES.es[ns])
      const enKeys = collectLeafKeys(RESOURCES.en[ns])
      expect(enKeys).toEqual(esKeys)

      const esValues = collectLeafValues(RESOURCES.es[ns])
      const enValues = collectLeafValues(RESOURCES.en[ns])
      const allText = [...esValues, ...enValues].join(' ')
      expect(allText).not.toContain('ELVIA®')
      expect(allText).not.toMatch(legacyBrandRe)

      for (const val of esValues) {
        expect(val).not.toMatch(voseoOrPeninsularRe)
      }
    }
  })
})
