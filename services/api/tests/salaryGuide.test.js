const {
  normalizeCompensation,
  normalizeBenchmark,
  estimatePercentile,
  classifyPosition,
  computeComparison,
  validateImportRows,
  buildTemplateCsv,
} = require('../src/modules/salary-guide/salaryGuide.math')
const {
  generateNegotiationBrief,
  buildFallbackStrategy,
} = require('../src/modules/salary-guide/salaryGuide.service')
const { TASKS, resolve } = require('../src/platform/ai/policy')

describe('salaryGuide.math — normalización, percentiles y brechas', () => {
  test('normaliza compensación mensual con 12 vs 14 pagos y bono anual', () => {
    const c12 = normalizeCompensation({ baseAmount: 100000, periodBasis: 'monthly', paymentsPerYear: 12, variableBonusPct: 10 })
    expect(c12.annualBase).toBe(1200000)
    expect(c12.annualBonus).toBe(120000)
    expect(c12.annualTotal).toBe(1320000)
    expect(c12.monthlyBase).toBe(100000)

    const c14 = normalizeCompensation({ baseAmount: 100000, periodBasis: 'monthly', paymentsPerYear: 14 })
    expect(c14.annualBase).toBe(1400000)
    expect(c14.monthlyBase).toBe(116667)
  })

  test('normaliza benchmark anual/mensual y convierte a USD', () => {
    const bench = normalizeBenchmark({
      currency: 'MXN',
      period_basis: 'monthly',
      payments_per_year: 12,
      p25: 74000,
      p50: 92500,
      p75: 111000,
    }, { USD: 1, MXN: 18.5 })

    expect(bench.monthlyUsd.p25).toBe(4000)
    expect(bench.monthlyUsd.p50).toBe(5000)
    expect(bench.monthlyUsd.p75).toBe(6000)
    expect(bench.annualLocal.p50).toBe(1110000)
  })

  test('estima percentil por interpolación lineal y clasifica posición', () => {
    const band = { p25: 60000, p50: 80000, p75: 100000 }
    expect(estimatePercentile(60000, band)).toBe(25)
    expect(estimatePercentile(80000, band)).toBe(50)
    expect(estimatePercentile(100000, band)).toBe(75)
    expect(estimatePercentile(70000, band)).toBe(38)
    expect(estimatePercentile(30000, band)).toBe(13)
    expect(classifyPosition(20)).toBe('below_market')
    expect(classifyPosition(40)).toBe('competitive')
    expect(classifyPosition(60)).toBe('above_median')
    expect(classifyPosition(85)).toBe('top_quartile')
  })

  test('computeComparison entrega brechas exactas en moneda local y USD', () => {
    const result = computeComparison({
      benchmark: {
        currency: 'MXN',
        period_basis: 'monthly',
        payments_per_year: 12,
        p25: 60000,
        p50: 80000,
        p75: 100000,
      },
      fxRates: { USD: 1, MXN: 20 },
      userInput: {
        currentSalary: 70000,
        expectedSalary: 95000,
        currency: 'MXN',
        periodBasis: 'monthly',
        paymentsPerYear: 12,
      },
    })
    expect(result.current.percentile).toBe(38)
    expect(result.current.position).toBe('competitive')
    expect(result.current.gapVsP50Monthly.amountLocal).toBe(-10000)
    expect(result.current.gapVsP50Monthly.amountUsd).toBe(-500)
    expect(result.expected.percentile).toBe(69)
    expect(result.expected.gapVsP50Monthly.amountLocal).toBe(15000)
  })
})

describe('salaryGuide.math — validación CSV', () => {
  test('acepta filas válidas y rechaza rangos invertidos o duplicados', () => {
    const valid = {
      country_code: 'mx',
      region_city: 'Nacional',
      currency: 'mxn',
      functional_area: 'Tecnología',
      role_title_es: 'Gerente TI',
      role_title_en: 'IT Manager',
      role_aliases: 'it manager;gerente sistemas',
      seniority: 'manager',
      company_size: 'all',
      period_basis: 'monthly',
      payments_per_year: '12',
      p25: '60000',
      p50: '80000',
      p75: '100000',
      variable_bonus_pct_min: '10',
      variable_bonus_pct_max: '20',
    }
    const inverted = { ...valid, role_title_es: 'Rol Invertido', p25: '90000', p50: '80000', p75: '100000' }
    const duplicate = { ...valid }

    const res = validateImportRows([valid, inverted, duplicate])
    expect(res.validRows).toHaveLength(1)
    expect(res.validRows[0].country_code).toBe('MX')
    expect(res.validRows[0].role_aliases).toEqual(['it manager', 'gerente sistemas'])
    expect(res.errors).toHaveLength(2)
    expect(res.errors[0].row).toBe(2)
    expect(res.errors[1].row).toBe(3)
  })

  test('buildTemplateCsv incluye encabezados canónicos y fila ejemplo', () => {
    const csv = buildTemplateCsv()
    const lines = csv.trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0].startsWith('country_code,region_city,currency,')).toBe(true)
  })
})

describe('salaryGuide AI policy & negotiation brief (mocked)', () => {
  test('tarea salary.negotiationBrief tiene PII-lock estructural a Claude Haiku', () => {
    const resolved = resolve(TASKS.SALARY_NEGOTIATION_BRIEF)
    expect(resolved.provider).toBe('claude')
    expect(resolved.piiLock).toBe(true)
    expect(resolved.neutralSpanish).toBe(true)
  })

  test('generateNegotiationBrief parsea respuesta de IA y guarda en reports si reportId existe', async () => {
    const fakeBenchmark = {
      id: '00000000-0000-4000-8000-000000000001',
      edition_id: '00000000-0000-4000-8000-000000000002',
      country_code: 'MX',
      currency: 'MXN',
      functional_area: 'Tecnología',
      role_title_es: 'Gerente de Ingeniería',
      role_title_en: 'Engineering Manager',
      seniority: 'manager',
      period_basis: 'monthly',
      payments_per_year: 12,
      p25: 75000,
      p50: 98000,
      p75: 125000,
      variable_bonus_pct_min: 10,
      variable_bonus_pct_max: 20,
    }
    const fakeEdition = { id: fakeBenchmark.edition_id, title: 'MX 2026', status: 'published', fx_rates: { USD: 1, MXN: 18.5 } }
    let updatedPayload = null
    const fakeDb = {
      from(table) {
        return {
          select() { return this },
          eq() { return this },
          async maybeSingle() {
            if (table === 'salary_benchmarks') return { data: fakeBenchmark, error: null }
            return { data: fakeEdition, error: null }
          },
          update(payload) {
            updatedPayload = payload
            return { eq() { return this } }
          },
        }
      },
    }

    const out = await generateNegotiationBrief(fakeDb, {
      userId: 'u-1',
      input: {
        reportId: '00000000-0000-4000-8000-000000000099',
        benchmarkId: fakeBenchmark.id,
        currentSalary: 90000,
        expectedSalary: 112000,
        currency: 'MXN',
        periodBasis: 'monthly',
        paymentsPerYear: 12,
        locale: 'es',
      },
      aiComplete: async () => JSON.stringify({
        recommended_range: { floor_monthly: 98000, target_monthly: 110000, anchor_monthly: 118000, currency: 'MXN' },
        summary: 'Apunta al rango P50-P75 sustentando impacto.',
        arguments: ['Arg 1', 'Arg 2', 'Arg 3'],
        expectation_script: 'Mi expectativa se alinea a MXN 115,000 brutos mensuales.',
        non_salary_levers: ['Bono anual', 'Revisión 6 meses'],
      }),
    })

    expect(out.strategy.source).toBe('ai')
    expect(out.strategy.recommended_range.anchor_monthly).toBe(118000)
    expect(updatedPayload.ai_strategy.source).toBe('ai')
  })

  test('buildFallbackStrategy genera guion humano sin jerga estadística si IA falla', () => {
    const benchmark = {
      country_code: 'MX',
      currency: 'MXN',
      role_title_es: 'Director Comercial',
      role_title_en: 'Commercial Director',
    }
    const comparison = computeComparison({
      benchmark: { currency: 'MXN', period_basis: 'monthly', payments_per_year: 12, p25: 145000, p50: 195000, p75: 255000 },
      fxRates: { USD: 1, MXN: 18.5 },
      userInput: { currentSalary: 180000, periodBasis: 'monthly', paymentsPerYear: 12 },
    })
    const fb = buildFallbackStrategy({ benchmark, comparison, locale: 'es' })
    expect(fb.source).toBe('fallback')
    expect(fb.arguments).toHaveLength(3)
    expect(fb.expectation_script.length).toBeGreaterThan(20)
    const blob = JSON.stringify(fb).toLowerCase()
    expect(blob).not.toMatch(/percentil|\bp50\b|\bp75\b|top quartile|cuartil/)
  })
})
