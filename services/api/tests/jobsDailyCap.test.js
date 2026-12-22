jest.mock('../src/modules/jobs/jobs.repository');
jest.mock('../src/platform/ai', () => ({
  limpiarDescripcionVacante: jest.fn(async (t) => t),
  filtrarVacantesIndices: jest.fn(async () => new Set()),
  analizarCompatibilidadVacante: jest.fn(),
  isProviderReady: jest.fn(() => false),
  TASKS: { JOBS_CLEAN: 'JOBS_CLEAN', JOBS_FILTER: 'JOBS_FILTER' },
}));

const ENV_KEYS = [
  'JOOBLE_API_KEY',
  'SERPAPI_KEY',
  'ADZUNA_APP_ID',
  'ADZUNA_APP_KEY',
  'JSEARCH_API_KEY',
  'ANTHROPIC_API_KEY',
  'DEEPSEEK_API_KEY',
];

describe('jobs.service — cuota diaria silenciosa de búsquedas nuevas (15/día)', () => {
  const originalFetch = global.fetch;
  const savedEnv = {};
  let providers;
  let svc;

  beforeAll(() => {
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  });

  beforeEach(() => {
    process.env.JOOBLE_API_KEY = 'test-jooble-key';
    delete process.env.SERPAPI_KEY;
    delete process.env.ADZUNA_APP_ID;
    delete process.env.ADZUNA_APP_KEY;
    delete process.env.JSEARCH_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.DEEPSEEK_API_KEY;

    jest.resetModules();
    providers = require('../src/modules/jobs/jobs.providers');
    svc = require('../src/modules/jobs/jobs.service');
    providers.clearProviderCache();
    providers.clearRemoteCache();
    svc.clearSimilarCache();
    svc.clearDailySearchCap();

    global.fetch = jest.fn(async (_url, opts) => {
      let bodyTitle = 'Gerente';
      try {
        const parsed = JSON.parse(opts?.body || '{}');
        if (parsed.keywords) bodyTitle = parsed.keywords;
      } catch {
        // noop
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          jobs: [
            {
              id: `job-${bodyTitle}`,
              title: `${bodyTitle} Senior`,
              company: 'Acme MX',
              location: 'CDMX, México',
              link: `https://example.com/${encodeURIComponent(bodyTitle)}`,
              snippet: 'Vacante de prueba',
            },
          ],
        }),
      };
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  afterAll(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  test('permite 15 búsquedas nuevas, mantiene ilimitadas las cacheadas, bloquea la #16 con 429 y aísla por usuario', async () => {
    // 1. 15 distinct fresh searches for user-a succeed
    for (let i = 1; i <= 15; i++) {
      const res = await svc.findSimilar({
        keywords: `Rol Unico ${i}`,
        location: 'CDMX, México',
        userId: 'user-a',
      });
      expect(res.fromCache).toBeFalsy();
      expect(res.vacantes.length).toBeGreaterThanOrEqual(1);
    }

    // 2. Repeating an already cached search for user-a STILL succeeds with fromCache: true
    const cachedRes = await svc.findSimilar({
      keywords: 'Rol Unico 1',
      location: 'CDMX, México',
      userId: 'user-a',
    });
    expect(cachedRes.fromCache).toBe(true);
    expect(cachedRes.vacantes.length).toBeGreaterThanOrEqual(1);

    // 3. 16th distinct uncached search for user-a fails with 429 + scope jobs_daily_search
    await expect(
      svc.findSimilar({
        keywords: 'Rol Unico 16',
        location: 'CDMX, México',
        userId: 'user-a',
      })
    ).rejects.toMatchObject({
      status: 429,
      scope: 'jobs_daily_search',
    });

    try {
      await svc.findSimilar({
        keywords: 'Rol Unico 16',
        location: 'CDMX, México',
        userId: 'user-a',
      });
    } catch (err) {
      expect(err.retryAfter).toBeGreaterThanOrEqual(60);
    }

    // 4. user-b has an independent quota and succeeds on search #1
    const resB = await svc.findSimilar({
      keywords: 'Rol Unico 16',
      location: 'CDMX, México',
      userId: 'user-b',
    });
    expect(resB.fromCache).toBeFalsy();
    expect(resB.vacantes.length).toBeGreaterThanOrEqual(1);
  });
});
