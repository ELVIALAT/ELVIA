// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react'

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import '../../../i18n'
import OverviewTab from './OverviewTab'
import B2BTab from './B2BTab'
import UsersTab from './UsersTab'
import CodesTab from './CodesTab'
import ContractEditor from '../../../features/contracts/ContractEditor'
import CompanyPanel from '../../../features/contracts/CompanyPanel'

const makeDb = () => ({
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { session: { access_token: 'test-token-phase2' } },
    }),
  },
})

const SAMPLE_SUMMARY = {
  totalUsers: 120,
  b2bParticipants: 95,
  activeCompanies: 8,
  openTickets: 2,
  role: 'super_admin',
  licenses: {
    contractedSeats: 200,
    activatedSeats: 140,
    pendingInvites: 25,
    utilizationPct: 70,
    expiringContracts30d: 1,
  },
  activity30d: {
    cvsGenerated: 84,
    linkedinAnalyses: 52,
    platformEvents: 410,
  },
  support: {
    openCount: 2,
    workingCount: 1,
    staleOver24hCount: 1,
    avgFirstResponseHours: 3.2,
  },
  satisfaction: {
    avgCsat: 4.7,
    totalResponses: 38,
    placedCount: 11,
    placementRatePct: 29,
  },
  aiCost30dUsd: 18.42,
  alerts: [
    {
      id: 'stale_tickets:c1',
      severity: 'critical',
      type: 'stale_tickets',
      title: 'Acme Corp: 1 consulta(s) sin atender >24h',
      detail: 'Ticket abierto en Soporte B2B supera el umbral de 24 horas.',
      companyId: 'co-1',
      companyName: 'Acme Corp',
      targetTab: 'soporte-b2b',
    },
  ],
}

describe('Super Admin 2.0 Phase 2 Modules', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  describe('OverviewTab 2.0', () => {
    it('renderiza métricas 30d, alertas accionables y navega al tab destino al hacer clic', () => {
      const onNavigateTab = vi.fn()
      render(
        <OverviewTab
          summary={SAMPLE_SUMMARY}
          role="super_admin"
          theme="dark"
          onNavigateTab={onNavigateTab}
        />
      )

      expect(screen.getByText(/140\s*\/\s*200/)).toBeTruthy()
      expect(screen.getByText(/70%/)).toBeTruthy()
      expect(screen.getByText(/4\.7\/5/)).toBeTruthy()
      expect(screen.getByText(/29%/)).toBeTruthy()
      expect(screen.getByText('84')).toBeTruthy()
      expect(screen.getByText('52')).toBeTruthy()
      expect(screen.getByText(/LinkedIn® Pro/)).toBeTruthy()
      expect(screen.getByText('410')).toBeTruthy()
      expect(screen.getByText(/Alertas de Acción Inmediata/i)).toBeTruthy()
      expect(screen.getByText(/Acme Corp: 1 consulta\(s\) sin atender >24h/i)).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Gestionar/i }))
      expect(onNavigateTab).toHaveBeenCalledWith('soporte-b2b')
    })

    it('muestra Costo IA (30d) para super_admin y finance, y lo oculta para customer_success y kam', () => {
      for (const allowedRole of ['super_admin', 'finance']) {
        const { unmount } = render(
          <OverviewTab summary={SAMPLE_SUMMARY} role={allowedRole} theme="dark" />
        )
        expect(screen.getByText(/Costo IA \(30d\)/i)).toBeTruthy()
        expect(screen.getByText(/\$18\.42\s*USD/)).toBeTruthy()
        unmount()
      }

      for (const hiddenRole of ['customer_success', 'kam']) {
        const { unmount } = render(
          <OverviewTab
            summary={{ ...SAMPLE_SUMMARY, aiCost30dUsd: null }}
            role={hiddenRole}
            theme="dark"
          />
        )
        expect(screen.queryByText(/Costo IA \(30d\)/i)).toBeNull()
        expect(screen.queryByText(/\$18\.42/)).toBeNull()
        unmount()
      }
    })
  })

  describe('Empresas 2.0 — ContractEditor, CompanyPanel y B2BTab', () => {
    it('ContractEditor renderiza Inicio/Fin de contrato, valida fechas y muestra bonus_seats > 0', async () => {
      const fetchMock = vi.fn(async (url) => {
        const u = String(url)
        if (u.includes('/api/contracts/admin/responsables')) {
          return { ok: true, json: async () => [{ id: 'kam-1', nombre: 'Laura KAM' }] }
        }
        if (u.includes('/api/contracts/admin/co-1')) {
          return {
            ok: true,
            json: async () => ({
              company_id: 'co-1',
              kam_id: 'kam-1',
              seat_count: 55,
              license_days: 90,
              activation_calendar_days: 10,
              timezone: 'America/Mexico_City',
              contract_starts_on: '2026-12-01',
              contract_ends_on: '2027-06-01',
              bonus_seats: 5,
            }),
          }
        }
        return { ok: true, json: async () => ({}) }
      })
      vi.stubGlobal('fetch', fetchMock)

      render(
        <ContractEditor
          company={{ id: 'co-1', name: 'Acme Corp' }}
          db={makeDb()}
          base="http://localhost:3001"
          onSaved={vi.fn()}
        />
      )

      const startInput = await screen.findByLabelText(/Inicio de contrato/i)
      const endInput = screen.getByLabelText(/Fin de contrato/i)
      expect(startInput.value).toBe('2026-12-01')
      expect(endInput.value).toBe('2027-06-01')
      expect(screen.getByLabelText(/Cupos contratados/i).value).toBe('50')
      expect(screen.getByText(/Incluye \+5 cupos de cortesía por Referidos HR/i)).toBeTruthy()
      expect(screen.getByText(/55 cupos/i)).toBeTruthy()

      fireEvent.change(startInput, { target: { value: '2027-08-01' } })
      fireEvent.change(endInput, { target: { value: '2027-05-01' } })
      fireEvent.click(screen.getByRole('button', { name: /Guardar contrato/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert').textContent).toMatch(/posterior al inicio/i)
      })
    })

    it('CompanyPanel renderiza el Checklist de Onboarding B2B de 5 pasos cuando viene en company.onboarding', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url) => {
          const u = String(url)
          if (u.includes('/hr-admins')) return { ok: true, json: async () => ({ admins: [] }) }
          if (u.includes('/responsables')) return { ok: true, json: async () => [] }
          if (u.includes('/api/contracts/admin/co-1')) return { ok: true, json: async () => null }
          return { ok: true, json: async () => ({ rows: [], nextOffset: null }) }
        })
      )

      render(
        <CompanyPanel
          company={{
            id: 'co-1',
            name: 'Acme Corp',
            slug: 'acme-corp',
            has_contract: false,
            onboarding: {
              completed: 4,
              total: 5,
              steps: [
                { key: 'contract', label: 'Contrato configurado', done: true },
                { key: 'logo', label: 'Logo corporativo', done: true },
                { key: 'hr_admin', label: 'Responsable HR asignado', done: true },
                { key: 'invitations', label: 'Primeras invitaciones enviadas', done: true },
                { key: 'first_activation', label: 'Primer participante activado', done: false },
              ],
            },
          }}
          db={makeDb()}
          base="http://localhost:3001"
          onChange={vi.fn()}
          onClose={vi.fn()}
        />
      )

      expect(screen.getByText(/Checklist de Onboarding B2B/i)).toBeTruthy()
      expect(screen.getByText(/4\/5/)).toBeTruthy()
      expect(screen.getByText('Contrato configurado')).toBeTruthy()
      expect(screen.getByText('Primer participante activado')).toBeTruthy()
    })

    it('B2BTab muestra semáforo Health Score y badge de renovación en filas de empresa', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({
          ok: true,
          json: async () => [
            {
              company_id: 'co-1',
              name: 'Acme Saludable',
              slug: 'acme',
              sector: 'corporate',
              plan: 'enterprise',
              is_active: true,
              has_contract: true,
              license_days: 90,
              activated: 45,
              pending: 5,
              available: 10,
              expired: 0,
              reassigned: 0,
              contract_ends_on: '2026-12-20',
              daysUntilRenewal: 15,
              renewalStatus: 'expiring_soon',
              health: { score: 86, status: 'healthy' },
            },
            {
              company_id: 'co-2',
              name: 'Beta Riesgo',
              slug: 'beta',
              sector: 'corporate',
              plan: 'starter',
              is_active: true,
              has_contract: true,
              license_days: 90,
              activated: 2,
              pending: 10,
              available: 38,
              expired: 0,
              reassigned: 0,
              contract_ends_on: '2026-11-01',
              daysUntilRenewal: -34,
              renewalStatus: 'expired',
              health: { score: 32, status: 'risk' },
            },
          ],
        }))
      )

      render(<B2BTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" />)

      await waitFor(() => {
        expect(screen.getByText('Acme Saludable')).toBeTruthy()
      })
      expect(screen.getByText(/Score uso 86\/100/i)).toBeTruthy()
      expect(screen.getByText(/Renueva en 15d/i)).toBeTruthy()
      expect(screen.getByText(/Riesgo 32\/100/i)).toBeTruthy()
      expect(screen.getByText(/Contrato vencido/i)).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /^Riesgo$/i }))
      expect(screen.queryByText('Acme Saludable')).toBeNull()
      expect(screen.getByText('Beta Riesgo')).toBeTruthy()
    })
  })

  describe('UsersTab — Filtros Multicriterio y Constructor CSV', () => {
    function setupUsersFetch() {
      const fetchMock = vi.fn(async (url) => {
        const u = String(url)
        if (u.includes('/api/admin/companies')) {
          return {
            ok: true,
            json: async () => ({ companies: [{ id: 'co-1', name: 'Acme Corp' }] }),
          }
        }
        if (u.includes('/api/admin/users/export')) {
          return {
            ok: true,
            blob: async () => new Blob(['\uFEFFNombre\r\nAna'], { type: 'text/csv;charset=utf-8' }),
          }
        }
        if (u.includes('/api/admin/users')) {
          return {
            ok: true,
            json: async () => ({
              total: 1,
              users: [
                {
                  id: 'u-1',
                  nombre1: 'Ana',
                  apellido1: 'López',
                  email_principal: 'ana@acme.com',
                  pais: 'MX',
                  preferred_locale: 'es',
                  area: 'Finanzas',
                  plan: 'mensual',
                  role: 'user',
                  suspended: false,
                  usage_count: 2,
                  active_minutes_total: 135,
                  days_in_platform: 12,
                  is_placed: true,
                  created_at: '2026-12-01T00:00:00Z',
                  companies: { name: 'Acme Corp', slug: 'acme' },
                },
              ],
            }),
          }
        }
        return { ok: true, json: async () => ({}) }
      })
      vi.stubGlobal('fetch', fetchMock)
      return fetchMock
    }

    it('renderiza filtros multicriterio y muestra Correo electrónico en Constructor CSV solo para super_admin', async () => {
      const fetchMock = setupUsersFetch()
      const origCreateObjectURL = URL.createObjectURL
      const origRevokeObjectURL = URL.revokeObjectURL
      URL.createObjectURL = vi.fn(() => 'blob:csv-test')
      URL.revokeObjectURL = vi.fn()

      const { unmount } = render(
        <UsersTab
          db={makeDb()}
          API_URL="http://localhost:3001"
          role="super_admin"
          fmtDate={(d) => d || '—'}
        />
      )

      await waitFor(() => {
        expect(screen.getByText(/Ana López/i)).toBeTruthy()
      })
      expect(screen.getByText('2h 15m')).toBeTruthy()
      expect(screen.getByText('Recolocado')).toBeTruthy()

      expect(screen.getByLabelText(/Empresa/i)).toBeTruthy()
      expect(screen.getByLabelText(/Área/i)).toBeTruthy()
      expect(screen.getByLabelText(/País/i)).toBeTruthy()
      expect(screen.getByLabelText(/Idioma/i)).toBeTruthy()
      expect(screen.getByLabelText(/^Rol$/i)).toBeTruthy()
      expect(screen.getByLabelText(/Estado/i)).toBeTruthy()
      expect(screen.getByLabelText(/Buscar/i)).toBeTruthy()

      fireEvent.change(screen.getByLabelText(/Idioma/i), { target: { value: 'es' } })
      fireEvent.click(screen.getByRole('button', { name: /Configurar Reporte CSV/i }))
      expect(screen.getByText(/Constructor de Reporte CSV/i)).toBeTruthy()
      expect(screen.getByLabelText(/Correo electrónico/i)).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Descargar CSV/i }))
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringMatching(/\/api\/admin\/users\/export\?.*locale=es.*columns=/),
          expect.objectContaining({ cache: 'no-store' })
        )
      })
      URL.createObjectURL = origCreateObjectURL
      URL.revokeObjectURL = origRevokeObjectURL
      unmount()

      for (const nonSuperRole of ['customer_success', 'support']) {
        setupUsersFetch()
        const { unmount: unmountOther } = render(
          <UsersTab
            db={makeDb()}
            API_URL="http://localhost:3001"
            role={nonSuperRole}
            fmtDate={(d) => d || '—'}
          />
        )
        await waitFor(() => {
          expect(screen.getByText(/Ana López/i)).toBeTruthy()
        })
        fireEvent.click(screen.getByRole('button', { name: /Configurar Reporte CSV/i }))
        expect(screen.queryByLabelText(/Correo electrónico/i)).toBeNull()
        unmountOther()
      }
    })
  })

  describe('CodesTab — Referidos HR (B2B)', () => {
    function setupCodesAndReferralsFetch() {
      const fetchMock = vi.fn(async (url) => {
        const u = String(url)
        if (u.includes('/api/admin/codes')) {
          return {
            ok: true,
            json: async () => ({ codes: [], redemptions: [] }),
          }
        }
        if (u.includes('/api/admin/companies')) {
          return {
            ok: true,
            json: async () => ({
              companies: [
                { id: 'co-1', name: 'Acme Corp' },
                { id: 'co-2', name: 'Beta Latam' },
              ],
            }),
          }
        }
        if (u.includes('/api/admin/referrals')) {
          return {
            ok: true,
            json: async () => ({
              referrals: [
                {
                  id: 'ref-1',
                  code: 'REF-ACME-12AB',
                  referrer_company_id: 'co-1',
                  referrer_contact_name: 'María HR',
                  referrer_contact_email: 'maria@acme.com',
                  bonus_seats: 5,
                  referred_company_id: 'co-2',
                  status: 'pending_approval',
                  referrer: { name: 'Acme Corp', slug: 'acme' },
                  referred: { name: 'Beta Latam', slug: 'beta' },
                },
              ],
            }),
          }
        }
        return { ok: true, json: async () => ({}) }
      })
      vi.stubGlobal('fetch', fetchMock)
      return fetchMock
    }

    it('cambia a Referidos HR (B2B) y muestra Aprobar y Acreditar solo a super_admin', async () => {
      const fetchMock = setupCodesAndReferralsFetch()
      const { unmount } = render(
        <CodesTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" />
      )

      fireEvent.click(screen.getByRole('button', { name: /Referidos HR \(B2B\)/i }))
      await waitFor(() => {
        expect(screen.getByText('REF-ACME-12AB')).toBeTruthy()
      })
      const approveBtn = screen.getByRole('button', { name: /Aprobar y Acreditar/i })
      expect(approveBtn).toBeTruthy()
      fireEvent.click(approveBtn)
      const confirmDialog = screen.getByRole('alertdialog', { name: /Confirmar acreditación/i })
      expect(confirmDialog).toBeTruthy()
      expect(confirmDialog.textContent).toContain('maria@acme.com')
      fireEvent.click(screen.getByRole('button', { name: /Confirmar acreditación/i }))
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/referrals/ref-1/approve',
          expect.objectContaining({ method: 'POST', cache: 'no-store' })
        )
      })
      unmount()

      for (const nonSuper of ['kam', 'marketing']) {
        setupCodesAndReferralsFetch()
        const { unmount: unmountOther } = render(
          <CodesTab db={makeDb()} API_URL="http://localhost:3001" role={nonSuper} />
        )
        fireEvent.click(screen.getByRole('button', { name: /Referidos HR \(B2B\)/i }))
        await waitFor(() => {
          expect(screen.getByText('REF-ACME-12AB')).toBeTruthy()
        })
        expect(screen.queryByRole('button', { name: /Aprobar y Acreditar/i })).toBeNull()
        unmountOther()
      }
    })

    it('permite abrir modal de compartir estilo Muse, cargar usuarios registrados de empresa y crear Embajador externo', async () => {
      const fetchMock = vi.fn(async (url, opts) => {
        const u = String(url)
        if (u.includes('/api/admin/codes')) {
          return { ok: true, json: async () => ({ codes: [], redemptions: [] }) }
        }
        if (u.includes('/referral-candidates')) {
          return {
            ok: true,
            json: async () => ({
              users: [
                { id: 'usr-hr-1', full_name: 'Elena RH', email: 'elena@acme.com', role: 'company_admin' },
              ],
            }),
          }
        }
        if (u.includes('/api/admin/companies')) {
          return {
            ok: true,
            json: async () => ({ companies: [{ id: 'co-1', name: 'Acme Corp' }] }),
          }
        }
        if (u.includes('/api/admin/referrals') && (!opts || opts.method !== 'POST')) {
          return {
            ok: true,
            json: async () => ({
              referrals: [
                {
                  id: 'ref-share-1',
                  code: 'AMB-SOFIA-88AB',
                  referrer_type: 'ambassador',
                  referrer_company_id: null,
                  referrer_contact_name: 'Sofía Embajadora',
                  reward_preference: 'commission_pct',
                  commission_pct: 10,
                  bonus_seats: 0,
                  leads_count: 3,
                  status: 'active',
                },
              ],
            }),
          }
        }
        if (u.includes('/api/admin/referrals') && opts?.method === 'POST') {
          return {
            ok: true,
            json: async () => ({ referral: { id: 'ref-new', code: 'AMB-NEW-1234' } }),
          }
        }
        return { ok: true, json: async () => ({}) }
      })
      vi.stubGlobal('fetch', fetchMock)

      render(<CodesTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" />)

      fireEvent.click(screen.getByRole('button', { name: /Referidos HR \(B2B\)/i }))
      await waitFor(() => {
        expect(screen.getByText('AMB-SOFIA-88AB')).toBeTruthy()
      })

      // Abrir modal estilo Muse con enlace ?ref=
      fireEvent.click(screen.getByRole('button', { name: /Compartir/i }))
      const dialog = screen.getByRole('dialog', { name: /Compartir código AMB-SOFIA-88AB/i })
      expect(dialog.textContent).toContain('?ref=AMB-SOFIA-88AB#contacto-comercial')
      expect(dialog.textContent).toContain('3 leads recibidos')
      fireEvent.click(screen.getByRole('button', { name: /Cerrar modal de compartir/i }))

      // Abrir formulario HR y seleccionar empresa carga usuarios registrados
      fireEvent.click(screen.getByRole('button', { name: /\+ Nuevo Código HR Champion/i }))
      fireEvent.change(screen.getByLabelText(/Empresa Referente/i), { target: { value: 'co-1' } })
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/companies/co-1/referral-candidates',
          expect.anything()
        )
      })
      fireEvent.change(screen.getByLabelText(/Usuario registrado de la empresa/i), { target: { value: 'usr-hr-1' } })
      expect(screen.getByDisplayValue('Elena RH')).toBeTruthy()
      expect(screen.getByDisplayValue('elena@acme.com')).toBeTruthy()

      // Cambiar a Nuevo Embajador (externo) y enviar con regla 51+ (15%)
      fireEvent.click(screen.getByRole('button', { name: /Nuevo Embajador \(externo\)/i }))
      fireEvent.change(screen.getByLabelText(/Nombre del Embajador/i), { target: { value: 'Marco Partner' } })
      fireEvent.click(screen.getByRole('button', { name: /51\+ participantes: 15%/i }))
      fireEvent.click(screen.getByRole('button', { name: /Crear Referido/i }))

      await waitFor(() => {
        const postCall = fetchMock.mock.calls.find(
          ([u, opts]) => String(u).endsWith('/api/admin/referrals') && opts?.method === 'POST'
        )
        expect(postCall).toBeTruthy()
        const body = JSON.parse(postCall[1].body)
        expect(body.referrer_type).toBe('ambassador')
        expect(body.referrer_company_id).toBeNull()
        expect(body.reward_preference).toBe('commission_pct')
        expect(body.commission_pct).toBe(15)
      })
    })
  })

  describe('Score de Uso, Stack Health y Tiempo Promedio (Admin 2.1)', () => {
    it('OverviewTab muestra Score de Uso General, Tiempo Promedio y Sistemas Activos interactivos', () => {
      const onNavigateTab = vi.fn()
      render(
        <OverviewTab
          summary={{
            ...SAMPLE_SUMMARY,
            usageScore: { avgScore: 68, evaluatedCount: 4, healthyCount: 2, attentionCount: 1, riskCount: 1 },
            engagement: { avgActiveMinutes: 95, trackedUsers: 12, placedParticipantsCount: 3 },
            stackHealth: {
              availabilityPct: 86,
              activeServices: 6,
              totalServices: 7,
              degradedServices: ['Google Gemini'],
              services: [
                { key: 'database', name: 'Supabase DB', status: 'active', detail: '12 ms' },
                { key: 'gemini', name: 'Google Gemini', status: 'inactive', detail: 'Falta API Key' },
              ],
            },
          }}
          role="super_admin"
          theme="dark"
          onNavigateTab={onNavigateTab}
        />
      )

      expect(screen.getByText('68/100')).toBeTruthy()
      expect(screen.getByText('1h 35m')).toBeTruthy()
      expect(screen.getByText('86%')).toBeTruthy()
      expect(screen.getByText('Supabase DB')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: /Ver stack/i }))
      expect(onNavigateTab).toHaveBeenCalledWith('sistema')
    })

    it('CompanyPanel muestra Detalle de Score de Uso con desglose 50/30/20', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url) => ({
          ok: true,
          json: async () =>
            String(url).includes('participantes')
              ? { rows: [], total: 0 }
              : { admins: [], rows: [], total: 0 },
        }))
      )
      render(
        <CompanyPanel
          company={{
            id: 'co-1',
            name: 'APAZ TS',
            slug: 'apaz-ts',
            is_active: true,
            has_contract: true,
            seat_count: 50,
            activated: 2,
            pending: 0,
            available: 48,
            expired: 0,
            health: {
              score: 32,
              status: 'risk',
              breakdown: { activationPts: 2, adoptionPts: 10, supportPts: 20 },
            },
          }}
          db={makeDb()}
          base="http://localhost:3001"
          onChange={vi.fn()}
          onClose={vi.fn()}
        />
      )

      await waitFor(() => {
        expect(screen.getByText(/Detalle de Score de Uso/i)).toBeTruthy()
      })
      expect(screen.getByText('32/100')).toBeTruthy()
      expect(screen.getByText('2/50 pts')).toBeTruthy()
      expect(screen.getByText('10/30 pts')).toBeTruthy()
      expect(screen.getByText('20/20 pts')).toBeTruthy()
    })
  })
})
