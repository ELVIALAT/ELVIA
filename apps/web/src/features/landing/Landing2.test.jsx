// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { act, render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))
vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({ perfil: null }),
}))
vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    landingApi: {
      getLandingConfig: vi.fn(async () => []),
      getLandingExperience: vi.fn(async () => ({
        seo_title: '',
        seo_meta_description: '',
        landing_edition: 'editorial',
        landing_focus: 'hr_corporate',
      })),
      getPublicLocale: vi.fn(async () => ({ country: 'MX', defaultLang: 'es' })),
      trackVisit: vi.fn(),
      sendContactoComercial: vi.fn(async () => ({ ok: true })),
    },
  }
})

import { landingApi } from './api'
import { ES } from './i18n/es'
import { EN } from './i18n/en'
import Landing from '../../pages/Landing2'
import Privacidad from '../../pages/Privacidad'
import SuiteHerramientasSection from './components/SuiteHerramientasSection'
import Cookies from '../../pages/Cookies'
import PortalClientes from '../../pages/PortalClientes'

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

describe('Landing Consolidada de 5 Bloques Dinámicos y Legal Bilingüe (ES ↔ EN)', () => {
  test('paridad estructural 100% exacta entre diccionarios ES y EN, español neutro y cero marcas heredadas', () => {
    expect(collectSchemaPaths(EN)).toEqual(collectSchemaPaths(ES))
    expect(ES.orbit.nodes).toHaveLength(10)
    expect(EN.orbit.nodes).toHaveLength(10)
  })

  test('renderiza frases esenciales en primer render (Autoconocimiento, Generador Inteligente de CVs, tabs de Marca empleadora y Acompañamiento con Mentores, valor Persona vs Compañía y tagline oficial) y cambia a EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <Landing modoComercial={true} />
      </MemoryRouter>,
    )

    expect(screen.getAllByText(/Autoconocimiento Estratégico/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Generador Inteligente de CVs/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/LinkedIn® Pro/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Marca empleadora/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Acompañamiento con Mentores/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Acceso Usuarios/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Acceso Empresas/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Para la persona/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Para tu compañía/i).length).toBeGreaterThan(0)
    expect(screen.getByTestId('hero-reach-strip').textContent).toMatch(/Hispanoamérica/i)
    expect(screen.getByTestId('hero-reach-strip').textContent).toMatch(/multilingüe \(ES \/ EN\)/i)
    expect(within(screen.getByTestId('landing-experiencia-grid')).getByRole('button', { name: /10\+ años/i })).toBeTruthy()
    expect(within(screen.getByTestId('landing-experiencia-grid')).getByRole('button', { name: /100\+ personas/i })).toBeTruthy()
    expect(within(screen.getByTestId('landing-experiencia-grid')).getByRole('button', { name: /4 a 6 meses/i })).toBeTruthy()
    fireEvent.click(within(screen.getByTestId('landing-experiencia-grid')).getByRole('button', { name: /Desde 1 persona/i }))
    expect(screen.getByTestId('landing-experiencia-detail').textContent).toContain('Nos adaptamos a tus requerimientos desde una persona')
    expect(screen.getAllByText(/Pilar Social \(S\) ESG/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/marca empleadora/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/responsabilidad social empresarial/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Indicador ELVIA/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/CONECTA/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/TU PRESENTE CON EL FUTURO QUE QUIERES\./i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/ELVIA IA/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Gerente de Búsqueda/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/ecosistema autogestionado/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/gestión de proyectos/i).length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/disponibles bajo demanda como complemento/i)

    expect(document.body.textContent).not.toContain('app.elvia.lat')
    expect(document.body.textContent).not.toMatch(/Mi Proyecto Laboral/i)
    expect(document.body.textContent).not.toMatch(/\bB2C\b/i)
    expect(document.body.textContent).not.toMatch(/Top 1%/i)
    expect(document.body.textContent).not.toMatch(/Factoría/i)
    expect(document.body.textContent).not.toMatch(/\bOptima\b/i)
    expect(document.body.textContent).not.toContain('ELVIA®')

    // Cambio instantáneo a inglés
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Support every career transition with dignity, structure, and human care/i)).toBeTruthy()
    expect(screen.getByTestId('hero-reach-strip').textContent).toMatch(/Multilingual platform \(ES \/ EN\)/i)
    expect(within(screen.getByTestId('landing-experiencia-grid')).getByRole('button', { name: /10\+ years/i })).toBeTruthy()
    expect(within(screen.getByTestId('landing-experiencia-grid')).getByRole('button', { name: /From 1 person/i })).toBeTruthy()
    expect(screen.getAllByText(/Strategic Self-Discovery/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Smart CV Generator & Job Match/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Employer brand/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Mentor Guidance/i).length).toBeGreaterThan(0)
  })

  test('sección PlataformaDiferencialesPreview sigue a Rueda Orbital y alterna entre 3 vistas fieles al producto en ES y EN', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Landing />
      </MemoryRouter>,
    )

    const root = container.firstElementChild
    expect(root.getAttribute('data-landing-edition')).toBe('editorial')
    expect(root.getAttribute('data-landing-focus')).toBe('hr_corporate')

    const sections = Array.from(container.querySelectorAll('main > section'))
    const solucionIdx = sections.findIndex((s) => s.id === 'solucion')
    const previewIdx = sections.findIndex((s) => s.id === 'plataforma-preview')
    const valorIdx = sections.findIndex((s) => s.id === 'valor-elvia')
    const secIdx = sections.findIndex((s) => s.id === 'seguridad')
    const expIdx = sections.findIndex((s) => s.id === 'experiencia-elvia')
    expect(solucionIdx).toBeGreaterThan(-1)
    expect(previewIdx).toBe(solucionIdx + 1)
    expect(valorIdx).toBe(previewIdx + 1)
    expect(secIdx).toBe(valorIdx + 1)
    expect(expIdx).toBe(secIdx + 1)

    const previewSec = sections[previewIdx]
    expect(within(previewSec).getByText(/Lo que distingue a ELVIA en tres vistas/i)).toBeTruthy()
    expect(within(previewSec).getByText(/Finanzas Personales/i)).toBeTruthy()
    expect(within(previewSec).getByText(/Entendimiento claro de tu último salario/i)).toBeTruthy()
    expect(within(previewSec).getByText(/Seguimiento a tu estado anímico/i)).toBeTruthy()
    expect(within(previewSec).queryByText(/9\.5 meses/i)).toBeNull()

    // Pestaña 2: Diferentes caminos de búsqueda (Empleo, Consultoría, Rol fraccional, Franquicias)
    fireEvent.click(within(previewSec).getByRole('tab', { name: /Diferentes caminos de búsqueda/i }))
    fireEvent.click(within(previewSec).getByRole('button', { name: 'Consultoría' }))
    expect(within(previewSec).getByTestId('landing-route-detail').textContent).toMatch(/ELVIA IA analiza tu trayectoria/i)
    fireEvent.click(within(previewSec).getByRole('button', { name: 'Franquicias' }))
    expect(within(previewSec).getByTestId('landing-route-detail').textContent).toMatch(/catálogo curado de franquicias/i)

    // Pestaña 3: Portal RR. HH. (7 módulos reales) + Indicador ELVIA sin jerga
    fireEvent.click(within(previewSec).getByRole('tab', { name: /Portal RR\. HH\. \+ Indicador ELVIA/i }))
    for (const modName of ['Resumen', 'Licencias y activaciones', 'Uso y adopción', 'Satisfacción', 'Empleabilidad', 'Soporte', 'Informe']) {
      expect(within(previewSec).getByText(modName)).toBeTruthy()
    }
    expect(within(previewSec).getByText(/no compite con una encuesta de salida tradicional/i)).toBeTruthy()
    expect(within(previewSec).queryByText(/k>=5/i)).toBeNull()

    // Footer incluye enlace resaltado al Blog Corporativo (/blog)
    const footer = container.querySelector('footer')
    expect(within(footer).getByRole('link', { name: /Blog Corporativo/i }).getAttribute('href')).toBe('/blog')

    // Cambio a EN mantiene las vistas traducidas
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(within(previewSec).getByText(/What sets ELVIA apart in three views/i)).toBeTruthy()
    expect(within(previewSec).getByText(/Overview/i)).toBeTruthy()
    expect(within(footer).getByRole('link', { name: /Corporate Blog/i })).toBeTruthy()
  })

  test('Rueda Orbital centrada en qué recibe la persona incluye Biblioteca y Emprendimiento + disclaimer en Mentores 1:1', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const desktopWheel = container.querySelector('[data-orbital-wheel="desktop"]')
    const mobileWheel = container.querySelector('[data-orbital-wheel="mobile"]')
    expect(desktopWheel).toBeTruthy()
    expect(mobileWheel).toBeTruthy()

    // 11 nodos totales (1 núcleo + 10 satélites) en ambas geometrías
    expect(desktopWheel.querySelectorAll('[data-orbit-node]')).toHaveLength(11)
    expect(mobileWheel.querySelectorAll('[data-orbit-mobile-node]')).toHaveLength(11)
    expect(within(desktopWheel).queryByRole('button', { name: /Portal RR\. HH\./i })).toBeNull()

    // Aviso explícito de clic + control de pausa/reanudar del auto-recorrido
    const hint = screen.getByTestId('orbital-interaction-hint')
    expect(hint.textContent).toMatch(/Haz clic en cada herramienta para explorar cómo funciona/i)
    expect(within(hint).getByRole('button', { name: /Pausar recorrido/i })).toBeTruthy()

    const stage = screen.getByTestId('orbital-live-stage')
    expect(within(stage).getByText(/Autoconocimiento Estratégico/i)).toBeTruthy()

    // Seleccionar satélite Biblioteca (Microlearning) pausa el recorrido y actualiza la tarjeta
    fireEvent.click(within(desktopWheel).getByRole('button', { name: /Biblioteca/i }))
    expect(within(stage).getByText(/Biblioteca y Microlearning de Carrera/i)).toBeTruthy()
    expect(within(stage).getByText(/Microlearning en temas de interés/i)).toBeTruthy()
    expect(within(hint).getByRole('button', { name: /Reanudar recorrido/i })).toBeTruthy()

    // Seleccionar satélite Emprendimiento
    fireEvent.click(within(desktopWheel).getByRole('button', { name: /Emprendimiento/i }))
    expect(within(stage).getByText(/Emprendimiento, Consultoría y Rol Fraccional/i)).toBeTruthy()

    // Seleccionar Mentores 1:1 y verificar disclaimer de servicio bajo demanda con costo adicional
    fireEvent.click(within(desktopWheel).getByRole('button', { name: /Mentores 1:1/i }))
    expect(within(stage).getByText(/Servicio bajo demanda con costo adicional según el plan seleccionado/i)).toBeTruthy()

    // Seleccionar satélite LinkedIn® Pro desde el dial móvil (solo-icono con nombre accesible)
    fireEvent.click(within(mobileWheel).getByRole('button', { name: /LinkedIn® Pro e Infografía Ejecutiva/i }))
    expect(within(stage).getByText(/LinkedIn® Pro e Infografía Ejecutiva/i)).toBeTruthy()
    expect(within(stage).getByText('88 / 100')).toBeTruthy()

    // Cambio a inglés traduce el aviso y el botón de recorrido
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByTestId('orbital-interaction-hint').textContent).toMatch(/Click any tool to explore how it works/i)
    expect(within(screen.getByTestId('orbital-interaction-hint')).getByRole('button', { name: /Resume tour/i })).toBeTruthy()
  })

  test('Rueda Orbital ejecuta auto-recorrido de 3s iniciando en Autoconocimiento → CV Harvard → LinkedIn® Pro (sentido horario) y pausa al clic', () => {
    vi.useFakeTimers()
    try {
      const { container } = render(<SuiteHerramientasSection t={ES} />)
      const desktopWheel = container.querySelector('[data-orbital-wheel="desktop"]')
      const stage = screen.getByTestId('orbital-live-stage')

      expect(within(stage).getByText(/Autoconocimiento Estratégico/i)).toBeTruthy()
      expect(within(stage).getByText('1 / 11')).toBeTruthy()

      // 3s -> pasa a CV Harvard (nodo superior / 12h)
      act(() => {
        vi.advanceTimersByTime(3000)
      })
      expect(within(stage).getByText(/Generador Inteligente de CVs/i)).toBeTruthy()
      expect(within(stage).getByText('2 / 11')).toBeTruthy()

      // 3s -> avanza hacia la derecha en sentido horario a LinkedIn® Pro
      act(() => {
        vi.advanceTimersByTime(3000)
      })
      expect(within(stage).getByText(/LinkedIn® Pro/i)).toBeTruthy()
      expect(within(stage).getByText('3 / 11')).toBeTruthy()

      // 3s -> Entrevistas
      act(() => {
        vi.advanceTimersByTime(3000)
      })
      expect(within(stage).getByText(/Simulador de Entrevistas/i)).toBeTruthy()
      expect(within(stage).getByText('4 / 11')).toBeTruthy()

      // Clic manual pausa definitivamente el auto-recorrido
      fireEvent.click(within(desktopWheel).getByRole('button', { name: /Vacantes/i }))
      expect(within(stage).getByText('5 / 11')).toBeTruthy()
      act(() => {
        vi.advanceTimersByTime(6000)
      })
      expect(within(stage).getByText('5 / 11')).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  test('sección consolidada de 4 pestañas respeta orden [Por qué ELVIA -> Marca empleadora -> Acompañamiento con Mentores -> Creamos Comunidad], navegación inferior y red de talento', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const valorSection = container.querySelector('#valor-elvia')
    const tablist = within(valorSection).getByRole('tablist')
    const tabs = within(tablist).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Por qué ELVIA',
      'Marca empleadora',
      'Acompañamiento con Mentores',
      'Creamos Comunidad',
    ])

    const [whyTab, brandTab, mentorsTab, communityTab] = tabs
    expect(whyTab.getAttribute('aria-selected')).toBe('true')
    expect(brandTab.className).toContain('border-[#0B1F36]/15')
    expect(mentorsTab.className).toContain('border-[#0B1F36]/15')
    expect(communityTab.className).toContain('border-[#0B1F36]/15')

    // Etiquetas móviles y desktop presentes para Agencia tradicional vs Estándar ELVIA
    expect(screen.getAllByText('Agencia tradicional').length).toBeGreaterThan(1)
    expect(screen.getAllByText('Estándar ELVIA').length).toBeGreaterThan(1)

    // Botón inferior "Siguiente: Marca empleadora" avanza a la 2.ª pestaña (sin fuentes externas, ESG prominente)
    fireEvent.click(within(valorSection).getByRole('button', { name: /Siguiente: Marca empleadora/i }))
    expect(brandTab.getAttribute('aria-selected')).toBe('true')
    expect(within(valorSection).getByText('+10%')).toBeTruthy()
    expect(within(valorSection).getByText('-50%')).toBeTruthy()
    expect(within(valorSection).getByText('2.67×')).toBeTruthy()
    const reviewsKpiBtn = within(valorSection).getByRole('button', { name: /83%/i })
    expect(within(valorSection).getByText('83%')).toBeTruthy()
    fireEvent.click(reviewsKpiBtn)
    expect(within(valorSection).getByTestId('brand-kpi-detail').textContent).toMatch(/83%/)
    expect(within(valorSection).queryByText(/Harvard Business Review/i)).toBeNull()
    expect(within(valorSection).queryByText(/LinkedIn Talent Solutions/i)).toBeNull()
    expect(within(valorSection).queryByText(/Glassdoor/i)).toBeNull()
    expect(within(valorSection).getByTestId('brand-indicador-elvia').textContent).toMatch(/Indicador ELVIA/i)
    expect(within(valorSection).getByTestId('esg-pillars-grid').textContent).toMatch(/Pilar Social \(S\) ESG/i)
    expect(valorSection.textContent).toMatch(/Tecnología ELVIA disponible 24\/7 con criterio humano\./i)
    expect(screen.queryByRole('button', { name: /Conversar con equipo corporativo/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Solicitar piloto universitario/i })).toBeNull()

    // Clic en "Mentor experto" en la navegación superior activa la 3.ª pestaña con Mentores 1:1
    fireEvent.click(screen.getByRole('button', { name: 'Mentor experto' }))
    expect(mentorsTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByAltText(/Sesión privada de mentoría ejecutiva/i)).toBeTruthy()
    expect(screen.getByText(/costo adicional según el plan seleccionado/i)).toBeTruthy()

    // Clic en "Comunidad" en la navegación superior activa la 4.ª pestaña dedicada "Creamos Comunidad"
    fireEvent.click(screen.getByRole('button', { name: 'Comunidad' }))
    expect(communityTab.getAttribute('aria-selected')).toBe('true')
    expect(within(valorSection).getAllByText(/Creamos Comunidad/i).length).toBeGreaterThan(0)
    expect(within(valorSection).getAllByText(/headhunters, compañías en búsqueda activa/i).length).toBeGreaterThan(0)
    expect(within(valorSection).getAllByText(/Participación 100% voluntaria \(opt-in\)/i).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Cotizar programa con Mentores Expertos/i })).toBeNull()

    // Cambiar a inglés traduce la 4.ª pestaña activa con Building Community + headhunters
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(within(valorSection).getAllByText(/Building Community/i).length).toBeGreaterThan(0)
    expect(within(valorSection).getAllByText(/headhunters/i).length).toBeGreaterThan(0)
  })

  test('SeguridadSection homologa "compañía" y ContactoComercial omite "25 min" y correo directo', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const securitySection = container.querySelector('#seguridad')
    expect(securitySection).toBeTruthy()
    expect(securitySection.textContent).not.toMatch(/instituci[óo]n/i)
    expect(securitySection.textContent).toMatch(/compañía/i)
    expect(securitySection.textContent).not.toMatch(/tenant/i)
    expect(securitySection.textContent).not.toMatch(/PostgreSQL RLS/i)
    expect(securitySection.textContent).not.toMatch(/\bTOTP\b/i)
    expect(document.body.textContent).not.toMatch(/tenant/i)

    const contactSection = container.querySelector('#contacto-comercial')
    expect(contactSection).toBeTruthy()
    expect(contactSection.textContent).not.toMatch(/25\s*min/i)
    expect(contactSection.textContent).not.toContain('comercial@elvia.lat')

    const toggleBtn = within(securitySection).getByRole('button', {
      name: /Ver ficha técnica para TI, Seguridad y Legal/i,
    })
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggleBtn)
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')
    expect(within(securitySection).getByText(/PostgreSQL RLS/i)).toBeTruthy()
    expect(within(securitySection).getByText(/MFA \(2FA\)/i)).toBeTruthy()
    expect(within(securitySection).getByText(/Purga automática 180 días/i)).toBeTruthy()
    expect(within(securitySection).getByText(/LFPDPPP · GDPR · LGPD · Ley 1581/i)).toBeTruthy()
  })

  test('Activa el portal en franja separada + formulario en fondo blanco con video Flow 1080p v2 al costado (ES ↔ EN)', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const sections = Array.from(container.querySelectorAll('main > section'))
    const secIdx = sections.findIndex((s) => s.id === 'seguridad')
    const expIdx = sections.findIndex((s) => s.id === 'experiencia-elvia')
    const activaIdx = sections.findIndex((s) => s.id === 'activa-portal')
    const contactSecIdx = sections.findIndex((s) => s.id === 'contacto-comercial')
    expect(secIdx).toBeGreaterThan(-1)
    expect(expIdx).toBe(secIdx + 1)
    expect(activaIdx).toBe(expIdx + 1)
    expect(contactSecIdx).toBe(activaIdx + 1)

    const activaSec = sections[activaIdx]
    expect(within(activaSec).getByText(/Activa el portal de tu compañía/i)).toBeTruthy()

    const contactSec = sections[contactSecIdx]
    expect(contactSec.className).toContain('bg-white')
    const brandBlock = contactSec.querySelector('[data-testid="brand-transition"]')
    expect(brandBlock).toBeTruthy()
    expect(within(brandBlock).queryByRole('button')).toBeNull()
    expect(brandBlock.querySelector('video')?.getAttribute('src')).toBe('/media/elvia-transition-es.mp4?v=2')
    expect(brandBlock.querySelector('video')?.className).not.toContain('mix-blend-multiply')
    expect(brandBlock.querySelector('video')?.style.maskImage).toBe('')
    expect(brandBlock.querySelector('img')).toBeNull()
    expect(brandBlock.textContent).toMatch(/CONECTA/i)
    expect(brandBlock.textContent).toMatch(/TU PRESENTE CON EL FUTURO QUE QUIERES\./i)

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(brandBlock.querySelector('video')?.getAttribute('src')).toBe('/media/elvia-transition-en.mp4?v=2')
    expect(brandBlock.querySelector('img')).toBeNull()
    expect(brandBlock.textContent).toMatch(/CONNECT/i)
    expect(brandBlock.textContent).toMatch(/YOUR PRESENT WITH THE FUTURE YOU WANT\./i)
  })

  test('Bot flotante ELVIA (cero tokens/IA) abre formulario de contacto no bloqueante y envía vía landingApi', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const botContainer = screen.getByTestId('elvia-contact-bot')
    const fab = within(botContainer).getByRole('button', { name: /Abrir asistente de contacto ELVIA/i })
    expect(fab.className).toContain('min-h-[48px]')
    expect(fab.textContent).toContain('¿Quieres conocer más?')

    fireEvent.click(fab)
    expect(within(botContainer).getByText(/Asistente ELVIA/i)).toBeTruthy()
    expect(container.querySelector('.bg-black\\/50')).toBeNull()

    fireEvent.change(within(botContainer).getByLabelText(/Nombre completo/i), { target: { value: 'Carlos Ruiz' } })
    fireEvent.change(within(botContainer).getByLabelText(/Compañía \*/i), { target: { value: 'Grupo Norte' } })
    fireEvent.change(within(botContainer).getByLabelText(/Correo corporativo/i), { target: { value: 'carlos@gruponorte.com' } })
    fireEvent.change(within(botContainer).getByLabelText(/Teléfono o WhatsApp/i), { target: { value: '+52 55 1234 5678' } })
    fireEvent.click(within(botContainer).getByRole('button', { name: /Enviar solicitud/i }))

    await waitFor(() => {
      expect(landingApi.sendContactoComercial).toHaveBeenCalledTimes(1)
    })

    fireEvent.click(within(botContainer).getByRole('button', { name: /Cerrar asistente de contacto ELVIA/i }))
    expect(within(botContainer).queryByText(/Asistente ELVIA/i)).toBeNull()
  })

  test('ContactoComercial ("Déjanos conocer tus necesidades") pregunta intención a 3 meses, permite solo información o despliega calificación completa + menú móvil cierra al tocar fuera', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    // Menú móvil abre con las 3 líneas y se cierra al tocar el backdrop fuera del menú
    const openMenuBtn = screen.getByRole('button', { name: /Abrir menú de navegación/i })
    fireEvent.click(openMenuBtn)
    const backdrop = screen.getByTestId('mobile-nav-backdrop')
    expect(backdrop).toBeTruthy()
    fireEvent.click(backdrop)
    expect(screen.queryByTestId('mobile-nav-backdrop')).toBeNull()

    const contactSec = container.querySelector('#contacto-comercial')
    expect(contactSec).toBeTruthy()
    expect(within(contactSec).getByText(/Déjanos conocer tus necesidades/i)).toBeTruthy()
    expect(within(contactSec).getByRole('button', { name: 'Compañía' })).toBeTruthy()
    expect(within(contactSec).queryByRole('button', { name: /Compañía \(RR\. HH\.\)/i })).toBeNull()

    // Inicialmente oculta Personas/Cuándo/Niveles hasta responder si contrata en 3 meses
    expect(within(contactSec).queryByRole('button', { name: '11-40' })).toBeNull()

    fireEvent.change(within(contactSec).getByLabelText(/Nombre completo/i), { target: { value: 'Ana Morales' } })
    fireEvent.change(within(contactSec).getByLabelText(/Compañía \*/i), { target: { value: 'Industrias Sur' } })
    fireEvent.change(within(contactSec).getByLabelText(/Correo corporativo/i), { target: { value: 'ana@industriassur.com' } })
    fireEvent.change(within(contactSec).getByLabelText(/Teléfono o WhatsApp/i), { target: { value: '+52 55 9876 5432' } })

    // Falta seleccionar Sí o No en intención 3 meses
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar solicitud/i }))
    expect(within(contactSec).getByText(/indícanos si estás interesado en contratar en los próximos 3 meses/i)).toBeTruthy()
    expect(landingApi.sendContactoComercial).not.toHaveBeenCalled()

    // Elegir "No, solo información" avanza directo sin pedir número de personas
    fireEvent.click(within(contactSec).getByRole('button', { name: /No, solo información/i }))
    expect(within(contactSec).getByText(/te compartiremos la información ejecutiva de ELVIA/i)).toBeTruthy()
    expect(within(contactSec).queryByRole('button', { name: '11-40' })).toBeNull()
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar solicitud/i }))

    await waitFor(() => {
      expect(landingApi.sendContactoComercial).toHaveBeenCalledTimes(1)
    })
    expect(landingApi.sendContactoComercial.mock.calls[0][0].mensaje).toContain('Intención: Solo información')

    // Nuevo envío eligiendo "Sí" abre los campos de calificación y los valida
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar otra consulta/i }))
    fireEvent.change(within(contactSec).getByLabelText(/Nombre completo/i), { target: { value: 'Ana Morales' } })
    fireEvent.change(within(contactSec).getByLabelText(/Compañía \*/i), { target: { value: 'Industrias Sur' } })
    fireEvent.change(within(contactSec).getByLabelText(/Correo corporativo/i), { target: { value: 'ana@industriassur.com' } })
    fireEvent.change(within(contactSec).getByLabelText(/Teléfono o WhatsApp/i), { target: { value: '+52 55 9876 5432' } })
    fireEvent.click(within(contactSec).getByRole('button', { name: /^Sí$/i }))

    expect(within(contactSec).getByRole('button', { name: '11-40' })).toBeTruthy()
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar solicitud/i }))
    expect(within(contactSec).getByText(/Por favor selecciona el número de personas/i)).toBeTruthy()

    fireEvent.click(within(contactSec).getByRole('button', { name: '11-40' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: 'Inmediato' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: 'Dirección' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: 'Gerencia' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar solicitud/i }))

    await waitFor(() => {
      expect(landingApi.sendContactoComercial).toHaveBeenCalledTimes(2)
    })
    const payload = landingApi.sendContactoComercial.mock.calls[1][0]
    expect(payload.telefono).toBe('+52 55 9876 5432')
    expect(payload.mensaje).toContain('Personas en reestructura/salidas: 11-40')
    expect(payload.mensaje).toContain('Cuándo: Inmediato')
    expect(payload.mensaje).toContain('Nivel jerárquico: Dirección, Gerencia')

    // Cambiar a Universidad muestra mensaje específico de pregrado/posgrado y oculta campos de reestructura
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar otra consulta/i }))
    fireEvent.click(within(contactSec).getByRole('button', { name: 'Universidad' }))
    expect(within(contactSec).getByText(/pregrado, posgrado y programas de egresados/i)).toBeTruthy()
    expect(within(contactSec).queryByRole('button', { name: '11-40' })).toBeNull()
  })

  test('query params ?preview_edition=executive&preview_focus=exec_transition activan edición ejecutiva y foco directivo en ES y EN', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/?preview_edition=executive&preview_focus=exec_transition']}>
        <Landing />
      </MemoryRouter>,
    )

    const root = container.firstElementChild
    expect(root.getAttribute('data-landing-edition')).toBe('executive')
    expect(root.getAttribute('data-landing-focus')).toBe('exec_transition')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Posicionamiento ejecutivo sereno/i)

    await waitFor(() => {
      expect(landingApi.getLandingExperience).toHaveBeenCalled()
    })
    expect(root.getAttribute('data-landing-edition')).toBe('executive')
    expect(root.getAttribute('data-landing-focus')).toBe('exec_transition')

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Composed executive positioning/i)
  })

  test('invariantes Mobile-First y Craft Editorial (gemini-frontend-design): sin CTA en Hero, header sin borde inicial, sin em-dashes, sin split-italics, sin <13px en Hero ni transition-all', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

    const header = container.querySelector('header')
    expect(header).toBeTruthy()
    expect(header.className).toContain('border-transparent')
    expect(header.className).toContain('bg-[#0B1F36]')
    expect(header.className).not.toContain('/92')

    const headerLogo = container.querySelector('header img')
    expect(headerLogo).toBeTruthy()
    expect(headerLogo.getAttribute('src')).toBe('/LOGOS/ELVIA_logo_dark_bg.svg')

    const heroSection = container.querySelector('#landing-hero')
    expect(heroSection).toBeTruthy()
    expect(heroSection.querySelector('[data-hero-navy-backdrop="true"]')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('text-white')
    expect(heroSection.querySelector('dl')).toBeNull()
    expect(within(heroSection).queryByRole('button', { name: /Solicitar demostración/i })).toBeNull()
    expect(heroSection.innerHTML).not.toMatch(/text-\[(?:8|9|10|11)px\]/)

    expect(container.querySelectorAll('h1 em, h2 em')).toHaveLength(0)
    expect(container.innerHTML).not.toContain('transition-all')
    expect(document.body.textContent).not.toContain('—')
    expect(ES.seo.title).not.toContain('—')
    expect(EN.seo.title).not.toContain('—')
    expect(ES.seo.title).toContain('CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES')
    expect(ES.seo.description).toContain('CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES')
    expect(EN.seo.title).toContain('CONNECT YOUR PRESENT WITH THE FUTURE YOU WANT')
    expect(EN.seo.description).toContain('CONNECT YOUR PRESENT WITH THE FUTURE YOU WANT')

    expect(container.querySelectorAll('[data-elvia-icon]').length).toBeGreaterThanOrEqual(20)
    expect(container.querySelector('#seguridad')?.querySelectorAll('[data-elvia-icon]').length).toBe(3)

    const controls = Array.from(container.querySelectorAll('button, [role="tab"]'))
    expect(controls.length).toBeGreaterThan(0)
    for (const ctrl of controls) {
      expect(ctrl.className).toContain('min-h-[48px]')
    }

    const svgs = Array.from(container.querySelectorAll('svg'))
    for (const svg of svgs) {
      expect(svg.outerHTML).not.toMatch(/Sparkle/i)
    }
    expect(container.innerHTML).not.toMatch(/Sparkle/i)
    expect(document.body.textContent).not.toContain('ELVIA®')
    expect(document.body.textContent).not.toMatch(/\bOptima\b/i)
  })

  test('Privacidad y Cookies renderizan versión completa en inglés cuando el idioma es EN', () => {
    localStorage.setItem('elvia_landing_lang', 'en')
    const { unmount } = render(
      <MemoryRouter>
        <Privacidad />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Privacy Policy & Data Processing Notice/i)).toBeTruthy()
    expect(screen.getByText(/Zero AI training on private data/i)).toBeTruthy()
    unmount()

    render(
      <MemoryRouter>
        <Cookies />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Cookie & Local Storage Policy/i)).toBeTruthy()
    expect(screen.getByText(/Privacy-First Analytics/i)).toBeTruthy()
  })

  test('PortalClientes (/acceso-empresas) renderiza la landing exclusiva de clientes en ES y EN sin ELVIA®', () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    render(
      <MemoryRouter>
        <PortalClientes />
      </MemoryRouter>,
    )
    expect(screen.getByText(/Acceso al Portal de Clientes/i)).toBeTruthy()
    expect(screen.getByText(/Tablero 100% Anonimizado/i)).toBeTruthy()
    expect(document.body.textContent).not.toContain('ELVIA®')

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(screen.getByText(/Client Portal Sign In/i)).toBeTruthy()
    expect(screen.getByText(/100% Anonymized Analytics/i)).toBeTruthy()
  })

  test('parámetro ?ref=AMB-TEST-1234 pre-carga el código de referido y se envía al endpoint comercial', async () => {
    localStorage.setItem('elvia_landing_lang', 'es')
    const { container } = render(
      <MemoryRouter initialEntries={['/?ref=amb-test-1234#contacto-comercial']}>
        <Landing />
      </MemoryRouter>,
    )

    const contactSec = container.querySelector('#contacto-comercial')
    const referralInput = within(contactSec).getByLabelText(/Código de referido/i)
    expect(referralInput.value).toBe('AMB-TEST-1234')
    expect(within(contactSec).getByText(/Código aplicado desde invitación/i)).toBeTruthy()

    fireEvent.change(within(contactSec).getByLabelText(/Nombre completo/i), { target: { value: 'Laura Soto' } })
    fireEvent.change(within(contactSec).getByLabelText(/Compañía \*/i), { target: { value: 'Norte SA' } })
    fireEvent.change(within(contactSec).getByLabelText(/Correo corporativo/i), { target: { value: 'laura@norte.com' } })
    fireEvent.change(within(contactSec).getByLabelText(/Teléfono o WhatsApp/i), { target: { value: '+52 55 1234 5678' } })
    fireEvent.click(within(contactSec).getByRole('button', { name: /^Sí$/i }))
    fireEvent.click(within(contactSec).getByRole('button', { name: '11-40' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: 'Inmediato' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: 'Dirección' }))
    fireEvent.click(within(contactSec).getByRole('button', { name: /Enviar solicitud/i }))

    await waitFor(() => {
      expect(landingApi.sendContactoComercial).toHaveBeenCalledWith(
        expect.objectContaining({
          referral_code: 'AMB-TEST-1234',
        })
      )
    })
  })
})
