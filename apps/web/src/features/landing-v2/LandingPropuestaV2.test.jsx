// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import LandingPropuestaV2 from '../../pages/LandingPropuestaV2'
import { V2_COPY } from './copy'
import { landingApi } from '../landing/api'
import { shouldShowCandidateChat } from '../../routes/decisions'

vi.mock('../landing/api', () => ({
  landingApi: {
    sendContactoComercial: vi.fn(async () => ({ ok: true })),
  },
}))

function collectKeyShape(obj, prefix = '') {
  if (Array.isArray(obj)) {
    return [prefix, ...obj.flatMap((item, i) => collectKeyShape(item, `${prefix}[${i}]`))]
  }
  if (obj && typeof obj === 'object') {
    return Object.keys(obj)
      .sort()
      .flatMap((k) => collectKeyShape(obj[k], prefix ? `${prefix}.${k}` : k))
  }
  return [prefix]
}

describe('LandingPropuestaV2 (/propuesta-v2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  test('V2_COPY mantiene paridad estructural 1:1 entre ES y EN, sin em-dashes, sin ELVIA® ni Optima', () => {
    expect(collectKeyShape(V2_COPY.es)).toEqual(collectKeyShape(V2_COPY.en))
    const rawJson = JSON.stringify(V2_COPY)
    expect(rawJson).not.toContain('—')
    expect(rawJson).not.toContain('ELVIA®')
    expect(rawJson).not.toMatch(/\bOptima\b/i)
  })

  test('renderiza propuesta editorial completa con X placeholders, Red de Headhunters/TA, Indicador ELVIA, meta noindex y traducción EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/propuesta-v2']}>
        <LandingPropuestaV2 />
      </MemoryRouter>
    )

    expect(shouldShowCandidateChat('/propuesta-v2')).toBe(false)

    const robotsMeta = document.querySelector('meta[name="robots"]')
    expect(robotsMeta?.getAttribute('content')).toBe('noindex, nofollow')

    // Enfoque en gerencia media hacia abajo, desde 1 persona y placeholders X
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/desde 1 persona hasta toda tu compañía/i)
    expect(screen.getByText('+X años')).toBeTruthy()
    expect(screen.getByText('+X personas')).toBeTruthy()
    expect(screen.getByText('X meses')).toBeTruthy()

    // Diferenciales interactivos (5 pilares)
    const diffSection = container.querySelector('#v2-diferenciales')
    const finTab = within(diffSection).getByRole('tab', { name: /Finanzas y liquidación/i })
    fireEvent.click(finTab)
    expect(finTab.getAttribute('aria-selected')).toBe('true')
    expect(within(diffSection).getByText(/Calculadora de liquidación/i)).toBeTruthy()

    // Comunidad y Red de Aliados en Headhunting + TA + Reclutamiento
    const comSection = container.querySelector('#v2-comunidad')
    expect(within(comSection).getByText(/Headhunters y áreas de Talent Acquisition \(TA\)/i)).toBeTruthy()
    expect(within(comSection).getAllByText(/Empresas de reclutamiento/i).length).toBeGreaterThan(0)

    // Indicador ELVIA anónimo visible + ficha de seguridad desplegable
    expect(screen.getByText(/Indicador ELVIA: inteligencia anónima/i)).toBeTruthy()
    const secToggle = screen.getByRole('button', { name: /Ver detalles técnicos de seguridad/i })
    fireEvent.click(secToggle)
    expect(screen.getByText(/PostgreSQL RLS/i)).toBeTruthy()

    // Invariantes Mobile-First y Craft Editorial
    expect(container.innerHTML).not.toContain('transition-all')
    expect(container.innerHTML).not.toMatch(/Sparkle/i)
    expect(document.body.textContent).not.toContain('—')
    expect(document.body.textContent).not.toContain('ELVIA®')
    const controls = Array.from(container.querySelectorAll('button, [role="tab"]'))
    expect(controls.length).toBeGreaterThan(0)
    for (const ctrl of controls) {
      expect(ctrl.className).toContain('min-h-[48px]')
    }

    // Cambio a inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/from 1 person to your entire company/i)
    expect(screen.getByText('+X years')).toBeTruthy()

    unmount()
    expect(document.querySelector('meta[name="robots"]')).toBeNull()
  })

  test('menú móvil cierra al tocar fuera y formulario progresivo valida intención 3 meses + ?ref=', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/propuesta-v2?ref=amb-v2-77aa']}>
        <LandingPropuestaV2 />
      </MemoryRouter>
    )

    // Menú móvil abre y cierra al tocar el backdrop
    fireEvent.click(screen.getByRole('button', { name: /Abrir menú de navegación/i }))
    const backdrop = screen.getByTestId('v2-mobile-nav-backdrop')
    fireEvent.click(backdrop)
    expect(screen.queryByTestId('v2-mobile-nav-backdrop')).toBeNull()

    const contactSec = container.querySelector('#contacto-comercial')
    expect(within(contactSec).getByLabelText(/Código de referido/i).value).toBe('AMB-V2-77AA')
    expect(within(contactSec).queryByRole('button', { name: '1-10' })).toBeNull()

    fireEvent.change(within(contactSec).getByLabelText(/Nombre completo/i), { target: { value: 'Elena Ruiz' } })
    fireEvent.change(within(contactSec).getByLabelText(/Compañía \*/i), { target: { value: 'Grupo Alfa' } })
    fireEvent.change(within(contactSec).getByLabelText(/Correo corporativo/i), { target: { value: 'elena@alfa.mx' } })
    fireEvent.change(within(contactSec).getByLabelText(/Teléfono o WhatsApp/i), { target: { value: '+52 55 1111 2222' } })

    // "No, solo información" envía directo sin pedir tamaño ni plazo
    fireEvent.click(within(contactSec).getByRole('button', { name: /No, solo información/i }))
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar solicitud/i }))

    await waitFor(() => {
      expect(landingApi.sendContactoComercial).toHaveBeenCalledWith(
        expect.objectContaining({
          referral_code: 'AMB-V2-77AA',
        })
      )
    })
    expect(landingApi.sendContactoComercial.mock.calls[0][0].mensaje).toContain('Intención: Solo información')

    // Elegir "Sí" abre y exige Personas, Cuándo y Nivel jerárquico
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar otra consulta/i }))
    fireEvent.click(within(contactSec).getByRole('button', { name: /^Sí$/i }))
    expect(within(contactSec).getByRole('button', { name: '1-10' })).toBeTruthy()
  })
})
