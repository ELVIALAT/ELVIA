const express = require('express')
const request = require('supertest')

const mockSupabaseAdmin = {
  from: jest.fn(),
  rpc: jest.fn(),
  auth: {
    admin: {
      mfa: { listFactors: jest.fn() },
      getUserById: jest.fn(),
      deleteUser: jest.fn(),
    },
  },
}
const mockSupabase = {
  from: jest.fn(),
}

jest.mock('../../src/lib/supabase', () => ({
  supabase: mockSupabase,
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

const auth = require('../../src/middleware/auth')
const adminRoutes = require('../../src/modules/admin/admin.routes')
const auditRoutes = require('../../src/modules/admin/admin.audit')
const systemRoutes = require('../../src/modules/admin/admin.system')
const marketingRoutes = require('../../src/modules/admin/admin.marketing')
const usersRoutes = require('../../src/modules/admin/admin.users')
const configRoutes = require('../../src/modules/admin/admin.config')
const knowledgeRoutes = require('../../src/modules/admin/admin.knowledge')
const aiCostRoutes = require('../../src/modules/admin/admin.aiCost')
const tenantsRoutes = require('../../src/modules/admin/tenants/tenants.routes')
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
  app.use('/api/admin', auditRoutes)
  app.use('/api/admin', systemRoutes)
  app.use('/api/admin/marketing', auth, marketingRoutes)
  app.use('/api/admin', usersRoutes)
  app.use('/api/admin', configRoutes)
  app.use('/api/admin', knowledgeRoutes)
  app.use('/api/admin', aiCostRoutes)
  app.use('/api/admin', tenantsRoutes)
  app.use('/api/contracts', contractsRoutes)
  app.use('/api/admin-root', adminRoutes)
  return app
}

const app = buildApp()

beforeEach(() => {
  jest.clearAllMocks()
})

describe('Phase 1 Admin Endpoints — Audit Log & CSV Export', () => {
  test('GET /api/admin/audit-log aplica filtros, devuelve summary24h y Cache-Control: no-store', async () => {
    const auditCalls = []
    let auditQueryIdx = 0
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'platform_audit_logs') {
        auditQueryIdx += 1
        if (auditQueryIdx === 1) {
          return makeChain(
            {
              data: [{ id: 'log-1', category: 'security', severity: 'warning', action: 'security.permission_denied' }],
              error: null,
            },
            auditCalls
          )
        }
        if (auditQueryIdx === 2) return makeChain({ count: 14, error: null })
        if (auditQueryIdx === 3) return makeChain({ count: 2, error: null })
        return makeChain({ count: 5, error: null })
      }
      return makeChain()
    })

    const res = await request(app)
      .get('/api/admin/audit-log?category=security&severity=warning&action=permission_denied&limit=20&offset=0')
      .expect(200)

    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.body.logs).toHaveLength(1)
    expect(res.body.summary24h).toEqual({ total24h: 14, critical24h: 2, denied24h: 5 })
    expect(auditCalls).toContainEqual(['eq', 'category', 'security'])
    expect(auditCalls).toContainEqual(['eq', 'severity', 'warning'])
  })

  test('GET /api/admin/audit-log bloquea a roles sin audit:view con 403', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      }
      return makeChain({ data: null, error: null })
    })

    await request(app).get('/api/admin/audit-log').expect(403)
  })

  test('GET /api/admin/audit-log/export entrega CSV UTF-8 BOM, sanitiza fórmulas y audita audit.exported', async () => {
    const insertedEvents = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain({
          data: [
            {
              created_at: '2026-12-05T01:00:00Z',
              category: 'security',
              severity: 'warning',
              action: '=CMD|\' /C calc\'!A0',
              actor_role: 'marketing',
              companies: { name: 'Acme Corp', slug: 'acme' },
              http_method: 'GET',
              http_path: '/api/admin/audit-log',
              status_code: 403,
              metadata: { email: 'leak@cliente.com' },
            },
          ],
          error: null,
        })
        q.insert = jest.fn(async (entry) => {
          insertedEvents.push(entry)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    const res = await request(app)
      .get('/api/admin/audit-log/export')
      .buffer(true)
      .parse((resStream, cb) => {
        const chunks = []
        resStream.on('data', (c) => chunks.push(c))
        resStream.on('end', () => cb(null, Buffer.concat(chunks)))
      })
      .expect(200)

    expect(res.headers['content-type']).toMatch(/text\/csv/i)
    expect(res.headers['content-disposition']).toContain('elvia-audit-log.csv')
    const rawText = res.body.toString('utf8')
    expect(rawText.startsWith('\uFEFFFecha,Categoría,Severidad')).toBe(true)
    // Neutralización de CSV formula injection y PII hasheada
    expect(rawText).toContain("'=CMD|")
    expect(rawText).not.toContain('leak@cliente.com')
    expect(insertedEvents).toHaveLength(1)
    expect(insertedEvents[0]).toMatchObject({
      category: 'export',
      action: 'audit.exported',
      severity: 'warning',
    })
  })
})

describe('Phase 1 Admin Endpoints — System Health, MFA Readiness & Overview Summary', () => {
  test('GET /api/admin/system-status permite a support e incluye tts, retentionCron y provider AI', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-dummy'
    process.env.AI_NONPII_PROVIDER = 'claude'
    process.env.GOOGLE_TTS_API_KEY = 'tts-dummy'
    mockSupabase.from.mockImplementation(() => makeChain({ count: 5, error: null }))
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'support', is_active: true }, error: null })
      }
      return makeChain({ count: 5, error: null })
    })

    const res = await request(app).get('/api/admin/system-status').expect(200)
    expect(res.body.ai.details).toContain('Provider: claude')
    expect(res.body.tts).toMatchObject({ status: 'configured', details: 'Chirp 3 HD ready' })
    expect(res.body.retentionCron.details).toContain('/api/admin/cron/purge-expired-cvs')
  })

  test('GET /api/admin/mfa-readiness reporta estado TOTP de miembros internos solo a platform:config_manage', async () => {
    process.env.REQUIRE_SUPER_ADMIN_MFA = 'true'
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        const q = makeChain({
          data: [
            { id: 'u1', nombre: 'Admin 1', email: 'a1@elvia.lat', role: 'super_admin', is_active: true },
            { id: 'u2', nombre: 'KAM 1', email: 'k1@elvia.lat', role: 'kam', is_active: true },
          ],
          error: null,
        })
        q.single = jest.fn(async () => ({ data: { role: 'super_admin', is_active: true }, error: null }))
        return q
      }
      return makeChain()
    })
    mockSupabaseAdmin.auth.admin.mfa.listFactors
      .mockResolvedValueOnce({ data: { factors: [{ factor_type: 'totp', status: 'verified' }] } })
      .mockResolvedValueOnce({ data: { factors: [{ factor_type: 'totp', status: 'unverified' }] } })

    const res = await request(app).get('/api/admin/mfa-readiness').expect(200)
    expect(res.body.requireSuperAdminMfa).toBe(true)
    expect(res.body.members).toEqual([
      expect.objectContaining({ id: 'u1', totpVerified: true }),
      expect.objectContaining({ id: 'u2', totpVerified: false }),
    ])
    delete process.env.REQUIRE_SUPER_ADMIN_MFA
  })

  test('GET /api/admin/overview-summary acota activeCompanies y openTickets a la cartera del KAM', async () => {
    const kamId = '00000000-0000-4000-8000-000000000077'
    const compCalls = []
    const ticketCalls = []

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: [{ company_id: 'comp-assigned-1' }], error: null })
      }
      if (table === 'profiles') {
        return makeChain({ count: 42, error: null })
      }
      if (table === 'companies') {
        return makeChain({ count: 1, error: null }, compCalls)
      }
      if (table === 'company_support_tickets') {
        return makeChain({ count: 3, error: null }, ticketCalls)
      }
      return makeChain()
    })

    const res = await request(app)
      .get('/api/admin/overview-summary')
      .set('x-test-user', kamId)
      .expect(200)

    expect(res.body).toEqual({
      totalUsers: 42,
      b2bParticipants: 42,
      activeCompanies: 1,
      openTickets: 3,
      role: 'kam',
    })
    expect(compCalls).toContainEqual(['in', 'id', ['comp-assigned-1']])
    expect(ticketCalls).toContainEqual(['in', 'company_id', ['comp-assigned-1']])
  })
})

describe('Phase 1 Admin Endpoints — Marketing Campaigns, Users, Cohorts & Cross-Module Scoping', () => {
  test('GET /api/admin/marketing/campaigns-summary filtra por kam_id para KAM', async () => {
    const kamId = '00000000-0000-4000-8000-000000000077'
    const portfolioCalls = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_portfolio') {
        return makeChain(
          { data: [{ company_id: 'comp-1', name: 'Acme', kam_id: kamId, seat_count: 20, activated: 10 }], error: null },
          portfolioCalls
        )
      }
      return makeChain()
    })

    const res = await request(app)
      .get('/api/admin/marketing/campaigns-summary')
      .set('x-test-user', kamId)
      .expect(200)

    expect(res.body.canManageMarketing).toBe(false)
    expect(res.body.campaigns).toHaveLength(1)
    expect(portfolioCalls).toContainEqual(['eq', 'kam_id', kamId])
  })

  test('GET /api/admin/users permite consulta paginada a support y bloquea a kam', async () => {
    const profileCalls = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'support', is_active: true }, error: null })
      }
      if (table === 'profiles') {
        return makeChain({ data: [{ id: 'p1', email_principal: 'ana@acme.com' }], count: 1, error: null }, profileCalls)
      }
      return makeChain()
    })

    const okRes = await request(app).get('/api/admin/users?search=ana&limit=10&offset=0').expect(200)
    expect(okRes.body).toEqual({ users: [{ id: 'p1', email_principal: 'ana@acme.com' }], total: 1 })
    expect(profileCalls).toContainEqual(['ilike', 'email_principal', '%ana%'])

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      return makeChain()
    })
    await request(app).get('/api/admin/users').expect(403)
  })

  test('GET /api/admin/cohorts aísla participantes B2B de la cartera del KAM e impide consultar empresa ajena', async () => {
    const kamId = '00000000-0000-4000-8000-000000000077'
    const profileCalls = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: [{ company_id: 'comp-kam-1' }], error: null })
      }
      if (table === 'profiles') {
        return makeChain({ data: [{ id: 'u-b2b-1', company_id: 'comp-kam-1', nombre1: 'Luz' }], error: null }, profileCalls)
      }
      if (table === 'user_events') {
        return makeChain({ data: [{ id: 'ev-1', user_id: 'u-b2b-1', feature: 'cv_optimizer' }], error: null })
      }
      if (table === 'cv_results') {
        return makeChain({ data: [{ id: 'doc-1', user_id: 'u-b2b-1', tipo: 'optimize' }], error: null })
      }
      return makeChain()
    })

    const res = await request(app).get('/api/admin/cohorts').set('x-test-user', kamId).expect(200)
    expect(res.body.profiles).toHaveLength(1)
    expect(res.body.events).toHaveLength(1)
    expect(res.body.documents).toHaveLength(1)
    expect(profileCalls).toContainEqual(['in', 'company_id', ['comp-kam-1']])

    // Si KAM intenta pasar ?company_id=comp-ajena, recibe vacío sin consultar profiles ajenos
    const resOther = await request(app)
      .get('/api/admin/cohorts?company_id=comp-ajena')
      .set('x-test-user', kamId)
      .expect(200)
    expect(resOther.body).toEqual({ profiles: [], events: [], documents: [] })
  })

  test('GET /api/contracts/admin/cartera y GET /api/admin/companies filtran por kam_id cuando el actor es KAM', async () => {
    const kamId = '00000000-0000-4000-8000-000000000077'
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_portfolio') {
        return makeChain({
          data: [
            { company_id: 'comp-own', name: 'Propia', kam_id: kamId },
            { company_id: 'comp-other', name: 'Ajena', kam_id: 'otro-kam' },
          ],
          error: null,
        })
      }
      if (table === 'companies') {
        return makeChain({
          data: [
            { id: 'comp-own', name: 'Propia' },
            { id: 'comp-other', name: 'Ajena' },
          ],
          error: null,
        })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: [{ company_id: 'comp-own' }], error: null })
      }
      return makeChain()
    })

    const carteraRes = await request(app).get('/api/contracts/admin/cartera').set('x-test-user', kamId).expect(200)
    expect(carteraRes.body).toEqual([{ company_id: 'comp-own', name: 'Propia', kam_id: kamId }])

    const compsRes = await request(app).get('/api/admin/companies').set('x-test-user', kamId).expect(200)
    expect(compsRes.body.companies).toEqual([{ id: 'comp-own', name: 'Propia' }])
  })

  test('GET /api/admin/ai-cost permite finance, GET /api/admin/knowledge/logs permite customer_success y POST /api/admin/config audita', async () => {
    // 1. Finance lee ai-cost
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'finance', is_active: true }, error: null })
      return makeChain({ data: [], error: null })
    })
    mockSupabaseAdmin.rpc.mockResolvedValueOnce({ data: [], error: null })
    await request(app).get('/api/admin/ai-cost?days=7').expect(200)

    // 2. Customer Success lee knowledge/logs
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'customer_success', is_active: true }, error: null })
      if (table === 'knowledge_logs') return makeChain({ data: [{ id: 'k1', filename: 'guia.pdf' }], error: null })
      return makeChain()
    })
    const knowRes = await request(app).get('/api/admin/knowledge/logs').expect(200)
    expect(knowRes.body).toEqual([{ id: 'k1', filename: 'guia.pdf' }])

    // 3. Super Admin actualiza /config y registra platform.config_updated
    const configAudit = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      if (table === 'landing_config') return makeChain({ data: null, error: null })
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (entry) => {
          configAudit.push(entry)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })
    await request(app).post('/api/admin/config').send({ config_key: 'hero_cta', config_value: 'Empezar' }).expect(200)
    expect(configAudit).toHaveLength(1)
    expect(configAudit[0]).toMatchObject({ category: 'config', action: 'platform.config_updated' })

    // 4. admin.routes.js monta /team con requireStaffPermission('team:manage') y Cache-Control: no-store
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') return makeChain({ data: { role: 'marketing', is_active: true }, error: null })
      return makeChain()
    })
    const deniedTeam = await request(app).get('/api/admin-root/team').expect(403)
    expect(deniedTeam.headers['cache-control']).toBe('no-store')
  })
})
