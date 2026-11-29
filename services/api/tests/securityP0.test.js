// Tests de regresión para hardening de seguridad P0:
//   - Anti-alucinación de teléfonos en PII sanitizer (platform/ai/shared/pii.js)
//   - requireSuperAdminMFA fail-closed (middleware/requireMFA.js)
//   - Email anti-phishing / anti-enumeración / auth en /invitacion (routes/email.js)
//   - GDPR delete compatible con supabase-js v2 (modules/admin/admin.users.js)
//   - Cron timingSafeEqual + purge-expired-cvs (modules/admin/admin.cron.js)
//   - CORS restrictivo sin wildcard *.netlify.app (app.js)

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');

const { sanitizarContactoAlucinado } = require('../src/platform/ai/shared/pii');
const requireMFA = require('../src/middleware/requireMFA');

function makeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

describe('P0-1: sanitizarContactoAlucinado — PII de teléfonos, emails y URLs', () => {
  test('elimina teléfonos alucinados pero conserva teléfonos verificados y rangos de años', () => {
    const cvOriginal = 'Ana Gómez | ana@ejemplo.com | +57 300 123 4567 | Experiencia 2020 - 2024';
    const cvOptimizado =
      'Ana Gómez | ana@ejemplo.com | fake@evil.com | +57 300 123 4567 | +52 55 9999 8888 | linkedin.com/in/inventado | 2020 - 2024 | 2019-2023';

    const { cv, hallucinated } = sanitizarContactoAlucinado(cvOptimizado, cvOriginal, {
      email: 'ana@ejemplo.com',
      indicativo1: '+57',
      telefono1: '3001234567',
    });

    expect(cv).toContain('ana@ejemplo.com');
    expect(cv).toContain('+57 300 123 4567');
    expect(cv).toContain('2020 - 2024');
    expect(cv).toContain('2019-2023');
    expect(cv).not.toContain('fake@evil.com');
    expect(cv).not.toContain('+52 55 9999 8888');
    expect(cv).not.toContain('linkedin.com/in/inventado');
    expect(hallucinated).toEqual(
      expect.arrayContaining([
        'email:fake@evil.com',
        'url:linkedin.com/in/inventado',
        'phone:+52 55 9999 8888',
      ])
    );
  });

  test('acepta teléfono verificado sin indicativo cuando el output incluye el indicativo', () => {
    const cvOriginal = 'Carlos Pérez | carlos@ejemplo.com';
    const cvOptimizado = 'Carlos Pérez | carlos@ejemplo.com | +57 310 555 1234';
    const { cv, hallucinated } = sanitizarContactoAlucinado(cvOptimizado, cvOriginal, {
      email: 'carlos@ejemplo.com',
      telefono1: '3105551234',
    });

    expect(cv).toContain('+57 310 555 1234');
    expect(hallucinated).toHaveLength(0);
  });

  test('NO elimina montos financieros LATAM con separador de miles ni rangos de años con paréntesis', () => {
    const cvOriginal = 'Directora Comercial | ana@ejemplo.com | Experiencia en reducción de costos';
    const cvOptimizado =
      'Directora Comercial | ana@ejemplo.com | Presupuesto USD 2.500.000 anual. Reduje costos 1.200.000 y ahorré $3.400.000 MXN | Gerente (2018 - 2020 (2 años))';
    const { cv, hallucinated } = sanitizarContactoAlucinado(cvOptimizado, cvOriginal, {
      email: 'ana@ejemplo.com',
    });

    expect(cv).toContain('USD 2.500.000');
    expect(cv).toContain('1.200.000');
    expect(cv).toContain('$3.400.000 MXN');
    expect(cv).toContain('2018 - 2020 (2 años)');
    expect(hallucinated).toHaveLength(0);
  });
});

describe('P0-2: requireSuperAdminMFA — opt-in por env y fail-closed', () => {
  const prevEnv = process.env.REQUIRE_SUPER_ADMIN_MFA;

  afterEach(() => {
    if (prevEnv === undefined) delete process.env.REQUIRE_SUPER_ADMIN_MFA;
    else process.env.REQUIRE_SUPER_ADMIN_MFA = prevEnv;
  });

  function makeRes() {
    const res = {};
    res.status = jest.fn(() => res);
    res.json = jest.fn(() => res);
    return res;
  }

  test('deja pasar si REQUIRE_SUPER_ADMIN_MFA no está activo', () => {
    delete process.env.REQUIRE_SUPER_ADMIN_MFA;
    const next = jest.fn();
    requireMFA.requireSuperAdminMFA({ token: makeJwt({ aal: 'aal1' }) }, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  test('bloquea aal1 con 403 MFA_REQUIRED cuando REQUIRE_SUPER_ADMIN_MFA=true', () => {
    process.env.REQUIRE_SUPER_ADMIN_MFA = 'true';
    const res = makeRes();
    const next = jest.fn();
    requireMFA.requireSuperAdminMFA({ token: makeJwt({ aal: 'aal1' }) }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'MFA_REQUIRED' }));
  });

  test('fail-closed con 403 si el JWT es inválido cuando REQUIRE_SUPER_ADMIN_MFA=true', () => {
    process.env.REQUIRE_SUPER_ADMIN_MFA = 'true';
    const res = makeRes();
    const next = jest.fn();
    requireMFA.requireSuperAdminMFA({ token: 'not-a-jwt' }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'MFA_VERIFICATION_FAILED' }));
  });

  test('permite aal2 cuando REQUIRE_SUPER_ADMIN_MFA=true', () => {
    process.env.REQUIRE_SUPER_ADMIN_MFA = 'true';
    const next = jest.fn();
    requireMFA.requireSuperAdminMFA({ token: makeJwt({ aal: 'aal2' }) }, makeRes(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe('P0-3: routes/email.js — origen estricto, anti-enumeración y auth en /invitacion', () => {
  let emailApp;
  let mockGenerateLink;
  let mockResendSend;
  let mockRoleResult;

  beforeEach(() => {
    jest.resetModules();
    process.env.RESEND_API_KEY = 're_test_dummy';
    mockGenerateLink = jest.fn();
    mockResendSend = jest.fn().mockResolvedValue({ data: { id: 'msg_1' }, error: null });
    mockRoleResult = { role: 'company_admin', companyId: 'comp-1', profile: {}, mfaRequired: false };

    jest.doMock('resend', () => ({
      Resend: jest.fn(() => ({ emails: { send: mockResendSend } })),
    }));
    jest.doMock('../src/lib/supabase', () => ({
      supabaseAdmin: {
        auth: { admin: { generateLink: mockGenerateLink } },
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { name: 'Empresa Real Tenant' } }),
            }),
          }),
        }),
      },
    }));
    jest.doMock('../src/middleware/auth', () => (req, res, next) => {
      if (req.headers['x-test-unauth']) return res.status(401).json({ error: 'No autenticado' });
      req.user = { id: 'user-1', email: 'admin@empresa.com' };
      req.supabase = {};
      req.token = makeJwt({ aal: 'aal2' });
      next();
    });
    jest.doMock('../src/modules/identity/identity.service', () => ({
      resolveAdminContext: jest.fn(async () => mockRoleResult),
    }));
    jest.doMock('../src/middleware/requireTenantContext', () => (req, _res, next) => next());

    const emailRouter = require('../src/routes/email');
    emailApp = express();
    emailApp.use(express.json());
    emailApp.use('/api/email', emailRouter);
  });

  test('POST /api/email/recuperacion rechaza bypass de dominio tipo https://elvia.lat.evil.com', async () => {
    const res = await request(emailApp)
      .post('/api/email/recuperacion')
      .send({ email: 'victim@empresa.com', resetUrl: 'https://elvia.lat.evil.com/reset-password' });

    expect(res.status).toBe(400);
    expect(mockGenerateLink).not.toHaveBeenCalled();
  });

  test('POST /api/email/recuperacion devuelve 200 genérico si el usuario no existe (anti-enumeración)', async () => {
    mockGenerateLink.mockResolvedValue({
      data: null,
      error: { message: 'User not found', status: 422 },
    });

    const res = await request(emailApp)
      .post('/api/email/recuperacion')
      .send({ email: 'noexiste@empresa.com', resetUrl: 'https://www.elvia.lat/reset-password' });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  test('POST /api/email/invitacion bloquea a usuarios sin rol company_admin (403)', async () => {
    mockRoleResult = { role: null, companyId: null, profile: null, mfaRequired: false };

    const res = await request(emailApp)
      .post('/api/email/invitacion')
      .send({
        email: 'target@externo.com',
        companyName: 'Empresa',
        inviteUrl: 'https://www.elvia.lat/activar?token=abc',
      });

    expect(res.status).toBe(403);
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  test('POST /api/email/invitacion rechaza inviteUrl fuera de whitelist aunque sea company_admin', async () => {
    const res = await request(emailApp)
      .post('/api/email/invitacion')
      .send({
        email: 'target@empresa.com',
        companyName: 'Empresa',
        inviteUrl: 'https://phishing.example.com/steal',
      });

    expect(res.status).toBe(400);
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  test('POST /api/email/invitacion ignora companyName falsificado y usa el nombre real del tenant', async () => {
    const res = await request(emailApp)
      .post('/api/email/invitacion')
      .send({
        email: 'candidato@empresa.com',
        companyName: 'Banco Falso Phishing',
        inviteUrl: 'https://www.elvia.lat/activar?token=ok123',
      });

    expect(res.status).toBe(200);
    expect(mockResendSend).toHaveBeenCalledTimes(1);
    const sent = mockResendSend.mock.calls[0][0];
    expect(sent.subject).toContain('Empresa Real Tenant');
    expect(sent.subject).not.toContain('Banco Falso Phishing');
    expect(sent.html).toContain('Empresa Real Tenant');
    expect(sent.html).not.toContain('Banco Falso Phishing');
  });
});

describe('P0-4: admin.users.js — GDPR delete con formato supabase-js v2', () => {
  test('extrae userData.user.email correctamente y registra SHA-256 en deletion_audit_log', async () => {
    jest.resetModules();
    const insertedAudits = [];
    const mockDeleteUser = jest.fn().mockResolvedValue({ error: null });

    jest.doMock('../src/middleware/auth', () => (req, _res, next) => {
      req.user = { id: 'admin-1', email: 'superadmin@elvia.lat' };
      req.supabase = {
        from: () => ({
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { email_principal: 'superadmin@elvia.lat' } }),
            }),
          }),
        }),
      };
      next();
    });
    jest.doMock('../src/middleware/requireAdmin', () => () => (_req, _res, next) => next());
    jest.doMock('../src/modules/identity/identity.otp', () => ({
      createOTP: jest.fn(() => '123456'),
      validateOTP: jest.fn(() => ({ valid: true })),
    }));
    jest.doMock('../src/services/resendService', () => ({
      sendOTPEmail: jest.fn(),
    }));
    jest.doMock('../src/lib/supabase', () => ({
      supabaseAdmin: {
        auth: {
          admin: {
            getUserById: jest.fn().mockResolvedValue({
              data: { user: { id: 'target-1', email: 'candidato@telefonica.com' } },
              error: null,
            }),
            deleteUser: mockDeleteUser,
          },
        },
        from: (table) => ({
          insert: async (row) => {
            insertedAudits.push({ table, row });
            return { error: null };
          },
        }),
      },
    }));

    const adminUsersRouter = require('../src/modules/admin/admin.users');
    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminUsersRouter);

    const res = await request(app)
      .delete('/api/admin/users/target-1')
      .send({ otp: '123456' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, deleted: 'target-1', audited: true });
    expect(mockDeleteUser).toHaveBeenCalledWith('target-1');
    expect(insertedAudits).toHaveLength(1);
    const expectedHash = crypto.createHash('sha256').update('candidato@telefonica.com').digest('hex');
    expect(insertedAudits[0].row.deleted_user_email_hash).toBe(expectedHash);
    expect(insertedAudits[0].row.deleted_user_email_domain).toBe('telefonica.com');
  });
});

describe('P0-5: admin.cron.js — timingSafeEqual y endpoint purge-expired-cvs', () => {
  const prevSecret = process.env.CRON_SECRET;

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevSecret;
  });

  function buildCronApp(rpcMock) {
    jest.resetModules();
    jest.doMock('../src/lib/supabase', () => ({
      supabaseAdmin: { rpc: rpcMock },
    }));
    jest.doMock('../src/services/resendService', () => ({
      sendOnboarding1Email: jest.fn(),
      sendOnboarding3Email: jest.fn(),
      sendRecap7Email: jest.fn(),
    }));
    const cronRouter = require('../src/modules/admin/admin.cron');
    const app = express();
    app.use(express.json());
    app.use('/api/admin', cronRouter);
    return app;
  }

  test('devuelve 503 si CRON_SECRET no está configurado', async () => {
    delete process.env.CRON_SECRET;
    const app = buildCronApp(jest.fn());
    const res = await request(app).post('/api/admin/cron/purge-expired-cvs');
    expect(res.status).toBe(503);
  });

  test('devuelve 401 con secret incorrecto y 200 con Bearer CRON_SECRET válido', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token-32bytes';
    const rpcMock = jest.fn().mockResolvedValue({ data: 14, error: null });
    const app = buildCronApp(rpcMock);

    const bad = await request(app)
      .post('/api/admin/cron/purge-expired-cvs')
      .set('Authorization', 'Bearer wrong-token');
    expect(bad.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();

    const ok = await request(app)
      .post('/api/admin/cron/purge-expired-cvs')
      .set('Authorization', 'Bearer super-secret-cron-token-32bytes');
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual(expect.objectContaining({ ok: true, purged_count: 14 }));
    expect(rpcMock).toHaveBeenCalledWith('purge_expired_cv_results');
  });
});

describe('P0-6: app.js CORS — bloquea sitios ajenos en *.netlify.app', () => {
  let app;

  beforeAll(() => {
    jest.resetModules();
    app = require('../src/app');
  });

  test('permite https://elvia.lat y deploy previews de elvialat.netlify.app', async () => {
    const r1 = await request(app).get('/').set('Origin', 'https://elvia.lat');
    expect(r1.status).toBe(200);
    expect(r1.headers['access-control-allow-origin']).toBe('https://elvia.lat');

    const r2 = await request(app)
      .get('/')
      .set('Origin', 'https://deploy-preview-42--elvialat.netlify.app');
    expect(r2.status).toBe(200);
    expect(r2.headers['access-control-allow-origin']).toBe('https://deploy-preview-42--elvialat.netlify.app');
  });

  test('bloquea un sitio malicioso en *.netlify.app sin devolver Access-Control-Allow-Origin', async () => {
    const res = await request(app)
      .get('/')
      .set('Origin', 'https://evil-attacker.netlify.app');

    expect(res.status).toBe(500);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.body.error).toBe('Error interno del servidor');
  });
});
