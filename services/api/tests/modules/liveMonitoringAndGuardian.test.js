const express = require('express');
const request = require('supertest');

const {
  scrubPii,
  sendTelegramAlert,
  resetTelegramCooldowns,
} = require('../../src/platform/alerts/telegram.service');
const {
  isProviderCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
  getProviderCircuitStates,
  resetProviderCircuits,
  runGuardianL1Cycle,
} = require('../../src/modules/monitoring/guardian.service');
const {
  recordErrorEvent,
  diagnoseErrorWithAi,
  AI_TRIAGE_MONTHLY_CAP_USD,
} = require('../../src/modules/monitoring/errorEvents.service');

jest.mock('../../src/platform/ai/complete', () => ({
  complete: jest.fn().mockResolvedValue({
    text: '1. Causa probable: timeout de red.\n2. Impacto: búsqueda temporalmente degradada.\n3. Paso: verificar cuota del proveedor.',
  }),
}));

beforeEach(() => {
  resetTelegramCooldowns();
  resetProviderCircuits();
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;
});

describe('Telegram Alert Service ($0 + anti-PII + cooldown)', () => {
  test('redacta emails, JWTs y secuencias largas de dígitos', () => {
    const fakeToken = ['eyJ' + 'hdr12345678', 'eyJ' + 'pay12345678', 'sig12345678'].join('.');
    const dirty = `Error para ana.perez@telefonica.com token ${fakeToken} tel +52 55 1234 5678`;
    const clean = scrubPii(dirty);
    expect(clean).not.toContain('ana.perez@telefonica.com');
    expect(clean).not.toContain(fakeToken);
    expect(clean).not.toContain('1234 5678');
    expect(clean).toContain('[REDACTED_EMAIL]');
    expect(clean).toContain('[REDACTED_TOKEN]');
    expect(clean).toContain('[REDACTED_NUMBER]');
  });

  test('omite envío cuando no hay variables configuradas', async () => {
    const res = await sendTelegramAlert({ title: 'Test', lines: ['Hola'] });
    expect(res).toEqual({ ok: false, skipped: true, reason: 'not_configured' });
  });

  test('aplica cooldown de 15 min por dedupKey y permite force=true', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123:abc';
    process.env.TELEGRAM_CHAT_ID = '99999';
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });

    const r1 = await sendTelegramAlert({
      title: 'Fallo API',
      lines: ['usuario test@empresa.com'],
      dedupKey: 'k1',
      fetchImpl: fetchMock,
    });
    const r2 = await sendTelegramAlert({
      title: 'Fallo API',
      lines: ['repetido'],
      dedupKey: 'k1',
      fetchImpl: fetchMock,
    });
    const r3 = await sendTelegramAlert({
      title: 'Prueba manual',
      lines: ['ok'],
      dedupKey: 'k1',
      force: true,
      fetchImpl: fetchMock,
    });

    expect(r1.ok).toBe(true);
    expect(r2).toEqual({ ok: false, skipped: true, reason: 'cooldown' });
    expect(r3.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.text).not.toContain('test@empresa.com');
    expect(body.text).toContain('[REDACTED_EMAIL]');
  });
});

describe('Guardián L1 — Circuit Breaker y ciclo determinístico', () => {
  test('abre circuito tras 3 fallos consecutivos y se cierra al registrar éxito', () => {
    expect(isProviderCircuitOpen('google_jobs')).toBe(false);
    expect(recordProviderFailure('google_jobs', 'HTTP 429').tripped).toBe(false);
    expect(recordProviderFailure('google_jobs', 'HTTP 502').tripped).toBe(false);
    expect(isProviderCircuitOpen('google_jobs')).toBe(false);

    const f3 = recordProviderFailure('google_jobs', 'AbortError');
    expect(f3.tripped).toBe(true);
    expect(isProviderCircuitOpen('google_jobs')).toBe(true);

    const states = getProviderCircuitStates();
    expect(states.find((s) => s.provider === 'google_jobs').state).toBe('open');

    recordProviderSuccess('google_jobs');
    expect(isProviderCircuitOpen('google_jobs')).toBe(false);
  });

  test('runGuardianL1Cycle detecta DB ok, web ok y recupera campañas atascadas', async () => {
    const updatedIds = [];
    const db = {
      from: jest.fn((table) => {
        if (table === 'companies') {
          return { select: () => ({ limit: () => Promise.resolve({ data: [{ id: 'c1' }], error: null }) }) };
        }
        if (table === 'marketing_campaigns') {
          return {
            select: () => ({
              eq: () => ({
                lt: () => ({
                  range: () => Promise.resolve({ data: [{ id: 'camp-1' }], error: null }),
                }),
              }),
            }),
            update: () => ({
              in: (_k, ids) => {
                updatedIds.push(...ids);
                return { eq: () => Promise.resolve({ error: null }) };
              },
            }),
          };
        }
        if (table === 'company_allowlist') {
          return {
            select: () => ({
              eq: () => ({
                gte: () => ({
                  range: () => Promise.resolve({ data: [{ id: 'a1', email: 'demo@telefonica-mx.elvia.demo' }], error: null }),
                }),
              }),
            }),
          };
        }
        if (table === 'guardian_runs') {
          return { insert: () => Promise.resolve({ error: null }) };
        }
        return { select: () => Promise.resolve({ data: [], error: null }) };
      }),
    };

    const res = await runGuardianL1Cycle(db, {
      triggerType: 'manual',
      fetchImpl: jest.fn().mockResolvedValue({ ok: true, status: 200 }),
    });

    expect(res.ok).toBe(true);
    expect(res.status).toBe('mitigated');
    expect(updatedIds).toEqual(['camp-1']);
    expect(res.checks.failedInvites24h.count).toBe(0); // ignora .elvia.demo
    expect(res.actions_taken[0]).toContain('1 campaña');
  });
});

describe('Error Events — Deduplicación y tope $1.00 USD/mes IA', () => {
  test('incrementa occurrences cuando ya existe un incidente open con el mismo fingerprint', async () => {
    const updateMock = jest.fn(() => ({
      eq: () => ({
        select: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'err-1', occurrences: 2 }, error: null }) }),
      }),
    }));
    const db = {
      from: jest.fn(() => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: { id: 'err-1', occurrences: 1 }, error: null }),
            }),
          }),
        }),
        update: updateMock,
      })),
    };

    const out = await recordErrorEvent(db, {
      source: 'client',
      route: '/perfil?tab=plan',
      message: 'TypeError split failure',
      notifyTelegram: false,
    });
    expect(out.row.occurrences).toBe(2);
    expect(out.isNewOpen).toBe(false);
    expect(updateMock).toHaveBeenCalledTimes(1);
  });

  test('bloquea diagnóstico IA cuando se alcanza el tope mensual de $1.00 USD', async () => {
    const db = {
      from: jest.fn((table) => {
        if (table === 'platform_error_events') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () => Promise.resolve({
                  data: { id: 'err-1', source: 'server', severity: 'critical', route: '/api/jobs', message: 'boom' },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              gte: () => ({
                range: () => Promise.resolve({ data: [{ cost_usd: AI_TRIAGE_MONTHLY_CAP_USD }], error: null }),
              }),
            }),
          }),
        };
      }),
    };

    await expect(diagnoseErrorWithAi(db, 'err-1')).rejects.toMatchObject({ status: 429 });
  });
});

describe('Admin Monitoring Router — RBAC y ranking de puntos calientes', () => {
  function buildApp(staffRole) {
    jest.resetModules();
    const mockDb = {
      from: jest.fn((table) => {
        if (table === 'companies') {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  range: () => Promise.resolve({ data: [{ id: 'c-tel', name: 'Telefónica México', slug: 'telefonica-mx' }], error: null }),
                }),
              }),
            }),
          };
        }
        if (table === 'profiles') {
          return {
            select: () => ({
              order: () => ({
                range: () => Promise.resolve({
                  data: [
                    {
                      id: 'u-1',
                      nombre1: 'Laura',
                      apellido1: 'Demo',
                      email_principal: 'laura.demo@telefonica-mx.elvia.demo',
                      role: 'user',
                      company_id: 'c-tel',
                      active_minutes_total: 45,
                      last_active_at: new Date().toISOString(),
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'user_events') {
          const now = new Date().toISOString();
          return {
            select: () => ({
              gte: () => ({
                order: () => ({
                  range: () => Promise.resolve({
                    data: [
                      { user_id: 'u-1', event: 'page_view', feature: 'guia_salarial', page: '/guia-salarial', created_at: now },
                      { user_id: 'u-1', event: 'page_view', feature: 'guia_salarial', page: '/guia-salarial', created_at: now },
                      { user_id: 'u-1', event: 'page_view', feature: 'jobs', page: '/jobs', created_at: now },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'platform_error_events' || table === 'guardian_runs') {
          return {
            select: () => ({
              order: () => ({
                range: () => Promise.resolve({ data: [], error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              gte: () => ({
                range: () => Promise.resolve({ data: [], error: null }),
              }),
            }),
          }),
        };
      }),
    };

    jest.doMock('../../src/lib/supabase', () => ({ supabaseAdmin: mockDb }));
    jest.doMock('../../src/modules/identity/identity.service', () => ({
      resolveStaffContext: async () => ({ role: staffRole, permissions: [] }),
    }));
    jest.doMock('../../src/modules/admin/audit.service', () => ({
      recordAuditEvent: async () => {},
    }));
    const router = require('../../src/modules/admin/admin.monitoring');
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.staffRole = staffRole;
      req.user = { id: 'admin-1' };
      next();
    });
    app.use('/api/admin/monitoring', router);
    return app;
  }

  test('support accede a GET /summary y ve hotspots ordenados con email enmascarado', async () => {
    const app = buildApp('support');
    const res = await request(app).get('/api/admin/monitoring/summary?days=7');
    expect(res.status).toBe(200);
    expect(res.body.kpis.totalViews).toBe(3);
    expect(res.body.hotspots[0]).toMatchObject({ feature: 'guia_salarial', views: 2, pct: 67 });
    expect(res.body.recentActivity[0].email).toContain('***');
  });

  test('marketing recibe 403 en GET /summary', async () => {
    const app = buildApp('marketing');
    const res = await request(app).get('/api/admin/monitoring/summary?days=7');
    expect(res.status).toBe(403);
  });
});

describe('Events routes — validación de /page-view y /client-error', () => {
  test('rechaza rutas inválidas y acepta errores cliente sanitizados', async () => {
    jest.resetModules();
    const insertMock = jest.fn(() => Promise.resolve({ error: null }));
    jest.doMock('../../src/middleware/auth', () => (req, _res, next) => {
      req.user = { id: 'u-1' };
      next();
    });
    jest.doMock('../../src/lib/supabase', () => ({
      supabaseAdmin: {
        from: jest.fn(() => ({
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { company_id: 'c-1', role: 'user' }, error: null }) }) }),
          insert: insertMock,
        })),
      },
    }));
    const eventsRouter = require('../../src/routes/events');
    const app = express();
    app.use(express.json());
    app.use('/api/events', eventsRouter);

    const bad = await request(app).post('/api/events/page-view').send({ page: 'https://evil.com' });
    expect(bad.status).toBe(400);

    const good = await request(app).post('/api/events/page-view').send({ page: '/guia-salarial' });
    expect(good.status).toBe(201);
    expect(good.body.feature).toBe('guia_salarial');

    const badErr = await request(app).post('/api/events/client-error').send({});
    expect(badErr.status).toBe(400);

    const okErr = await request(app).post('/api/events/client-error').send({
      route: '/perfil',
      message: 'Uncaught crash for a@b.com',
      errorCode: 'TYPE_ERROR',
    });
    expect(okErr.status).toBe(202);
  });
});
