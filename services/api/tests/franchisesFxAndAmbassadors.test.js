const express = require('express');
const request = require('supertest');

process.env.RESEND_API_KEY = 're_test_key_pr3';

const mockRpc = jest.fn();
const mockFrom = jest.fn();
const mockResendSend = jest.fn(async () => ({ data: { id: 'mail-pr3-1' } }));

jest.mock('resend', () => ({
  Resend: jest.fn(() => ({
    emails: { send: mockResendSend },
  })),
}));

jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = {
    id: req.headers['x-test-user-id'] || '11111111-1111-4111-8111-111111111111',
    email: 'superadmin@elvia.lat',
  };
  req.staffRole = req.headers['x-test-role'] || 'super_admin';
  next();
});

jest.mock('../src/middleware/requireAdmin', () => () => (_req, _res, next) => next());

jest.mock('../src/middleware/requireStaffPermission', () => {
  const { hasStaffPermission } = require('../src/modules/identity/staffPermissions');
  return (permission) => (req, res, next) => {
    const actual = req.headers['x-test-role'] || 'super_admin';
    const perms = Array.isArray(permission) ? permission : [permission];
    if (!perms.some((p) => hasStaffPermission(actual, p))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    req.staffRole = actual;
    next();
  };
});

jest.mock('../src/middleware/requireTenantContext', () => (_req, _res, next) => next());
const mockMfa = (_req, _res, next) => next();
mockMfa.requireSuperAdminMFA = (_req, _res, next) => next();
jest.mock('../src/middleware/requireMFA', () => mockMfa);

jest.mock('../src/modules/admin/audit.service', () => ({
  recordAuditEvent: jest.fn(async () => {}),
  hashIdentifier: (v) => `hash_${v}`,
}));

jest.mock('../src/platform/email/client', () => ({
  resend: { emails: { send: (...args) => mockResendSend(...args) } },
  FROM_EMAIL: 'noreply@elvia.lat',
  escapeHtml: (s) => String(s ?? ''),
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

const {
  resolveCountryMeta,
  getFxRates,
  convertAmount,
  toUsd,
  _resetFxCacheForTests,
} = require('../src/platform/fx/rates.service');
const adminCodesRouter = require('../src/modules/admin/admin.codes');
const { computeReferralRewardTier } = adminCodesRouter;
const emailRouter = require('../src/routes/email');

function buildChain(result) {
  const resolved = Promise.resolve(result);
  const q = {
    then: (res, rej) => resolved.then(res, rej),
  };
  for (const m of ['select', 'eq', 'neq', 'in', 'or', 'order', 'range', 'limit', 'maybeSingle', 'single', 'insert', 'update']) {
    q[m] = jest.fn(() => q);
  }
  return q;
}

const app = express();
app.use(express.json());
app.use('/api/admin', adminCodesRouter);
app.use('/api/email', emailRouter);

describe('Franquicias LATAM/USA FX service & Embajadores/Referidos 2.0 (PR #71)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    _resetFxCacheForTests();
  });

  test('resolveCountryMeta resuelve países LATAM/USA con código o nombre acentuado', () => {
    expect(resolveCountryMeta('MX')).toMatchObject({ code: 'MX', currency: 'MXN' });
    expect(resolveCountryMeta('México')).toMatchObject({ code: 'MX', currency: 'MXN' });
    expect(resolveCountryMeta('Colombia')).toMatchObject({ code: 'CO', currency: 'COP' });
    expect(resolveCountryMeta('Estados Unidos')).toMatchObject({ code: 'US', currency: 'USD' });
    expect(resolveCountryMeta('Brasil')).toMatchObject({ code: 'BR', currency: 'BRL' });
  });

  test('getFxRates usa caché de 24h al obtener respuesta válida de open.er-api.com y cae a fallback ante fallo', async () => {
    const okFetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        result: 'success',
        time_last_update_utc: 'Sun, 06 Dec 2026 00:00:01 +0000',
        rates: { USD: 1, MXN: 20.5, COP: 4400 },
      }),
    }));

    const first = await getFxRates({ fetchImpl: okFetch });
    expect(first.source).toBe('open.er-api.com');
    expect(first.rates.MXN).toBe(20.5);

    const second = await getFxRates({ fetchImpl: okFetch });
    expect(second.rates.MXN).toBe(20.5);
    expect(okFetch).toHaveBeenCalledTimes(1);

    _resetFxCacheForTests();
    const failingFetch = jest.fn(async () => {
      throw new Error('network down');
    });
    const fb = await getFxRates({ fetchImpl: failingFetch });
    expect(fb.source).toBe('fallback');
    expect(fb.rates.USD).toBe(1);
    expect(convertAmount(1000, 'USD', 'MXN', { USD: 1, MXN: 20 })).toBe(20000);
    expect(toUsd(400000, 'MXN', { USD: 1, MXN: 20 })).toBe(20000);
  });

  test('computeReferralRewardTier aplica las reglas 1-20 (5%/4), 21-50 (10%/8) y 51+ (15%/10)', () => {
    expect(computeReferralRewardTier(10)).toEqual({ tier: '1-20', commissionPct: 5, bonusSeats: 4 });
    expect(computeReferralRewardTier(20)).toEqual({ tier: '1-20', commissionPct: 5, bonusSeats: 4 });
    expect(computeReferralRewardTier(35)).toEqual({ tier: '21-50', commissionPct: 10, bonusSeats: 8 });
    expect(computeReferralRewardTier(51)).toEqual({ tier: '51+', commissionPct: 15, bonusSeats: 10 });
  });

  test('GET /api/admin/companies/:id/referral-candidates devuelve usuarios activos ordenados con HR primero', async () => {
    const companyId = '22222222-2222-4222-8222-222222222222';
    mockFrom.mockImplementation((table) => {
      if (table === 'profiles') {
        return buildChain({
          data: [
            { id: 'u-p', nombre1: 'Carlos', apellido1: 'Díaz', email: 'carlos@acme.com', role: 'participant', suspended: false },
            { id: 'u-hr', nombre1: 'Sofía', apellido1: 'Mendoza', email: 'sofia@acme.com', role: 'company_admin', suspended: false },
          ],
          error: null,
        });
      }
      return buildChain({ data: [], error: null });
    });

    const res = await request(app).get(`/api/admin/companies/${companyId}/referral-candidates`);
    expect(res.status).toBe(200);
    expect(res.body.users).toHaveLength(2);
    expect(res.body.users[0]).toMatchObject({
      id: 'u-hr',
      full_name: 'Sofía Mendoza',
      email: 'sofia@acme.com',
      role: 'company_admin',
    });
  });

  test('POST /api/admin/referrals crea Embajador externo sin referrer_company_id y con comisión %', async () => {
    let insertedPayload = null;
    mockFrom.mockImplementation((table) => {
      if (table === 'company_referrals') {
        return {
          insert: jest.fn((payload) => {
            insertedPayload = payload;
            return {
              select: jest.fn(() => ({
                single: jest.fn(async () => ({
                  data: { id: '33333333-3333-4333-8333-333333333333', ...payload },
                  error: null,
                })),
              })),
            };
          }),
        };
      }
      return buildChain({ data: null, error: null });
    });

    const res = await request(app)
      .post('/api/admin/referrals')
      .send({
        referrer_type: 'ambassador',
        referrer_contact_name: 'Lucía Aliada',
        referrer_contact_email: 'lucia@partner.lat',
        referrer_phone: '+52 55 1111 2222',
        reward_preference: 'commission_pct',
        referred_seats_estimate: 35,
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(insertedPayload.referrer_company_id).toBeNull();
    expect(insertedPayload.referrer_type).toBe('ambassador');
    expect(insertedPayload.reward_preference).toBe('commission_pct');
    expect(insertedPayload.commission_pct).toBe(10);
    expect(insertedPayload.bonus_seats).toBe(0);
    expect(insertedPayload.code).toMatch(/^AMB-LUCIAALI-[A-F0-9]{4}$/);
  });

  test('POST /api/admin/referrals/:id/approve acredita Embajador por comisión y envía correo adecuado', async () => {
    const refId = '44444444-4444-4444-8444-444444444444';
    const targetCompanyId = '55555555-5555-4555-8555-555555555555';
    mockRpc.mockResolvedValue({
      data: {
        id: refId,
        code: 'AMB-LUCIA-ABCD',
        referrer_type: 'ambassador',
        referrer_company_id: null,
        referrer_contact_name: 'Lucía Aliada',
        referrer_contact_email: 'lucia@partner.lat',
        reward_preference: 'commission_pct',
        commission_pct: 15,
        bonus_seats: 0,
        referred_company_id: targetCompanyId,
        status: 'rewarded',
      },
      error: null,
    });
    mockFrom.mockImplementation((table) => {
      if (table === 'companies') {
        return buildChain({
          data: [{ id: targetCompanyId, name: 'Nova Corp', default_locale: 'es' }],
          error: null,
        });
      }
      return buildChain({ data: [], error: null });
    });

    const res = await request(app).post(`/api/admin/referrals/${refId}/approve`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.emailSent).toBe(true);
    expect(mockResendSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'lucia@partner.lat',
        subject: expect.stringContaining('15%'),
      })
    );
  });

  test('POST /api/email/contacto-comercial atribuye referral_code en marketing_b2b_leads, RPC y email', async () => {
    let leadInserted = null;
    mockRpc.mockResolvedValue({ data: 'ref-row-1', error: null });
    mockFrom.mockImplementation((table) => {
      if (table === 'marketing_b2b_leads') {
        return {
          insert: jest.fn(async (payload) => {
            leadInserted = payload;
            return { data: payload, error: null };
          }),
        };
      }
      return buildChain({ data: [], error: null });
    });

    const res = await request(app)
      .post('/api/email/contacto-comercial')
      .send({
        nombre: 'Roberto RH',
        empresa: 'Grupo Delta',
        email: 'roberto@delta.com',
        telefono: '+52 55 8888 9999',
        mensaje: 'Interesado en 40 lugares',
        referral_code: 'amb-lucia-99ff',
      });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.referralAttributed).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('increment_referral_lead_count', { p_code: 'AMB-LUCIA-99FF' });
    expect(leadInserted).toMatchObject({
      company_name: 'Grupo Delta',
      contact_name: 'Roberto RH',
      source: 'referral',
      referral_code: 'AMB-LUCIA-99FF',
    });
    expect(mockResendSend).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('[Ref: AMB-LUCIA-99FF]'),
        html: expect.stringContaining('AMB-LUCIA-99FF'),
      })
    );
  });
});
