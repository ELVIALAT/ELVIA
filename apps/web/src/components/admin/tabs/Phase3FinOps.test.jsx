// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react'

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import RevenueTab from './RevenueTab'
import AiCostTab from './AiCostTab'

const makeDb = () => ({
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { session: { access_token: 'test-token-phase3' } },
    }),
  },
})

const SAMPLE_REVENUE_SUMMARY = {
  month: '2026-12',
  canManageRevenue: true,
  kpis: {
    mrrUsd: 8500,
    arrUsd: 102000,
    activeContractsCount: 3,
    recognizedRevenueUsd: 9200,
    cashCollectedUsd: 7200,
    accountsReceivableUsd: 2000,
    overdueReceivableUsd: 500,
    cogsAiUsd: 184.5,
    grossProfitUsd: 9015.5,
    grossMarginPct: 98.0,
    totalOpexUsd: 3200,
    ebitdaUsd: 5815.5,
    ebitdaMarginPct: 63.2,
  },
  opexByCategory: [
    { category: 'cloud_infra', amountUsd: 1200 },
    { category: 'payroll', amountUsd: 2000 },
  ],
  contracts: [
    {
      company_id: 'co-acme',
      company_name: 'Acme LATAM',
      seat_count: 55,
      bonus_seats: 5,
      billing_currency: 'MXN',
      contract_value_local: 120000,
      fx_rate_to_usd: 0.05,
      contract_value_usd: 6000,
      billing_frequency: 'annual',
      payment_status: 'partial',
      amount_paid_usd: 4000,
      receivable_usd: 2000,
      mrr_usd: 500,
      ai_cost_month_usd: 25.5,
      gross_margin_pct: 94.9,
      invoice_issued_on: '2026-12-01',
      payment_due_on: '2026-12-30',
      paid_on: '',
      finance_notes: 'Factura A-101',
    },
  ],
  expenses: [
    {
      id: 'exp-1',
      period_month: '2026-12-01',
      category: 'cloud_infra',
      vendor_or_concept: 'Railway Hosting',
      currency: 'USD',
      amount_local: 1200,
      amount_usd: 1200,
      is_recurring: true,
      notes: 'Infraestructura API',
    },
  ],
}

const SAMPLE_AI_COST = {
  since: '2026-11-05T00:00:00.000Z',
  days: 30,
  totals: {
    calls: 420,
    llmCalls: 360,
    ttsCalls: 60,
    ttsCharacters: 45000,
    costUsd: 24.35,
    llmCostUsd: 23.0,
    ttsCostUsd: 1.35,
  },
  tenants: [
    {
      company_id: 'co-acme',
      name: 'Acme LATAM',
      calls: 250,
      inputTokens: 120000,
      outputTokens: 35000,
      cacheReadTokens: 15000,
      costUsd: 14.5,
      byModel: [
        { provider: 'claude', model: 'claude-sonnet-4-6', calls: 200, costUsd: 13.6 },
        { provider: 'google_tts', model: 'chirp-3-hd', calls: 50, costUsd: 0.9 },
      ],
    },
  ],
  byModel: [
    {
      provider: 'claude',
      model: 'claude-sonnet-4-6',
      unit: 'tokens',
      calls: 360,
      inputTokens: 200000,
      outputTokens: 60000,
      cacheReadTokens: 20000,
      costUsd: 23.0,
    },
    {
      provider: 'google_tts',
      model: 'chirp-3-hd',
      unit: 'chars',
      calls: 60,
      inputTokens: 45000,
      outputTokens: 0,
      cacheReadTokens: 0,
      costUsd: 1.35,
    },
  ],
  byTask: [
    {
      task: 'interview.tts',
      calls: 60,
      inputTokens: 45000,
      outputTokens: 0,
      costUsd: 1.35,
    },
    {
      task: 'cv.generate',
      calls: 150,
      inputTokens: 110000,
      outputTokens: 40000,
      costUsd: 12.25,
    },
  ],
  topUsers: [
    {
      user_id: 'hash-1',
      display_label: 'Participante #a1b2c3d4',
      company_id: 'co-acme',
      company_name: 'Acme LATAM',
      calls: 48,
      costUsd: 4.12,
    },
  ],
  budgetsStatus: [
    {
      id: 'bud-global',
      scope_type: 'global',
      company_id: null,
      company_name: null,
      monthly_budget_usd: 200,
      mtd_spend_usd: 144,
      utilization_pct: 72,
      alert_email: 'finops@elvia.lat',
      notify_70: true,
      notify_90: true,
      notify_100: true,
    },
    {
      id: 'bud-acme',
      scope_type: 'company',
      company_id: 'co-acme',
      company_name: 'Acme LATAM',
      monthly_budget_usd: 50,
      mtd_spend_usd: 47.5,
      utilization_pct: 95,
      alert_email: 'ops@elvia.lat',
      notify_70: true,
      notify_90: true,
      notify_100: true,
    },
  ],
}

describe('Super Admin 2.0 Phase 3 — FinOps Frontend', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  describe('RevenueTab', () => {
    function setupRevenueFetch() {
      const fetchMock = vi.fn(async (url, opts) => {
        const u = String(url)
        if (u.includes('/api/admin/revenue/summary')) {
          return { ok: true, json: async () => SAMPLE_REVENUE_SUMMARY }
        }
        if (u.includes('/api/admin/revenue/contracts/co-acme') && opts?.method === 'PATCH') {
          return { ok: true, json: async () => ({ ok: true }) }
        }
        if (u.includes('/api/admin/revenue/expenses/clone-recurring') && opts?.method === 'POST') {
          return { ok: true, json: async () => ({ clonedCount: 2 }) }
        }
        if (u.includes('/api/admin/revenue/expenses/exp-1') && opts?.method === 'DELETE') {
          return { ok: true, json: async () => ({ ok: true }) }
        }
        if (u.includes('/api/admin/revenue/expenses') && opts?.method === 'POST') {
          return { ok: true, json: async () => ({ id: 'exp-2' }) }
        }
        return { ok: true, json: async () => ({}) }
      })
      vi.stubGlobal('fetch', fetchMock)
      return fetchMock
    }

    it('renderiza los 6 KPIs, cascada P&L y tabla de contratos con fetch no-store', async () => {
      const fetchMock = setupRevenueFetch()
      render(<RevenueTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" theme="light" />)

      await waitFor(() => {
        expect(screen.getByText('Acme LATAM')).toBeTruthy()
      })

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/admin\/revenue\/summary\?month=\d{4}-\d{2}/),
        expect.objectContaining({ cache: 'no-store' })
      )

      expect(screen.getByText('MRR / ARR Activo')).toBeTruthy()
      expect(screen.getByText('$8,500.00 USD')).toBeTruthy()
      expect(screen.getByText('Ingreso Reconocido (Mes)')).toBeTruthy()
      expect(screen.getAllByText('$9,200.00 USD').length).toBeGreaterThan(0)
      expect(screen.getByText('Cuentas por Cobrar (AR)')).toBeTruthy()
      expect(screen.getByText('$2,000.00 USD')).toBeTruthy()
      expect(screen.getByText('Margen Bruto (vs IA)')).toBeTruthy()
      expect(screen.getByText('98.0%')).toBeTruthy()
      expect(screen.getByText('OPEX Operativo')).toBeTruthy()
      expect(screen.getAllByText('$3,200.00 USD').length).toBeGreaterThan(0)
      expect(screen.getByText('EBITDA Mensual')).toBeTruthy()
      expect(screen.getAllByText('$5,815.50 USD').length).toBeGreaterThan(0)

      expect(screen.getByText(/Estado de Resultados Ejecutivo \(Cascada P&L\)/i)).toBeTruthy()
      expect(screen.getByText('+5 cortesía')).toBeTruthy()
      expect(screen.getByText('Parcial')).toBeTruthy()
    })

    it('abre el modal financiero del contrato y envía PATCH con cache no-store', async () => {
      const fetchMock = setupRevenueFetch()
      render(<RevenueTab db={makeDb()} API_URL="http://localhost:3001" role="finance" />)

      await waitFor(() => {
        expect(screen.getByText('Acme LATAM')).toBeTruthy()
      })

      fireEvent.click(screen.getByRole('button', { name: /Configurar finanzas/i }))
      const dialog = screen.getByRole('dialog', { name: /Configurar finanzas del contrato/i })
      expect(dialog).toBeTruthy()

      fireEvent.change(screen.getByLabelText(/Estado de cobro/i), { target: { value: 'paid' } })
      fireEvent.change(screen.getByLabelText(/Monto pagado USD/i), { target: { value: '6000' } })
      fireEvent.click(screen.getByRole('button', { name: /Guardar finanzas/i }))

      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/revenue/contracts/co-acme',
          expect.objectContaining({
            method: 'PATCH',
            cache: 'no-store',
          })
        )
      })
    })

    it('cambia a Gastos Operativos (OPEX), clona recurrentes, crea y elimina un gasto', async () => {
      const fetchMock = setupRevenueFetch()
      render(<RevenueTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" />)

      await waitFor(() => {
        expect(screen.getByText('Acme LATAM')).toBeTruthy()
      })

      fireEvent.click(screen.getByRole('button', { name: /Gastos Operativos \(OPEX\)/i }))
      expect(screen.getByText('Railway Hosting')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Clonar recurrentes del mes anterior/i }))
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/revenue/expenses/clone-recurring',
          expect.objectContaining({
            method: 'POST',
            cache: 'no-store',
          })
        )
      })

      fireEvent.click(screen.getByRole('button', { name: /Registrar gasto OPEX/i }))
      fireEvent.change(screen.getByLabelText(/Proveedor o concepto/i), { target: { value: 'Resend Pro' } })
      fireEvent.change(screen.getByLabelText(/Monto local OPEX/i), { target: { value: '80' } })
      fireEvent.click(screen.getByRole('button', { name: /Guardar gasto/i }))

      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/revenue/expenses',
          expect.objectContaining({
            method: 'POST',
            cache: 'no-store',
          })
        )
      })

      fireEvent.click(screen.getByRole('button', { name: /Eliminar Railway Hosting/i }))
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/revenue/expenses/exp-1',
          expect.objectContaining({
            method: 'DELETE',
            cache: 'no-store',
          })
        )
      })
    })
  })

  describe('AiCostTab 2.0', () => {
    function setupAiCostFetch() {
      const fetchMock = vi.fn(async (url, opts) => {
        const u = String(url)
        if (u.includes('/api/admin/ai-cost/budgets/check') && opts?.method === 'POST') {
          return { ok: true, json: async () => ({ notified: 1 }) }
        }
        if (u.includes('/api/admin/ai-cost/budgets/bud-acme') && opts?.method === 'DELETE') {
          return { ok: true, json: async () => ({ ok: true }) }
        }
        if (u.includes('/api/admin/ai-cost/budgets') && opts?.method === 'PUT') {
          return { ok: true, json: async () => ({ ok: true }) }
        }
        if (u.includes('/api/admin/companies')) {
          return {
            ok: true,
            json: async () => ({
              companies: [{ id: 'co-acme', name: 'Acme LATAM' }],
            }),
          }
        }
        if (u.includes('/api/admin/ai-cost')) {
          return { ok: true, json: async () => SAMPLE_AI_COST }
        }
        return { ok: true, json: async () => ({}) }
      })
      vi.stubGlobal('fetch', fetchMock)
      return fetchMock
    }

    it('renderiza métricas LLM + Chirp 3 HD TTS y cambia entre sub-vistas 2.0', async () => {
      setupAiCostFetch()
      render(<AiCostTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" />)

      await waitFor(() => {
        expect(screen.getByText('Acme LATAM')).toBeTruthy()
      })

      expect(screen.getByText('$24.3500')).toBeTruthy()
      expect(screen.getByText(/45,000 chars/i)).toBeTruthy()
      expect(screen.getByText(/60 síntesis de voz/i)).toBeTruthy()
      expect(screen.getByText('72.0%')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Por Modelo y Voz TTS/i }))
      expect(screen.getByText('chirp-3-hd')).toBeTruthy()
      expect(screen.getByText('Google Cloud TTS')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Por Tarea/i }))
      expect(screen.getByText('interview.tts')).toBeTruthy()
      expect(screen.getByText('cv.generate')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Top Usuarios/i }))
      expect(screen.getByText('Participante #a1b2c3d4')).toBeTruthy()
      expect(screen.getByText(/Protección de privacidad/i)).toBeTruthy()
    })

    it('muestra Configurar presupuesto y Evaluar alertas ahora para super_admin y los oculta para finance', async () => {
      const fetchMock = setupAiCostFetch()
      const { unmount } = render(
        <AiCostTab db={makeDb()} API_URL="http://localhost:3001" role="super_admin" />
      )

      await waitFor(() => {
        expect(screen.getByText('Acme LATAM')).toBeTruthy()
      })

      fireEvent.click(screen.getByRole('button', { name: /Presupuestos y Alertas/i }))
      expect(screen.getByText(/Plataforma ELVIA \(Global\)/i)).toBeTruthy()
      expect(screen.getByRole('button', { name: /Configurar presupuesto/i })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Evaluar alertas ahora/i })).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /Evaluar alertas ahora/i }))
      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/ai-cost/budgets/check',
          expect.objectContaining({ method: 'POST', cache: 'no-store' })
        )
      })

      fireEvent.click(screen.getByRole('button', { name: /Configurar presupuesto/i }))
      expect(screen.getByRole('dialog', { name: /Configurar presupuesto de IA/i })).toBeTruthy()
      fireEvent.change(screen.getByLabelText(/Presupuesto mensual USD/i), { target: { value: '300' } })
      fireEvent.change(screen.getByLabelText(/Correo de alertas/i), { target: { value: 'alerts@elvia.lat' } })
      fireEvent.click(screen.getByRole('button', { name: /Guardar presupuesto/i }))

      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          'http://localhost:3001/api/admin/ai-cost/budgets',
          expect.objectContaining({ method: 'PUT', cache: 'no-store' })
        )
      })
      unmount()

      // Rol finance: solo lectura en Presupuestos y Alertas
      setupAiCostFetch()
      render(<AiCostTab db={makeDb()} API_URL="http://localhost:3001" role="finance" theme="light" />)

      await waitFor(() => {
        expect(screen.getByText('Acme LATAM')).toBeTruthy()
      })

      fireEvent.click(screen.getByRole('button', { name: /Presupuestos y Alertas/i }))
      expect(screen.getByText(/Plataforma ELVIA \(Global\)/i)).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Configurar presupuesto/i })).toBeNull()
      expect(screen.queryByRole('button', { name: /Evaluar alertas ahora/i })).toBeNull()
      expect(screen.queryByRole('button', { name: /Eliminar/i })).toBeNull()
    })
  })
})
