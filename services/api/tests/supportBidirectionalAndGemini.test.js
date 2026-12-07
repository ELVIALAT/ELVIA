const express = require('express');
const request = require('supertest');

jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = {
    id: req.headers['x-test-user-id'] || '00000000-0000-4000-8000-000000000099',
    email: req.headers['x-test-user-email'] || 'support@elvia.lat',
    user_metadata: { nombre: 'Soporte ELVIA' },
  };
  req.token = 'mock.jwt.token';
  next();
});

jest.mock('../src/middleware/requireAdmin', () => (expectedRole) => (req, res, next) => {
  const actual = req.headers['x-test-role'] || 'super_admin';
  if (actual !== expectedRole) return res.status(403).json({ error: 'Forbidden' });
  req.adminRole = actual;
  req.companyId = req.headers['x-test-company-id'] || '00000000-0000-4000-8000-000000000001';
  next();
});

jest.mock('../src/middleware/requireStaffPermission', () => {
  const { hasStaffPermission } = require('../src/modules/identity/staffPermissions');
  return (permission) => (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const actual = req.headers['x-test-role'] || 'super_admin';
    const perms = Array.isArray(permission) ? permission : [permission];
    if (!perms.some((p) => hasStaffPermission(actual, p))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    req.staffRole = actual;
    next();
  };
});

jest.mock('../src/middleware/requireTenantContext', () => (req, _res, next) => {
  req.companyId = req.headers['x-test-company-id'] || '00000000-0000-4000-8000-000000000001';
  next();
});

const mockMfa = (_req, _res, next) => next();
mockMfa.requireSuperAdminMFA = (_req, _res, next) => next();
jest.mock('../src/middleware/requireMFA', () => mockMfa);
jest.mock('../src/middleware/dailyCap', () => ({ dailyCap: (_req, _res, next) => next() }));
jest.mock('../src/middleware/manualChatLimit', () => (_req, _res, next) => next());
jest.mock('../src/platform/ai/complete', () => ({ complete: jest.fn() }));
jest.mock('../src/platform/email/client', () => ({
  resend: { emails: { send: jest.fn(async () => ({ data: { id: 'mail-pr2-1' } })) } },
  FROM_EMAIL: 'noreply@elvia.lat',
  escapeHtml: (s) => String(s ?? ''),
}));
jest.mock('../src/modules/admin/audit.service', () => ({
  recordAuditEvent: jest.fn(async () => {}),
  hashIdentifier: (v) => `hmac:${v}`,
}));
jest.mock('../src/modules/tenancy/contracts.repository', () => ({
  hrSummary: jest.fn().mockResolvedValue({ activated: 2, pending: 0, available: 48, expired: 0, seat_count: 50 }),
  getContract: jest.fn().mockResolvedValue({ company_id: '00000000-0000-4000-8000-000000000001', kam_id: '00000000-0000-4000-8000-000000000077' }),
}));
jest.mock('../src/modules/tenancy/tenancy.client', () => ({ getClient: jest.fn() }));

const { complete } = require('../src/platform/ai/complete');
const { TASKS, ELIGIBLE_VOLUME_TASKS } = require('../src/platform/ai/policy');
const { resend } = require('../src/platform/email/client');
const { getClient } = require('../src/modules/tenancy/tenancy.client');
const followupRoutes = require('../src/modules/tenancy/followup.routes');

function mockDb(responses) {
  const queue = [...responses];
  return {
    from: jest.fn(() => {
      const next = queue.shift() || { data: [], count: 0, error: null };
      const q = {
        then: (res, rej) => Promise.resolve(next).then(res, rej),
      };
      for (const m of ['select', 'eq', 'in', 'is', 'neq', 'gte', 'lt', 'order', 'range', 'limit', 'maybeSingle', 'single', 'update', 'upsert', 'insert']) {
        q[m] = jest.fn(() => q);
      }
      return q;
    }),
  };
}

const app = express();
app.use(express.json());
app.use('/program', followupRoutes);
app.use((err, _req, res, _next) => {
  res.status(err.status || 500).json({ error: err.message || 'Error interno' });
});

describe('PR 2 — Soporte B2B bidireccional, fallback correo HR, unread y Gemini FinOps', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('ELIGIBLE_VOLUME_TASKS habilita Soporte L2 Copilot y Marketing Studio para Gemini FinOps', () => {
    expect(ELIGIBLE_VOLUME_TASKS.has(TASKS.SUPPORT_L2_COPILOT)).toBe(true);
    expect(ELIGIBLE_VOLUME_TASKS.has(TASKS.MARKETING_CONTENT_FACTORY)).toBe(true);
    expect(ELIGIBLE_VOLUME_TASKS.has(TASKS.MARKETING_CREATIVE_DIRECTOR)).toBe(true);
    expect(ELIGIBLE_VOLUME_TASKS.has(TASKS.CV_OPTIMIZE)).toBe(false);
  });

  test('GET /program/admin/tickets adjunta has_unread_from_client, message_count y fallback requester_email HR', async () => {
    const ticketId = '11111111-2222-3333-4444-555555555555';
    const companyId = '00000000-0000-4000-8000-000000000001';
    getClient.mockReturnValue(mockDb([
      {
        data: [
          {
            id: ticketId,
            company_id: companyId,
            subject: 'Ticket legado sin requester_email',
            status: 'working',
            priority: 'normal',
            requester_email: null,
            requester_name: null,
            created_at: '2026-12-04T12:00:00Z',
            companies: { name: 'APAZ TS', slug: 'apaz-ts' },
          },
        ],
        error: null,
      },
      {
        data: [
          {
            ticket_id: ticketId,
            author_type: 'hr_requester',
            author_label: 'Jose · RR. HH.',
            created_at: '2026-12-06T21:04:00Z',
          },
          {
            ticket_id: ticketId,
            author_type: 'elvia_staff',
            author_label: 'Equipo de Soporte ELVIA',
            created_at: '2026-12-06T20:57:00Z',
          },
        ],
        error: null,
      },
      {
        data: [
          {
            company_id: companyId,
            nombre1: 'Jose',
            apellido1: 'Paz',
            email_principal: 'reclutamiento@apaztalentsearch.com',
          },
        ],
        error: null,
      },
    ]));

    const res = await request(app)
      .get('/program/admin/tickets')
      .set('x-test-role', 'super_admin')
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].has_unread_from_client).toBe(true);
    expect(res.body[0].message_count).toBe(2);
    expect(res.body[0].requester_email).toBe('reclutamiento@apaztalentsearch.com');
    expect(res.body[0].requester_name).toBe('Jose Paz');
    expect(res.body[0].requester_is_fallback).toBe(true);
  });

  test('POST /program/admin/tickets/:id/messages usa fallback al responsable HR activo cuando requester_email es null y retorna emailRecipient', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d6';
    const companyId = '00000000-0000-4000-8000-000000000001';
    getClient.mockReturnValue(mockDb([
      {
        data: {
          id: ticketId,
          company_id: companyId,
          subject: 'Prueba 2 del proceso de soporte',
          status: 'working',
          priority: 'normal',
          requester_email: null,
          requester_name: null,
          attended_at: '2026-12-06T20:37:00Z',
          resolved_at: null,
          companies: { name: 'APAZ TS', slug: 'apaz-ts', default_locale: 'es' },
        },
        error: null,
      },
      { data: { nombre: 'Soporte ELVIA', role: 'super_admin' }, error: null },
      {
        data: {
          id: 'msg-fallback-1',
          ticket_id: ticketId,
          author_type: 'elvia_staff',
          author_label: 'Soporte ELVIA',
          body: 'Ya revisamos tu consulta.',
          is_internal: false,
          email_sent_at: null,
        },
        error: null,
      },
      {
        data: {
          id: ticketId,
          company_id: companyId,
          status: 'working',
        },
        error: null,
      },
      {
        data: {
          nombre1: 'Jose',
          apellido1: 'Paz',
          email_principal: 'reclutamiento@apaztalentsearch.com',
        },
        error: null,
      },
      {
        data: {
          id: 'msg-fallback-1',
          ticket_id: ticketId,
          email_sent_at: '2026-12-06T21:10:00Z',
        },
        error: null,
      },
    ]));

    const res = await request(app)
      .post(`/program/admin/tickets/${ticketId}/messages`)
      .set('x-test-role', 'super_admin')
      .send({ body: 'Ya revisamos tu consulta.', is_internal: false })
      .expect(200);

    expect(res.body.emailSent).toBe(true);
    expect(res.body.emailRecipient).toBe('reclutamiento@apaztalentsearch.com');
    expect(resend.emails.send).toHaveBeenCalledTimes(1);
    expect(resend.emails.send.mock.calls[0][0].to).toBe('reclutamiento@apaztalentsearch.com');
  });

  test('POST /program/admin/tickets/:id/copilot nunca filtra JSON crudo de proveedor IA ante error de cuota/red', async () => {
    const ticketId = '55696e20-9adb-4e82-99bd-737b253b60d7';
    getClient.mockReturnValue(mockDb([
      {
        data: {
          id: ticketId,
          company_id: '00000000-0000-4000-8000-000000000001',
          subject: 'Error al exportar',
          category: 'technical_issue',
          priority: 'high',
          status: 'open',
          companies: { name: 'APAZ TS', default_locale: 'es' },
        },
        error: null,
      },
      { data: [], error: null },
    ]));

    complete.mockRejectedValueOnce(
      new Error('400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API"}}')
    );

    const res = await request(app)
      .post(`/program/admin/tickets/${ticketId}/copilot`)
      .set('x-test-role', 'super_admin')
      .send({})
      .expect(503);

    expect(res.body.error).toContain('no está disponible en este momento');
    expect(res.body.error).not.toMatch(/credit balance|Anthropic|invalid_request_error/i);
  });
});
