const express = require('express')
const request = require('supertest')

const mockSupabaseAdmin = {
  from: jest.fn(),
  rpc: jest.fn(),
  auth: {
    admin: {
      getUserById: jest.fn(),
      deleteUser: jest.fn(),
    },
  },
}

const mockSendEmail = jest.fn()

jest.mock('../../src/lib/supabase', () => ({
  supabase: mockSupabaseAdmin,
  supabaseAdmin: mockSupabaseAdmin,
}))

jest.mock('../../src/platform/email/client', () => {
  const actualEscape = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
  return {
    resend: { emails: { send: (...args) => mockSendEmail(...args) } },
    FROM_EMAIL: 'ELVIA <hola@elvia.lat>',
    escapeHtml: actualEscape,
  }
})

jest.mock('../../src/middleware/auth', () => (req, _res, next) => {
  req.user = {
    id: req.headers['x-test-user'] || '00000000-0000-4000-8000-000000000099',
    email: 'staff@elvia.lat',
  }
  next()
})

const requireStaffPermission = require('../../src/middleware/requireStaffPermission')
const usersRoutes = require('../../src/modules/admin/admin.users')
const codesRoutes = require('../../src/modules/admin/admin.codes')
const { buildHrReferralRewardEmail } = require('../../src/platform/email/tenancy')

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
  app.use('/api/admin', usersRoutes)
  app.use('/api/admin', codesRoutes)
  return app
}

const app = buildApp()

beforeEach(() => {
  jest.clearAllMocks()
  requireStaffPermission._clearDedupForTests()
  mockSendEmail.mockResolvedValue({ data: { id: 'mail-reward-1' }, error: null })
})

describe('Users 2.0 — Multi-criteria filters & CSV Report Builder', () => {
  const companyUuid = '00000000-0000-4000-8000-000000000011'
  const userUuid = '00000000-0000-4000-8000-000000000022'

  test('GET /api/admin/users rechaza company_id no-UUID con 400 antes de consultar profiles', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'support', is_active: true }, error: null })
      }
      if (table === 'profiles') {
        throw new Error('No debe consultar profiles si company_id es inválido')
      }
      return makeChain()
    })

    await request(app).get('/api/admin/users?company_id=not-a-valid-uuid').expect(400)
  })

  test('GET /api/admin/users aplica filtros multicriterio, resuelve area vía company_allowlist, sanitiza search y omite salario_monto/job_search_profile', async () => {
    const allowlistCalls = []
    const profileCalls = []
    let allowlistIdx = 0

    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'customer_success', is_active: true }, error: null })
      }
      if (table === 'company_allowlist') {
        allowlistIdx += 1
        return makeChain(
          {
            data: [{ activated_user_id: userUuid, area: 'Tecnología' }],
            error: null,
          },
          allowlistCalls
        )
      }
      if (table === 'profiles') {
        return makeChain(
          {
            data: [
              {
                id: userUuid,
                nombre1: 'Camila',
                apellido1: 'Vega',
                email_principal: 'camila@empresa.com',
                pais: 'México',
                preferred_locale: 'en',
                plan: 'trimestral',
                role: 'user',
                company_id: companyUuid,
                suspended: false,
                usage_count: 3,
                salario_monto: 95000,
                job_search_profile: { secret: true },
                created_at: '2026-12-01T00:00:00Z',
                companies: { name: 'Empresa Uno', slug: 'empresa-uno' },
              },
            ],
            count: 1,
            error: null,
          },
          profileCalls
        )
      }
      return makeChain()
    })

    const res = await request(app)
      .get(
        `/api/admin/users?company_id=${companyUuid}&area=Tecnología%25_1&pais=México&locale=en&role=user&status=active&search=Camila_1,role.eq.super_admin()`
      )
      .expect(200)

    expect(res.headers['cache-control']).toBe('no-store')
    expect(allowlistIdx).toBeGreaterThanOrEqual(1)
    expect(allowlistCalls).toContainEqual(['ilike', 'area', 'Tecnología\\%\\_1'])
    expect(allowlistCalls).toContainEqual(['eq', 'company_id', companyUuid])
    expect(profileCalls).toContainEqual(['in', 'id', [userUuid]])
    expect(profileCalls).toContainEqual(['eq', 'pais', 'México'])
    expect(profileCalls).toContainEqual(['eq', 'preferred_locale', 'en'])
    expect(profileCalls).toContainEqual(['eq', 'role', 'user'])
    expect(profileCalls).toContainEqual(['eq', 'suspended', false])

    // Verificar que customer_success no puede usar búsqueda por subcadena en email_principal (R1)
    const orCall = profileCalls.find((c) => c[0] === 'or')
    expect(orCall).toBeDefined()
    expect(orCall[1]).not.toContain('(')
    expect(orCall[1]).not.toContain('Camila_1,role')
    expect(orCall[1]).not.toContain('email_principal.ilike')
    expect(orCall[1]).toContain('Camila\\_1')

    expect(res.body.total).toBe(1)
    expect(res.body.users[0]).toMatchObject({
      id: userUuid,
      email_principal: 'c***@empresa.com',
      area: 'Tecnología',
      preferred_locale: 'en',
    })
    expect(res.body.users[0]).not.toHaveProperty('salario_monto')
    expect(res.body.users[0]).not.toHaveProperty('job_search_profile')

    // super_admin sí recibe email_principal completo
    requireStaffPermission._clearDedupForTests()
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'profiles') {
        return makeChain({
          data: [
            {
              id: userUuid,
              nombre1: 'Camila',
              email_principal: 'camila@empresa.com',
            },
          ],
          count: 1,
          error: null,
        })
      }
      return makeChain()
    })
    const saListRes = await request(app).get('/api/admin/users').expect(200)
    expect(saListRes.body.users[0].email_principal).toBe('camila@empresa.com')
  })

  test('GET /api/admin/users devuelve vacío de inmediato si el filtro area no tiene usuarios activados', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'support', is_active: true }, error: null })
      }
      if (table === 'company_allowlist') {
        return makeChain({ data: [], error: null })
      }
      if (table === 'profiles') {
        throw new Error('No debe consultar profiles cuando area devuelve 0 activados')
      }
      return makeChain()
    })

    const res = await request(app).get('/api/admin/users?area=Inexistente').expect(200)
    expect(res.body).toEqual({ users: [], total: 0 })
  })

  test('GET /api/admin/users/export incluye email para super_admin, elimina email para customer_success/support, neutraliza fórmulas y audita users.exported', async () => {
    const auditLogs = []
    const setupExportMocks = (role) => {
      mockSupabaseAdmin.from.mockImplementation((table) => {
        if (table === 'administrators') {
          return makeChain({ data: { role, is_active: true }, error: null })
        }
        if (table === 'profiles') {
          return makeChain({
            data: [
              {
                id: userUuid,
                nombre1: '=SUM(1,2)',
                apellido1: 'Paz',
                email_principal: 'confidencial@cliente.com',
                pais: '\tChile',
                preferred_locale: 'es',
                role: 'user',
                suspended: false,
                usage_count: 2,
                created_at: '2026-12-02T00:00:00Z',
                companies: { name: '@MaliciousCorp', slug: 'malicious' },
              },
            ],
            error: null,
          })
        }
        if (table === 'company_allowlist') {
          return makeChain({
            data: [{ activated_user_id: userUuid, area: '+Finanzas' }],
            error: null,
          })
        }
        if (table === 'platform_audit_logs') {
          const q = makeChain()
          q.insert = jest.fn(async (entry) => {
            auditLogs.push(entry)
            return { error: null }
          })
          return q
        }
        return makeChain()
      })
    }

    const parseCsvBuffer = (resStream, cb) => {
      const chunks = []
      resStream.on('data', (c) => chunks.push(c))
      resStream.on('end', () => cb(null, Buffer.concat(chunks)))
    }

    // 1. customer_success solicita nombre,email,empresa,area -> email se filtra silenciosamente
    setupExportMocks('customer_success')
    const csRes = await request(app)
      .get('/api/admin/users/export?columns=nombre,email,empresa,area,pais')
      .buffer(true)
      .parse(parseCsvBuffer)
      .expect(200)

    expect(csRes.headers['content-type']).toMatch(/text\/csv/i)
    expect(csRes.headers['content-disposition']).toContain('elvia-usuarios-reporte.csv')
    const csCsv = csRes.body.toString('utf8')
    expect(csCsv.startsWith('\uFEFF')).toBe(true)
    expect(csCsv).not.toContain('confidencial@cliente.com')
    expect(csCsv).not.toContain('Correo electrónico')
    // Neutralización de CSV formula injection (=, @, +, \t)
    expect(csCsv).toContain("'=SUM(1,2) Paz")
    expect(csCsv).toContain("'@MaliciousCorp")
    expect(csCsv).toContain("'+Finanzas")
    expect(csCsv).toContain("'\tChile")
    expect(csRes.headers['x-export-truncated']).toBe('false')
    expect(auditLogs[0]).toMatchObject({
      category: 'export',
      action: 'users.exported',
      severity: 'warning',
      metadata: expect.objectContaining({
        count: 1,
        truncated: false,
        columns: ['nombre', 'empresa', 'area', 'pais'],
      }),
    })

    // 2. super_admin solicita nombre,email -> sí recibe columna email
    requireStaffPermission._clearDedupForTests()
    setupExportMocks('super_admin')
    const saRes = await request(app)
      .get('/api/admin/users/export?columns=nombre,email')
      .buffer(true)
      .parse(parseCsvBuffer)
      .expect(200)
    const saCsv = saRes.body.toString('utf8')
    expect(saCsv).toContain('Correo electrónico')
    expect(saCsv).toContain('confidencial@cliente.com')
  })
})

describe('Email Template — buildHrReferralRewardEmail', () => {
  test('genera correo bilingüe es/en sin marca registrada en ELVIA y escapando HTML peligroso', () => {
    const esMail = buildHrReferralRewardEmail({
      contactName: 'Laura <script>alert(1)</script>',
      referrerCompanyName: 'Grupo Norte',
      referredCompanyName: ' Tec Sur ',
      bonusSeats: 8,
      locale: 'es',
    })
    expect(esMail.subject).toContain('ELVIA')
    expect(esMail.subject).not.toContain('ELVIA®')
    expect(esMail.html).toContain('#0B1F36')
    expect(esMail.html).toContain('+8 cupos de cortesía')
    expect(esMail.html).toContain('Grupo Norte')
    expect(esMail.html).toContain('Tec Sur')
    expect(esMail.html).not.toContain('<script>')
    expect(esMail.html).toContain('&lt;script&gt;')

    const enMail = buildHrReferralRewardEmail({
      contactName: 'Laura',
      referrerCompanyName: 'North Group',
      referredCompanyName: 'South Tech',
      bonusSeats: 5,
      locale: 'en',
    })
    expect(enMail.subject).toContain('ELVIA')
    expect(enMail.html).toContain('+5')
    expect(enMail.html).toContain('lang="en"')
  })
})

describe('B2B HR Referrals ("HR Champions") — /api/admin/referrals', () => {
  const kamId = '00000000-0000-4000-8000-000000000077'
  const ownCompanyId = '00000000-0000-4000-8000-0000000000a1'
  const otherCompanyId = '00000000-0000-4000-8000-0000000000b2'
  const referredCompanyId = '00000000-0000-4000-8000-0000000000c3'
  const referralId = '00000000-0000-4000-8000-0000000000d4'

  test('GET /api/admin/referrals filtra por cartera para KAM y oculta referrer_contact_email salvo a super_admin', async () => {
    const refCalls = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: [{ company_id: ownCompanyId }], error: null })
      }
      if (table === 'company_referrals') {
        return makeChain(
          {
            data: [
              {
                id: referralId,
                code: 'REF-NORTE-1A2B',
                referrer_company_id: ownCompanyId,
                referrer_contact_name: 'Sofía HR',
                referrer_contact_email: 'sofia@norte.com',
                bonus_seats: 5,
                status: 'active',
              },
            ],
            error: null,
          },
          refCalls
        )
      }
      return makeChain()
    })

    const kamRes = await request(app)
      .get('/api/admin/referrals')
      .set('x-test-user', kamId)
      .expect(200)

    expect(refCalls).toContainEqual(['in', 'referrer_company_id', [ownCompanyId]])
    expect(kamRes.body.referrals).toHaveLength(1)
    expect(kamRes.body.referrals[0]).not.toHaveProperty('referrer_contact_email')

    // super_admin sí ve referrer_contact_email
    requireStaffPermission._clearDedupForTests()
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        return makeChain({
          data: [
            {
              id: referralId,
              code: 'REF-NORTE-1A2B',
              referrer_company_id: ownCompanyId,
              referrer_contact_name: 'Sofía HR',
              referrer_contact_email: 'sofia@norte.com',
              bonus_seats: 5,
              status: 'active',
            },
          ],
          error: null,
        })
      }
      return makeChain()
    })

    const saRes = await request(app).get('/api/admin/referrals').expect(200)
    expect(saRes.body.referrals[0].referrer_contact_email).toBe('sofia@norte.com')

    // marketing solo ve referidos creados por su propia cuenta (created_by)
    requireStaffPermission._clearDedupForTests()
    const mktCalls = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'marketing', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        return makeChain({ data: [], error: null }, mktCalls)
      }
      return makeChain()
    })
    await request(app).get('/api/admin/referrals').set('x-test-user', kamId).expect(200)
    expect(mktCalls).toContainEqual(['eq', 'created_by', kamId])
  })

  test('POST /api/admin/referrals rechaza auto-referido (400), exige propiedad de cartera a KAM (403) y autogenera código en creación válida (201)', async () => {
    const auditLogs = []

    // 1. Auto-referido -> 400
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      return makeChain()
    })

    await request(app)
      .post('/api/admin/referrals')
      .send({
        referrer_company_id: ownCompanyId,
        referred_company_id: ownCompanyId,
        referrer_contact_name: 'Laura HR',
        bonus_seats: 5,
      })
      .expect(400)

    // 2. KAM intenta crear referido para empresa fuera de su cartera -> 403
    requireStaffPermission._clearDedupForTests()
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: null, error: null })
      }
      return makeChain()
    })

    await request(app)
      .post('/api/admin/referrals')
      .set('x-test-user', kamId)
      .send({
        referrer_company_id: otherCompanyId,
        referrer_contact_name: 'Laura HR',
        bonus_seats: 5,
      })
      .expect(403)

    // 3. KAM crea referido para su propia empresa asignada -> 201 con código autogenerado y status pending_approval si trae referred_company_id
    requireStaffPermission._clearDedupForTests()
    let insertedPayload = null
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: { company_id: ownCompanyId }, error: null })
      }
      if (table === 'companies') {
        return makeChain({ data: { slug: 'grupo-norte' }, error: null })
      }
      if (table === 'company_referrals') {
        const q = makeChain({
          data: {
            id: referralId,
            code: 'REF-GRUPONORTE-ABCD',
            referrer_company_id: ownCompanyId,
            referred_company_id: referredCompanyId,
            status: 'pending_approval',
            bonus_seats: 8,
          },
          error: null,
        })
        q.insert = jest.fn((payload) => {
          insertedPayload = payload
          return q
        })
        return q
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (entry) => {
          auditLogs.push(entry)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    const createdRes = await request(app)
      .post('/api/admin/referrals')
      .set('x-test-user', kamId)
      .send({
        referrer_company_id: ownCompanyId,
        referred_company_id: referredCompanyId,
        referrer_contact_name: 'Laura Gómez',
        referrer_contact_email: 'laura@norte.com',
        bonus_seats: 8,
      })
      .expect(201)

    expect(createdRes.body.ok).toBe(true)
    expect(insertedPayload.code).toMatch(/^REF-GRUPONORTE-[A-F0-9]{4}$/)
    expect(insertedPayload.status).toBe('pending_approval')
    expect(auditLogs[0]).toMatchObject({
      category: 'marketing',
      action: 'referral.created',
      company_id: ownCompanyId,
    })
    // Email hasheado en metadata de auditoría
    expect(JSON.stringify(auditLogs[0].metadata)).not.toContain('laura@norte.com')
  })

  test('PATCH /api/admin/referrals/:id vincula empresa referida (-> pending_approval), bloquea ya acreditados (409) y valida propiedad KAM (403)', async () => {
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      return makeChain()
    })
    await request(app).patch('/api/admin/referrals/not-uuid').send({ status: 'revoked' }).expect(400)

    // Ya acreditado -> 409
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        return makeChain({
          data: { id: referralId, referrer_company_id: ownCompanyId, status: 'rewarded' },
          error: null,
        })
      }
      return makeChain()
    })

    await request(app)
      .patch(`/api/admin/referrals/${referralId}`)
      .send({ notes: 'Intento editar acreditado' })
      .expect(409)

    // KAM intentando editar referido de otro KAM -> 403
    requireStaffPermission._clearDedupForTests()
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'kam', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        return makeChain({
          data: { id: referralId, referrer_company_id: otherCompanyId, status: 'active' },
          error: null,
        })
      }
      if (table === 'company_contracts') {
        return makeChain({ data: null, error: null })
      }
      return makeChain()
    })

    await request(app)
      .patch(`/api/admin/referrals/${referralId}`)
      .set('x-test-user', kamId)
      .send({ referred_company_id: referredCompanyId })
      .expect(403)

    // Vinculación válida de empresa referida -> pasa a pending_approval y audita referral.updated
    requireStaffPermission._clearDedupForTests()
    let updatePayload = null
    const patchAudits = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'marketing', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        let callNum = 0
        const q = makeChain({
          data: {
            id: referralId,
            referrer_company_id: ownCompanyId,
            referred_company_id: referredCompanyId,
            created_by: '00000000-0000-4000-8000-000000000099',
            status: 'pending_approval',
          },
          error: null,
        })
        q.maybeSingle = jest.fn(async () => {
          callNum += 1
          if (callNum === 1) {
            return {
              data: {
                id: referralId,
                referrer_company_id: ownCompanyId,
                created_by: '00000000-0000-4000-8000-000000000099',
                status: 'active',
              },
              error: null,
            }
          }
          return {
            data: {
              id: referralId,
              referrer_company_id: ownCompanyId,
              referred_company_id: referredCompanyId,
              created_by: '00000000-0000-4000-8000-000000000099',
              status: 'pending_approval',
            },
            error: null,
          }
        })
        q.update = jest.fn((payload) => {
          updatePayload = payload
          return q
        })
        return q
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (entry) => {
          patchAudits.push(entry)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })

    const patchRes = await request(app)
      .patch(`/api/admin/referrals/${referralId}`)
      .send({ referred_company_id: referredCompanyId, notes: 'Cliente firmado Q4' })
      .expect(200)

    expect(patchRes.body.ok).toBe(true)
    expect(updatePayload).toEqual({
      referred_company_id: referredCompanyId,
      notes: 'Cliente firmado Q4',
      status: 'pending_approval',
    })
    expect(patchAudits).toContainEqual(expect.objectContaining({ action: 'referral.updated' }))

    // marketing intentando editar referido creado por otro usuario -> 403
    requireStaffPermission._clearDedupForTests()
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'marketing', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        return makeChain({
          data: {
            id: referralId,
            referrer_company_id: ownCompanyId,
            created_by: kamId,
            status: 'active',
          },
          error: null,
        })
      }
      return makeChain()
    })
    await request(app)
      .patch(`/api/admin/referrals/${referralId}`)
      .send({ notes: 'Ajeno' })
      .expect(403)

    // Carrera concurrente (.neq('status', 'rewarded') no actualiza fila) -> 409
    requireStaffPermission._clearDedupForTests()
    let step = 0
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'company_referrals') {
        const q = makeChain()
        q.maybeSingle = jest.fn(async () => {
          step += 1
          if (step === 1) {
            return {
              data: { id: referralId, referrer_company_id: ownCompanyId, status: 'pending_approval' },
              error: null,
            }
          }
          return { data: null, error: null }
        })
        return q
      }
      return makeChain()
    })
    await request(app)
      .patch(`/api/admin/referrals/${referralId}`)
      .send({ status: 'revoked' })
      .expect(409)
  })

  test('POST /api/admin/referrals/:id/approve bloquea kam y marketing con 403, y acredita con super_admin vía RPC + email + auditoría', async () => {
    for (const nonSuperRole of ['kam', 'marketing', 'finance', 'customer_success', 'support']) {
      requireStaffPermission._clearDedupForTests()
      mockSupabaseAdmin.from.mockImplementation((table) => {
        if (table === 'administrators') {
          return makeChain({ data: { role: nonSuperRole, is_active: true }, error: null })
        }
        return makeChain()
      })
      await request(app).post(`/api/admin/referrals/${referralId}/approve`).expect(403)
      expect(mockSupabaseAdmin.rpc).not.toHaveBeenCalled()
    }

    // super_admin aprueba -> RPC + auditoría + email bilingüe
    requireStaffPermission._clearDedupForTests()
    const auditLogs = []
    mockSupabaseAdmin.from.mockImplementation((table) => {
      if (table === 'administrators') {
        return makeChain({ data: { role: 'super_admin', is_active: true }, error: null })
      }
      if (table === 'companies') {
        return makeChain({
          data: [
            { id: ownCompanyId, name: 'North Corp', default_locale: 'en' },
            { id: referredCompanyId, name: 'South Corp', default_locale: 'es' },
          ],
          error: null,
        })
      }
      if (table === 'platform_audit_logs') {
        const q = makeChain()
        q.insert = jest.fn(async (entry) => {
          auditLogs.push(entry)
          return { error: null }
        })
        return q
      }
      return makeChain()
    })
    mockSupabaseAdmin.rpc.mockResolvedValueOnce({
      data: {
        id: referralId,
        code: 'REF-NORTH-1234',
        referrer_company_id: ownCompanyId,
        referred_company_id: referredCompanyId,
        referrer_contact_name: 'Laura HR',
        referrer_contact_email: 'laura@north.com',
        bonus_seats: 6,
        status: 'rewarded',
      },
      error: null,
    })

    const approveRes = await request(app)
      .post(`/api/admin/referrals/${referralId}/approve`)
      .expect(200)

    expect(approveRes.body).toMatchObject({
      ok: true,
      emailSent: true,
      referral: expect.objectContaining({ status: 'rewarded', bonus_seats: 6 }),
    })
    expect(mockSupabaseAdmin.rpc).toHaveBeenCalledWith('approve_company_referral', {
      p_referral_id: referralId,
      p_actor_id: '00000000-0000-4000-8000-000000000099',
    })
    expect(mockSendEmail).toHaveBeenCalledTimes(1)
    expect(mockSendEmail.mock.calls[0][0].to).toBe('laura@north.com')
    expect(mockSendEmail.mock.calls[0][0].html).toContain('lang="en"')
    expect(auditLogs).toContainEqual(
      expect.objectContaining({
        category: 'license',
        action: 'referral.rewarded',
        company_id: ownCompanyId,
        target_id: referralId,
      })
    )

    // Reglas de negocio RPC P0001 -> 409 y P0002 -> 404 sin filtrar stack/SQL
    mockSupabaseAdmin.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0002', message: 'referral_not_found' },
    })
    await request(app).post(`/api/admin/referrals/${referralId}/approve`).expect(404)

    mockSupabaseAdmin.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'referral_missing_target_company' },
    })
    const conflictRes = await request(app).post(`/api/admin/referrals/${referralId}/approve`).expect(409)
    expect(conflictRes.body.error).toMatch(/empresa referida/i)

    mockSupabaseAdmin.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'referred_company_already_rewarded' },
    })
    const dupTargetRes = await request(app).post(`/api/admin/referrals/${referralId}/approve`).expect(409)
    expect(dupTargetRes.body.error).toMatch(/ya generó cupos/i)
  })
})
