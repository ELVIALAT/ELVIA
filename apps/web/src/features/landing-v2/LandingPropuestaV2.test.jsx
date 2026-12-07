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

  test('V2_COPY y buildLanding2PrunedT mantienen paridad 1:1 ES/EN, sin em-dashes, sin ELVIA®, Optima ni jerga k>=5', () => {
    expect(collectKeyShape(V2_COPY.es)).toEqual(collectKeyShape(V2_COPY.en))
    const prunedEs = buildLanding2PrunedT('es')
    const prunedEn = buildLanding2PrunedT('en')
    expect(collectKeyShape(prunedEs)).toEqual(collectKeyShape(prunedEn))

    const raw = JSON.stringify({
      V2_COPY,
      heroEs: prunedEs.hero,
      heroEn: prunedEn.hero,
      expEs: prunedEs.experiencia,
      expEn: prunedEn.experiencia,
      indicadorEs: prunedEs.valor.instituciones.indicadorElvia,
      indicadorEn: prunedEn.valor.instituciones.indicadorElvia,
    })
    expect(raw).not.toContain('—')
    expect(raw).not.toContain('ELVIA®')
    expect(raw).not.toMatch(/\bOptima\b/i)
    expect(raw).not.toMatch(/tenant/i)
    expect(raw).not.toContain('k>=5')
    expect(raw).not.toContain('9.5 meses')
    expect(raw).not.toContain('Radar de Bienestar')
  })

  test('renderiza Landing 2 con 10 ajustes aplicados (Hero ESG resaltado, Finanzas/Bienestar reales, 4 caminos incl. Franquicias, Portal RR. HH. real, ESG destacado, sin fuentes externas y Experiencia al final)', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/propuesta-v2']}>
        <LandingPropuestaV2 />
      </MemoryRouter>
    )

    expect(shouldShowCandidateChat('/propuesta-v2')).toBe(false)
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')

    // 1 y 2. Hero conserva copy base anterior + boxes resaltados + ESG en Para tu compañía
    const heroSec = container.querySelector('#landing-hero')
    expect(heroSec.textContent).toMatch(/exponencias tu marca empleadora/i)
    expect(heroSec.textContent).toMatch(/Pilar Social \(S\) ESG/i)
    expect(within(heroSec).getByTestId('hero-reach-strip').textContent).toMatch(/Hispanoamérica/i)

    // 4 y 5. Pestaña 1 ("Persona · Calma y Claridad"): Finanzas Personales reales + Bienestar real (sin 9.5 meses ni Radar)
    const diffPreview = screen.getByTestId('v2-diff-preview')
    expect(within(diffPreview).getByText(/Finanzas Personales/i)).toBeTruthy()
    expect(within(diffPreview).getByText(/Entendimiento claro de tu último salario/i)).toBeTruthy()
    expect(within(diffPreview).getByText(/Control práctico de gastos en el corto plazo/i)).toBeTruthy()
    expect(within(diffPreview).getByText(/Seguimiento a tu estado anímico/i)).toBeTruthy()
    expect(within(diffPreview).getByText(/Acciones autogestionadas día a día/i)).toBeTruthy()
    expect(within(diffPreview).getByText(/Ejercicios prácticos para manejar la transición/i)).toBeTruthy()
    expect(within(diffPreview).queryByText(/9\.5 meses/i)).toBeNull()
    expect(within(diffPreview).queryByText(/Radar de Bienestar/i)).toBeNull()

    // 6. Pestaña 2 ("Diferentes caminos de búsqueda"): Empleo, Consultoría, Rol fraccional, Franquicias
    fireEvent.click(within(diffPreview).getByRole('tab', { name: /Diferentes caminos de búsqueda/i }))
    fireEvent.click(within(diffPreview).getByRole('button', { name: 'Consultoría' }))
    expect(within(diffPreview).getByTestId('v2-route-detail').textContent).toMatch(/ELVIA IA analiza tu trayectoria/i)
    fireEvent.click(within(diffPreview).getByRole('button', { name: 'Rol fraccional' }))
    expect(within(diffPreview).getByTestId('v2-route-detail').textContent).toMatch(/oferta de valor ejecutiva/i)
    fireEvent.click(within(diffPreview).getByRole('button', { name: 'Franquicias' }))
    expect(within(diffPreview).getByTestId('v2-route-detail').textContent).toMatch(/catálogo curado de franquicias/i)
    expect(within(diffPreview).queryByRole('button', { name: 'Emprendimiento' })).toBeNull()

    // 7. Pestaña 3 ("Portal RR. HH. + Indicador ELVIA"): 7 módulos reales + Indicador ELVIA en palabras humanas
    fireEvent.click(within(diffPreview).getByRole('tab', { name: /Portal RR\. HH\. \+ Indicador ELVIA/i }))
    for (const modName of [
      'Resumen',
      'Licencias y activaciones',
      'Uso y adopción',
      'Satisfacción',
      'Empleabilidad',
      'Soporte',
      'Informe',
    ]) {
      expect(within(diffPreview).getByText(modName)).toBeTruthy()
    }
    expect(within(diffPreview).getByText(/no compite con una encuesta de salida tradicional/i)).toBeTruthy()
    expect(within(diffPreview).queryByText(/k>=5/i)).toBeNull()

    // 8, 9 y 10. Sección Valor ("Tecnología ELVIA disponible 24/7 con criterio humano."), sin fuentes externas en Marca empleadora y ESG prominente
    const valorSec = container.querySelector('#valor-elvia')
    expect(valorSec.textContent).toMatch(/Tecnología ELVIA disponible 24\/7 con criterio humano\./i)
    fireEvent.click(within(valorSec).getByRole('tab', { name: /Marca empleadora/i }))
    expect(within(valorSec).queryByText(/Harvard Business Review/i)).toBeNull()
    expect(within(valorSec).queryByText(/LinkedIn Talent Solutions/i)).toBeNull()
    expect(within(valorSec).queryByText(/Glassdoor/i)).toBeNull()
    expect(within(valorSec).getByTestId('esg-pillars-grid').textContent).toMatch(/Pilar Social \(S\) ESG/i)

    // 3. Experiencia comprobada compacta al final antes de Contacto (sin sección pesada de blog)
    expect(container.querySelector('#v2-blog-preview')).toBeNull()
    const secSection = container.querySelector('#seguridad')
    const expSec = container.querySelector('#experiencia-elvia')
    const contactSec = container.querySelector('#contacto-comercial')
    expect(Boolean(secSection.compareDocumentPosition(expSec) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    expect(Boolean(expSec.compareDocumentPosition(contactSec) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    expect(within(expSec).getByRole('button', { name: /10\+ años/i })).toBeTruthy()
    expect(within(expSec).getByRole('button', { name: /100\+ personas/i })).toBeTruthy()
    expect(within(expSec).getByRole('button', { name: /4 a 6 meses/i })).toBeTruthy()
    expect(within(expSec).getByRole('button', { name: /Desde 1 persona/i })).toBeTruthy()

    const footer = container.querySelector('footer')
    expect(within(footer).getByRole('link', { name: /Blog Corporativo/i }).getAttribute('href')).toBe('/blog')

    // Invariantes Mobile-First y Craft Editorial
    expect(container.innerHTML).not.toContain('transition-all')
    expect(container.innerHTML).not.toMatch(/Sparkle/i)
    expect(document.body.textContent).not.toContain('—')
    expect(document.body.textContent).not.toContain('ELVIA®')
    for (const ctrl of Array.from(container.querySelectorAll('button, [role="tab"]'))) {
      expect(ctrl.className).toContain('min-h-[48px]')
    }

    // Cambio global a inglés
    const header = container.querySelector('header')
    fireEvent.click(within(header).getByRole('button', { name: 'EN' }))
    expect(valorSec.textContent).toMatch(/ELVIA technology available 24\/7 with human judgment\./i)
    expect(within(footer).getByRole('link', { name: /Corporate Blog/i })).toBeTruthy()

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
