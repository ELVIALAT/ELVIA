// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import LandingPropuestaV2 from '../../pages/LandingPropuestaV2'
import { V2_COPY, buildLanding2PrunedT } from './copy'
import { landingApi } from '../landing/api'
import { shouldShowCandidateChat } from '../../routes/decisions'

vi.mock('../landing/api', () => ({
  landingApi: {
    sendContactoComercial: vi.fn(async () => ({ ok: true })),
  },
}))

function collectKeyShape(obj, prefix = '') {
  if (Array.isArray(obj)) {
    return [`${prefix}:array(${obj.length})`, ...obj.flatMap((item, i) => collectKeyShape(item, `${prefix}[${i}]`))]
  }
  if (obj && typeof obj === 'object') {
    return Object.keys(obj)
      .sort()
      .flatMap((k) => collectKeyShape(obj[k], prefix ? `${prefix}.${k}` : k))
  }
  return [`${prefix}:${typeof obj}`]
}

describe('LandingPropuestaV2 (/propuesta-v2 · Landing 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
  })

  test('V2_COPY y buildLanding2PrunedT mantienen paridad 1:1 ES/EN, sin em-dashes, sin ELVIA®, Optima ni tenant', () => {
    expect(collectKeyShape(V2_COPY.es)).toEqual(collectKeyShape(V2_COPY.en))
    const prunedEs = buildLanding2PrunedT('es')
    const prunedEn = buildLanding2PrunedT('en')
    expect(collectKeyShape(prunedEs)).toEqual(collectKeyShape(prunedEn))

    const raw = JSON.stringify({ V2_COPY, prunedEs, prunedEn })
    expect(raw).not.toContain('—')
    expect(raw).not.toContain('ELVIA®')
    expect(raw).not.toMatch(/\bOptima\b/i)
    // Ningún texto público (fuera de techSpecs TI/Legal) contiene tenant
    const publicSafe = JSON.stringify({ V2_COPY, esHero: prunedEs.hero, enHero: prunedEn.hero, esExp: prunedEs.experiencia, enExp: prunedEn.experiencia })
    expect(publicSafe).not.toMatch(/tenant/i)
  })

  test('renderiza Landing 2 podada con Hero, Experiencia comprobada, Rueda Persona, 3 vistas diferenciales y franja Blog B2B', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/propuesta-v2']}>
        <LandingPropuestaV2 />
      </MemoryRouter>
    )

    expect(shouldShowCandidateChat('/propuesta-v2')).toBe(false)
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')

    // Hero podado con alcance Hispanoamérica + multilingüe + desde 1 persona + Indicador ELVIA
    const heroSec = container.querySelector('#landing-hero')
    expect(heroSec.textContent).toMatch(/gerencia media hacia abajo/i)
    expect(heroSec.textContent).toMatch(/Indicador ELVIA/i)
    expect(within(heroSec).getByTestId('hero-reach-strip').textContent).toMatch(/Hispanoamérica/i)
    expect(within(heroSec).getByTestId('hero-reach-strip').textContent).toMatch(/multilingüe \(ES \/ EN\)/i)

    // Experiencia comprobada con placeholders X
    const expGrid = screen.getByTestId('landing-experiencia-grid')
    expect(within(expGrid).getByRole('button', { name: /\+X años/i })).toBeTruthy()
    expect(within(expGrid).getByRole('button', { name: /\+X personas/i })).toBeTruthy()
    expect(within(expGrid).getByRole('button', { name: /X meses/i })).toBeTruthy()
    fireEvent.click(within(expGrid).getByRole('button', { name: /Desde 1/i }))
    expect(screen.getByTestId('landing-experiencia-detail').textContent).toMatch(/desde una persona/i)

    // Rueda Orbital centrada en Persona
    const orbitSec = container.querySelector('#solucion')
    expect(within(orbitSec).getAllByRole('button', { name: 'Persona' }).length).toBeGreaterThanOrEqual(1)

    // Nuevo componente PlataformaDiferencialesPreview (3 pestañas reales)
    const diffPreview = screen.getByTestId('v2-diff-preview')
    expect(within(diffPreview).getByText(/Finanzas de liquidación/i)).toBeTruthy()
    expect(within(diffPreview).getByText('9.5 meses')).toBeTruthy()
    expect(within(diffPreview).getByText(/Radar de Bienestar/i)).toBeTruthy()

    // Cambiar a pestaña 2: IA Bilingüe (ES/EN) + 4 Rutas
    fireEvent.click(within(diffPreview).getByRole('tab', { name: /IA Bilingüe/i }))
    expect(within(diffPreview).getByText(/94% compatibilidad con vacante/i)).toBeTruthy()
    fireEvent.click(within(diffPreview).getByRole('button', { name: 'EN' }))
    expect(within(diffPreview).getByText(/94% target role compatibility/i)).toBeTruthy()
    fireEvent.click(within(diffPreview).getByRole('button', { name: 'Consultoría' }))
    expect(within(diffPreview).getByTestId('v2-route-detail').textContent).toMatch(/servicios independientes/i)

    // Cambiar a pestaña 3: Portal RR. HH. + Indicador ELVIA
    fireEvent.click(within(diffPreview).getByRole('tab', { name: /Portal RR\. HH\. \+ Indicador ELVIA/i }))
    expect(within(diffPreview).getAllByText(/Anonimato k>=5/i).length).toBeGreaterThanOrEqual(1)
    expect(within(diffPreview).getByText(/Liderazgo y trato en la salida/i)).toBeTruthy()

    // Franja Blog Corporativo B2B
    const blogPreview = screen.getByTestId('v2-blog-preview')
    expect(within(blogPreview).getByText(/Blog Corporativo ELVIA/i)).toBeTruthy()
    expect(within(blogPreview).getByRole('button', { name: /Ver todos los artículos/i })).toBeTruthy()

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

    // Cambio global a inglés
    const header = container.querySelector('header')
    fireEvent.click(within(header).getByRole('button', { name: 'EN' }))
    expect(within(heroSec).getByText(/Self-managed career transition/i)).toBeTruthy()
    expect(within(orbitSec).getAllByRole('button', { name: 'Person' }).length).toBeGreaterThanOrEqual(1)
    expect(within(blogPreview).getByText(/ELVIA Corporate Blog/i)).toBeTruthy()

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
