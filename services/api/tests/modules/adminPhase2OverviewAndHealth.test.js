const express = require('express')
const request = require('supertest')

const mockSupabaseAdmin = {
  from: jest.fn(),
  rpc: jest.fn(),
}

jest.mock('../../src/lib/supabase', () => ({
  supabase: mockSupabaseAdmin,
  supabaseAdmin: mockSupabaseAdmin,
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
jest.mock('../../src/modules/tenancy/tenancy.client', () => ({ getClient: () => mockSupabaseAdmin }))

const requireStaffPermission = require('../../src/middleware/requireStaffPermission')
const requireRole = require('../../src/middleware/requireAdmin')
jest.mock('../../src/middleware/requireAdmin', () => (expectedRole) => (req, res, next) => {
  const actual = req.headers['x-test-role'] || 'super_admin'
  if (actual !== expectedRole) return res.status(403).json({ error: 'Forbidden' })
  req.adminRole = actual
  req.staffRole = actual
  next()
})

const {
  computeRenewalMeta,
  computeCompanyHealthScore,
  computeOnboardingChecklist,
} = require('../../src/modules/admin/healthScore')
const systemRoutes = require('../../src/modules/admin/admin.system')
const contractsRoutes = require('../../src/modules/tenancy/contracts.routes')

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
  app.use('/api/admin', systemRoutes)
  app.use('/api/contracts', contractsRoutes)
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ error: 'Error interno del servidor' })
  })
  return app
}

const app = buildApp()

beforeEach(() => {
  jest.clearAllMocks()
  requireStaffPermission._clearDedupForTests()
  mockSupabaseAdmin.from.mockImplementation(() => makeChain())
})

describe('Pure functions — healthScore.js', () => {
  test('computeRenewalMeta clasifica sin fecha, activo, por vencer y vencido', () => {
    const nowMs = Date.parse('2026-12-05T12:00:00.000Z')
    expect(computeRenewalMeta(null, nowMs)).toEqual({
      daysUntilRenewal: null,
      renewalStatus: 'no_date',
    })
    expect(computeRenewalMeta('2027-03-01', nowMs)).toEqual({
      daysUntilRenewal: 87,
      renewalStatus: 'active',
    })
    expect(computeRenewalMeta('2026-12-20', nowMs)).toEqual({
      daysUntilRenewal: 16,
      renewalStatus: 'expiring_soon',
    })
    expect(computeRenewalMeta('2026-12-05', nowMs)).toEqual({
      daysUntilRenewal: 1,
      renewalStatus: 'expiring_soon',
    })
    expect(computeRenewalMeta('2026-12-01', nowMs)).toEqual({
      daysUntilRenewal: -3,
      renewalStatus: 'expired',
    })
  })

  test('computeCompanyHealthScore maneja sin contrato, gracia <=14d, healthy, attention y risk con penalización de tickets', () => {
    expect(computeCompanyHealthScore({ hasContract: false, seatCount: 20 })).toEqual({
      score: 0,
      status: 'unconfigured',
      breakdown: { activationPts: 0, adoptionPts: 0, supportPts: 0 },
    })

    // Recién creada (<=14 días) sin activados: piso de gracia 20 + 15 + 20 = 55 (attention)
    expect(
      computeCompanyHealthScore({
        hasContract: true,
        seatCount: 20,
        activated: 0,
        moduleAvgPct: null,
        avgCsat: null,
        staleOpenTickets: 0,
        daysSinceCreated: 5,
      })
    ).toEqual({
      score: 55,
      status: 'attention',
      breakdown: { activationPts: 20, adoptionPts: 15, supportPts: 20 },
    })

    // Cuenta saludable (>=75): 90% activación (45) + 80% adopción (24) + CSAT 4.5 (18) = 87
    expect(
      computeCompanyHealthScore({
        hasContract: true,
        seatCount: 20,
        activated: 18,
        moduleAvgPct: 80,
        avgCsat: 4.5,
        staleOpenTickets: 0,
        daysSinceCreated: 45,
      })
    ).toEqual({
      score: 87,
      status: 'healthy',
      breakdown: { activationPts: 45, adoptionPts: 24, supportPts: 18 },
    })

    // Cuenta en riesgo (<45): baja activación + 3 tickets estancados (>24h) restan soporte a 0
    expect(
      computeCompanyHealthScore({
        hasContract: true,
        seatCount: 50,
        activated: 5,
        moduleAvgPct: 20,
        avgCsat: 4.0,
        staleOpenTickets: 3,
        daysSinceCreated: 60,
      })
    ).toEqual({
      score: 11,
      status: 'risk',
      breakdown: { activationPts: 5, adoptionPts: 6, supportPts: 0 },
    })
  })

  test('computeOnboardingChecklist evalúa los 5 hitos corporativos', () => {
    const partial = computeOnboardingChecklist({
      hasContract: true,
      hasLogo: false,
      activeHrAdminsCount: 1,
      invitedOrReservedCount: 5,
      activatedCount: 0,
    })
    expect(partial.completed).toBe(3)
    expect(partial.total).toBe(5)
    expect(partial.steps).toEqual([
      { key: 'contract', label: 'Contrato configurado', done: true },
      { key: 'branding', label: 'Identidad visual (logo)', done: false },
      { key: 'hr_admin', label: 'Responsable HR habilitado', done: true },
      { key: 'roster', label: 'Nómina inicial cargada', done: true },
      { key: 'first_activation', label: 'Primera licencia activada', done: false },
    ])
  })
})

describe('Companies 2.0 — Vigencia contractual, Health Score y Checklist en cartera', () => {
  const companyId = '00000000-0000-4000-8000-000000000010'
  const kamId = '00000000-0000-4000-8000-000000000077'

  test('PUT /api/contracts/admin/:companyId rechaza contract_ends_on < contract_starts_on con 400', async () => {
    const res = await request(app)
      .put(`/api/contracts/admin/${companyId}`)
      .send({
        kam_id: kamId,
        seat_count: 30,
        license_days: 90,
        activation_calendar_days: 10,
        timezone: 'America/Mexico_City',
        contract_starts_on: '2026-12-20',
        contract_ends_on: '2026-12-01',
      })
      .expect(400)

    expect(JSON.stringify(res.body)).toMatch(/fecha de término/i)
    expect(mockSupabaseAdmin.from).not.toHaveBeenCalledWith('company_contracts')
  })

  test('PUT /api/contracts/admin/:companyId guarda fechas de vigencia, ignora bonus_seats falsificados y audita contract.updated', async () => {
    const upsertPayloads = []
    const auditEntries = []

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'company_contracts') {
        const q = makeChain({
          data: {
            company_id: companyId,
            kam_id: kamId,
            seat_count: 30,
            license_days: 90,
            activation_calendar_days: 10,
            timezone: 'America/Mexico_City',
            contract_starts_on: '2026-01-01',
            contract_ends_on: '2026-12-31',
            bonus_seats: 5,
          },
          error: null,
        })
        q.upsert = jest.fn((payload) => {
          upsertPayloads.push(payload)
          return q
        })
        return q
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (entry) => {
          auditEntries.push(entry)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    const res = await request(app)
      .put(`/api/contracts/admin/${companyId}`)
      .send({
        kam_id: kamId,
        seat_count: 30,
        license_days: 90,
        activation_calendar_days: 10,
        timezone: 'America/Mexico_City',
        contract_starts_on: '2026-01-01',
        contract_ends_on: '2026-12-31',
        bonus_seats: 9999,
      })
      .expect(200)

    expect(res.headers['cache-control']).toBe('no-store')
    expect(upsertPayloads).toHaveLength(1)
    const upsertedRow = Array.isArray(upsertPayloads[0]) ? upsertPayloads[0][0] : upsertPayloads[0]
    expect(upsertedRow).not.toHaveProperty('bonus_seats')
    expect(upsertedRow).toMatchObject({
      company_id: companyId,
      seat_count: 30,
      contract_starts_on: '2026-01-01',
      contract_ends_on: '2026-12-31',
    })
    expect(auditEntries).toContainEqual(
      expect.objectContaining({
        category: 'tenant',
        action: 'contract.updated',
        company_id: companyId,
      })
    )
  })

  test('GET /api/contracts/admin/cartera enriquece cada cuenta con health, onboarding y renovación', async () => {
    const futureDate = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10)
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'customer_success', is_active: true }, error: null })
      }
      if (table === 'company_portfolio') {
        return makeChain({
          data: [
            {
              company_id: companyId,
              name: 'Grupo Horizonte',
              slug: 'grupo-horizonte',
              logo_url: 'https://cdn.elvia.lat/logo.png',
              is_active: true,
              created_at: '2026-06-01T00:00:00Z',
              has_contract: true,
              kam_id: kamId,
              seat_count: 20,
              activated: 18,
              pending: 2,
              reserved: 0,
              expired: 0,
              contract_starts_on: '2026-06-01',
              contract_ends_on: futureDate,
              bonus_seats: 5,
            },
          ],
          error: null,
        })
      }
      if (table === 'profiles') {
        return makeChain({ data: [{ company_id: companyId }], error: null })
      }
      if (table === 'company_module_progress') {
        return makeChain({
          data: [{ company_id: companyId, autoconocimiento: 90, cv: 90, linkedin: 90 }],
          error: null,
        })
      }
      if (table === 'company_feedback_summary') {
        return makeChain({
          data: [{ company_id: companyId, score: 5, responses: 10 }],
          error: null,
        })
      }
      if (table === 'company_support_tickets') {
        return makeChain({ data: [], error: null })
      }
      return makeChain()
    })

    const res = await request(app).get('/api/contracts/admin/cartera').expect(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].health).toEqual({
      score: 92,
      status: 'healthy',
      breakdown: { activationPts: 45, adoptionPts: 27, supportPts: 20 },
    })
    expect(res.body[0].onboarding).toMatchObject({ completed: 5, total: 5 })
    expect(res.body[0].renewalStatus).toBe('expiring_soon')
    expect(typeof res.body[0].daysUntilRenewal).toBe('number')
  })
})

describe('Executive Overview 2.0 — GET /api/admin/overview-summary', () => {
  test('super_admin y finance reciben aiCost30dUsd numérico; customer_success, kam y support reciben aiCost30dUsd: null', async () => {
    const setupOverviewMocks = (role) => {
      mockSupabaseAdmin.from.mockImplementation((table) => {
        if (table === 'administrators') {
          return makeChain({ data: { role, is_active: true }, error: null })
        }
        if (table === 'company_contracts') {
          return makeChain({ data: [{ company_id: 'comp-1' }], error: null })
        }
        if (table === 'company_portfolio') {
          return makeChain({
            data: [
              {
                company_id: 'comp-1',
                name: 'Empresa Uno',
                is_active: true,
                created_at: '2026-01-01T00:00:00Z',
                has_contract: true,
                kam_id: 'kam-1',
                seat_count: 20,
                activated: 2,
                pending: 5,
                contract_ends_on: '2020-01-01',
              },
            ],
            error: null,
          })
        }
        if (table === 'company_support_tickets') {
          return makeChain({
            count: 2,
            data: [
              {
                id: 'tk-1',
                company_id: 'comp-1',
                status: 'open',
                created_at: '2026-01-01T00:00:00Z',
                attended_at: null,
                companies: { name: 'Empresa Uno' },
              },
              {
                id: 'tk-2',
                company_id: 'comp-1',
                status: 'working',
                created_at: '2026-12-01T00:00:00Z',
                attended_at: '2026-12-01T02:00:00Z',
                companies: { name: 'Empresa Uno' },
              },
            ],
            error: null,
          })
        }
        if (table === 'company_feedback_summary') {
          return makeChain({
            data: [{ company_id: 'comp-1', responses: 4, score: 4.5, placed: 2, outcome_responses: 4 }],
            error: null,
          })
        }
        return makeChain({ count: 10, data: [], error: null })
      })
      mockSupabaseAdmin.rpc.mockResolvedValue({
        data: [
          {
            company_id: 'comp-1',
            provider: 'claude',
            model: 'claude-sonnet-4-6',
            calls: 10,
            input_tokens: 100000,
            output_tokens: 20000,
          },
        ],
        error: null,
      })
    }

    // 1. finance -> tiene ai_cost:view
    setupOverviewMocks('finance')
    const finRes = await request(app).get('/api/admin/overview-summary').expect(200)
    expect(typeof finRes.body.aiCost30dUsd).toBe('number')
    expect(finRes.body.aiCost30dUsd).toBeGreaterThan(0)
    expect(finRes.body.licenses).toEqual({
      contractedSeats: 20,
      activatedSeats: 2,
      pendingInvites: 5,
      utilizationPct: 10,
      expiringContracts30d: 0,
    })
    expect(finRes.body.support).toEqual({
      openCount: 1,
      workingCount: 1,
      staleOver24hCount: 1,
      avgFirstResponseHours: 2,
    })
    expect(finRes.body.satisfaction).toEqual({
      avgCsat: 4.5,
      totalResponses: 4,
      placedCount: 2,
      placementRatePct: 50,
    })
    // Alertas ordenadas con critical primero (stale_tickets y contract_expired antes de low_activation)
    expect(finRes.body.alerts.map((a) => a.type)).toEqual(
      expect.arrayContaining(['stale_tickets', 'contract_expired', 'low_activation'])
    )
    expect(finRes.body.alerts[0].severity).toBe('critical')

    // 2. customer_success y support -> NO tienen ai_cost:view -> aiCost30dUsd === null y NO se invoca RPC ai_usage_summary
    for (const restrictedRole of ['customer_success', 'support', 'kam']) {
      jest.clearAllMocks()
      requireStaffPermission._clearDedupForTests()
      setupOverviewMocks(restrictedRole)
      const r = await request(app).get('/api/admin/overview-summary').expect(200)
      expect(r.body.aiCost30dUsd).toBeNull()
      expect(mockSupabaseAdmin.rpc).not.toHaveBeenCalled()
    }
  })

  test('KAM recibe métricas 30d y alertas estrictamente filtradas por su cartera asignada', async () => {
    const kamId = '00000000-0000-4000-8000-000000000077'
    const cvCalls = []
    const liCalls = []
    const portfolioCalls = []

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: [{ company_id: 'comp-kam-only' }], error: null })
      }
      if (table === 'company_portfolio') {
        return makeChain(
          {
            data: [
              {
                company_id: 'comp-kam-only',
                name: 'Cuenta KAM',
                is_active: true,
                created_at: '2026-02-01T00:00:00Z',
                has_contract: true,
                kam_id: kamId,
                seat_count: 10,
                activated: 1,
                pending: 2,
                contract_ends_on: null,
              },
            ],
            error: null,
          },
          portfolioCalls
        )
      }
      if (table === 'cv_results') {
        return makeChain({ count: 7, error: null }, cvCalls)
      }
      if (table === 'linkedin_analyses') {
        return makeChain({ count: 4, error: null }, liCalls)
      }
      if (table === 'user_events') {
        throw new Error('KAM no debe consultar user_events globales sin company_id')
      }
      return makeChain({ count: 1, data: [], error: null })
    })

    const res = await request(app)
      .get('/api/admin/overview-summary')
      .set('x-test-user', kamId)
      .expect(200)

    expect(portfolioCalls).toContainEqual(['in', 'company_id', ['comp-kam-only']])
    expect(cvCalls).toContainEqual(['in', 'company_id', ['comp-kam-only']])
    expect(liCalls).toContainEqual(['in', 'company_id', ['comp-kam-only']])
    expect(res.body.activity30d).toEqual({
      cvsGenerated: 7,
      linkedinAnalyses: 4,
      platformEvents: 0,
    })
    expect(res.body.alerts.every((a) => a.companyId === 'comp-kam-only')).toBe(true)
  })

  test('marketing recibe solo agregados globales sin nombres de empresas en alerts ni tickets de soporte', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'marketing', is_active: true }, error: null })
      }
      if (table === 'company_portfolio') {
        return makeChain({
          data: [
            {
              company_id: 'comp-secret',
              name: 'Cliente Confidencial',
              is_active: true,
              created_at: '2026-01-01T00:00:00Z',
              has_contract: true,
              seat_count: 50,
              activated: 5,
              pending: 10,
              contract_ends_on: '2020-01-01',
            },
          ],
          error: null,
        })
      }
      if (table === 'company_support_tickets') {
        throw new Error('marketing no debe consultar company_support_tickets')
      }
      return makeChain({ count: 12, data: [], error: null })
    })

    const res = await request(app).get('/api/admin/overview-summary').expect(200)
    expect(res.body.alerts).toEqual([])
    expect(res.body.openTickets).toBe(0)
    expect(res.body.support).toEqual({
      openCount: 0,
      workingCount: 0,
      staleOver24hCount: 0,
      avgFirstResponseHours: null,
    })
    expect(JSON.stringify(res.body)).not.toContain('Cliente Confidencial')
  })
})
