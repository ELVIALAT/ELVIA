const express = require('express')
const request = require('supertest')

jest.mock('../../src/middleware/auth', () => (req, _res, next) => {
  req.user = { id: '00000000-0000-4000-8000-000000000099' }
  req.token = 'mock.jwt.token'
  next()
})
jest.mock('../../src/middleware/requireAdmin', () => (expectedRole) => (req, res, next) => {
  const actual = req.headers['x-test-role'] || 'super_admin'
  if (actual !== expectedRole) return res.status(403).json({ error: 'Forbidden' })
  req.adminRole = actual
  req.companyId = '00000000-0000-4000-8000-000000000001'
  next()
})
jest.mock('../../src/middleware/requireStaffPermission', () => {
  const { hasStaffPermission } = require('../../src/modules/identity/staffPermissions')
  return (permission) => (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const actual = req.headers['x-test-role'] || 'super_admin'
    const perms = Array.isArray(permission) ? permission : [permission]
    if (!perms.some((p) => hasStaffPermission(actual, p))) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    req.staffRole = actual
    if (actual === 'super_admin') req.adminRole = 'super_admin'
    next()
  }
})
jest.mock('../../src/middleware/requireTenantContext', () => (req, _res, next) => {
  req.companyId = '00000000-0000-4000-8000-000000000001'
  next()
})
const mockMfa = (_req, _res, next) => next()
mockMfa.requireSuperAdminMFA = (_req, _res, next) => next()
jest.mock('../../src/middleware/requireMFA', () => mockMfa)
jest.mock('../../src/middleware/dailyCap', () => ({ dailyCap: (_req, _res, next) => next() }))
jest.mock('../../src/middleware/manualChatLimit', () => (_req, _res, next) => next())
jest.mock('../../src/platform/ai/complete', () => ({ complete: jest.fn() }))
jest.mock('../../src/platform/email/client', () => ({
  resend: { emails: { send: jest.fn(async () => ({ data: { id: 'ticket-mail-1' } })) } },
  FROM_EMAIL: 'noreply@elvia.lat',
  escapeHtml: (s) => String(s ?? ''),
}))
const { resend } = require('../../src/platform/email/client')
jest.mock('../../src/modules/tenancy/contracts.repository', () => ({
  hrSummary: jest.fn().mockResolvedValue({ activated: 2, pending: 1, available: 7, expired: 0, seat_count: 10 }),
  getContract: jest.fn().mockResolvedValue({ company_id: '00000000-0000-4000-8000-000000000001' }),
}))
jest.mock('../../src/modules/tenancy/tenancy.client', () => ({ getClient: jest.fn() }))

const { complete } = require('../../src/platform/ai/complete')
const { getClient } = require('../../src/modules/tenancy/tenancy.client')
const followupRoutes = require('../../src/modules/tenancy/followup.routes')

function mockDb(responses) {
  const queue = [...responses]
  return {
    from: jest.fn(() => {
      const next = queue.shift() || { data: [], count: 0, error: null }
      const q = {
        then: (resolve, reject) => Promise.resolve(next).then(resolve, reject),
      }
      for (const m of ['select', 'eq', 'in', 'neq', 'gte', 'lt', 'order', 'range', 'limit', 'maybeSingle', 'single', 'update', 'upsert', 'insert']) {
        q[m] = jest.fn(() => q)
      }
      return q
    }),
  }
}

const app = express()
app.use(express.json())
app.use('/program', followupRoutes)
app.use((err, _req, res, _next) => res.status(err.status || 500).json({ error: err.message }))

beforeEach(() => jest.clearAllMocks())

test('Super Admin lista y actualiza tickets de soporte B2B', async () => {
  const ticketId = '55696e20-9adb-4e82-99bd-737b253b60bf'
  getClient.mockReturnValue(mockDb([
    { data: [{ id: ticketId, status: 'open', subject: 'Reporte de empleabilidad', companies: { name: 'APAZ TS', slug: 'apaz-ts' } }], error: null },
    { data: { id: ticketId, status: 'open', attended_at: null }, error: null },
    { data: { id: ticketId, status: 'resolved', resolved_at: '2026-12-04T12:00:00Z' }, error: null },
  ]))

  const listRes = await request(app).get('/program/admin/tickets?status=open').set('x-test-role', 'super_admin').expect(200)
  expect(listRes.body[0].companies.name).toBe('APAZ TS')

  const patchRes = await request(app).patch(`/program/admin/tickets/${ticketId}`).set('x-test-role', 'super_admin').send({ status: 'resolved' }).expect(200)
  expect(patchRes.body.status).toBe('resolved')
})

test('bloquea /admin/tickets a company_admin', async () => {
  await request(app).get('/program/admin/tickets').set('x-test-role', 'company_admin').expect(403)
})

test('KAM filtra /admin/tickets por cartera asignada y no puede resolver tickets; Customer Success inspecciona cualquier contrato activo', async () => {
  const assignedCompany = '00000000-0000-4000-8000-000000000010'
  const otherCompany = '00000000-0000-4000-8000-000000000020'
  const ticketId = '55696e20-9adb-4e82-99bd-737b253b60bf'

  const kamDb = mockDb([
    { data: [{ company_id: assignedCompany }], error: null },
    { data: [{ id: ticketId, company_id: assignedCompany, status: 'open', subject: 'Duda HR' }], error: null },
    { data: [{ company_id: assignedCompany }], error: null },
  ])
  getClient.mockReturnValue(kamDb)

  const kamList = await request(app).get('/program/admin/tickets').set('x-test-role', 'kam').expect(200)
  expect(kamList.body).toHaveLength(1)

  // KAM consultando companyId ajeno recibe arreglo vacío
  const kamOther = await request(app).get(`/program/admin/tickets?companyId=${otherCompany}`).set('x-test-role', 'kam').expect(200)
  expect(kamOther.body).toEqual([])

  // KAM carece de support:manage -> 403 en PATCH /admin/tickets/:id
  await request(app).patch(`/program/admin/tickets/${ticketId}`).set('x-test-role', 'kam').send({ status: 'resolved' }).expect(403)

  // Customer Success inspecciona /kam/:companyId/notes en contrato activo sin ser kam_id titular
  getClient.mockReturnValue(mockDb([
    { data: { role: 'customer_success' }, error: null },
    { data: { kam_id: 'otro-kam-id', companies: { is_active: true } }, error: null },
    { data: [{ id: 'n1', note: 'Seguimiento CS', due_on: null }], error: null },
  ]))
  const csNotes = await request(app).get(`/program/kam/${otherCompany}/notes`).expect(200)
  expect(csNotes.body).toEqual([{ id: 'n1', note: 'Seguimiento CS', due_on: null }])
})

test('Customer Success puede leer /kam/:companyId/report en empresa no asignada (200), pero recibe 403 en POST /notes y PATCH /tickets/:id ajenos', async () => {
  const unassignedCompany = '00000000-0000-4000-8000-000000000020'
  const ticketId = '55696e20-9adb-4e82-99bd-737b253b60bf'

  // 1. GET /kam/:companyId/report -> 200
  getClient.mockReturnValue(mockDb([
    { data: { role: 'customer_success' }, error: null },
    { data: { kam_id: 'otro-kam-id', companies: { is_active: true } }, error: null },
    { data: [], error: null }, // feedback_summary
    { count: 1, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { data: [], error: null },
    { data: [], error: null },
    { data: null, error: null },
  ]))
  await request(app).get(`/program/kam/${unassignedCompany}/report?period=2026-12`).expect(200)

  // 2. POST /kam/:companyId/notes en empresa ajena -> 403
  getClient.mockReturnValue(mockDb([
    { data: { role: 'customer_success' }, error: null },
    { data: null, error: null }, // filtrado por kam_id = req.user.id
  ]))
  await request(app)
    .post(`/program/kam/${unassignedCompany}/notes`)
    .send({ note: 'Intento CS no asignado', due_on: null })
    .expect(403)

  // 3. PATCH /kam/:companyId/tickets/:id en empresa ajena -> 403
  getClient.mockReturnValue(mockDb([
    { data: { role: 'customer_success' }, error: null },
    { data: { kam_id: 'otro-kam-id', companies: { is_active: true } }, error: null },
  ]))
  await request(app)
    .patch(`/program/kam/${unassignedCompany}/tickets/${ticketId}`)
    .send({ status: 'working' })
    .expect(403)
})

test('Support puede leer GET /kam/:companyId/report (200) y resolver PATCH /tickets/:id (200) en cualquier contrato activo, pero recibe 403 en POST /notes', async () => {
  const anyCompany = '00000000-0000-4000-8000-000000000030'
  const ticketId = '55696e20-9adb-4e82-99bd-737b253b60bf'

  // 1. GET /kam/:companyId/report -> 200
  getClient.mockReturnValue(mockDb([
    { data: { role: 'support' }, error: null },
    { data: { kam_id: 'otro-kam-id', companies: { is_active: true } }, error: null },
    { data: [], error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { data: [], error: null },
    { data: [], error: null },
    { data: null, error: null },
  ]))
  await request(app).get(`/program/kam/${anyCompany}/report?period=2026-12`).expect(200)

  // 2. POST /kam/:companyId/notes -> 403 (support carece de companies:manage_assigned)
  getClient.mockReturnValue(mockDb([
    { data: { role: 'support' }, error: null },
  ]))
  await request(app)
    .post(`/program/kam/${anyCompany}/notes`)
    .send({ note: 'Nota de soporte no permitida', due_on: null })
    .expect(403)

  // 3. PATCH /kam/:companyId/tickets/:id -> 200 (support posee support:manage)
  getClient.mockReturnValue(mockDb([
    { data: { role: 'support' }, error: null },
    { data: { kam_id: 'otro-kam-id', companies: { is_active: true } }, error: null },
    { data: { id: ticketId, status: 'open', attended_at: null }, error: null },
    { data: { id: ticketId, status: 'resolved', resolved_at: '2026-12-05T02:00:00Z' }, error: null },
  ]))
  const patchRes = await request(app)
    .patch(`/program/kam/${anyCompany}/tickets/${ticketId}`)
    .send({ status: 'resolved' })
    .expect(200)
  expect(patchRes.body.status).toBe('resolved')
})

test('/hr/report devuelve desglose por área (byArea) e indicador myFeedbackSubmitted', async () => {
  getClient.mockReturnValue(mockDb([
    { data: [], error: null }, // feedback_summary
    { count: 1, error: null }, // tickets
    { count: 5, error: null }, // ai_usage
    { count: 1, error: null }, // auto 100
    { count: 1, error: null }, // cv 100
    { count: 0, error: null }, // linkedin 100
    { count: 2, error: null }, // total progress
    { count: 2, error: null }, // activated in month
    {
      data: [
        { area: 'Finanzas', status: 'activated', activated_at: '2026-12-01', activated_user_id: 'u1' },
        { area: 'Finanzas', status: 'pending', activated_at: null, activated_user_id: null },
        { area: '', status: 'activated', activated_at: '2026-12-02', activated_user_id: 'u2' },
      ],
      error: null,
    },
    {
      data: [
        { user_id: 'u1', autoconocimiento: 100, cv: 100, linkedin: 0 },
        { user_id: 'u2', autoconocimiento: 50, cv: 0, linkedin: 0 },
      ],
      error: null,
    },
    { data: null, error: null }, // ownFeedback
  ]))

  const res = await request(app).get('/program/hr/report?period=2026-12').set('x-test-role', 'company_admin').expect(200)
  expect(res.body.myFeedbackSubmitted).toBe(false)
  expect(res.body.byArea).toEqual([
    {
      area: 'Finanzas',
      invited: 2,
      activated: 1,
      placed: 0,
      autoconocimiento: 1,
      cv: 1,
      linkedin: 0,
      macroModules: {
        autoconocimiento: 1,
        brechas_plan: 0,
        cv: 1,
        linkedin: 0,
        entrevista: 0,
        vacantes_pipeline: 0,
        finanzas_salario: 0,
        bienestar_emprendimiento: 0,
      },
    },
    {
      area: 'General',
      invited: 1,
      activated: 1,
      placed: 0,
      autoconocimiento: 0,
      cv: 0,
      linkedin: 0,
      macroModules: {
        autoconocimiento: 0,
        brechas_plan: 0,
        cv: 0,
        linkedin: 0,
        entrevista: 0,
        vacantes_pipeline: 0,
        finanzas_salario: 0,
        bienestar_emprendimiento: 0,
      },
    },
  ])
  expect(res.body.macroModules).toEqual({
    total: 2,
    autoconocimiento: 1,
    brechas_plan: 0,
    cv: 1,
    linkedin: 0,
    entrevista: 0,
    vacantes_pipeline: 0,
    finanzas_salario: 0,
    bienestar_emprendimiento: 0,
  })
})

test('/hr/report agrega placed por área y destinationCompanies solo cuando share_company_with_hr es true', async () => {
  getClient.mockReturnValue(mockDb([
    { data: [], error: null }, // feedback_summary
    { count: 0, error: null }, // tickets
    { count: 3, error: null }, // ai_usage
    { count: 1, error: null }, // auto 100
    { count: 1, error: null }, // cv 100
    { count: 0, error: null }, // linkedin 100
    { count: 2, error: null }, // total progress
    { count: 2, error: null }, // activated in month
    {
      data: [
        { area: 'Operaciones', status: 'activated', activated_at: '2026-12-01', activated_user_id: 'u1' },
        { area: 'Comercial', status: 'activated', activated_at: '2026-12-01', activated_user_id: 'u2' },
      ],
      error: null,
    },
    { data: [{ user_id: 'u1', autoconocimiento: 100, cv: 100, linkedin: 0 }], error: null },
    { data: null, error: null }, // ownFeedback
    {
      data: [
        { user_id: 'u1', outcome_type: 'employment', work_modality: 'remote', days_in_program: 40, share_company_with_hr: true, new_company: 'BBVA México' },
        { user_id: 'u2', outcome_type: 'employment', work_modality: 'hybrid', days_in_program: 60, share_company_with_hr: false, new_company: 'Empresa Privada Secreta' },
      ],
      error: null,
    },
  ]))

  const res = await request(app).get('/program/hr/report?period=2026-12').set('x-test-role', 'company_admin').expect(200)
  const raw = JSON.stringify(res.body)
  expect(raw).not.toContain('Empresa Privada Secreta')
  expect(raw).not.toContain('new_company')
  expect(raw).not.toContain('base_salary')
  expect(res.body.placementsSummary.totalPlaced).toBe(2)
  expect(res.body.placementsSummary.avgDaysInProgram).toBe(50)
  expect(res.body.placementsSummary.byModality).toEqual({ remote: 1, hybrid: 1, onsite: 0 })
  expect(res.body.placementsSummary.optInCompaniesCount).toBe(1)
  expect(res.body.placementsSummary.destinationCompanies).toEqual([{ name: 'BBVA México', count: 1 }])
  expect(res.body.byArea.find((a) => a.area === 'Operaciones').placed).toBe(1)
  expect(res.body.byArea.find((a) => a.area === 'Comercial').placed).toBe(1)
})

test('/hr/assistant acepta historial conversacional y usa prompt limpio sin encabezados forzados', async () => {
  getClient.mockReturnValue(mockDb([
    { data: [], error: null },
    { count: 0, error: null },
    { count: 2, error: null },
    { count: 1, error: null },
    { count: 1, error: null },
    { count: 0, error: null },
    { count: 1, error: null },
    { count: 1, error: null },
    { data: [], error: null },
    { data: [], error: null },
    { data: null, error: null },
  ]))
  complete.mockResolvedValueOnce('Tenemos 2 licencias activas y 7 disponibles.')

  const res = await request(app)
    .post('/program/hr/assistant')
    .set('x-test-role', 'company_admin')
    .send({
      question: '¿Y cuántas siguen disponibles?',
      history: [{ role: 'user', content: 'Hola ELVIA' }, { role: 'assistant', content: '¡Hola! ¿En qué te ayudo?' }],
    })
    .expect(200)

  expect(res.body.reply).toContain('7 disponibles')
  expect(complete.mock.calls[0][0].messages).toHaveLength(3)
  expect(complete.mock.calls[0][0].system).toContain('Nunca uses encabezados Markdown')
  expect(complete.mock.calls[0][0].system).toContain('PROHIBIDO usar el término "Super Admin"')
})

test('/hr/assistant normaliza historial mal ordenado (assistant inicial y user duplicado) antes de llamar a Claude', async () => {
  getClient.mockReturnValue(mockDb([
    { data: [], error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { data: [], error: null },
    { data: [], error: null },
    { data: null, error: null },
  ]))
  complete.mockResolvedValueOnce('Respuesta normalizada.')

  await request(app)
    .post('/program/hr/assistant')
    .set('x-test-role', 'company_admin')
    .send({
      question: 'Pregunta actual',
      history: [
        { role: 'assistant', content: 'Mensaje huérfano inicial' },
        { role: 'user', content: 'Intento 1' },
        { role: 'user', content: 'Intento 2 tras error' },
        { role: 'assistant', content: 'Respuesta previa válida' },
        { role: 'user', content: 'Usuario suelto al final' },
      ],
    })
    .expect(200)

  expect(complete.mock.calls[0][0].messages).toEqual([
    { role: 'user', content: 'Intento 2 tras error' },
    { role: 'assistant', content: 'Respuesta previa válida' },
    { role: 'user', content: 'Pregunta actual' },
  ])
})

test('POST /hr/tickets envía buildSupportTicketEmail en inglés cuando default_locale de la empresa es en', async () => {
  resend.emails.send.mockClear()
  const ticketId = '55696e20-9adb-4e82-99bd-737b253b60c1'
  const subject = 'Need quarterly adoption stats'
  getClient.mockReturnValue(mockDb([
    { data: null, error: null }, // upsert company_support_tickets
    { data: { id: ticketId, subject, status: 'open', notified_at: null }, error: null }, // select ticket
    { data: { email: 'kam@elvia.lat' }, error: null }, // administrators
    { data: { name: 'Acme US', default_locale: 'en' }, error: null }, // companies
    { data: { id: ticketId, subject, status: 'open', notified_at: '2026-12-05T00:00:00Z' }, error: null }, // update notified_at
  ]))

  const res = await request(app)
    .post('/program/hr/tickets')
    .set('x-test-role', 'company_admin')
    .send({ id: ticketId, subject })
    .expect(200)

  expect(res.body.id).toBe(ticketId)
  expect(resend.emails.send).toHaveBeenCalledTimes(1)
  expect(resend.emails.send.mock.calls[0][0].subject).toContain('ELVIA B2B Support')
  expect(resend.emails.send.mock.calls[0][0].html).toContain('lang="en"')
})

test('/hr/assistant envía el prompt ejecutivo en inglés cuando llega header x-elvia-locale: en', async () => {
  complete.mockClear()
  getClient.mockReturnValue(mockDb([
    { data: [], error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { count: 0, error: null },
    { data: [], error: null },
    { data: [], error: null },
    { data: null, error: null },
  ]))
  complete.mockResolvedValueOnce('You currently have 7 seats available.')

  const res = await request(app)
    .post('/program/hr/assistant')
    .set('x-test-role', 'company_admin')
    .set('x-elvia-locale', 'en')
    .send({ question: 'How many seats are available?' })
    .expect(200)

  expect(res.body.reply).toBe('You currently have 7 seats available.')
  expect(complete.mock.calls[0][0].locale).toBe('en')
  expect(complete.mock.calls[0][0].system).toContain('executive advisor for the client company')
  expect(complete.mock.calls[0][0].system).toContain('Clear, natural, neutral international corporate English')
})
