// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import MailingsTab from './MailingsTab'

const mockDb = {
  auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 'tok-admin' } } }),
  },
}

const sampleOverview = {
  automations: [
    {
      key: 'participant_weekly_digest',
      audience: 'participant',
      category: 'digest',
      title_es: 'Resumen semanal de enfoque y brechas',
      description_es: 'Envía bloques semanales y brechas prioritarias.',
      is_enabled: false,
      locked_required: false,
      cadence_type: 'weekly',
      send_day_of_week: 1,
      send_hour_utc: 14,
      last_run: null,
    },
    {
      key: 'hr_weekly_executive_digest',
      audience: 'hr',
      category: 'digest',
      title_es: 'Resumen ejecutivo semanal RR. HH.',
      description_es: 'Métricas agregadas y anónimas para HR.',
      is_enabled: false,
      locked_required: false,
      cadence_type: 'weekly',
      send_day_of_week: 1,
      send_hour_utc: 14,
      last_run: null,
    },
    {
      key: 'transactional_auth_mfa',
      audience: 'internal',
      category: 'critical',
      title_es: 'Seguridad, 2FA y recuperación de acceso',
      description_es: 'Siempre activos por seguridad.',
      is_enabled: true,
      locked_required: true,
      cadence_type: 'event',
      last_run: null,
    },
  ],
  companies: [
    { id: 'c-tm', name: 'Telefónica México', slug: 'telefonica-mx', primary_color: '#00B4B8' },
  ],
  overrides: [],
  recentRuns: [],
  summary: { activeCount: 0, totalConfigurable: 9, criticalProtected: 2, overridesCount: 0, sent30d: 0 },
}

describe('MailingsTab — Centro de Control de Mailings y Automatizaciones', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
      if (String(url).includes('/overview')) {
        return { ok: true, json: async () => sampleOverview }
      }
      if (String(url).includes('/preview')) {
        return { ok: true, json: async () => ({ subject: 'Plan Semanal', html: '<h1>Vista previa</h1>', text: 'Vista' }) }
      }
      if (String(url).includes('/run')) {
        return { ok: true, json: async () => ({ ok: true, companiesEnabled: 1, evaluated: 10, sent: 4, skipped: 6, errors: 0 }) }
      }
      if (String(url).includes('/overrides/')) {
        return { ok: true, json: async () => ({ ok: true, mode: 'on' }) }
      }
      if (opts.method === 'PATCH') {
        return { ok: true, json: async () => ({ is_enabled: true }) }
      }
      return { ok: true, json: async () => ({ ok: true }) }
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('renderiza flujos de participante, RR. HH. y críticos, permite toggle ON/OFF y simulación Dry-Run', async () => {
    render(<MailingsTab db={mockDb} API_URL="http://localhost:3001" theme="dark" adminUser={{ email: 'director@elvia.lat' }} />)

    await waitFor(() => {
      expect(screen.getByText('Resumen semanal de enfoque y brechas')).toBeTruthy()
      expect(screen.getByText('Resumen ejecutivo semanal RR. HH.')).toBeTruthy()
      expect(screen.getByText('Fijo ON')).toBeTruthy()
    })

    const sw = screen.getByRole('switch', { name: /Activar Resumen semanal de enfoque y brechas/i })
    fireEvent.click(sw)
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/admin/mailings/automations/participant_weekly_digest',
        expect.objectContaining({ method: 'PATCH' })
      )
    })

    fireEvent.click(screen.getAllByRole('button', { name: /Simular/i })[0])
    await waitFor(() => {
      expect(screen.getByText(/Simulación \(Dry-Run\)/i)).toBeTruthy()
      expect(screen.getByText(/0 correos enviados/i)).toBeTruthy()
    })
  })

  it('abre modal de vista previa en iframe sandboxed y permite guardar override por empresa', async () => {
    render(<MailingsTab db={mockDb} API_URL="http://localhost:3001" theme="light" adminUser={{ email: 'director@elvia.lat' }} />)

    await waitFor(() => {
      expect(screen.getByText('Resumen semanal de enfoque y brechas')).toBeTruthy()
    })

    fireEvent.click(screen.getAllByRole('button', { name: /Vista previa/i })[0])
    await waitFor(() => {
      const iframe = screen.getByTitle('Preview participant_weekly_digest')
      expect(iframe.getAttribute('sandbox')).toBe('')
      expect(iframe.getAttribute('srcDoc') || iframe.getAttribute('srcdoc')).toContain('Vista previa')
    })

    fireEvent.click(screen.getByRole('button', { name: /Cerrar vista previa/i }))
    fireEvent.click(screen.getByRole('button', { name: /Por Empresa/i }))

    const select = screen.getByLabelText('Regla hr_weekly_executive_digest')
    fireEvent.change(select, { target: { value: 'on' } })
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/admin/mailings/companies/c-tm/overrides/hr_weekly_executive_digest',
        expect.objectContaining({ method: 'PUT' })
      )
    })
  })
})
