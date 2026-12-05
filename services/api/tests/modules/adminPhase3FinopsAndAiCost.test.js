const express = require('express')
const request = require('supertest')

const mockSupabaseAdmin = {
  from: jest.fn(),
  rpc: jest.fn(),
}

jest.mock('../../src/lib/supabase', () => ({
  supabase: mockSupabaseAdmin,
  supabaseAdmin: mockSupabaseAdmin,
  crearClienteAutenticado: () => mockSupabaseAdmin,
}))

jest.mock('../../src/middleware/auth', () => (req, _res, next) => {
  req.user = {
    id: req.headers['x-test-user'] || '00000000-0000-4000-8000-000000000099',
    email: 'staff@elvia.lat',
  }
  next()
})

const mockMfa = (_req, _res, next) => next()
mockMfa.requireSuperAdminMFA = (_req, _res, next) => next()
jest.mock('../../src/middleware/requireMFA', () => mockMfa)

const mockSendEmail = jest.fn()
const emailClient = require('../../src/platform/email/client')

const requireStaffPermission = require('../../src/middleware/requireStaffPermission')
const { RATES, estimateCost } = require('../../src/platform/ai/cost/rates')
const ledger = require('../../src/platform/ai/cost/ledger')
const {
  isTtsRow,
  computeExtendedTotals,
  aggregateByTenant,
  aggregateByModel,
  aggregateByTask,
  aggregateTopUsers,
} = require('../../src/platform/ai/cost/report')
const {
  runWithAiContext,
  setAiUser,
  setAiTenant,
} = require('../../src/platform/ai/context')
const { buildAiBudgetAlertEmail } = require('../../src/platform/email/transactional')
const {
  parsePeriodMonth,
  normalizeContractMonthlyUsd,
  isContractActiveInMonth,
  computeFinancialSummary,
} = require('../../src/modules/admin/finopsMath')
const tts = require('../../src/modules/interview/interview.tts')
const adminRoutes = require('../../src/modules/admin/admin.routes')
const revenueRoutes = require('../../src/modules/admin/admin.revenue')
const aiCostRoutes = require('../../src/modules/admin/admin.aiCost')
const cronRoutes = require('../../src/modules/admin/admin.cron')

function makeChain(response = { data: [], count: 0, error: null }, recordCalls = null) {
  const q = {
    then: (resolve, reject) => Promise.resolve(response).then(resolve, reject),
  }
  const methods = [
    'select', 'eq', 'neq', 'in', 'not', 'is', 'ilike', 'or',
    'gte', 'lte', 'gt', 'lt', 'order', 'range', 'limit',
    'maybeSingle', 'single', 'insert', 'upsert', 'update', 'delete',
  ]
  for (const m of methods) {
    q[m] = jest.fn((...args) => {
      if (recordCalls) recordCalls.push([m, ...args])
      return q
    })
  }
  return q
}

function buildApp() {
  const app = express()
  app.use(express.json())
  app.use('/api/admin', cronRoutes)
  app.use('/api/admin', revenueRoutes)
  app.use('/api/admin', aiCostRoutes)
  app.use('/api/admin-root', adminRoutes)
  return app
}

const app = buildApp()
const originalFetch = global.fetch

beforeEach(() => {
  jest.clearAllMocks()
  requireStaffPermission._clearDedupForTests()
  mockSupabaseAdmin.from.mockImplementation(() => makeChain())
  mockSupabaseAdmin.rpc.mockResolvedValue({ data: [], error: null })
  emailClient.resend = { emails: { send: mockSendEmail.mockResolvedValue({ id: 'email-1' }) } }
  global.fetch = originalFetch
  delete process.env.GOOGLE_TTS_API_KEY
  delete process.env.CRON_SECRET
})

afterAll(() => {
  global.fetch = originalFetch
})

describe('Phase 3 Pure Math — finopsMath.js', () => {
  test('parsePeriodMonth valida YYYY-MM y YYYY-MM-01, maneja bisiestos/enero y rechaza fechas inválidas', () => {
    const dec = parsePeriodMonth('2026-12')
    expect(dec).toEqual({
      month: '2026-12',
      periodMonthDate: '2026-12-01',
      monthStartIso: '2026-12-01T00:00:00.000Z',
      nextMonthStartIso: '2027-01-01T00:00:00.000Z',
      monthEndDateStr: '2026-12-31',
      prevPeriodMonthDate: '2026-11-01',
    })

    const jan = parsePeriodMonth('2026-01-01')
    expect(jan).toMatchObject({
      month: '2026-01',
      periodMonthDate: '2026-01-01',
      prevPeriodMonthDate: '2025-12-01',
      monthEndDateStr: '2026-01-31',
    })

    const leapFeb = parsePeriodMonth('2024-02')
    expect(leapFeb.monthEndDateStr).toBe('2024-02-29')

    expect(parsePeriodMonth('2026-13')).toBeNull()
    expect(parsePeriodMonth('2026-00')).toBeNull()
    expect(parsePeriodMonth('2026-12-15')).toBeNull()
    expect(parsePeriodMonth('invalid')).toBeNull()
  })

  test('normalizeContractMonthlyUsd convierte periodicidades recurrentes y amortiza one_time', () => {
    expect(normalizeContractMonthlyUsd({ contract_value_usd: 1500, billing_frequency: 'monthly' })).toEqual({
      mrrUsd: 1500,
      recognizedMonthlyUsd: 1500,
    })
    expect(normalizeContractMonthlyUsd({ contract_value_usd: 3000, billing_frequency: 'quarterly' })).toEqual({
      mrrUsd: 1000,
      recognizedMonthlyUsd: 1000,
    })
    expect(normalizeContractMonthlyUsd({ contract_value_usd: 6000, billing_frequency: 'semiannual' })).toEqual({
      mrrUsd: 1000,
      recognizedMonthlyUsd: 1000,
    })
    expect(normalizeContractMonthlyUsd({ contract_value_usd: 12000, billing_frequency: 'annual' })).toEqual({
      mrrUsd: 1000,
      recognizedMonthlyUsd: 1000,
    })
    expect(
      normalizeContractMonthlyUsd({
        contract_value_usd: 9000,
        billing_frequency: 'one_time',
        contract_starts_on: '2026-01-01',
        contract_ends_on: '2026-03-31',
      })
    ).toEqual({
      mrrUsd: 0,
      recognizedMonthlyUsd: 3000,
    })
    expect(
      normalizeContractMonthlyUsd({
        contract_value_usd: 6000,
        billing_frequency: 'one_time',
        license_days: 90,
      })
    ).toEqual({
      mrrUsd: 0,
      recognizedMonthlyUsd: 2000,
    })
  })

  test('isContractActiveInMonth excluye borradores, empresas inactivas y contratos fuera de vigencia', () => {
    expect(isContractActiveInMonth({ is_active: true, payment_status: 'draft' }, '2026-12-01', '2026-12-31')).toBe(false)
    expect(isContractActiveInMonth({ is_active: false, payment_status: 'paid' }, '2026-12-01', '2026-12-31')).toBe(false)
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', contract_starts_on: '2027-01-01', contract_ends_on: '2027-12-31' },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(false)
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', contract_starts_on: '2025-01-01', contract_ends_on: '2026-11-30' },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(false)
    expect(
      isContractActiveInMonth(
        { payment_status: 'partial', contract_starts_on: '2026-06-01', contract_ends_on: '2027-05-31' },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(true)

    // A1: one_time solo devenga dentro de [contract_starts_on, start + durationMonths) o en el mes de invoice_issued_on
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', billing_frequency: 'one_time', license_days: 90 },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(false)
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', billing_frequency: 'one_time', contract_starts_on: '2026-10-01', license_days: 90 },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(true)
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', billing_frequency: 'one_time', contract_starts_on: '2026-10-01', license_days: 90 },
        '2027-01-01',
        '2027-01-31'
      )
    ).toBe(false)
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', billing_frequency: 'one_time', invoice_issued_on: '2026-12-10', license_days: 90 },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(true)
    expect(
      isContractActiveInMonth(
        { payment_status: 'paid', billing_frequency: 'one_time', invoice_issued_on: '2026-11-10', license_days: 90 },
        '2026-12-01',
        '2026-12-31'
      )
    ).toBe(false)
  })

  test('computeFinancialSummary calcula P&L exacto, cartera vencida, cobrado del mes (paid_on), margen por tenant y EBITDA', () => {
    const monthMeta = parsePeriodMonth('2026-12')
    const summary = computeFinancialSummary({
      monthMeta,
      todayStr: '2026-12-15',
      contracts: [
        {
          company_id: 'comp-1',
          companies: { id: 'comp-1', name: 'Banco Alfa', slug: 'alfa', is_active: true },
          contract_value_usd: 24000,
          billing_frequency: 'annual', // MRR = 2000, recognized = 2000
          payment_status: 'paid',
          amount_paid_usd: 24000,
          paid_on: '2026-10-15', // pagado en mes previo -> no suma a cashCollectedUsd de 2026-12
        },
        {
          company_id: 'comp-2',
          companies: { id: 'comp-2', name: 'Grupo Beta', slug: 'beta', is_active: true },
          contract_value_usd: 9000,
          billing_frequency: 'one_time',
          contract_starts_on: '2026-11-01',
          license_days: 90, // MRR = 0, recognized = 3000 (mes 2 de 3)
          payment_status: 'partial',
          amount_paid_usd: 3000, // receivable = 6000 (vencido), pagado en 2026-12 -> sí suma a cashCollectedUsd
          paid_on: '2026-12-05',
          payment_due_on: '2026-12-01',
        },
        {
          company_id: 'comp-draft',
          companies: { id: 'comp-draft', name: 'Prospecto', slug: 'prospecto', is_active: true },
          contract_value_usd: 50000,
          billing_frequency: 'annual',
          payment_status: 'draft',
          amount_paid_usd: 0,
        },
      ],
      aiCostByCompany: {
        'comp-1': 100,
        'comp-2': 150,
      },
      globalAiCostMonthUsd: 250,
      expenses: [
        { category: 'payroll', amount_usd: 2500 },
        { category: 'cloud_infra', amount_usd: 300 },
        { category: 'saas_licenses', amount_usd: 200 },
      ],
    })

    expect(summary.kpis).toEqual({
      activeContractsCount: 2,
      mrrUsd: 2000,
      arrUsd: 24000,
      recognizedRevenueUsd: 5000,
      cashCollectedUsd: 3000,
      accountsReceivableUsd: 6000,
      overdueReceivableUsd: 6000,
      cogsAiUsd: 250,
      grossProfitUsd: 4750,
      grossMarginPct: 95,
      totalOpexUsd: 3000,
      ebitdaUsd: 1750,
      ebitdaMarginPct: 35,
    })

    expect(summary.opexByCategory).toMatchObject({
      payroll: 2500,
      cloud_infra: 300,
      saas_licenses: 200,
      other: 0,
    })

    const betaRow = summary.contracts.find((c) => c.company_id === 'comp-2')
    expect(betaRow).toMatchObject({
      receivable_usd: 6000,
      is_overdue: true,
      mrr_usd: 0,
      recognized_monthly_usd: 3000,
      ai_cost_month_usd: 150,
      gross_profit_usd: 2850,
      gross_margin_pct: 95,
    })
  })
})

describe('Phase 3 Pure Cost & Email — rates.js, ledger.js, report.js, transactional.js', () => {
  test('rates.js y ledger.js calculan tarifas de Chirp 3 HD ($30/1M chars) y OpenAI TTS ($15/1M chars)', () => {
    expect(RATES['chirp-3-hd']).toMatchObject({ input: 30, unit: 'chars' })
    expect(RATES['tts-1']).toMatchObject({ input: 15, unit: 'chars' })
    expect(estimateCost({ model: 'chirp-3-hd', inputTokens: 500_000 })).toBeCloseTo(15.0, 6)
    expect(estimateCost({ model: 'tts-1', inputTokens: 200_000 })).toBeCloseTo(3.0, 6)

    expect(ledger.normalizeUsage('google_tts', 'chirp-3-hd', { characters: 1250 })).toEqual({
      provider: 'google_tts',
      model: 'chirp-3-hd',
      inputTokens: 1250,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    })
    expect(ledger.normalizeUsage('openai_tts', 'tts-1', { characters: 840 })).toEqual({
      provider: 'openai_tts',
      model: 'tts-1',
      inputTokens: 840,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    })
  })

  test('report.js desglosa modelos/TTS, tareas y aplica anonimización estricta en aggregateTopUsers', () => {
    const summaryRows = [
      {
        company_id: 'c1',
        provider: 'claude',
        model: 'claude-sonnet-4-6',
        calls: 10,
        input_tokens: 1_000_000,
        output_tokens: 200_000,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
      },
      {
        company_id: 'c1',
        provider: 'google_tts',
        model: 'chirp-3-hd',
        calls: 25,
        input_tokens: 100_000,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
      },
    ]

    expect(isTtsRow(summaryRows[0])).toBe(false)
    expect(isTtsRow(summaryRows[1])).toBe(true)

    const totals = computeExtendedTotals(summaryRows)
    // Sonnet: 3.00 + 3.00 = 6.00; Chirp 3 HD: 100k * 30 / 1M = 3.00 -> total 9.00
    expect(totals).toEqual({
      calls: 35,
      llmCalls: 10,
      ttsCalls: 25,
      ttsCharacters: 100_000,
      costUsd: 9,
      llmCostUsd: 6,
      ttsCostUsd: 3,
    })

    const { totals: legacyTotals } = aggregateByTenant(summaryRows, { c1: 'Empresa 1' })
    expect(legacyTotals).toEqual({ calls: 35, costUsd: 9 })

    const byModel = aggregateByModel(summaryRows)
    expect(byModel).toHaveLength(2)
    expect(byModel[0]).toMatchObject({ provider: 'claude', model: 'claude-sonnet-4-6', unit: 'tokens', costUsd: 6 })
    expect(byModel[1]).toMatchObject({ provider: 'google_tts', model: 'chirp-3-hd', unit: 'chars', inputUnits: 100_000, costUsd: 3 })

    const byTask = aggregateByTask([
      { task: 'cv.optimize', provider: 'claude', model: 'claude-sonnet-4-6', calls: 4, input_tokens: 500_000, output_tokens: 0 },
      { task: 'interview.tts', provider: 'google_tts', model: 'chirp-3-hd', calls: 10, input_tokens: 100_000, output_tokens: 0 },
    ])
    expect(byTask[0]).toMatchObject({ task: 'interview.tts', calls: 10, inputUnits: 100_000, costUsd: 3 })
    expect(byTask[1]).toMatchObject({ task: 'cv.optimize', calls: 4, inputUnits: 500_000, costUsd: 1.5 })

    const userRows = [
      { user_id: 'a1b2c3d4-9999-4000-8000-000000000001', company_id: 'c1', provider: 'claude', model: 'claude-sonnet-4-6', calls: 3, input_tokens: 1_000_000, output_tokens: 0 },
      { user_id: null, company_id: 'c1', provider: 'claude', model: 'claude-sonnet-4-6', calls: 1, input_tokens: 500_000, output_tokens: 0 },
    ]
    const profiles = {
      'a1b2c3d4-9999-4000-8000-000000000001': {
        nombre1: 'Laura',
        apellido1: 'Méndez',
        email_principal: 'laura@cliente.com',
      },
    }

    const anonUsers = aggregateTopUsers(userRows, {
      companyNames: { c1: 'Cliente Uno' },
      userProfiles: profiles,
      includePii: false,
    })
    expect(anonUsers).toHaveLength(1)
    expect(anonUsers[0].user_id).toBeNull()
    expect(anonUsers[0].display_label).toMatch(/^Participante #[0-9a-f]{8}$/)
    expect(anonUsers[0].display_label).not.toBe('Participante #a1b2c3d4')
    expect(JSON.stringify(anonUsers)).not.toContain('a1b2c3d4')
    expect(JSON.stringify(anonUsers)).not.toContain('Laura')
    expect(JSON.stringify(anonUsers)).not.toContain('cliente.com')

    const superAdminUsers = aggregateTopUsers(userRows, {
      companyNames: { c1: 'Cliente Uno' },
      userProfiles: profiles,
      includePii: true,
    })
    expect(superAdminUsers[0].display_label).toBe('Laura Méndez (l***@cliente.com)')
  })

  test('buildAiBudgetAlertEmail genera HTML/texto bilingüe (es/en), escapa XSS y nunca usa ELVIA®', () => {
    const esMail = buildAiBudgetAlertEmail({
      scopeLabel: 'Acme <script>alert(1)</script>\r\nBcc:evil@x.com',
      mtdSpendUsd: 92.5,
      monthlyBudgetUsd: 100,
      utilizationPct: 92.5,
      threshold: 90,
      periodMonth: '2026-12',
      locale: 'es',
    })
    expect(esMail.subject).not.toMatch(/[\r\n]/)
    expect(esMail.subject).toContain('90%')
    expect(esMail.html).toContain('#0B1F36')
    expect(esMail.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(esMail.html).not.toContain('<script>')
    expect(esMail.html).not.toContain('ELVIA®')
    expect(esMail.text).toContain('$92.50 USD / $100.00 USD')

    const enMail = buildAiBudgetAlertEmail({
      scopeLabel: 'Global ELVIA',
      mtdSpendUsd: 510,
      monthlyBudgetUsd: 500,
      utilizationPct: 102,
      threshold: 100,
      periodMonth: '2026-12',
      locale: 'en',
    })
    expect(enMail.subject).toContain('AI budget alert (100%)')
    expect(enMail.html).toContain('Monthly AI Budget Alert')
    expect(enMail.html).not.toContain('ELVIA®')
  })
})

describe('Phase 3 TTS Telemetry — interview.tts.synthesize', () => {
  test('registra caracteres sintetizados en recordCost con provider google_tts y model chirp-3-hd devolviendo Buffer MP3', async () => {
    process.env.GOOGLE_TTS_API_KEY = 'AIza-phase3-test'
    const mp3Buffer = Buffer.from('ID3-chirp3-hd-sample')
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ audioContent: mp3Buffer.toString('base64') }),
    }))

    const recordSpy = jest.spyOn(ledger, 'recordCost')
    const sampleText = 'Bienvenido a tu simulación de entrevista ejecutiva en ELVIA.'

    const result = await runWithAiContext(async () => {
      setAiUser('00000000-0000-4000-8000-000000000055')
      setAiTenant('00000000-0000-4000-8000-000000000077')
      return tts.synthesize(sampleText, 'nova', 'es')
    })

    expect(Buffer.isBuffer(result)).toBe(true)
    expect(result.equals(mp3Buffer)).toBe(true)
    expect(recordSpy).toHaveBeenCalledTimes(1)
    expect(recordSpy).toHaveBeenCalledWith({
      tenant: '00000000-0000-4000-8000-000000000077',
      userId: '00000000-0000-4000-8000-000000000055',
      task: 'interview.tts',
      provider: 'google_tts',
      model: 'chirp-3-hd',
      usage: { characters: sampleText.length },
    })
    recordSpy.mockRestore()
  })
})

describe('Phase 3 Revenue & P&L Endpoints — /api/admin/revenue/*', () => {
  const companyId = '11111111-1111-4111-8111-111111111111'
  const expenseId = '22222222-2222-4222-8222-222222222222'

  test.each(['kam', 'marketing', 'customer_success', 'support'])(
    'bloquea con 403 al rol %s en rutas de revenue y audita security.permission_denied',
    async (deniedRole) => {
      const audits = []
      mockSupabaseAdmin.from.mockImplementation((table) => {
        if (table === 'administrators') return makeChain({ data: { role: deniedRole, is_active: true }, error: null })
        if (table === 'platform_audit_logs') {
          const q = makeChain()
          q.insert = jest.fn(async (e) => {
            audits.push(e)
            return { error: null }
          })
          return q
        }
        return makeChain()
      })

      await request(app).get('/api/admin/revenue/summary?month=2026-12').expect(403)
      expect(audits[0]).toMatchObject({ category: 'security', action: 'security.permission_denied' })
    }
  )

  test('GET /api/admin/revenue/summary entrega P&L completo a finance y super_admin y valida ?month', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      if (table === 'company_contracts') {
        return makeChain({
          data: [
            {
              company_id: companyId,
              contract_value_usd: 12000,
              billing_frequency: 'annual',
              payment_status: 'paid',
              amount_paid_usd: 12000,
              companies: { id: companyId, name: 'Corporativo Uno', slug: 'corp-uno', is_active: true },
            },
          ],
          error: null,
        })
      }
      if (table === 'finance_expenses') {
        return makeChain({
          data: [{ id: expenseId, period_month: '2026-12-01', category: 'cloud_infra', vendor_or_concept: 'Railway + Supabase', amount_usd: 150 }],
          error: null,
        })
      }
      return makeChain()
    })
    mockSupabaseAdmin.rpc.mockResolvedValueOnce({
      data: [
        { company_id: companyId, provider: 'claude', model: 'claude-sonnet-4-6', calls: 5, input_tokens: 1_000_000, output_tokens: 0 },
      ],
      error: null,
    })

    const res = await request(app).get('/api/admin/revenue/summary?month=2026-12').expect(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.body.month).toBe('2026-12')
    expect(res.body.canManageRevenue).toBe(true)
    expect(res.body.kpis).toMatchObject({
      activeContractsCount: 1,
      mrrUsd: 1000,
      arrUsd: 12000,
      recognizedRevenueUsd: 1000,
      cogsAiUsd: 3,
      grossProfitUsd: 997,
      totalOpexUsd: 150,
      ebitdaUsd: 847,
    })

    await request(app).get('/api/admin/revenue/summary?month=2026-99').expect(400)

    // M2: Si ai_usage_period_summary falla, propaga 500 en vez de reportar COGS IA = $0
    mockSupabaseAdmin.rpc.mockResolvedValueOnce({ data: null, error: { code: '42883', message: 'missing fn' } })
    await request(app).get('/api/admin/revenue/summary?month=2026-12').expect(500)
  })

  test('PATCH /api/admin/revenue/contracts/:companyId convierte FX a USD, valida pagado <= valor, maneja 404 y audita', async () => {
    const audits = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      if (table === 'company_contracts') {
        return makeChain({
          data: {
            company_id: companyId,
            billing_currency: 'MXN',
            contract_value_local: 200000,
            fx_rate_to_usd: 0.05,
            contract_value_usd: 10000,
            billing_frequency: 'annual',
            payment_status: 'partial',
            amount_paid_usd: 4000,
          },
          error: null,
        })
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (e) => {
          audits.push(e)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    // Rechaza amount_paid_usd > contract_value_usd con 400
    await request(app)
      .patch(`/api/admin/revenue/contracts/${companyId}`)
      .send({
        billing_currency: 'MXN',
        contract_value_local: 200000,
        fx_rate_to_usd: 0.05, // 10,000 USD
        amount_paid_usd: 12000,
      })
      .expect(400)

    const okRes = await request(app)
      .patch(`/api/admin/revenue/contracts/${companyId}`)
      .send({
        billing_currency: 'MXN',
        contract_value_local: 200000,
        fx_rate_to_usd: 0.05,
        billing_frequency: 'annual',
        payment_status: 'partial',
        amount_paid_usd: 4000,
        invoice_issued_on: '2026-12-01',
        payment_due_on: '2026-12-31',
      })
      .expect(200)

    expect(okRes.body.ok).toBe(true)
    expect(audits).toHaveLength(1)
    expect(audits[0]).toMatchObject({
      category: 'finance',
      action: 'finance.contract_updated',
      company_id: companyId,
    })

    // 404 si no existe contrato
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      if (table === 'company_contracts') return makeChain({ data: null, error: null })
      return makeChain()
    })
    await request(app)
      .patch(`/api/admin/revenue/contracts/${companyId}`)
      .send({ payment_status: 'paid' })
      .expect(404)
  })

  test('CRUD de OPEX (POST/PATCH/DELETE) y clone-recurring deduplican recurrentes y registran auditoría', async () => {
    const audits = []
    const insertedBatches = []

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      if (table === 'finance_expenses') {
        const q = makeChain({
          data: {
            id: expenseId,
            period_month: '2026-12-01',
            category: 'saas_licenses',
            vendor_or_concept: 'GitHub Enterprise',
            currency: 'USD',
            amount_local: 210,
            amount_usd: 210,
            is_recurring: true,
          },
          error: null,
        })
        return q
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (e) => {
          audits.push(e)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    await request(app)
      .post('/api/admin/revenue/expenses')
      .send({
        period_month: '2026-12',
        category: 'saas_licenses',
        vendor_or_concept: 'GitHub Enterprise',
        currency: 'USD',
        amount_local: 210,
        amount_usd: 210,
        is_recurring: true,
      })
      .expect(201)

    await request(app)
      .patch(`/api/admin/revenue/expenses/${expenseId}`)
      .send({ amount_usd: 250 })
      .expect(200)

    await request(app)
      .delete(`/api/admin/revenue/expenses/${expenseId}`)
      .expect(200)

    // Clonación de recurrentes desde mes previo (2026-11 -> 2026-12), saltando duplicados
    let expCall = 0
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      if (table === 'finance_expenses') {
        expCall += 1
        if (expCall === 1) {
          // Mes anterior (2026-11-01)
          return makeChain({
            data: [
              { category: 'cloud_infra', vendor_or_concept: 'Railway Pro', currency: 'USD', amount_local: 80, amount_usd: 80, is_recurring: true },
              { category: 'payroll', vendor_or_concept: 'Nómina Core', currency: 'USD', amount_local: 4000, amount_usd: 4000, is_recurring: true },
            ],
            error: null,
          })
        }
        if (expCall === 2) {
          // Ya existente en 2026-12-01 (case-insensitive)
          return makeChain({
            data: [{ category: 'cloud_infra', vendor_or_concept: 'railway pro' }],
            error: null,
          })
        }
        const insChain = makeChain({ data: [], error: null })
        insChain.insert = jest.fn(async (rows) => {
          insertedBatches.push(rows)
          return { data: rows, error: null }
        })
        return insChain
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (e) => {
          audits.push(e)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    const cloneRes = await request(app)
      .post('/api/admin/revenue/expenses/clone-recurring')
      .send({ target_month: '2026-12' })
      .expect(200)

    expect(cloneRes.body).toEqual({ ok: true, clonedCount: 1 })
    expect(insertedBatches[0]).toHaveLength(1)
    expect(insertedBatches[0][0]).toMatchObject({
      period_month: '2026-12-01',
      category: 'payroll',
      vendor_or_concept: 'Nómina Core',
      amount_usd: 4000,
    })

    expect(audits.map((a) => a.action)).toEqual([
      'finance.expense_created',
      'finance.expense_updated',
      'finance.expense_deleted',
      'finance.recurring_cloned',
    ])
  })
})

describe('Phase 3 AI Cost 2.0, Budgets & Alert Cron — /api/admin/ai-cost* & /cron/check-ai-budgets', () => {
  const companyId = '11111111-1111-4111-8111-111111111111'
  const budgetId = '33333333-3333-4333-8333-333333333333'
  const candidateId = 'abcdef12-0000-4000-8000-000000000001'

  test('GET /api/admin/ai-cost entrega desgloses 2.0 y protege PII (sin consultar profiles) cuando consulta finance', async () => {
    const tablesQueried = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      tablesQueried.push(table)
      if (table === 'administrators') return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      if (table === 'ai_cost_budgets') {
        return makeChain({
          data: [
            {
              id: budgetId,
              scope_type: 'global',
              company_id: null,
              monthly_budget_usd: 100,
              alert_email: 'finanzas@elvia.lat',
              notify_70: true,
              notify_90: true,
              notify_100: true,
              is_active: true,
              last_alert_threshold: 0,
            },
          ],
          error: null,
        })
      }
      if (table === 'companies') {
        return makeChain({ data: [{ id: companyId, name: 'Acme Latam', slug: 'acme' }], error: null })
      }
      if (table === 'profiles') {
        throw new Error('Finance NUNCA debe consultar la tabla profiles con PII de candidatos')
      }
      return makeChain()
    })

    mockSupabaseAdmin.rpc.mockImplementation(async (fn) => {
      if (fn === 'ai_usage_summary') {
        return {
          data: [
            { company_id: companyId, provider: 'claude', model: 'claude-sonnet-4-6', calls: 4, input_tokens: 1_000_000, output_tokens: 0 },
            { company_id: companyId, provider: 'google_tts', model: 'chirp-3-hd', calls: 10, input_tokens: 100_000, output_tokens: 0 },
          ],
          error: null,
        }
      }
      if (fn === 'ai_usage_by_task') {
        return {
          data: [{ task: 'interview.tts', provider: 'google_tts', model: 'chirp-3-hd', calls: 10, input_tokens: 100_000, output_tokens: 0 }],
          error: null,
        }
      }
      if (fn === 'ai_usage_top_users') {
        return {
          data: [{ user_id: candidateId, company_id: companyId, provider: 'claude', model: 'claude-sonnet-4-6', calls: 4, input_tokens: 1_000_000, output_tokens: 0 }],
          error: null,
        }
      }
      if (fn === 'ai_usage_period_summary') {
        return {
          data: [{ company_id: companyId, provider: 'claude', model: 'claude-sonnet-4-6', calls: 20, input_tokens: 25_000_000, output_tokens: 0 }], // $75 USD -> 75%
          error: null,
        }
      }
      return { data: [], error: null }
    })

    const res = await request(app).get('/api/admin/ai-cost?days=30').expect(200)
    expect(tablesQueried).not.toContain('profiles')
    expect(res.body.canManageBudgets).toBe(false)
    expect(res.body.totals).toMatchObject({
      calls: 14,
      llmCalls: 4,
      ttsCalls: 10,
      ttsCharacters: 100_000,
      costUsd: 6,
    })
    expect(res.body.byModel).toHaveLength(2)
    expect(res.body.byTask[0]).toMatchObject({ task: 'interview.tts', costUsd: 3 })
    expect(res.body.topUsers[0].user_id).toBeNull()
    expect(res.body.topUsers[0].company_name).toBe('Acme Latam')
    expect(res.body.topUsers[0].display_label).toMatch(/^Participante #[0-9a-f]{8}$/)
    expect(res.body.topUsers[0].display_label).not.toContain('abcdef12')
    expect(res.body.budgetsStatus[0]).toMatchObject({
      scope_type: 'global',
      monthly_budget_usd: 100,
      mtd_spend_usd: 75,
      utilization_pct: 75,
      status: 'warning',
      alert_email: 'f***@elvia.lat',
    })
  })

  test('PUT/DELETE /api/admin/ai-cost/budgets rechaza a finance con 403 y permite a super_admin con auditoría', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      return makeChain()
    })

    await request(app)
      .put('/api/admin/ai-cost/budgets')
      .send({ scope_type: 'global', monthly_budget_usd: 500 })
      .expect(403)

    await request(app).delete(`/api/admin/ai-cost/budgets/${budgetId}`).expect(403)

    // Super Admin guarda y elimina
    const audits = []
    let budgetCall = 0
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      if (table === 'ai_cost_budgets') {
        budgetCall += 1
        if (budgetCall === 1) return makeChain({ data: null, error: null }) // maybeSingle lookup
        return makeChain({
          data: {
            id: budgetId,
            scope_type: 'global',
            company_id: null,
            monthly_budget_usd: 500,
            notify_70: true,
            notify_90: true,
            notify_100: true,
            is_active: true,
          },
          error: null,
        })
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (e) => {
          audits.push(e)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    // Validación: scope_type company sin company_id -> 400
    await request(app)
      .put('/api/admin/ai-cost/budgets')
      .send({ scope_type: 'company', monthly_budget_usd: 200 })
      .expect(400)

    const saveRes = await request(app)
      .put('/api/admin/ai-cost/budgets')
      .send({ scope_type: 'global', monthly_budget_usd: 500, alert_email: 'ceo@elvia.lat' })
      .expect(200)
    expect(saveRes.body.ok).toBe(true)

    await request(app).delete(`/api/admin/ai-cost/budgets/${budgetId}`).expect(200)

    expect(audits.map((a) => a.action)).toEqual(['ai_cost.budget_saved', 'ai_cost.budget_deleted'])
    expect(JSON.stringify(audits[0].metadata)).not.toContain('ceo@elvia.lat')
    expect(audits[0].metadata).toMatchObject({
      has_alert_email: true,
      alert_email_hash: expect.stringMatching(/^hmac:[0-9a-f]{24}$/),
    })
  })

  test('evaluateAiBudgetsAndNotify garantiza idempotencia mensual (70% -> 90% -> 100%) y protege cron con CRON_SECRET', async () => {
    const audits = []
    const budgetState = {
      id: budgetId,
      scope_type: 'global',
      company_id: null,
      monthly_budget_usd: 100,
      alert_email: 'alertas@elvia.lat',
      notify_70: true,
      notify_90: true,
      notify_100: true,
      is_active: true,
      last_alert_period: null,
      last_alert_threshold: 0,
    }
    let currentTokensMillions = 25 // 25M * $3/1M = $75 USD (75%)

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'ai_cost_budgets') {
        const selectChain = makeChain({ data: [{ ...budgetState }], error: null })
        selectChain.update = jest.fn((patch) => {
          budgetState.last_alert_period = patch.last_alert_period
          budgetState.last_alert_threshold = patch.last_alert_threshold
          return makeChain({ data: { id: budgetState.id }, error: null })
        })
        return selectChain
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (e) => {
          audits.push(e)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    mockSupabaseAdmin.rpc.mockImplementation(async (fn) => {
      if (fn === 'ai_usage_period_summary') {
        return {
          data: [
            {
              company_id: companyId,
              provider: 'claude',
              model: 'claude-sonnet-4-6',
              calls: 10,
              input_tokens: currentTokensMillions * 1_000_000,
              output_tokens: 0,
            },
          ],
          error: null,
        }
      }
      return { data: [], error: null }
    })

    const fixedNow = new Date('2026-12-15T10:00:00.000Z')

    // 1) Cruza 70% ($75 / $100) -> envía 1 alerta warning
    const run1 = await aiCostRoutes.evaluateAiBudgetsAndNotify({ db: mockSupabaseAdmin, now: fixedNow })
    expect(run1).toEqual({ evaluatedCount: 1, alertsTriggered: 1 })
    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    expect(audits[0]).toMatchObject({ action: 'ai_cost.budget_alert_triggered', severity: 'warning' })

    // 2) Segunda corrida en el mismo umbral (75%) -> 0 alertas (idempotente)
    const run2 = await aiCostRoutes.evaluateAiBudgetsAndNotify({ db: mockSupabaseAdmin, now: fixedNow })
    expect(run2).toEqual({ evaluatedCount: 1, alertsTriggered: 0 })
    expect(mockSendEmail).toHaveBeenCalledTimes(1)

    // 3) Sube a 93% ($93 / $100) -> envía alerta 90%
    currentTokensMillions = 31
    const run3 = await aiCostRoutes.evaluateAiBudgetsAndNotify({ db: mockSupabaseAdmin, now: fixedNow })
    expect(run3).toEqual({ evaluatedCount: 1, alertsTriggered: 1 })
    expect(mockSendEmail).toHaveBeenCalledTimes(2)

    // 4) Sube a 105% ($105 / $100) vía endpoint CRON con CRON_SECRET -> alerta 100% critical
    currentTokensMillions = 35
    await request(app).post('/api/admin/cron/check-ai-budgets').expect(503)

    process.env.CRON_SECRET = 'super-secret-cron-phase3'
    await request(app)
      .post('/api/admin/cron/check-ai-budgets')
      .set('Authorization', 'Bearer wrong-token')
      .expect(401)

    const cronOk = await request(app)
      .post('/api/admin/cron/check-ai-budgets')
      .set('Authorization', 'Bearer super-secret-cron-phase3')
      .expect(200)

    expect(cronOk.body).toMatchObject({ ok: true, evaluatedCount: 1, alertsTriggered: 1 })
    expect(mockSendEmail).toHaveBeenCalledTimes(3)
    expect(audits[2]).toMatchObject({ action: 'ai_cost.budget_alert_triggered', severity: 'critical' })
  })

  test('GET /api/admin/ai-cost/budgets, POST /api/admin/ai-cost/budgets/check y super_admin topUsers + guard optimista', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      if (table === 'ai_cost_budgets') {
        const q = makeChain({
          data: [
            {
              id: budgetId,
              scope_type: 'company',
              company_id: companyId,
              monthly_budget_usd: 50,
              alert_email: 'alertas@elvia.lat',
              notify_70: true,
              notify_90: true,
              notify_100: true,
              is_active: true,
              last_alert_period: null,
              last_alert_threshold: 0,
            },
          ],
          error: null,
        })
        // Simula carrera concurrente perdida: update devuelve null -> no debe re-enviar email
        q.update = jest.fn(() => makeChain({ data: null, error: null }))
        return q
      }
      if (table === 'companies') {
        return makeChain({ data: [{ id: companyId, name: 'Acme Latam', slug: 'acme' }], error: null })
      }
      if (table === 'profiles') {
        return makeChain({
          data: [{ id: candidateId, nombre1: 'Carlos', apellido1: 'Ruiz', email_principal: 'carlos@acme.com' }],
          error: null,
        })
      }
      return makeChain()
    })

    mockSupabaseAdmin.rpc.mockImplementation(async (fn) => {
      if (fn === 'ai_usage_top_users') {
        return {
          data: [{ user_id: candidateId, company_id: companyId, provider: 'claude', model: 'claude-sonnet-4-6', calls: 2, input_tokens: 1_000_000, output_tokens: 0 }],
          error: null,
        }
      }
      if (fn === 'ai_usage_period_summary') {
        return {
          data: [{ company_id: companyId, provider: 'claude', model: 'claude-sonnet-4-6', calls: 20, input_tokens: 20_000_000, output_tokens: 0 }], // $60 / $50 = 120%
          error: null,
        }
      }
      return { data: [], error: null }
    })

    const superCostRes = await request(app).get('/api/admin/ai-cost?days=7').expect(200)
    expect(superCostRes.body.canManageBudgets).toBe(true)
    expect(superCostRes.body.topUsers[0].display_label).toBe('Carlos Ruiz (c***@acme.com)')
    expect(superCostRes.body.budgetsStatus[0].alert_email).toBe('alertas@elvia.lat')

    const budgetsRes = await request(app).get('/api/admin/ai-cost/budgets').expect(200)
    expect(budgetsRes.body.budgets).toHaveLength(1)
    expect(budgetsRes.body.budgets[0]).toMatchObject({
      company_id: companyId,
      company_name: 'Acme Latam',
      status: 'exceeded',
    })

    // Con carrera optimista perdida (claimedRow === null), alertsTriggered = 0 y no envía correo duplicado
    const checkRes = await request(app).post('/api/admin/ai-cost/budgets/check').expect(200)
    expect(checkRes.body).toEqual({ ok: true, evaluatedCount: 1, alertsTriggered: 0 })
    expect(mockSendEmail).not.toHaveBeenCalled()
  })
})
