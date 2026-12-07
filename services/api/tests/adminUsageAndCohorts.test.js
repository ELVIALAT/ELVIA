const express = require('express');
const request = require('supertest');

const mockRpc = jest.fn();
const mockFrom = jest.fn();

jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = { id: '00000000-0000-0000-0000-000000000001', email: 'superadmin@elvia.lat' };
  req.staffRole = 'super_admin';
  next();
});

jest.mock('../src/middleware/requireAdmin', () => () => (_req, _res, next) => next());
jest.mock('../src/middleware/requireStaffPermission', () => () => (_req, _res, next) => next());

jest.mock('../src/modules/admin/audit.service', () => ({
  recordAuditEvent: jest.fn(async () => {}),
  hashIdentifier: (v) => `hash_${v}`,
}));

jest.mock('../src/modules/identity/identity.otp', () => ({
  createOTP: jest.fn(),
  validateOTP: jest.fn(),
}));

jest.mock('../src/services/resendService', () => ({
  sendOTPEmail: jest.fn(),
}));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (...args) => mockFrom(...args),
  },
  supabaseAdmin: {
    from: (...args) => mockFrom(...args),
    rpc: (...args) => mockRpc(...args),
  },
}));

const adminUsersRouter = require('../src/modules/admin/admin.users');
const adminSystemRouter = require('../src/modules/admin/admin.system');
const eventsRouter = require('../src/routes/events');

function buildChain(result) {
  const resolved = Promise.resolve(result);
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    neq: jest.fn(() => chain),
    not: jest.fn(() => chain),
    in: jest.fn(() => chain),
    gte: jest.fn(() => chain),
    lt: jest.fn(() => chain),
    or: jest.fn(() => chain),
    ilike: jest.fn(() => chain),
    order: jest.fn(() => chain),
    range: jest.fn(() => resolved),
    maybeSingle: jest.fn(() => resolved),
    single: jest.fn(() => resolved),
    insert: jest.fn(() => resolved),
    then: resolved.then.bind(resolved),
    catch: resolved.catch.bind(resolved),
  };
  return chain;
}

describe('Admin Usage Score, Participantes, Cohorts Fix y Session Heartbeat (PR 1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/admin/users filtra participantes (excluye company_admin y administrators) y enriquece tiempo + recolocación', async () => {
    const profileSelectCalls = [];
    const notCalls = [];

    mockFrom.mockImplementation((table) => {
      if (table === 'administrators') {
        return buildChain({ data: [{ id: 'staff-1' }], error: null });
      }
      if (table === 'company_allowlist') {
        return buildChain({ data: [{ activated_user_id: 'u-1', area: 'Finanzas' }], error: null });
      }
      if (table === 'participant_placements') {
        return buildChain({
          data: [{ user_id: 'u-1', days_in_program: 18, created_at: '2026-12-05T10:00:00Z' }],
          error: null,
        });
      }
      if (table === 'profiles') {
        const chain = buildChain({
          data: [
            {
              id: 'u-1',
              nombre1: 'Ana',
              apellido1: 'Paz',
              email_principal: 'ana@empresa.com',
              role: 'user',
              created_at: '2026-12-01T00:00:00Z',
              active_minutes_total: 95,
              last_active_at: '2026-12-06T20:00:00Z',
              companies: { name: 'APAZ TS', slug: 'apaz-ts' },
            },
          ],
          count: 1,
          error: null,
        });
        const origSelect = chain.select;
        chain.select = jest.fn((cols, opts) => {
          profileSelectCalls.push(cols);
          return origSelect(cols, opts);
        });
        const origNot = chain.not;
        chain.not = jest.fn((col, op, val) => {
          notCalls.push({ col, op, val });
          return origNot(col, op, val);
        });
        return chain;
      }
      return buildChain({ data: [], count: 0, error: null });
    });

    const app = express();
    app.use('/api/admin', adminUsersRouter);

    const res = await request(app).get('/api/admin/users');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.users[0].active_minutes_total).toBe(95);
    expect(res.body.users[0].is_placed).toBe(true);
    expect(res.body.users[0].area).toBe('Finanzas');
    expect(notCalls.some((c) => c.col === 'id' && c.op === 'in' && c.val.includes('staff-1'))).toBe(true);
    expect(profileSelectCalls[0]).toContain('hired_at');
  });

  test('GET /api/admin/cohorts selecciona salario_esperado (nunca salario_monto) y responde 200', async () => {
    const cohortSelects = [];
    mockFrom.mockImplementation((table) => {
      if (table === 'profiles') {
        const chain = buildChain({
          data: [
            {
              id: 'u-2',
              nombre1: 'Carlos',
              apellido1: 'Díaz',
              email_principal: 'carlos@apaz.com',
              pais: 'MX',
              ciudad: 'CDMX',
              salario_esperado: '80000',
              created_at: '2026-12-01T00:00:00Z',
              company_id: 'co-1',
              job_search_profile: {},
              companies: { name: 'APAZ TS', slug: 'apaz-ts' },
            },
          ],
          error: null,
        });
        const origSelect = chain.select;
        chain.select = jest.fn((cols) => {
          cohortSelects.push(cols);
          return origSelect(cols);
        });
        return chain;
      }
      return buildChain({ data: [], error: null });
    });

    const app = express();
    app.use('/api/admin', adminUsersRouter);

    const res = await request(app).get('/api/admin/cohorts');
    expect(res.status).toBe(200);
    expect(res.body.profiles).toHaveLength(1);
    expect(cohortSelects[0]).toContain('salario_esperado');
    expect(cohortSelects[0]).not.toContain('salario_monto');
  });

  test('GET /api/admin/overview-summary devuelve usageScore, stackHealth y engagement excluyendo staff admin', async () => {
    mockFrom.mockImplementation((table) => {
      if (table === 'administrators') {
        return buildChain({ data: [{ id: 'adm-1' }], error: null });
      }
      if (table === 'profiles') {
        return buildChain({
          data: [
            { id: 'u-1', company_id: 'co-1', active_minutes_total: 40 },
            { id: 'u-2', company_id: 'co-1', active_minutes_total: 20 },
            { id: 'adm-1', company_id: null, active_minutes_total: 100 },
          ],
          count: 2,
          error: null,
        });
      }
      if (table === 'company_portfolio') {
        return buildChain({
          data: [
            {
              company_id: 'co-1',
              name: 'APAZ TS',
              is_active: true,
              has_contract: true,
              seat_count: 50,
              activated: 2,
              pending: 0,
              created_at: '2026-11-01T00:00:00Z',
            },
          ],
          error: null,
        });
      }
      if (table === 'company_module_progress') {
        return buildChain({ data: [{ company_id: 'co-1', avg_pct: 33 }], error: null });
      }
      if (table === 'participant_placements') {
        return buildChain({ data: [{ user_id: 'u-1', company_id: 'co-1' }], error: null });
      }
      return buildChain({ data: [], count: 1, error: null });
    });
    mockRpc.mockResolvedValue({ data: [], error: null });

    const app = express();
    app.use('/api/admin', adminSystemRouter);

    const res = await request(app).get('/api/admin/overview-summary');
    expect(res.status).toBe(200);
    expect(res.body.totalUsers).toBe(2);
    expect(res.body.b2bParticipants).toBe(2);
    expect(res.body.usageScore).toEqual(
      expect.objectContaining({
        avgScore: 32,
        evaluatedCount: 1,
        riskCount: 1,
      })
    );
    expect(res.body.engagement).toEqual({
      avgActiveMinutes: 30,
      trackedUsers: 2,
      placedParticipantsCount: 1,
    });
    expect(res.body.stackHealth).toEqual(
      expect.objectContaining({
        totalServices: 7,
      })
    );
  });

  test('POST /api/events/session-heartbeat acumula minutos de sesión mediante RPC SECURITY DEFINER', async () => {
    mockRpc.mockResolvedValue({ error: null });
    const app = express();
    app.use(express.json());
    app.use('/api/events', eventsRouter);

    const res = await request(app)
      .post('/api/events/session-heartbeat')
      .send({ minutes: 5 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, minutes: 5 });
    expect(mockRpc).toHaveBeenCalledWith('increment_user_active_minutes', {
      p_user_id: '00000000-0000-0000-0000-000000000001',
      p_delta_minutes: 5,
    });
  });
});
