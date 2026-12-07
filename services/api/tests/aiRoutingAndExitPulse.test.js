const express = require('express')
const request = require('supertest')
const { TASKS } = require('../src/platform/ai/policy')
const { decideEffectiveRoute } = require('../src/platform/ai/routingConfig')
const { estimateCost } = require('../src/platform/ai/cost/rates')

const mockComplete = jest.fn(async () => JSON.stringify({
  executive_summary: 'La cohorte destaca el compañerismo y pide mayor claridad en transiciones.',
  praise_points: ['Cultura colaborativa', 'Respaldo con ELVIA'],
  critical_points: ['Comunicación temprana de cambios'],
  hr_recommendations: ['Capacitar a mandos medios en conversaciones de salida'],
}))

let mockUser = { id: 'u-1', email: 'ana@empresa.com' }
let mockRole = 'company_admin'
let mockCompanyId = '11111111-1111-4111-8111-111111111111'

const mockStore = {
  pulses: [],
  insight: null,
}

function mockMakeQuery(table) {
  const filters = {}
  let action = 'select'
  let payload = null

  const runExec = async () => {
    if (table === 'profiles') {
      return {
        data: [{
          id: 'u-1',
          company_id: mockCompanyId,
          companies: { id: mockCompanyId, name: 'Grupo Norte', is_active: true },
        }],
        error: null,
      }
    }
    if (table === 'company_allowlist') {
      return {
        data: [{ id: 'al-1', activated_at: '2026-11-20T00:00:00Z', status: 'activated' }],
        error: null,
      }
    }
    if (table === 'company_exit_pulses') {
      if (action === 'select') {
        let rows = mockStore.pulses.filter((r) => !filters.company_id || r.company_id === filters.company_id)
        if (filters.user_hash) rows = rows.filter((r) => r.user_hash === filters.user_hash)
        return { data: rows, error: null }
      }
      if (action === 'insert') {
        const item = Array.isArray(payload) ? payload[0] : payload
        const row = { id: `p-${mockStore.pulses.length + 1}`, created_at: '2026-12-06T18:00:00Z', ...item }
        mockStore.pulses.push(row)
        return { data: [row], error: null }
      }
    }
    if (table === 'company_exit_insights') {
      if (action === 'select') {
        return { data: mockStore.insight ? [mockStore.insight] : [], error: null }
      }
      if (action === 'upsert') {
        const item = Array.isArray(payload) ? payload[0] : payload
        mockStore.insight = { ...item }
        return { data: [mockStore.insight], error: null }
      }
    }
    return { data: [], error: null }
  }

  const builder = {
    select: () => builder,
    insert: (p) => { action = 'insert'; payload = p; return builder },
    upsert: (p) => { action = 'upsert'; payload = p; return builder },
    eq: (k, v) => { filters[k] = v; return builder },
    limit: () => builder,
    order: () => builder,
    range: () => runExec(),
    maybeSingle: async () => {
      const r = await runExec()
      return { data: Array.isArray(r.data) ? (r.data[0] || null) : r.data, error: r.error }
    },
    single: async () => {
      const r = await runExec()
      return { data: Array.isArray(r.data) ? r.data[0] : r.data, error: r.error }
    },
    then: (res, rej) => runExec().then(res, rej),
  }
  return builder
}

jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = mockUser
  next()
})

jest.mock('../src/middleware/requireAdmin', () => () => (req, _res, next) => {
  req.adminRole = mockRole
  next()
})

jest.mock('../src/middleware/requireTenantContext', () => (req, _res, next) => {
  req.companyId = mockCompanyId
  next()
})

jest.mock('../src/middleware/requireMFA', () => {
  const mw = (_req, _res, next) => next()
  mw.requireSuperAdminMFA = (_req, _res, next) => next()
  return mw
})

jest.mock('../src/middleware/auditAdmin', () => (_req, _res, next) => next())
jest.mock('../src/middleware/dailyCap', () => ({ dailyCap: (_req, _res, next) => next() }))

jest.mock('../src/modules/tenancy/tenancy.client', () => ({
  getClient: () => ({ from: (...args) => mockMakeQuery(...args) }),
}))

jest.mock('../src/platform/ai/complete', () => ({
  complete: (...args) => mockComplete(...args),
}))

jest.mock('../src/platform/ai/routingConfig', () => {
  const actual = jest.requireActual('../src/platform/ai/routingConfig')
  return {
    ...actual,
    resolveRuntimeRoute: jest.fn(async () => ({ provider: 'gemini', model: 'gemini-2.5-flash-lite' })),
  }
})

const exitPulseRouter = require('../src/modules/tenancy/exitPulse.routes')

describe('Router IA FinOps (Claude <-> Gemini) & Tarifas', () => {
  test('protege tareas críticas (CV_OPTIMIZE), respeta candado por cliente, cambia en hybrid_finops/auto_budget y calcula tarifas Gemini', () => {
    const baseClaude = { provider: 'claude', model: 'claude-haiku-4-5-20251001', piiLock: true }

    // 1. CV_OPTIMIZE nunca sale de Claude aunque hybrid_finops esté activo
    expect(decideEffectiveRoute({
      task: TASKS.CV_OPTIMIZE,
      baseRoute: { provider: 'claude', model: 'claude-sonnet-4-6', piiLock: true },
      config: { mode: 'hybrid_finops', volume_model: 'gemini-2.5-flash-lite' },
      geminiReady: true,
    }).provider).toBe('claude')

    // 2. Candado por tenant fuerza 100% Claude en tareas elegibles
    expect(decideEffectiveRoute({
      task: TASKS.HR_EXIT_PULSE_SYNTHESIS,
      baseRoute: baseClaude,
      config: { mode: 'hybrid_finops', volume_model: 'gemini-2.5-flash-lite' },
      tenantLock: 'claude',
      geminiReady: true,
    }).provider).toBe('claude')

    // 3. hybrid_finops enruta a Gemini Flash-Lite si GEMINI_API_KEY está lista
    expect(decideEffectiveRoute({
      task: TASKS.HR_EXIT_PULSE_SYNTHESIS,
      baseRoute: baseClaude,
      config: { mode: 'hybrid_finops', volume_model: 'gemini-2.5-flash-lite' },
      geminiReady: true,
    })).toMatchObject({ provider: 'gemini', model: 'gemini-2.5-flash-lite' })

    // 4. Sin GEMINI_API_KEY, cae seguro a Claude Haiku
    expect(decideEffectiveRoute({
      task: TASKS.HR_EXIT_PULSE_SYNTHESIS,
      baseRoute: baseClaude,
      config: { mode: 'hybrid_finops', volume_model: 'gemini-2.5-flash-lite' },
      geminiReady: false,
    }).provider).toBe('claude')

    // 5. auto_budget cambia a Gemini al cruzar umbral >= 80%
    expect(decideEffectiveRoute({
      task: TASKS.MENTOR_CHAT,
      baseRoute: baseClaude,
      config: { mode: 'auto_budget', auto_downgrade_threshold_pct: 80, auto_downgrade_target_model: 'gemini-2.5-flash' },
      globalBudgetPct: 84.5,
      geminiReady: true,
    })).toMatchObject({ provider: 'gemini', model: 'gemini-2.5-flash' })

    // 6. Tarifa Gemini 2.5 Flash-Lite verificada
    const usd = estimateCost({ model: 'gemini-2.5-flash-lite', inputTokens: 4000, outputTokens: 1000 })
    expect(usd).toBeCloseTo(0.0008, 6)
  })
})

describe('Indicador ELVIA (k-anonymity, cero user_id y caché IA)', () => {
  let app

  beforeEach(() => {
    jest.clearAllMocks()
    mockStore.pulses = []
    mockStore.insight = null
    mockUser = { id: 'u-1', email: 'ana@empresa.com' }

    app = express()
    app.use(express.json())
    app.use('/api/program', exitPulseRouter)
  })

  test('guarda pulso con user_hash sin user_id, bloquea con < 5 respuestas y cachea síntesis IA al alcanzar >= 5', async () => {
    // Envío de 1 participante (almacena user_hash sin user_id)
    const submitRes = await request(app)
      .post('/api/program/participant/exit-pulse')
      .send({
        exit_treatment_score: 5,
        leadership_score: 3,
        culture_score: 4,
        growth_score: 4,
        enps_score: 9,
        praise_text: 'Excelente ambiente entre compañeros',
        critical_text: 'Faltó claridad de líderes al comunicar cambios',
      })
    expect(submitRes.status).toBe(200)
    expect(submitRes.body.ok).toBe(true)
    expect(mockStore.pulses[0].user_hash).toBeTruthy()
    expect(mockStore.pulses[0].user_id).toBeUndefined()

    // Con < 5 respuestas HR no ve puntajes ni comentarios (k-anonymity)
    const lockedRes = await request(app).get('/api/program/hr/indicador-elvia')
    expect(lockedRes.status).toBe(200)
    expect(lockedRes.body).toMatchObject({ unlocked: false, responseCount: 1, minRequired: 5, metrics: null })

    // Agregar 4 respuestas anónimas más -> total 5
    for (let i = 2; i <= 5; i++) {
      mockStore.pulses.push({
        company_id: mockCompanyId,
        user_hash: `hash-${i}`,
        exit_treatment_score: 4,
        leadership_score: 3,
        culture_score: 4,
        growth_score: 3,
        enps_score: 7,
        praise_text: 'Buen trato en salida',
        critical_text: 'Mayor comunicación directiva',
      })
    }

    const unlockedRes = await request(app).get('/api/program/hr/indicador-elvia')
    expect(unlockedRes.status).toBe(200)
    expect(unlockedRes.body.unlocked).toBe(true)
    expect(unlockedRes.body.responseCount).toBe(5)
    expect(unlockedRes.body.metrics.overallScore).toBeGreaterThan(3)
    expect(unlockedRes.body.canRefresh).toBe(true)

    // Primera síntesis IA llama a complete() 1 vez
    const analyze1 = await request(app).post('/api/program/hr/indicador-elvia/analyze').send({ locale: 'es' })
    expect(analyze1.status).toBe(200)
    expect(analyze1.body.cached).toBe(false)
    expect(analyze1.body.insights.summary_json.praise_points).toContain('Cultura colaborativa')
    expect(mockComplete).toHaveBeenCalledTimes(1)

    // Segunda llamada sin respuestas nuevas devuelve caché a $0 tokens
    const analyze2 = await request(app).post('/api/program/hr/indicador-elvia/analyze').send({ locale: 'es' })
    expect(analyze2.status).toBe(200)
    expect(analyze2.body.cached).toBe(true)
    expect(mockComplete).toHaveBeenCalledTimes(1)
  })
})
