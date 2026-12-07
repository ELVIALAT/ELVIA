// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../../i18n'

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'ana@empresa.com' },
    session: { access_token: 'tok-123' },
  }),
}))

vi.mock('../../utils/pdf', () => ({
  generarPdf: vi.fn(async () => {}),
}))

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('./exitPulseApi', () => ({
  exitPulseApi: {
    getStatus: vi.fn(async () => ({ eligible: true, submitted: false, daysActive: 9, companyName: 'Grupo Norte' })),
    submitPulse: vi.fn(async () => ({ ok: true, alreadySubmitted: false })),
    getHrIndicador: vi.fn(),
    analyzeHrIndicador: vi.fn(async () => ({
      cached: false,
      insights: {
        response_count_snapshot: 6,
        summary_json: {
          executive_summary: 'Alta valoración del trato humano con oportunidades en liderazgo.',
          praise_points: ['Respaldo digno en salida'],
          critical_points: ['Mejorar comunicación de mandos medios'],
          hr_recommendations: ['Talleres trimestrales de liderazgo'],
        },
      },
    })),
  },
}))

import { exitPulseApi } from './exitPulseApi'
import IndicadorElviaParticipante from '../../pages/IndicadorElviaParticipante'
import IndicadorElviaPanel from '../contracts/IndicadorElviaPanel'
import AiCostTab from '../../components/admin/tabs/AiCostTab'

beforeEach(() => {
  vi.clearAllMocks()
  i18n.changeLanguage('es')
})

afterEach(() => {
  cleanup()
  global.fetch = undefined
})

describe('Indicador ELVIA (Participante + Portal RR. HH.) y Router IA FinOps', () => {
  test('IndicadorElviaParticipante envía evaluación anónima de 4 dimensiones + eNPS + abiertos', async () => {
    render(
      <MemoryRouter>
        <IndicadorElviaParticipante />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText(/Tu perspectiva ayuda a transformar futuras salidas/i)).toBeTruthy()
    })

    for (const labelRegex of [
      /Trato, claridad y dignidad/i,
      /Liderazgo directo/i,
      /Cultura interna/i,
      /Reconocimiento y desarrollo/i,
    ]) {
      const grp = screen.getByRole('group', { name: labelRegex })
      fireEvent.click(within(grp).getByRole('button', { name: '4' }))
    }

    const enpsGrp = screen.getByRole('group', { name: /Probabilidad de recomendar/i })
    fireEvent.click(within(enpsGrp).getByRole('button', { name: '9' }))

    fireEvent.change(screen.getByLabelText(/Puntos de aplauso/i), { target: { value: 'Buen equipo' } })
    fireEvent.click(screen.getByRole('button', { name: /Enviar pulso anónimo/i }))

    await waitFor(() => {
      expect(exitPulseApi.submitPulse).toHaveBeenCalledWith('tok-123', {
        exit_treatment_score: 4,
        leadership_score: 4,
        culture_score: 4,
        growth_score: 4,
        enps_score: 9,
        praise_text: 'Buen equipo',
        critical_text: null,
      })
    })
  })

  test('IndicadorElviaPanel protege k-anonymity (<5) y muestra Puntos de aplauso/críticos cuando >=5', async () => {
    exitPulseApi.getHrIndicador.mockResolvedValueOnce({
      unlocked: false,
      responseCount: 3,
      minRequired: 5,
    })

    const { unmount } = render(<IndicadorElviaPanel token="hr-tok" companyName="Grupo Norte" />)
    await waitFor(() => {
      expect(screen.getByText(/Indicador ELVIA en recolección/i)).toBeTruthy()
    })
    expect(screen.getByText('3 / 5')).toBeTruthy()
    unmount()

    exitPulseApi.getHrIndicador.mockResolvedValueOnce({
      unlocked: true,
      responseCount: 6,
      minRequired: 5,
      metrics: {
        overallScore: 4.3,
        enps: 33,
        dimensions: { exitTreatment: 4.7, leadership: 3.9, culture: 4.4, growth: 4.2 },
      },
      insights: null,
      canRefresh: true,
    })

    render(<IndicadorElviaPanel token="hr-tok" companyName="Grupo Norte" />)
    await waitFor(() => {
      expect(screen.getByText('4.3')).toBeTruthy()
    })
    fireEvent.click(screen.getByRole('button', { name: /Generar \/ Actualizar análisis IA/i }))

    await waitFor(() => {
      expect(screen.getByText(/Respaldo digno en salida/i)).toBeTruthy()
    })
    expect(screen.getByText(/Mejorar comunicación de mandos medios/i)).toBeTruthy()
  })

  test('AiCostTab sub-tab Motor IA y Reglas FinOps permite configurar Gemini y candado Claude por cliente', async () => {
    global.fetch = vi.fn(async (url, opts) => {
      if (String(url).includes('/api/admin/ai-cost/routing/company-lock/')) {
        return {
          ok: true,
          json: async () => ({ company: { id: 'c-1', name: 'Banco Norte', ai_provider_lock: 'claude' } }),
        }
      }
      if (String(url).includes('/api/admin/ai-cost/routing') && opts?.method === 'PUT') {
        return { ok: true, json: async () => ({ config: { mode: 'hybrid_finops' } }) }
      }
      if (String(url).includes('/api/admin/ai-cost/routing')) {
        return {
          ok: true,
          json: async () => ({
            config: {
              mode: 'claude_only',
              volume_model: 'claude-haiku-4-5-20251001',
              auto_downgrade_enabled: false,
              auto_downgrade_threshold_pct: 80,
              auto_downgrade_target_model: 'gemini-2.5-flash-lite',
            },
            providers: { claudeReady: true, geminiReady: false },
            globalBudgetPct: 42.5,
            companies: [{ id: 'c-1', name: 'Banco Norte', ai_provider_lock: null }],
          }),
        }
      }
      return {
        ok: true,
        json: async () => ({
          totals: { calls: 10, costUsd: 1.2 },
          tenants: [],
          byModel: [],
          byTask: [],
          topUsers: [],
          budgetsStatus: [],
        }),
      }
    })

    const fakeDb = {
      auth: { getSession: async () => ({ data: { session: { access_token: 'adm-tok' } } }) },
    }

    render(<AiCostTab db={fakeDb} role="super_admin" API_URL="http://localhost:3001" />)
    fireEvent.click(await screen.findByRole('button', { name: /Motor IA y Reglas FinOps/i }))

    await waitFor(() => {
      expect(screen.getByText(/Pendiente GEMINI_API_KEY/i)).toBeTruthy()
    })
    expect(screen.getByText('Banco Norte')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Activar Candado Claude/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Candado Claude Activo/i })).toBeTruthy()
    })
  })
})
