// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react'

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const mockGenerarPdf = vi.fn().mockResolvedValue(undefined)
vi.mock('../../../utils/pdf', () => ({
  generarPdf: (...args) => mockGenerarPdf(...args),
}))

import MarketingTab from './MarketingTab'
import InfographicCardView from '../../marketing/InfographicCardView'

const makeDb = () => ({
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { session: { access_token: 'test-token-phase5' } },
    }),
  },
})

function buildFetchMock() {
  return vi.fn(async (url, opts = {}) => {
    const u = String(url)
    const method = (opts.method || 'GET').toUpperCase()
    const body = opts.body ? JSON.parse(opts.body) : null

    if (u.includes('/api/admin/marketing/overview')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          kpis: {
            active_leads: 14,
            published_content: 6,
            scheduled_social: 9,
            activation_rate: 72,
          },
          funnel: { new: 5, contacted: 4, demo: 2, proposal: 2, won: 1, lost: 0 },
          readiness: { resend_b2b: true, firecrawl: true, lead_webhook: true },
        }),
      }
    }

    if (u.includes('/api/admin/marketing/campaigns-summary')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          campaigns: [
            {
              company_id: 'co-1',
              name: 'Grupo Pacífico',
              slug: 'grupo-pacifico',
              seat_count: 40,
              activated: 28,
              pending: 12,
              default_locale: 'es',
            },
          ],
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/seo')) {
      return {
        ok: true,
        status: 200,
        json: async () => [
          { config_key: 'seo_title', config_value: 'ELVIA | Transición Laboral B2B' },
          { config_key: 'seo_meta_description', config_value: 'Plataforma de outplacement.' },
        ],
      }
    }

    if (u.endsWith('/api/admin/marketing/landing-experience') && method === 'GET') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          landing_edition: 'editorial',
          landing_focus: 'hr_corporate',
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/landing-experience') && method === 'PUT') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, ...body }),
      }
    }

    if (u.includes('/api/admin/marketing/content/ai-generate') && method === 'POST') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          draft: {
            kind: 'infographic',
            category: 'LinkedIn',
            title_es: 'Impacto de LinkedIn® Pro en Recolocación',
            title_en: 'LinkedIn® Pro Impact in Career Transition',
            summary_es: 'Datos verificados de visibilidad ejecutiva.',
            summary_en: 'Verified executive visibility metrics.',
            slug: 'impacto-linkedin-pro',
            tags: ['linkedin', 'outplacement'],
            infographic_spec: {
              eyebrow: 'ELVIA · Inteligencia B2B',
              headline: 'Aceleración con LinkedIn® Pro',
              subheadline: 'Métricas clave de empleabilidad ejecutiva en 2026',
              stats: [
                { value: '3.2x', label: 'Más vistas de perfil' },
                { value: '-38%', label: 'Tiempo de recolocación' },
              ],
              takeaways: [
                'Optimiza titular con propuesta de valor cuantificable.',
                'Activa networking dirigido con tomadores de decisión.',
              ],
              footerSource: 'Estudio ELVIA Outplacement LATAM 2026',
            },
            citations: [
              { title: 'Reporte Talento LATAM', url: 'https://example.org/reporte', publisher: 'HR Lab' },
            ],
          },
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/content') && method === 'GET') {
      return { ok: true, status: 200, json: async () => ({ items: [] }) }
    }

    if (u.endsWith('/api/admin/marketing/content') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        json: async () => ({
          item: {
            id: 'cnt-99',
            ...body,
            status: body?.status || 'draft',
          },
        }),
      }
    }

    if (u.includes('/api/admin/marketing/content/cnt-99') && method === 'PATCH') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          item: { id: 'cnt-99', status: body?.status || 'published' },
        }),
      }
    }

    if (u.includes('/api/admin/marketing/creative-director') && method === 'POST') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          piece: {
            title: 'ROI del Outplacement Ético en 2026',
            body_copy: 'Acompaña la salida de tu talento con métricas reales y cercanía.',
            campaign_tag: 'q4-hr-roi',
            slides: ['Slide 1: El costo oculto de la transición sin guía', 'Slide 2: Solución ELVIA'],
          },
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/social') && method === 'GET') {
      return { ok: true, status: 200, json: async () => ({ items: [] }) }
    }

    if (u.endsWith('/api/admin/marketing/social') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        json: async () => ({
          item: { id: 'soc-1', ...body },
        }),
      }
    }

    if (u.includes('/api/admin/marketing/kam-assignees')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          assignees: [{ id: 'kam-1', nombre: 'Carlos KAM', email: 'carlos@elvia.lat' }],
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/leads') && method === 'GET') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          leads: [
            {
              id: 'lead-1',
              company_name: 'Financiera Norte',
              contact_name: 'Sofía Méndez',
              contact_email: 'sofia@finanorte.com',
              country: 'MX',
              estimated_seats: 30,
              source: 'linkedin',
              stage: 'new',
              assigned_kam_id: 'kam-1',
              notes: 'Interesada en piloto',
            },
          ],
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/leads') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        json: async () => ({
          lead: { id: 'lead-2', stage: 'new', ...body },
        }),
      }
    }

    if (u.includes('/api/admin/marketing/leads/') && method === 'PATCH') {
      const id = u.split('/').pop()
      return {
        ok: true,
        status: 200,
        json: async () => ({ lead: { id, ...body } }),
      }
    }

    if (u.endsWith('/api/admin/marketing/playbooks') && method === 'GET') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            {
              id: 'pb-1',
              title: 'Secuencia Outbound CHRO LATAM',
              segment: 'Enterprise HR',
              channel: 'LinkedIn',
              script_body: 'Hola, te compartimos cómo ELVIA apoya tus procesos de transición.',
            },
          ],
        }),
      }
    }

    if (u.endsWith('/api/admin/marketing/email-campaigns') && method === 'GET') {
      return { ok: true, status: 200, json: async () => ({ campaigns: [] }) }
    }

    if (u.endsWith('/api/admin/marketing/email-campaigns') && method === 'POST') {
      return {
        ok: true,
        status: 201,
        json: async () => ({
          campaign: { id: 'ec-1', status: 'draft', ...body },
        }),
      }
    }

    if (u.includes('/api/admin/marketing/email-campaigns/ec-1/send') && method === 'POST') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, sent_count: 12 }),
      }
    }

    return { ok: true, status: 200, json: async () => ({}) }
  })
}

describe('Phase 5 — ELVIA Marketing & GTM Studio', () => {
  let fetchMock

  beforeEach(() => {
    fetchMock = buildFetchMock()
    vi.stubGlobal('fetch', fetchMock)
    mockGenerarPdf.mockClear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('super_admin: renderiza las 5 pestañas del Studio, carga KPIs de Funnel, genera infografía IA, previsualiza, guarda y publica en 1 clic', async () => {
    render(<MarketingTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" config={[]} onRefresh={vi.fn()} />)

    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(5)
    expect(screen.getByRole('tab', { name: /Funnel y Campañas/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Fábrica Editorial/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Calendario y Director IA/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /CRM Leads B2B/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Email B2B, Playbooks y SEO/i })).toBeTruthy()

    await waitFor(() => {
      expect(screen.getByText('14')).toBeTruthy()
      expect(screen.getByText('Grupo Pacífico')).toBeTruthy()
    })

    // Cambiar a Fábrica Editorial
    fireEvent.click(screen.getByRole('tab', { name: /Fábrica Editorial/i }))
    await waitFor(() => {
      expect(screen.getByText(/Generador Editorial e Infografías IA/i)).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText(/Tipo de pieza/i), { target: { value: 'infographic' } })
    fireEvent.change(screen.getByLabelText(/Tema editorial/i), { target: { value: 'LinkedIn Pro B2B' } })
    fireEvent.click(screen.getByRole('button', { name: /Generar borrador con IA/i }))

    await waitFor(() => {
      expect(screen.getByText('Aceleración con LinkedIn® Pro')).toBeTruthy()
      expect(screen.getByText('3.2x')).toBeTruthy()
      expect(screen.getByRole('button', { name: /Descargar PDF/i })).toBeTruthy()
    })

    // Guardar en Biblioteca / Infografías
    fireEvent.click(screen.getByRole('button', { name: /Guardar en Biblioteca \/ Infografías/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Publicar en vivo/i })).toBeTruthy()
    })

    // Publicar en 1 clic
    fireEvent.click(screen.getByRole('button', { name: /Publicar en vivo/i }))

    await waitFor(() => {
      expect(screen.getByText('Publicado')).toBeTruthy()
    })

    const patchCall = fetchMock.mock.calls.find(
      ([u, o]) => String(u).includes('/api/admin/marketing/content/cnt-99') && o?.method === 'PATCH'
    )
    expect(patchCall).toBeTruthy()
    expect(JSON.parse(patchCall[1].body)).toEqual({ status: 'published' })
  })

  it('marketing: usa Director IA y guarda post social, crea y actualiza lead B2B, y crea + envía campaña de email B2B', async () => {
    render(<MarketingTab db={makeDb()} API_URL="http://localhost:3001" role="marketing" config={[]} onRefresh={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText('Grupo Pacífico')).toBeTruthy()
    })

    // 1) Calendario y Director IA
    fireEvent.click(screen.getByRole('tab', { name: /Calendario y Director IA/i }))
    await waitFor(() => {
      expect(screen.getByText(/Agente Director Creativo B2B/i)).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText(/Brief creativo/i), {
      target: { value: 'Carrusel ROI outplacement para directores de talento' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Idear pieza con Director IA/i }))

    await waitFor(() => {
      expect(screen.getByDisplayValue('ROI del Outplacement Ético en 2026')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Guardar en calendario/i }))
    await waitFor(() => {
      expect(screen.getByText('ROI del Outplacement Ético en 2026')).toBeTruthy()
    })

    // 2) CRM Leads B2B
    fireEvent.click(screen.getByRole('tab', { name: /CRM Leads B2B/i }))
    await waitFor(() => {
      expect(screen.getByText('Financiera Norte')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Nuevo prospecto B2B/i }))
    fireEvent.change(screen.getByLabelText(/Empresa prospecto/i), { target: { value: 'TechSur SA' } })
    fireEvent.change(screen.getByLabelText(/Nombre de contacto/i), { target: { value: 'Lucía Vega' } })
    fireEvent.change(screen.getByLabelText(/Correo de contacto/i), { target: { value: 'lucia@techsur.com' } })
    fireEvent.click(screen.getByRole('button', { name: /Guardar prospecto/i }))

    await waitFor(() => {
      expect(screen.getByText('TechSur SA')).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText('Etapa de TechSur SA'), { target: { value: 'demo' } })
    await waitFor(() => {
      const leadPatch = fetchMock.mock.calls.find(
        ([u, o]) => String(u).includes('/api/admin/marketing/leads/lead-2') && o?.method === 'PATCH'
      )
      expect(leadPatch).toBeTruthy()
      expect(JSON.parse(leadPatch[1].body)).toEqual({ stage: 'demo' })
    })

    // 3) Email B2B, Playbooks y SEO
    fireEvent.click(screen.getByRole('tab', { name: /Email B2B, Playbooks y SEO/i }))
    await waitFor(() => {
      expect(screen.getByText(/Campañas de Email Comercial B2B/i)).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText(/Nombre campaña email/i), { target: { value: 'Campaña Q4 HR' } })
    fireEvent.change(screen.getByLabelText(/Asunto campaña email/i), { target: { value: 'Outplacement B2B ELVIA' } })
    fireEvent.change(screen.getByLabelText(/Cuerpo campaña email/i), { target: { value: 'Hola, agenda tu demo.' } })
    fireEvent.click(screen.getByRole('button', { name: /Crear borrador de campaña/i }))

    await waitFor(() => {
      expect(screen.getByText('Campaña Q4 HR')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Enviar campaña B2B/i }))
    fireEvent.click(screen.getByRole('button', { name: /Confirmar envío B2B/i }))

    await waitFor(() => {
      const sendCall = fetchMock.mock.calls.find(
        ([u, o]) => String(u).includes('/api/admin/marketing/email-campaigns/ec-1/send') && o?.method === 'POST'
      )
      expect(sendCall).toBeTruthy()
    })
  })

  it('kam: consulta funnel asignado, playbooks y actualiza etapa de su lead, pero no ve acciones de marketing:manage', async () => {
    render(<MarketingTab db={makeDb()} API_URL="http://localhost:3001" role="kam" config={[]} onRefresh={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText('Grupo Pacífico')).toBeTruthy()
    })

    // No ve SEO ni acciones de envío masivo ni generación IA
    expect(screen.queryByText(/Posicionamiento y SEO Global/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Guardar SEO/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Enviar campaña B2B/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Generar borrador con IA/i })).toBeNull()

    // Editorial en modo lectura (sin generador IA)
    fireEvent.click(screen.getByRole('tab', { name: /Fábrica Editorial/i }))
    expect(screen.queryByRole('button', { name: /Generar borrador con IA/i })).toBeNull()

    // CRM Leads B2B: puede actualizar etapa de su lead asignado
    fireEvent.click(screen.getByRole('tab', { name: /CRM Leads B2B/i }))
    await waitFor(() => {
      expect(screen.getByText('Financiera Norte')).toBeTruthy()
    })
    expect(screen.queryByRole('button', { name: /Nuevo prospecto B2B/i })).toBeNull()

    fireEvent.change(screen.getByLabelText('Etapa de Financiera Norte'), { target: { value: 'proposal' } })
    await waitFor(() => {
      const leadPatch = fetchMock.mock.calls.find(
        ([u, o]) => String(u).includes('/api/admin/marketing/leads/lead-1') && o?.method === 'PATCH'
      )
      expect(leadPatch).toBeTruthy()
      expect(JSON.parse(leadPatch[1].body)).toEqual({ stage: 'proposal' })
    })

    // Playbooks GTM visibles para KAM
    fireEvent.click(screen.getByRole('tab', { name: /Email B2B, Playbooks y SEO/i }))
    await waitFor(() => {
      expect(screen.getByText('Secuencia Outbound CHRO LATAM')).toBeTruthy()
    })
    expect(screen.queryByText(/Campañas de Email Comercial B2B/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Enviar campaña B2B/i })).toBeNull()
  })

  it('permite seleccionar edición ejecutiva de Landing, actualiza vista previa y guarda vía PUT /landing-experience', async () => {
    render(<MarketingTab db={makeDb()} API_URL="http://localhost:3001" role="marketing" config={[]} onRefresh={vi.fn()} />)

    fireEvent.click(screen.getByRole('tab', { name: /Email B2B, Playbooks y SEO/i }))

    await waitFor(() => {
      expect(screen.getByText(/Apariencia y Enfoque de Landing Pública/i)).toBeTruthy()
    })

    const execRadio = screen.getByRole('radio', { name: /Claridad Ejecutiva B2B/i })
    fireEvent.click(execRadio)

    const previewLink = screen.getByRole('link', { name: /Abrir vista previa/i })
    expect(previewLink.getAttribute('href')).toBe('/?preview_edition=executive&preview_focus=hr_corporate')

    fireEvent.click(screen.getByRole('button', { name: /Guardar apariencia de Landing/i }))

    await waitFor(() => {
      const putCall = fetchMock.mock.calls.find(
        ([u, o]) => String(u).includes('/api/admin/marketing/landing-experience') && o?.method === 'PUT'
      )
      expect(putCall).toBeTruthy()
      expect(JSON.parse(putCall[1].body)).toEqual({
        landing_edition: 'executive',
        landing_focus: 'hr_corporate',
      })
    })
  })

  it('InfographicCardView sanitiza URLs no-https en citas y dispara generarPdf al pulsar Descargar PDF', async () => {
    render(
      <InfographicCardView
        spec={{
          headline: 'Radar B2B 2026',
          stats: [{ value: '84%', label: 'Adopción' }],
          takeaways: ['Seguimiento semanal de cohorte'],
        }}
        citations={[
          { title: 'Fuente Segura', url: 'https://elvia.lat/estudio', publisher: 'ELVIA' },
          { title: 'Intento XSS', url: 'javascript:alert(1)', publisher: 'Malicioso' },
        ]}
        showPdfDownload
      />
    )

    const safeLink = screen.getByRole('link', { name: /Fuente Segura/i })
    expect(safeLink.getAttribute('href')).toBe('https://elvia.lat/estudio')
    expect(screen.queryByRole('link', { name: /Intento XSS/i })).toBeNull()
    expect(screen.getByText(/Intento XSS/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Descargar PDF/i }))
    await waitFor(() => {
      expect(mockGenerarPdf).toHaveBeenCalledTimes(1)
    })
    expect(mockGenerarPdf.mock.calls[0][1]).toEqual({
      filename: 'Infografia-ELVIA.pdf',
      margin: 6,
    })
  })
})
