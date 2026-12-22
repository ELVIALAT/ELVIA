// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import MonitoringTab from './MonitoringTab'

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const mockDb = {
  auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 'tok-123' } } }),
  },
}

const sampleSummary = {
  windowDays: 7,
  companyId: null,
  companies: [{ id: 'c-tel', name: 'Telefónica México', slug: 'telefonica-mx' }],
  kpis: { activeUsers: 3, totalViews: 19, avgActiveMinutes: 42, openErrors: 1, mitigatedErrors: 1 },
  hotspots: [
    { feature: 'guia_salarial', label: 'Guía Salarial', views: 10, uniqueUsers: 2, pct: 53 },
    { feature: 'jobs', label: 'Buscar Vacantes', views: 9, uniqueUsers: 3, pct: 47 },
  ],
  recentActivity: [
    {
      userId: 'u-1',
      name: 'Laura Demo',
      email: 'laura.demo@telefonica-mx.elvia.demo',
      role: 'user',
      companyName: 'Telefónica México',
      activeMinutes: 45,
      lastFeature: 'Guía Salarial',
      lastActiveAt: '2026-12-22T18:00:00Z',
    },
  ],
  errors: [
    {
      id: 'err-1',
      source: 'server',
      severity: 'critical',
      status: 'open',
      companyName: 'Telefónica México',
      route: '/api/jobs/similar',
      http_status: 500,
      error_code: 'TIMEOUT',
      message: 'Provider timeout',
      occurrences: 2,
      last_seen_at: '2026-12-22T18:01:00Z',
    },
  ],
  guardian: {
    telegramConfigured: true,
    circuitStates: [
      { provider: 'google_jobs', state: 'open' },
      { provider: 'adzuna', state: 'closed' },
      { provider: 'jooble', state: 'closed' },
    ],
    recentRuns: [],
    aiMonthlySpentUsd: 0.02,
    aiMonthlyCapUsd: 1,
  },
}

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => sampleSummary,
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('MonitoringTab', () => {
  it('renderiza KPIs, puntos calientes, actividad, circuit breakers y feed de fallos', async () => {
    render(<MonitoringTab db={mockDb} API_URL="https://api.test" theme="dark" role="super_admin" />)

    await waitFor(() => {
      expect(screen.getAllByText('Guía Salarial').length).toBeGreaterThan(0)
    })
    expect(screen.getByText('Telegram conectado')).toBeTruthy()
    expect(screen.getByText('Laura Demo')).toBeTruthy()
    expect(screen.getByText('Pausado 15 min')).toBeTruthy()
    expect(screen.getByText(/\/api\/jobs\/similar/)).toBeTruthy()
    expect(screen.getByText(/\$0\.02 \/ \$1\.00 USD/)).toBeTruthy()
  })

  it('permite probar Telegram, ejecutar Guardián L1 y resolver un error', async () => {
    render(<MonitoringTab db={mockDb} API_URL="https://api.test" theme="light" role="super_admin" />)

    await waitFor(() => {
      expect(screen.getByText('Probar Telegram')).toBeTruthy()
    })

    fireEvent.click(screen.getByText('Probar Telegram'))
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.test/api/admin/monitoring/telegram/test',
        expect.objectContaining({ method: 'POST', cache: 'no-store' }),
      )
    })

    fireEvent.click(screen.getByText('Ejecutar Guardián L1'))
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.test/api/admin/monitoring/guardian/run',
        expect.objectContaining({ method: 'POST', cache: 'no-store' }),
      )
    })

    fireEvent.click(screen.getByText('Resolver'))
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.test/api/admin/monitoring/errors/err-1/resolve',
        expect.objectContaining({ method: 'POST', cache: 'no-store' }),
      )
    })
  })
})
