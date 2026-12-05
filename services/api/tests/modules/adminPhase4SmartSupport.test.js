const express = require('express')
const request = require('supertest')

jest.mock('../../src/middleware/auth', () => (req, _res, next) => {
  req.user = {
    id: req.headers['x-test-user-id'] || '00000000-0000-4000-8000-000000000099',
    email: req.headers['x-test-user-email'] || 'laura.hr@acme.com',
    user_metadata: {
      nombre: req.headers['x-test-user-name']
        ? decodeURIComponent(req.headers['x-test-user-name'])
        : 'Laura Gómez',
    },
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

  test('M2: POST /hr/tickets rechaza priority enviada por el cliente (strict) para impedir escalamiento arbitrario a urgent', async () => {
    await request(app)
      .post('/program/hr/tickets')
      .set('x-test-role', 'company_admin')
      .send({
        id: '55696e20-9adb-4e82-99bd-737b253b60e1',
        category: 'operational_doubt',
        priority: 'urgent',
        subject: 'Intento de forzar prioridad urgente desde cliente',
      })
      .expect(400)
  })

  test('M1 + L1: respuesta externa de staff sobre folio resuelto recalcula sla_due_at al reabrir (working) y preserva resolved_at original si permanece resolved', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60e2'
    const companyId = '00000000-0000-4000-8000-000000000001'
    const originalResolvedAt = '2026-12-01T10:00:00.000Z'

    // Caso A (M1): ticket resolved -> respuesta con next_status='working' recalcula sla_due_at
    const reopenDb = mockDb([
      {
        data: {
          id: ticketId,
          company_id: companyId,
          subject: 'Seguimiento post-cierre',
          status: 'resolved',
          priority: 'high',
          requester_email: null,
          requester_name: 'Laura Gómez',
          attended_at: '2026-12-01T09:00:00.000Z',
          resolved_at: originalResolvedAt,
          companies: { name: 'Acme', slug: 'acme', default_locale: 'es' },
        },
        error: null,
      },
      { data: { nombre: 'Sofía', role: 'support' }, error: null },
      {
        data: {
          id: 'msg-reopen-1',
          ticket_id: ticketId,
          author_type: 'elvia_staff',
          author_label: 'Sofía · Soporte ELVIA',
          body: 'Reabrimos el folio para validar un ajuste adicional.',
          is_internal: false,
        },
        error: null,
      },
      {
        data: {
          id: ticketId,
          company_id: companyId,
          status: 'working',
          priority: 'high',
          resolved_at: null,
        },
        error: null,
      },
    ])
    getClient.mockReturnValue(reopenDb)

    const beforeMs = Date.now()
    await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'support')
      .send({ body: 'Reabrimos el folio para validar un ajuste adicional.', is_internal: false, next_status: 'working' })
      .expect(200)

    const reopenUpdateOp = reopenDb.calls[3].ops.find((op) => op[0] === 'update')
    expect(reopenUpdateOp[1].status).toBe('working')
    expect(reopenUpdateOp[1].resolved_at).toBeNull()
    expect(Date.parse(reopenUpdateOp[1].sla_due_at)).toBeGreaterThan(beforeMs + 7.9 * 3600000)

    // Caso B (L1): ticket ya resolved -> respuesta con next_status='resolved' conserva resolved_at original
    const keepResolvedDb = mockDb([
      {
        data: {
          id: ticketId,
          company_id: companyId,
          subject: 'Nota final de cierre',
          status: 'resolved',
          priority: 'normal',
          requester_email: null,
          requester_name: 'Laura Gómez',
          attended_at: '2026-12-01T09:00:00.000Z',
          resolved_at: originalResolvedAt,
          companies: { name: 'Acme', slug: 'acme', default_locale: 'es' },
        },
        error: null,
      },
      { data: { nombre: 'Sofía', role: 'support' }, error: null },
      {
        data: {
          id: 'msg-keep-1',
          ticket_id: ticketId,
          author_type: 'elvia_staff',
          author_label: 'Sofía · Soporte ELVIA',
          body: 'Confirmación adicional sin alterar fecha de cierre.',
          is_internal: false,
        },
        error: null,
      },
      {
        data: {
          id: ticketId,
          company_id: companyId,
          status: 'resolved',
          resolved_at: originalResolvedAt,
        },
        error: null,
      },
    ])
    getClient.mockReturnValue(keepResolvedDb)

    await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'support')
      .send({ body: 'Confirmación adicional sin alterar fecha de cierre.', is_internal: false, next_status: 'resolved' })
      .expect(200)

    const keepUpdateOp = keepResolvedDb.calls[3].ops.find((op) => op[0] === 'update')
    expect(keepUpdateOp[1].resolved_at).toBe(originalResolvedAt)
  })

  test('M3 + L2 + L3: GET /admin/tickets-summary calcula conteos globales; PATCH preserva reinicio de SLA en tickets reabiertos y bloquea asignar KAM ajeno a la cuenta', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60e3'
    const foreignKamId = '00000000-0000-4000-8000-000000000088'
    const nowMs = Date.now()

    // 1. GET /admin/tickets-summary global
    getClient.mockReturnValue(mockDb([
      {
        data: [
          { status: 'open', priority: 'urgent', created_at: new Date(nowMs - 5 * 3600000).toISOString(), sla_due_at: new Date(nowMs - 3600000).toISOString(), assigned_to: null },
          { status: 'working', priority: 'normal', created_at: new Date(nowMs - 2 * 3600000).toISOString(), sla_due_at: new Date(nowMs + 22 * 3600000).toISOString(), assigned_to: foreignKamId },
        ],
        error: null,
      },
    ]))
    const sumRes = await request(app)
      .get('/program/admin/tickets-summary')
      .set('x-test-role', 'support')
      .expect(200)
    expect(sumRes.body).toEqual({
      openCount: 1,
      workingCount: 1,
      slaRiskCount: 1,
      slaBreachedCount: 1,
      unassignedCount: 1,
    })

    // 2. L3: PATCH assigned_to con KAM que no tiene la empresa en cartera -> 400
    getClient.mockReturnValue(mockDb([
      { data: { id: ticketId, company_id: '00000000-0000-4000-8000-000000000001', status: 'open', priority: 'normal' }, error: null },
      { data: { id: foreignKamId, role: 'kam', is_active: true }, error: null },
      { data: null, error: null }, // sin contrato asignado
    ]))
    await request(app)
      .patch(`/program/admin/tickets/${ticketId}`)
      .set('x-test-role', 'super_admin')
      .send({ assigned_to: foreignKamId })
      .expect(400)

    // 3. L2: cambiar prioridad en ticket reabierto conserva la base del reinicio (no created_at antiguo)
    const oldCreatedIso = new Date(nowMs - 10 * 24 * 3600000).toISOString()
    const reopenBaseMs = nowMs - 1 * 3600000
    const currentSlaAfterReopenIso = new Date(reopenBaseMs + 24 * 3600000).toISOString() // normal = 24h desde reopenBaseMs
    const l2Db = mockDb([
      {
        data: {
          id: ticketId,
          company_id: '00000000-0000-4000-8000-000000000001',
          status: 'open',
          priority: 'normal',
          created_at: oldCreatedIso,
          sla_due_at: currentSlaAfterReopenIso,
        },
        error: null,
      },
      {
        data: {
          id: ticketId,
          company_id: '00000000-0000-4000-8000-000000000001',
          status: 'open',
          priority: 'urgent',
        },
        error: null,
      },
    ])
    getClient.mockReturnValue(l2Db)

    await request(app)
      .patch(`/program/admin/tickets/${ticketId}`)
      .set('x-test-role', 'support')
      .send({ priority: 'urgent' })
      .expect(200)

    const patchOp = l2Db.calls[1].ops.find((op) => op[0] === 'update')
    // urgent = +4h desde reopenBaseMs (~nowMs + 3h), jamás vencido hace 10 días
    expect(Date.parse(patchOp[1].sla_due_at)).toBeGreaterThan(nowMs + 2.8 * 3600000)
  })

  test('Casos negativos de aislamiento RBAC/multi-tenant + reapertura RR. HH. con etiqueta anti-suplantación (L4/L5)', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60e4'
    const foreignCompanyId = '00000000-0000-4000-8000-000000000090'

    // 1. KAM pide GET /admin/tickets/:id/messages de empresa no asignada -> 403
    getClient.mockReturnValue(mockDb([
      { data: { id: ticketId, company_id: foreignCompanyId }, error: null },
      { data: null, error: null },
    ]))
    await request(app)
      .get(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'kam')
      .expect(403)

    // 2. customer_success intenta nota interna fuera de su cartera -> 403
    getClient.mockReturnValue(mockDb([
      { data: { id: ticketId, company_id: foreignCompanyId, subject: 'Duda', status: 'open' }, error: null },
      { data: null, error: null },
    ]))
    await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'customer_success')
      .send({ body: 'Intento nota interna CS fuera de cartera', is_internal: true })
      .expect(403)

    // 3. RR. HH. intenta leer o responder ticket de otro tenant -> 404
    getClient.mockReturnValue(mockDb([
      { data: null, error: null },
    ]))
    await request(app)
      .get(`/program/hr/tickets/${ticketId}/messages`)
      .set('x-test-role', 'company_admin')
      .expect(404)

    getClient.mockReturnValue(mockDb([
      { data: null, error: null },
    ]))
    await request(app)
      .post(`/program/hr/tickets/${ticketId}/messages`)
      .set('x-test-role', 'company_admin')
      .send({ body: 'Intento respuesta en ticket ajeno' })
      .expect(404)

    // 4. RR. HH. responde un folio resuelto -> reabre a open, resolved_at=null, sla_due_at recalculado y author_label lleva sufijo · RR. HH.
    const hrReopenDb = mockDb([
      {
        data: {
          id: ticketId,
          subject: 'Consulta previa resuelta',
          status: 'resolved',
          priority: 'normal',
          resolved_at: '2026-12-01T12:00:00.000Z',
        },
        error: null,
      },
      {
        data: {
          id: 'msg-hr-reopen',
          ticket_id: ticketId,
          author_type: 'hr_requester',
          author_label: 'Laura Gómez · RR. HH.',
          body: 'Necesitamos reabrir porque falta una licencia.',
          created_at: '2026-12-05T09:00:00.000Z',
        },
        error: null,
      },
      {
        data: {
          id: ticketId,
          subject: 'Consulta previa resuelta',
          status: 'open',
          priority: 'normal',
          resolved_at: null,
        },
        error: null,
      },
    ])
    getClient.mockReturnValue(hrReopenDb)

    const beforeHrMs = Date.now()
    const reopenRes = await request(app)
      .post(`/program/hr/tickets/${ticketId}/messages`)
      .set('x-test-role', 'company_admin')
      .send({ body: 'Necesitamos reabrir porque falta una licencia.' })
      .expect(200)

    expect(reopenRes.body.ticket.status).toBe('open')
    const insertMsgOp = hrReopenDb.calls[1].ops.find((op) => op[0] === 'insert')
    const insertedRow = Array.isArray(insertMsgOp[1]) ? insertMsgOp[1][0] : insertMsgOp[1]
    expect(insertedRow.author_label).toBe('Laura Gómez · RR. HH.')

    const updateTicketOp = hrReopenDb.calls[2].ops.find((op) => op[0] === 'update')
    expect(updateTicketOp[1].status).toBe('open')
    expect(updateTicketOp[1].resolved_at).toBeNull()
    expect(Date.parse(updateTicketOp[1].sla_due_at)).toBeGreaterThan(beforeHrMs + 23.8 * 3600000)
  })

  test('N1 + N2: ticket reabierto (created_at hace 10 días, sla_due_at +22h) permanece en estado ok (no at_risk prematuro) y nombre real "Elvia Ramírez" se conserva íntegro', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60e5'
    const nowMs = Date.now()
    const createdTenDaysAgo = new Date(nowMs - 10 * 24 * 3600000).toISOString()
    const dueIn22Hours = new Date(nowMs + 22 * 3600000).toISOString()

    // N1: ticket normal (ventana 24h) con +22h restantes tiene sla_state='ok' tanto en listado como en summary
    getClient.mockReturnValue(mockDb([
      {
        data: [
          {
            id: ticketId,
            company_id: '00000000-0000-4000-8000-000000000001',
            subject: 'Reabierto hace 2h',
            status: 'open',
            priority: 'normal',
            created_at: createdTenDaysAgo,
            sla_due_at: dueIn22Hours,
          },
        ],
        error: null,
      },
      {
        data: [
          {
            status: 'open',
            priority: 'normal',
            created_at: createdTenDaysAgo,
            sla_due_at: dueIn22Hours,
            assigned_to: null,
          },
        ],
        error: null,
      },
    ]))

    const listRes = await request(app).get('/program/admin/tickets').set('x-test-role', 'support').expect(200)
    expect(listRes.body[0].sla_state).toBe('ok')

    const summaryRes = await request(app).get('/program/admin/tickets-summary').set('x-test-role', 'support').expect(200)
    expect(summaryRes.body.slaRiskCount).toBe(0)

    // N2: líder HR llamada "Elvia Ramírez" conserva su nombre real sin truncar "Elvia"
    const elviaNameDb = mockDb([
      { data: { id: ticketId, subject: 'Duda', status: 'open', priority: 'normal' }, error: null },
      {
        data: {
          id: 'msg-elvia-name',
          ticket_id: ticketId,
          author_type: 'hr_requester',
          author_label: 'Elvia Ramírez · RR. HH.',
          body: 'Gracias por el seguimiento.',
          created_at: '2026-12-05T09:05:00.000Z',
        },
        error: null,
      },
      { data: { id: ticketId, subject: 'Duda', status: 'open', priority: 'normal' }, error: null },
    ])
    getClient.mockReturnValue(elviaNameDb)

    await request(app)
      .post(`/program/hr/tickets/${ticketId}/messages`)
      .set('x-test-role', 'company_admin')
      .set('x-test-user-name', encodeURIComponent('Elvia Ramírez'))
      .send({ body: 'Gracias por el seguimiento.' })
      .expect(200)

    const insertOp = elviaNameDb.calls[1].ops.find((op) => op[0] === 'insert')
    const inserted = Array.isArray(insertOp[1]) ? insertOp[1][0] : insertOp[1]
    expect(inserted.author_label).toBe('Elvia Ramírez · RR. HH.')
  })
})
