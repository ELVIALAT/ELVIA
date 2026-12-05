// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react'
import SystemTab from './SystemTab'
import MarketingTab from './MarketingTab'
import AuditTab from './AuditTab'
import CodesTab from './CodesTab'

const makeDb = () => ({
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { session: { access_token: 'test-token-123' } },
    }),
  },
})

function mockFetchRouter(overrides = {}) {
  const fetchMock = vi.fn(async (url) => {
    const u = String(url)
    for (const [pattern, payload] of Object.entries(overrides)) {
      if (u.includes(pattern)) {
        return {
          ok: true,
          status: 200,
          json: async () => payload,
          text: async () => JSON.stringify(payload),
          blob: async () => new Blob(['csv']),
        }
      }
    }
    if (u.includes('/api/admin/system-status')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          database: { name: 'Supabase DB', status: 'active', details: 'Latency: 12ms' },
          auth: { name: 'Supabase Auth', status: 'active', details: 'JWT + TOTP ready' },
          ai: { name: 'Anthropic (Claude)', status: 'configured', details: 'Claude active' },
          tts: { name: 'Google Cloud TTS (Chirp 3 HD)', status: 'configured', details: 'Chirp 3 HD ready' },
          email: { name: 'Resend (Email)', status: 'configured', details: 'API Key present' },
          sentry: { name: 'Sentry (Error Monitoring)', status: 'active', details: 'DSN configured' },
          retentionCron: { name: 'Purga Automática CV (180d)', status: 'configured', details: 'pg_cron' },
        }),
      }
    }
    if (u.includes('/api/admin/mfa-readiness')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          requireSuperAdminMfa: true,
          members: [
            { id: '1', nombre: 'Admin Uno', email: 'admin@elvia.lat', role: 'super_admin', is_active: true, totpVerified: true },
          ],
        }),
      }
    }
    if (u.includes('/api/admin/knowledge/logs')) {
      return {
        ok: true,
        status: 200,
        json: async () => [],
      }
    }
    if (u.includes('/api/admin/codes')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          codes: [
            { id: 'c-1', code: 'ELVIA2026', plan: 'mensual', max_uses: 10, uses_count: 2, is_active: true, notes: 'GTM' },
          ],
          redemptions: [{ id: 'r-1', code_id: 'c-1', plan_granted: 'mensual', access_codes: { code: 'ELVIA2026', plan: 'mensual' } }],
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
              company_id: 'comp-1',
              name: 'Grupo Alfa',
              slug: 'grupo-alfa',
              is_active: true,
              has_contract: true,
              seat_count: 50,
              activated: 30,
              pending: 15,
              expired: 0,
              available: 5,
              default_locale: 'es',
            },
          ],
          canManageMarketing: false,
        }),
      }
    }
    if (u.includes('/api/admin/marketing/seo')) {
      return {
        ok: true,
        status: 200,
        json: async () => [
          { config_key: 'seo_title', config_value: 'ELVIA | Transición Laboral' },
          { config_key: 'seo_meta_description', config_value: 'Plataforma B2B de outplacement' },
        ],
      }
    }
    if (u.includes('/api/admin/companies')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ companies: [{ id: 'comp-1', name: 'Grupo Alfa' }] }),
      }
    }
    if (u.includes('/api/admin/audit-log')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          logs: [
            {
              id: 'log-1',
              created_at: '2026-12-05T04:00:00.000Z',
              category: 'auth',
              severity: 'info',
              action: 'team.invited',
              actor_role: 'super_admin',
              http_method: 'POST',
              http_path: '/api/admin/team',
              status_code: 201,
              metadata: { role: 'kam' },
              companies: { name: 'Grupo Alfa', slug: 'grupo-alfa' },
            },
          ],
          summary24h: { total24h: 18, critical24h: 2, denied24h: 3 },
        }),
      }
    }
    return { ok: true, status: 200, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  mockFetchRouter()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('SystemTab, MarketingTab & AuditTab (Super Admin 2.0)', () => {
  describe('SystemTab', () => {
    it('no renderiza Scripts de Emergencia ni promo_codes SQL en ningún caso', async () => {
      const { container } = render(
        <SystemTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" theme="dark" />
      )
      await waitFor(() => {
        expect(screen.getByText('Supabase DB')).toBeTruthy()
      })
      expect(container.textContent).not.toContain('Scripts de Emergencia')
      expect(container.textContent).not.toContain('promo_codes')
    })

    it('cuando role="super_admin", renderiza los sub-tabs Salud y Tareas, Parámetros y Seguridad MFA y Conocimiento IA', async () => {
      render(<SystemTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" theme="dark" />)
      expect(screen.getByRole('button', { name: /Salud y Tareas/i })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Parámetros y Seguridad MFA/i })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Conocimiento IA/i })).toBeTruthy()
    })

    it('cuando role="customer_success", renderiza únicamente Conocimiento IA en modo solo lectura sin formulario de subida', async () => {
      render(<SystemTab db={makeDb()} API_URL="http://localhost:3001" role="customer_success" theme="dark" />)
      expect(screen.getByRole('button', { name: /Conocimiento IA/i })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Salud y Tareas/i })).toBeNull()
      expect(screen.queryByRole('button', { name: /Parámetros y Seguridad MFA/i })).toBeNull()
      expect(
        screen.getByText(/Modo consulta: solo Super Admin puede publicar nuevos documentos en la base de conocimiento global\./i)
      ).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Indexar en ELVIA/i })).toBeNull()
    })

    it('cuando role="super_admin" abre Conocimiento IA, sí muestra el formulario de subida RAG', async () => {
      render(<SystemTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" theme="dark" />)
      fireEvent.click(screen.getByRole('button', { name: /Conocimiento IA/i }))
      expect(screen.getByRole('button', { name: /Indexar en ELVIA/i })).toBeTruthy()
    })
  })

  describe('MarketingTab', () => {
    it('no contiene referencias ni enlaces a clarity.microsoft.com o Clarity', async () => {
      const { container } = render(
        <MarketingTab db={makeDb()} API_URL="http://localhost:3001" role="marketing" config={[]} onRefresh={vi.fn()} />
      )
      await waitFor(() => {
        expect(screen.getByText(/Campañas de Activación/i)).toBeTruthy()
      })
      expect(container.innerHTML.toLowerCase()).not.toContain('clarity.microsoft.com')
      expect(container.textContent).not.toMatch(/\bclarity\b/i)
    })

    it('para kam y customer_success, muestra Campañas de Activación por Cliente y oculta el formulario SEO', async () => {
      for (const role of ['kam', 'customer_success']) {
        const { unmount } = render(
          <MarketingTab db={makeDb()} API_URL="http://localhost:3001" role={role} config={[]} onRefresh={vi.fn()} />
        )
        await waitFor(() => {
          expect(screen.getByText(/Campañas de Activación/i)).toBeTruthy()
          expect(screen.getByText('Grupo Alfa')).toBeTruthy()
        })
        expect(screen.queryByText(/Posicionamiento y SEO Global/i)).toBeNull()
        expect(screen.queryByRole('button', { name: /Guardar SEO/i })).toBeNull()
        unmount()
      }
    })

    it('para marketing, muestra tanto Campañas de Activación por Cliente como el formulario SEO', async () => {
      render(
        <MarketingTab db={makeDb()} API_URL="http://localhost:3001" role="marketing" config={[]} onRefresh={vi.fn()} />
      )
      await waitFor(() => {
        expect(screen.getByText(/Campañas de Activación/i)).toBeTruthy()
        expect(screen.getByText('Grupo Alfa')).toBeTruthy()
      })
      expect(screen.getByText(/Posicionamiento y SEO Global/i)).toBeTruthy()
      expect(screen.getByRole('button', { name: /Guardar SEO/i })).toBeTruthy()
    })
  })

  describe('AuditTab', () => {
    it('renderiza las 3 KPI cards 24h, filtros de categoría y severidad, y el botón Exportar CSV', async () => {
      render(<AuditTab db={makeDb()} API_URL="http://localhost:3001" theme="dark" />)
      await waitFor(() => {
        expect(screen.getByText('Eventos 24h')).toBeTruthy()
      })
      expect(screen.getByText('Alertas Críticas')).toBeTruthy()
      expect(screen.getByText('Accesos Denegados')).toBeTruthy()
      expect(screen.getByText('18')).toBeTruthy()
      expect(screen.getByText('2')).toBeTruthy()
      expect(screen.getByText('3')).toBeTruthy()

      expect(screen.getByLabelText(/Categoría/i)).toBeTruthy()
      expect(screen.getByLabelText(/Severidad/i)).toBeTruthy()
      expect(screen.getByRole('button', { name: /Exportar CSV/i })).toBeTruthy()
    })
  })

  describe('CodesTab', () => {
    it('consume /api/admin/codes sin llamadas directas db.from(...) y oculta acciones de escritura a finance', async () => {
      const db = makeDb()
      const { unmount } = render(<CodesTab db={db} API_URL="http://localhost:3001" role="finance" />)
      await waitFor(() => {
        expect(screen.getByText('ELVIA2026')).toBeTruthy()
      })
      expect(screen.queryByRole('button', { name: /Nuevo Código/i })).toBeNull()
      expect(screen.queryByRole('button', { name: /Baja/i })).toBeNull()
      unmount()

      render(<CodesTab db={db} API_URL="http://localhost:3001" role="marketing" />)
      await waitFor(() => {
        expect(screen.getByText('ELVIA2026')).toBeTruthy()
      })
      expect(screen.getByRole('button', { name: /Nuevo Código/i })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Baja/i })).toBeTruthy()
    })
  })
})
