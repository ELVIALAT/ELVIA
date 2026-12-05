const express = require('express')
const request = require('supertest')

jest.mock('../../src/middleware/auth', () => (req, _res, next) => {
  req.user = {
    id: req.headers['x-test-user-id'] || '00000000-0000-4000-8000-000000000099',
    email: req.headers['x-test-user-email'] || 'laura.hr@acme.com',
    user_metadata: { nombre: 'Laura Gómez' },
  }
  req.token = 'mock.jwt.token'
  next()
})

jest.mock('../../src/middleware/requireAdmin', () => (expectedRole) => (req, res, next) => {
  const actual = req.headers['x-test-role'] || 'super_admin'
  if (actual !== expectedRole) return res.status(403).json({ error: 'Forbidden' })
  req.adminRole = actual
  req.companyId = req.headers['x-test-company-id'] || '00000000-0000-4000-8000-000000000001'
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
  req.companyId = req.headers['x-test-company-id'] || '00000000-0000-4000-8000-000000000001'
  next()
})

const mockMfa = (_req, _res, next) => next()
mockMfa.requireSuperAdminMFA = (_req, _res, next) => next()
jest.mock('../../src/middleware/requireMFA', () => mockMfa)
jest.mock('../../src/middleware/dailyCap', () => ({ dailyCap: (_req, _res, next) => next() }))
jest.mock('../../src/middleware/manualChatLimit', () => (_req, _res, next) => next())
jest.mock('../../src/platform/ai/complete', () => ({ complete: jest.fn() }))
jest.mock('../../src/platform/email/client', () => ({
  resend: { emails: { send: jest.fn(async () => ({ data: { id: 'mail-phase4-1' } })) } },
  FROM_EMAIL: 'noreply@elvia.lat',
  escapeHtml: (s) => String(s ?? ''),
}))
jest.mock('../../src/modules/admin/audit.service', () => {
  const actual = jest.requireActual('../../src/modules/admin/audit.service')
  return {
    ...actual,
    recordAuditEvent: jest.fn(async () => {}),
  }
})
jest.mock('../../src/modules/tenancy/contracts.repository', () => ({
  hrSummary: jest.fn().mockResolvedValue({ activated: 4, pending: 1, available: 5, expired: 0, seat_count: 10 }),
  getContract: jest.fn().mockResolvedValue({ company_id: '00000000-0000-4000-8000-000000000001', kam_id: '00000000-0000-4000-8000-000000000077' }),
}))
jest.mock('../../src/modules/tenancy/tenancy.client', () => ({ getClient: jest.fn() }))

const { complete } = require('../../src/platform/ai/complete')
const { TASKS, resolve } = require('../../src/platform/ai/policy')
const { resend } = require('../../src/platform/email/client')
const { recordAuditEvent } = require('../../src/modules/admin/audit.service')
const { getClient } = require('../../src/modules/tenancy/tenancy.client')
const followupRoutes = require('../../src/modules/tenancy/followup.routes')

function mockDb(responses) {
  const queue = [...responses]
  const calls = []
  return {
    calls,
    from: jest.fn((table) => {
      const next = queue.shift() || { data: [], count: 0, error: null }
      const entry = { table, ops: [] }
      calls.push(entry)
      const q = {
        then: (res, rej) => Promise.resolve(next).then(res, rej),
      }
      for (const m of ['select', 'eq', 'in', 'is', 'neq', 'gte', 'lt', 'order', 'range', 'limit', 'maybeSingle', 'single', 'update', 'upsert', 'insert']) {
        q[m] = jest.fn((...args) => {
          entry.ops.push([m, ...args])
          return q
        })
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

describe('Super Admin v2 Fase 4 — Soporte Inteligente L1 + Helpdesk L2', () => {
  test('AI policy registra SUPPORT_L1_TRIAGE y SUPPORT_L2_COPILOT con piiLock=true y neutralSpanish=true en Claude Haiku', () => {
    const l1 = resolve(TASKS.SUPPORT_L1_TRIAGE)
    const l2 = resolve(TASKS.SUPPORT_L2_COPILOT)
    expect(l1.provider).toBe('claude')
    expect(l1.piiLock).toBe(true)
    expect(l1.neutralSpanish).toBe(true)
    expect(l2.provider).toBe('claude')
    expect(l2.piiLock).toBe(true)
    expect(l2.neutralSpanish).toBe(true)
  })

  test('POST /hr/support/triage ejecuta Deflector IA L1 con indicadores de la empresa y regla anti-"Super Admin"', async () => {
    getClient.mockReturnValue(mockDb([
      { data: [], error: null },
      { count: 1, error: null },
      { count: 3, error: null },
      { count: 2, error: null },
      { count: 1, error: null },
      { count: 1, error: null },
      { count: 3, error: null },
      { count: 2, error: null },
      { data: [], error: null },
      { data: [], error: null },
      { data: null, error: null },
    ]))
    complete.mockResolvedValueOnce('Actualmente cuentas con 5 licencias disponibles en tu contrato.')

    const res = await request(app)
      .post('/program/hr/support/triage')
      .set('x-test-role', 'company_admin')
      .send({
        category: 'operational_doubt',
        subject: '¿Cuántas licencias libres tenemos para invitar al área comercial?',
      })
      .expect(200)

    expect(res.body.canSelfResolve).toBe(true)
    expect(res.body.recommendedPriority).toBe('low')
    expect(res.body.answer).toContain('5 licencias disponibles')
    expect(complete.mock.calls[0][0].task).toBe(TASKS.SUPPORT_L1_TRIAGE)
    expect(complete.mock.calls[0][0].system).toContain('PROHIBIDO usar el término "Super Admin"')
  })

  test('POST /hr/tickets clasifica categoría/prioridad, calcula SLA de 8h en incidencia técnica y toma requester_email del JWT', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d1'
    const db = mockDb([
      { data: null, error: null },
      {
        data: {
          id: ticketId,
          subject: 'Error al descargar PDF de seguimiento',
          category: 'technical_issue',
          priority: 'high',
          status: 'open',
          notified_at: null,
        },
        error: null,
      },
      { data: { email: 'kam@elvia.lat' }, error: null },
      { data: { name: 'Grupo Alfa', default_locale: 'es' }, error: null },
      {
        data: {
          id: ticketId,
          subject: 'Error al descargar PDF de seguimiento',
          category: 'technical_issue',
          priority: 'high',
          status: 'open',
          notified_at: '2026-12-05T08:00:00Z',
        },
        error: null,
      },
    ])
    getClient.mockReturnValue(db)

    const beforeMs = Date.now()
    const res = await request(app)
      .post('/program/hr/tickets')
      .set('x-test-role', 'company_admin')
      .send({
        id: ticketId,
        category: 'technical_issue',
        subject: 'Error al descargar PDF de seguimiento',
        description: 'Ocurre en navegador corporativo Edge.',
        ai_triage_attempted: true,
      })
      .expect(200)

    expect(res.body.category).toBe('technical_issue')
    expect(res.body.priority).toBe('high')

    const upsertCall = db.calls[0].ops.find((op) => op[0] === 'upsert')
    const insertedPayload = Array.isArray(upsertCall[1]) ? upsertCall[1][0] : upsertCall[1]
    expect(insertedPayload.requester_email).toBe('laura.hr@acme.com')
    expect(insertedPayload.requester_name).toBe('Laura Gómez')
    expect(insertedPayload.priority).toBe('high')
    expect(insertedPayload.ai_triage_attempted).toBe(true)
    const slaDeltaHours = (Date.parse(insertedPayload.sla_due_at) - beforeMs) / 3600000
    expect(slaDeltaHours).toBeGreaterThan(7.9)
    expect(slaDeltaHours).toBeLessThan(8.2)
  })

  test('GET /hr/tickets/:id/messages filtra estrictamente is_internal=false y aísla por company_id del tenant', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d2'
    const companyId = '00000000-0000-4000-8000-000000000001'
    const db = mockDb([
      { data: { id: ticketId }, error: null },
      {
        data: [
          {
            id: 'm-public-1',
            ticket_id: ticketId,
            author_type: 'elvia_staff',
            author_label: 'Sofía · Soporte ELVIA',
            body: 'Ya revisamos el reporte y quedó habilitado.',
            created_at: '2026-12-05T08:10:00Z',
          },
        ],
        error: null,
      },
    ])
    getClient.mockReturnValue(db)

    const res = await request(app)
      .get(`/program/hr/tickets/${ticketId}/messages`)
      .set('x-test-role', 'company_admin')
      .expect(200)

    expect(res.body.messages).toHaveLength(1)
    expect(res.body.messages[0].is_internal).toBeUndefined()

    const msgQueryOps = db.calls[1].ops
    expect(msgQueryOps).toContainEqual(['eq', 'company_id', companyId])
    expect(msgQueryOps).toContainEqual(['eq', 'is_internal', false])
  })

  test('GET /admin/tickets calcula SLA vencido (breached) y enmascara requester_email para roles sin support:manage', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d3'
    const overdueIso = new Date(Date.now() - 2 * 3600000).toISOString()
    const createdIso = new Date(Date.now() - 10 * 3600000).toISOString()

    getClient.mockReturnValue(mockDb([
      {
        data: [
          {
            id: ticketId,
            company_id: '00000000-0000-4000-8000-000000000001',
            subject: 'Ajuste de áreas',
            category: 'data_roster_change',
            priority: 'high',
            status: 'open',
            requester_name: 'Laura Gómez',
            requester_email: 'laura.hr@acme.com',
            created_at: createdIso,
            sla_due_at: overdueIso,
            companies: { name: 'Acme', slug: 'acme', default_locale: 'es' },
          },
        ],
        error: null,
      },
    ]))

    const csRes = await request(app)
      .get('/program/admin/tickets')
      .set('x-test-role', 'customer_success')
      .expect(200)

    expect(csRes.body[0].sla_state).toBe('breached')
    expect(csRes.body[0].sla_remaining_minutes).toBeLessThan(0)
    expect(csRes.body[0].requester_email).toBe('l***@acme.com')
  })

  test('POST /admin/tickets/:id/messages: Support envía respuesta externa por Resend (sin "Super Admin") y audita con email hasheado; KAM recibe 403 en respuesta externa pero puede guardar nota interna en cuenta asignada', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d4'
    const companyId = '00000000-0000-4000-8000-000000000015'

    // 1. KAM bloqueado en respuesta externa (is_internal: false)
    await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'kam')
      .send({ body: 'Intento de respuesta externa KAM', is_internal: false })
      .expect(403)

    // 2. KAM bloqueado en nota interna de empresa ajena
    getClient.mockReturnValue(mockDb([
      { data: { id: ticketId, company_id: companyId, subject: 'Duda', status: 'open' }, error: null },
      { data: null, error: null }, // contrato no pertenece a este KAM
    ]))
    await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'kam')
      .send({ body: 'Nota interna en cuenta ajena', is_internal: true })
      .expect(403)

    // 3. KAM guarda nota interna en cuenta asignada -> 200 y CERO correo
    getClient.mockReturnValue(mockDb([
      { data: { id: ticketId, company_id: companyId, subject: 'Duda', status: 'open' }, error: null },
      { data: { kam_id: '00000000-0000-4000-8000-000000000099' }, error: null },
      { data: { nombre: 'Carlos KAM', role: 'kam' }, error: null },
      {
        data: {
          id: 'msg-internal-1',
          ticket_id: ticketId,
          author_type: 'elvia_staff',
          author_label: 'Carlos KAM (kam)',
          body: 'Cliente pidió esperar al lunes para cargar cohorte.',
          is_internal: true,
        },
        error: null,
      },
    ]))
    const noteRes = await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'kam')
      .send({ body: 'Cliente pidió esperar al lunes para cargar cohorte.', is_internal: true })
      .expect(200)
    expect(noteRes.body.message.is_internal).toBe(true)
    expect(noteRes.body.emailSent).toBe(false)
    expect(resend.emails.send).not.toHaveBeenCalled()

    // 4. Support / Super Admin envía respuesta externa -> envía correo bilingüe, nunca expone "Super Admin" y audita con hash
    getClient.mockReturnValue(mockDb([
      {
        data: {
          id: ticketId,
          company_id: companyId,
          subject: 'Need roster upload help',
          status: 'open',
          priority: 'normal',
          requester_email: 'laura.hr@acme.com',
          requester_name: 'Laura Gómez',
          attended_at: null,
          resolved_at: null,
          companies: { name: 'Acme Corp', slug: 'acme-corp', default_locale: 'en' },
        },
        error: null,
      },
      { data: { nombre: 'Super Admin Principal', role: 'super_admin' }, error: null },
      {
        data: {
          id: 'msg-ext-1',
          ticket_id: ticketId,
          author_type: 'elvia_staff',
          author_label: 'Principal · ELVIA Support',
          body: 'We have processed your roster and scheduled invitations.',
          is_internal: false,
          email_sent_at: null,
        },
        error: null,
      },
      {
        data: {
          id: ticketId,
          company_id: companyId,
          status: 'resolved',
          resolved_at: '2026-12-05T08:30:00Z',
        },
        error: null,
      },
      {
        data: {
          id: 'msg-ext-1',
          ticket_id: ticketId,
          author_type: 'elvia_staff',
          author_label: 'Principal · ELVIA Support',
          body: 'We have processed your roster and scheduled invitations.',
          is_internal: false,
          email_sent_at: '2026-12-05T08:30:01Z',
        },
        error: null,
      },
    ]))

    const extRes = await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'super_admin')
      .send({
        body: 'We have processed your roster and scheduled invitations.',
        is_internal: false,
        next_status: 'resolved',
      })
      .expect(200)

    expect(extRes.body.emailSent).toBe(true)
    expect(extRes.body.message.author_label).not.toMatch(/super\s*admin/i)
    expect(resend.emails.send).toHaveBeenCalledTimes(1)
    expect(resend.emails.send.mock.calls[0][0].to).toBe('laura.hr@acme.com')
    expect(resend.emails.send.mock.calls[0][0].subject).toContain('ELVIA Support')

    const auditCall = recordAuditEvent.mock.calls.find((c) => c[0].action === 'support.reply_sent')
    expect(auditCall).toBeTruthy()
    expect(auditCall[0].metadata.recipient_email_hash).toMatch(/^hmac:/)
    expect(JSON.stringify(auditCall[0].metadata)).not.toContain('laura.hr@acme.com')
  })

  test('POST /admin/tickets/:id/copilot consulta solo mensajes públicos (is_internal=false) y bloquea a roles sin support:manage', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d5'

    await request(app)
      .post(`/program/admin/tickets/${ticketId}/copilot`)
      .set('x-test-role', 'customer_success')
      .send({})
      .expect(403)

    const db = mockDb([
      {
        data: {
          id: ticketId,
          company_id: '00000000-0000-4000-8000-000000000001',
          subject: '¿Cómo filtramos por departamento en el PDF?',
          category: 'operational_doubt',
          priority: 'low',
          description: null,
          status: 'open',
          requester_name: 'Laura Gómez',
          companies: { name: 'Acme MX', default_locale: 'es' },
        },
        error: null,
      },
      {
        data: [{ author_type: 'hr_requester', author_label: 'Laura Gómez', body: 'Queremos exportar solo Finanzas.' }],
        error: null,
      },
    ])
    getClient.mockReturnValue(db)
    complete.mockResolvedValueOnce('Hola Laura, puedes elegir el departamento Finanzas en el selector superior antes de descargar tu PDF.')

    const res = await request(app)
      .post(`/program/admin/tickets/${ticketId}/copilot`)
      .set('x-test-role', 'support')
      .send({ tone: 'empathetic' })
      .expect(200)

    expect(res.body.draft).toContain('Hola Laura')
    expect(db.calls[1].ops).toContainEqual(['eq', 'is_internal', false])
    expect(complete.mock.calls[0][0].task).toBe(TASKS.SUPPORT_L2_COPILOT)
  })
})
