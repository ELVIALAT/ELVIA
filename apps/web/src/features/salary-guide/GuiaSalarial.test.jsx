// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../../i18n'
import { parseSalaryCsv } from './csvParser'

const mockMeta = {
  edition: {
    id: 'ed-1',
    code: '2026-mx-v1',
    title: 'Compendio Salarial ELVIA · México 2026',
    year: 2026,
    methodology_note_es: 'Rangos brutos mensuales de referencia en MXN.',
    methodology_note_en: 'Gross monthly reference ranges in MXN.',
  },
  fxRates: { USD: 1, MXN: 18.5 },
  countries: [{ code: 'MX', currency: 'MXN' }],
  areas: ['Tecnología'],
  seniorities: ['manager'],
  companySizes: ['all'],
}

const mockRole = {
  id: 'bm-1',
  country_code: 'MX',
  currency: 'MXN',
  functional_area: 'Tecnología',
  role_title_es: 'Gerente de Ingeniería de Software',
  role_title_en: 'Software Engineering Manager',
  seniority: 'manager',
  company_size: 'all',
  variable_bonus_pct_min: 10,
  variable_bonus_pct_max: 20,
  normalized: {
    monthlyLocal: { p25: 75000, p50: 98000, p75: 125000 },
    monthlyUsd: { p25: 4054, p50: 5297, p75: 6757 },
  },
}

const mockCompareResult = {
  reportId: 'rep-1',
  edition: mockMeta.edition,
  benchmark: mockRole,
  comparison: {
    benchmarkCurrency: 'MXN',
    inputCurrency: 'MXN',
    benchmark: {
      monthlyLocal: { p25: 75000, p50: 98000, p75: 125000 },
      annualLocal: { p25: 900000, p50: 1176000, p75: 1500000 },
      monthlyUsd: { p25: 4054, p50: 5297, p75: 6757 },
    },
    current: {
      monthlyBaseLocal: 90000,
      monthlyBaseUsd: 4865,
      annualBaseLocal: 1080000,
      annualTotalLocal: 1188000,
      annualTotalUsd: 64216,
      percentile: 41,
      position: 'competitive',
      gapVsP50Monthly: { amountLocal: -8000, amountUsd: -432, pct: -8.16 },
      gapVsP75Monthly: { amountLocal: -35000, amountUsd: -1892, pct: -28 },
    },
    expected: null,
  },
  adjacent: [],
}

const mockApi = vi.hoisted(() => ({
  getMeta: vi.fn(),
  getBenchmarks: vi.fn(),
  getReports: vi.fn(),
  compare: vi.fn(),
  generateNegotiationBrief: vi.fn(),
}))

vi.mock('./api', () => ({ salaryGuideApi: mockApi }))
vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({
    perfil: { pais: 'México', pais_prestaciones: 'México', industria: 'Tecnología', bono_pct: 10 },
    jpData: { perfil: { salario_monto: '90000', moneda: 'MXN' } },
  }),
}))
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

import GuiaSalarial from '../../pages/GuiaSalarial'

afterEach(() => {
  cleanup()
  i18n.changeLanguage('es')
})

beforeEach(() => {
  vi.clearAllMocks()
  mockApi.getMeta.mockResolvedValue({ ok: true, data: mockMeta })
  mockApi.getBenchmarks.mockResolvedValue({ ok: true, data: { items: [mockRole] } })
  mockApi.getReports.mockResolvedValue({ ok: true, data: [] })
  mockApi.compare.mockResolvedValue({ ok: true, data: mockCompareResult })
  mockApi.generateNegotiationBrief.mockResolvedValue({
    ok: true,
    data: {
      strategy: {
        source: 'ai',
        recommended_range: { floor_monthly: 98000, target_monthly: 108000, anchor_monthly: 118000, currency: 'MXN' },
        summary: 'Apunta entre P50 y P75 con foco en resultados medibles.',
        arguments: ['Argumento 1', 'Argumento 2', 'Argumento 3'],
        expectation_script: 'Mi expectativa se ubica alrededor de MXN 115,000 brutos mensuales.',
        non_salary_levers: ['Bono anual'],
      },
    },
  })
})

describe('parseSalaryCsv', () => {
  test('parsea CSV UTF-8 con BOM y comas entre comillas', () => {
    const csv = '\uFEFFcountry_code,role_title_es,notes_es\nMX,"Gerente, TI","Nota con, coma"\n'
    const res = parseSalaryCsv(csv)
    expect(res.error).toBeNull()
    expect(res.rows.length).toBe(1)
    expect(res.rows[0].role_title_es).toBe('Gerente, TI')
    expect(res.rows[0].notes_es).toBe('Nota con, coma')
  })

  test('detecta delimitador punto y coma', () => {
    const csv = 'country_code;role_title_es;p50\nMX;CFO;220000\n'
    const res = parseSalaryCsv(csv)
    expect(res.error).toBeNull()
    expect(res.rows[0].p50).toBe('220000')
  })
})

describe('GuiaSalarial page', () => {
  test('autocompleta salario desde el perfil, calcula comparación determinística y dispara IA bajo clic', async () => {
    render(
      <MemoryRouter>
        <GuiaSalarial />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getAllByText('Gerente de Ingeniería de Software').length).toBeGreaterThanOrEqual(1)
    })

    // Autofilled current salary from profile
    const inputs = screen.getAllByRole('textbox')
    expect(inputs.some((el) => el.value === '90000')).toBe(true)

    // Deterministic comparison
    fireEvent.click(screen.getByRole('button', { name: /Calcular mi informe/i }))
    await waitFor(() => {
      expect(mockApi.compare).toHaveBeenCalledTimes(1)
      expect(screen.getByText('P41')).toBeTruthy()
      expect(screen.getByText('En rango competitivo')).toBeTruthy()
    })

    // AI strategy is NOT called automatically
    expect(mockApi.generateNegotiationBrief).not.toHaveBeenCalled()

    // Trigger AI brief on click
    fireEvent.click(screen.getByRole('button', { name: /Estrategia de Negociación con Inteligencia ELVIA/i }))
    await waitFor(() => {
      expect(mockApi.generateNegotiationBrief).toHaveBeenCalledTimes(1)
      expect(screen.getAllByText(/Apunta entre P50 y P75/i).length).toBeGreaterThanOrEqual(1)
    })
  })
})
