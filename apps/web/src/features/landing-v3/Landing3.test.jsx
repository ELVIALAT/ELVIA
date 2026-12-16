// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach, beforeAll } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))
vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: null }),
}))
vi.mock('../landing/api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    landingApi: {
      getLandingConfig: vi.fn(async () => []),
      getLandingExperience: vi.fn(async () => ({
        seo_title: '',
        seo_meta_description: '',
        landing_edition: 'executive',
        landing_focus: 'hr_corporate',
      })),
      getPublicLocale: vi.fn(async () => ({ country: 'MX', defaultLang: 'es' })),
      trackVisit: vi.fn(),
      sendContactoComercial: vi.fn(async () => ({ ok: true })),
    },
  }
})
vi.mock('../../services/authService', () => ({
  supabase: {
    auth: {
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn(async () => ({ data: { currentLevel: 'aal1' } })),
        listFactors: vi.fn(async () => ({ data: { totp: [] } })),
      },
    },
  },
}))

import { landingApi } from '../landing/api'
import { LANDING_V3_COPY, applyV3BrandTerms } from './i18n'
import Landing3 from '../../pages/Landing3'

function collectSchemaPaths(val, prefix = '') {
  if (Array.isArray(val)) {
    const entries = [`${prefix}:array(${val.length})`]
    val.forEach((item, idx) => {
      entries.push(...collectSchemaPaths(item, `${prefix}[${idx}]`))
    })
    return entries
  }
  if (val && typeof val === 'object') {
    const entries = []
    for (const key of Object.keys(val).sort()) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key
      entries.push(...collectSchemaPaths(val[key], nextPrefix))
    }
    return entries
  }
  return [`${prefix}:${typeof val}`]
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.clearAllMocks()
})

describe('Landing3 oficial (elvia.lat) — Paridad ES/EN, módulos interactivos y captura B2B', () => {
  test('paridad estructural 100% exacta entre LANDING_V3_COPY.es y en, y normalización de marca Inteligencia ELVIA', () => {
    expect(collectSchemaPaths(LANDING_V3_COPY.en)).toEqual(collectSchemaPaths(LANDING_V3_COPY.es))
    expect(LANDING_V3_COPY.es.programa.steps).toHaveLength(3)
    expect(LANDING_V3_COPY.es.perspectivas.items).toHaveLength(3)

    const transformed = applyV3BrandTerms({
      a: 'Nuestra ELVIA IA analiza tu trayectoria',
      b: 'Conectado con ELVIA IA 24/7',
      c: 'Powered by ELVIA AI',
    })
    expect(transformed.a).toBe('Inteligencia ELVIA analiza tu trayectoria')
    expect(transformed.b).toBe('Conectado con Inteligencia ELVIA 24/7')
    expect(transformed.c).toBe('Powered by ELVIA Intelligence')
  })

  test('renderiza contenido oficial en ES, registra trackVisit, interactúa con Rueda/Diferenciales/Valor/Seguridad y cambia a EN', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing3 modoComercial={true} />
      </MemoryRouter>,
    )

    expect(landingApi.trackVisit).toHaveBeenCalledTimes(1)
    expect(screen.getAllByText(/Inteligencia ELVIA/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Acompañadas en Centroamérica y LATAM/i).length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/\bELVIA IA\b/i)
    expect(document.body.textContent).not.toMatch(/CALATAM/i)

    // Rueda orbital: 11 nodos (centro + 10 satélites) y cambio de escenario
    const stage = screen.getByTestId('orbital-live-stage')
    expect(within(stage).getByText(/Autoconocimiento Estratégico/i)).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /CV Harvard/i })[0])
    expect(within(stage).getByText(/Generador Inteligente de CVs/i)).toBeTruthy()

    // Diferenciales 3 vistas y pausa de recorrido de rutas
    const diff = screen.getByTestId('landing-diff-preview')
    fireEvent.click(within(diff).getByRole('tab', { name: /Diferentes caminos de búsqueda/i }))
    expect(within(diff).getByTestId('routes-tour-toggle')).toBeTruthy()
    fireEvent.click(within(diff).getByRole('button', { name: /Consultoría/i }))
    expect(within(diff).getByTestId('landing-route-detail').textContent).not.toMatch(/Nuestra Inteligencia ELVIA/i)

    // Valor Consolidado 4 pilares y Seguridad ficha técnica
    fireEvent.click(screen.getByRole('tab', { name: /Marca empleadora/i }))
    expect(screen.getByTestId('esg-pillars-grid')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Ver ficha técnica para TI/i }))
    expect(screen.getByTestId('security-tech-specs')).toBeTruthy()

    // Cambio a inglés
    fireEvent.click(screen.getAllByRole('button', { name: 'EN' })[0])
    await waitFor(() => {
      expect(screen.getAllByText(/ELVIA Intelligence/i).length).toBeGreaterThan(0)
      expect(screen.getAllByText(/Central America & LATAM/i).length).toBeGreaterThan(0)
      expect(screen.getAllByText(/Corporate HR Portal \+ ELVIA Indicator/i).length).toBeGreaterThan(0)
    })
  })

  test('valida formato de correo en formulario comercial, pre-carga ?ref= sin etiqueta v3 y permite enviar vía Bot flotante', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter initialEntries={['/?ref=AMB-TEST-1234']}>
        <Landing3 modoComercial={true} />
      </MemoryRouter>,
    )

    const refInput = screen.getByLabelText(/Código de referido/i)
    expect(refInput.value).toBe('AMB-TEST-1234')

    fireEvent.change(screen.getByLabelText(/Nombre completo/i), { target: { value: 'Carlos Vega' } })
    fireEvent.change(screen.getByLabelText(/^Compañía \*/i), { target: { value: 'Grupo Norte' } })
    fireEvent.change(screen.getByLabelText(/Teléfono o WhatsApp/i), { target: { value: '+52 55 1234 5678' } })

    // Correo inválido -> bloqueado en cliente
    fireEvent.change(screen.getByLabelText(/Correo corporativo/i), { target: { value: 'correo-invalido' } })
    fireEvent.click(screen.getByRole('button', { name: /Enviar solicitud/i }))
    expect(screen.getByText(/ingresa un correo electrónico válido/i)).toBeTruthy()
    expect(landingApi.sendContactoComercial).not.toHaveBeenCalled()

    // Correo válido + intención "No, solo información" -> envía limpio sin · v3
    fireEvent.change(screen.getByLabelText(/Correo corporativo/i), { target: { value: 'carlos@gruponorte.com' } })
    fireEvent.click(screen.getByRole('button', { name: /No, solo información/i }))
    fireEvent.click(screen.getByRole('button', { name: /Enviar solicitud/i }))

    await waitFor(() => {
      expect(landingApi.sendContactoComercial).toHaveBeenCalledTimes(1)
    })
    const payload = landingApi.sendContactoComercial.mock.calls[0][0]
    expect(payload.referral_code).toBe('AMB-TEST-1234')
    expect(payload.mensaje).toContain('[Compañía · Idioma: ES]')
    expect(payload.mensaje).not.toContain('· v3')

    // Bot flotante estático
    fireEvent.click(screen.getByRole('button', { name: /Abrir asistente de contacto ELVIA/i }))
    expect(screen.getByRole('complementary', { name: /Asistente ELVIA/i })).toBeTruthy()
  })
})
