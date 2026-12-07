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

  test('renderiza Hero limpio con Arco Puente, Bento interactivo de Trayectoria, Rueda centrada en Persona, Comunidad con foto cálida y Métricas dinámicas', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/propuesta-v2']}>
        <LandingPropuestaV2 />
      </MemoryRouter>
    )

    expect(shouldShowCandidateChat('/propuesta-v2')).toBe(false)
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')

    // Hero sin los 2 botones extra y sin foto IA; con Arco Puente y los 4 caminos interactivos
    const heroSec = container.querySelector('#v2-hero')
    expect(heroSec.querySelector('img')).toBeNull()
    expect(within(heroSec).queryByRole('button', { name: /Solicitar información/i })).toBeNull()
    expect(within(heroSec).getByText(/Nos adaptamos a tus requerimientos desde una persona/i)).toBeTruthy()
    const bridge = within(heroSec).getByTestId('elvia-bridge-canvas')
    expect(bridge).toBeTruthy()
    fireEvent.click(within(bridge).getByRole('button', { name: 'Consultoría' }))
    expect(within(bridge).getByText(/Empaquetado de experiencia en servicios independientes/i)).toBeTruthy()

    // Trayectoria bento 2x2 interactiva con placeholders X
    const trackGrid = screen.getByTestId('track-record-grid')
    expect(within(trackGrid).getByRole('button', { name: /\+X años/i })).toBeTruthy()
    expect(within(trackGrid).getByRole('button', { name: /\+X personas/i })).toBeTruthy()
    expect(within(trackGrid).getByRole('button', { name: /X meses/i })).toBeTruthy()
    const desde1Btn = within(trackGrid).getByRole('button', { name: /Desde 1/i })
    fireEvent.click(desde1Btn)
    expect(screen.getByTestId('track-record-detail').textContent).toContain('Escalabilidad flexible por persona')

    // Rueda Orbital con "Persona" en el centro (no "Núcleo") y sin sección redundante #v2-diferenciales
    const orbitSec = container.querySelector('#v2-ecosistema')
    expect(within(orbitSec).getAllByRole('button', { name: 'Persona' }).length).toBeGreaterThanOrEqual(1)
    expect(within(orbitSec).queryByRole('button', { name: 'Núcleo' })).toBeNull()
    expect(container.querySelector('#v2-diferenciales')).toBeNull()

    // Comunidad restaurada con fotografía cálida y red de aliados (sin CommunityNetworkCanvas)
    const comSection = container.querySelector('#v2-comunidad')
    expect(comSection.querySelector('img[src="/media/mentor-editorial.jpg"]')).toBeTruthy()
    expect(within(comSection).queryByTestId('community-network-canvas')).toBeNull()
    expect(within(comSection).getByText(/Headhunters y áreas de TA/i)).toBeTruthy()
    expect(within(comSection).getByText(/Empresas de reclutamiento \(opt-in\)/i)).toBeTruthy()

    // Métricas de mercado dinámicas con 4 botones interactivos
    const marketShowcase = screen.getByTestId('market-metrics-showcase')
    expect(within(marketShowcase).getByRole('tab', { name: /\+10%/i })).toBeTruthy()
    expect(within(marketShowcase).getByRole('tab', { name: /-50%/i })).toBeTruthy()
    expect(within(marketShowcase).getByRole('tab', { name: /2\.67x/i })).toBeTruthy()
    const reviewsTab = within(marketShowcase).getByRole('tab', { name: /83%/i })
    fireEvent.click(reviewsTab)
    expect(reviewsTab.getAttribute('aria-selected')).toBe('true')
    expect(within(marketShowcase).getByText('Glassdoor')).toBeTruthy()

    // Indicador ELVIA + 3 pasos en < 48 horas
    expect(screen.getByText(/Indicador ELVIA: clima de salida anónimo/i)).toBeTruthy()
    expect(screen.getByText(/Arranque sencillo en menos de 48 horas/i)).toBeTruthy()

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

    // Cambio a inglés traduce Rueda ("Person"), Hero ("starting from a single person") y placeholders
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(within(heroSec).getByText(/starting from a single person/i)).toBeTruthy()
    expect(within(orbitSec).getAllByRole('button', { name: 'Person' }).length).toBeGreaterThanOrEqual(1)
    expect(within(trackGrid).getByRole('button', { name: /\+X years/i })).toBeTruthy()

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

    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar otra consulta/i }))
    fireEvent.click(within(contactSec).getByRole('button', { name: /^Sí$/i }))
    expect(within(contactSec).getByRole('button', { name: '1-10' })).toBeTruthy()
  })
})
