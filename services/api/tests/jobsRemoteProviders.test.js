jest.mock('../src/modules/jobs/jobs.repository');
jest.mock('../src/platform/ai', () => ({
  limpiarDescripcionVacante: jest.fn(async (t) => t),
  filtrarVacantesIndices: jest.fn(async () => new Set()),
  analizarCompatibilidadVacante: jest.fn(),
  isProviderReady: jest.fn(() => false),
  TASKS: { JOBS_CLEAN: 'JOBS_CLEAN', JOBS_FILTER: 'JOBS_FILTER' },
}));

const providers = require('../src/modules/jobs/jobs.providers');
const { isAllowedJobUrl } = require('../src/modules/jobs/jobs.ssrf');
const svc = require('../src/modules/jobs/jobs.service');

describe('jobs — 6 fuentes remotas gratuitas, geo multi-región y SSRF whitelist', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    providers.clearRemoteCache();
    providers.clearProviderCache();
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  test('isAllowedJobUrl acepta los nuevos dominios remotos y tech LATAM', () => {
    expect(isAllowedJobUrl('https://himalayas.app/jobs/senior-pm')).toBe(true);
    expect(isAllowedJobUrl('https://weworkremotely.com/remote-jobs/acme-pm')).toBe(true);
    expect(isAllowedJobUrl('https://www.getonbrd.com/jobs/product')).toBe(true);
    expect(isAllowedJobUrl('https://torre.ai/jobs/123')).toBe(true);
    expect(isAllowedJobUrl('https://jobicy.com/jobs/123')).toBe(true);
    expect(isAllowedJobUrl('https://remoteok.com/remote-jobs/1')).toBe(true);
    expect(isAllowedJobUrl('https://evil-remoteok.com/jobs')).toBe(false);
  });

  test('traducirCargoRemotoEN mapea cargos en español a términos internacionales ($0)', () => {
    expect(providers.traducirCargoRemotoEN('Director Comercial')).toBe('Sales Manager Head of Sales');
    expect(providers.traducirCargoRemotoEN('Gerente de Proyecto Remoto')).toBe('Project Manager');
    expect(providers.traducirCargoRemotoEN('Desarrollador Backend')).toBe('Software Engineer');
  });

  test('esResultadoUSA mantiene bloqueo a USA Only pero permite remoto Worldwide / LATAM', () => {
    expect(providers.esResultadoUSA({ location: 'United States Only' })).toBe(true);
    expect(providers.esResultadoUSA({ location: 'USA - Americas, Worldwide' })).toBe(false);
    expect(providers.esResultadoUSA({ location: 'United States, LATAM' })).toBe(false);
    expect(providers.esResultadoUSA({ location: 'Austin, Texas' })).toBe(true);
  });

  test('normalizarUbicacionGoogleJobs expande abreviaturas de ciudades mexicanas', () => {
    expect(providers.normalizarUbicacionGoogleJobs('CDMX, México')).toBe('Ciudad de México');
    expect(providers.normalizarUbicacionGoogleJobs('DF')).toBe('Ciudad de México');
    expect(providers.normalizarUbicacionGoogleJobs('GDL, Jalisco')).toBe('Guadalajara');
    expect(providers.normalizarUbicacionGoogleJobs('MTY')).toBe('Monterrey');
    expect(providers.normalizarUbicacionGoogleJobs('')).toBe('Ciudad de México');
  });

  test('searchGoogleJobs normaliza CDMX y maneja HTTP 429 sin filtrar clave API', async () => {
    const prevKey = process.env.SERPAPI_KEY;
    process.env.SERPAPI_KEY = 'secret-test-key';
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      global.fetch = jest.fn(async () => ({ ok: false, status: 429 }));
      const out = await providers.searchGoogleJobs({ title: 'Director General', location: 'CDMX, México' });
      expect(out).toEqual([]);
      expect(new URL(global.fetch.mock.calls[0][0]).searchParams.get('q')).toBe('Director General Ciudad de México');
      expect(warnSpy).toHaveBeenCalledWith('[jobs:google_jobs] HTTP', 429);
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('secret-test-key');
    } finally {
      warnSpy.mockRestore();
      if (prevKey === undefined) delete process.env.SERPAPI_KEY;
      else process.env.SERPAPI_KEY = prevKey;
    }
  });

  test('cleanEnvKey y caché 12h en searchGoogleJobs ahorran créditos y no cachean errores', async () => {
    const prevKey = process.env.SERPAPI_KEY;
    process.env.SERPAPI_KEY = '  "abc123key"  ';
    try {
      expect(providers.cleanEnvKey('  "abc123key"  ')).toBe('abc123key');

      // Primer intento falla con 429 -> NO debe cachearse
      global.fetch = jest.fn(async () => ({ ok: false, status: 429 }));
      expect(await providers.searchGoogleJobs({ title: 'Director General', location: 'CDMX, México' })).toEqual([]);
      expect(global.fetch).toHaveBeenCalledTimes(1);

      // Segundo intento exitoso -> SÍ se cachea (12h)
      global.fetch = jest.fn(async () => ({
        ok: true,
        json: async () => ({
          jobs_results: [{ title: 'Director General MX', company_name: 'Acme', location: 'Ciudad de México' }],
        }),
      }));
      const r1 = await providers.searchGoogleJobs({ title: 'Director General', location: 'CDMX, México' });
      expect(r1).toHaveLength(1);
      expect(new URL(global.fetch.mock.calls[0][0]).searchParams.get('api_key')).toBe('abc123key');

      // Tercera llamada equivalente ("Ciudad de México") -> HIT de caché (sin nuevo fetch)
      const r2 = await providers.searchGoogleJobs({ title: 'Director General', location: 'Ciudad de México' });
      expect(r2).toEqual(r1);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    } finally {
      if (prevKey === undefined) delete process.env.SERPAPI_KEY;
      else process.env.SERPAPI_KEY = prevKey;
    }
  });

  test('searchHimalayas y searchJobicy normalizan salarios, fechas y atribución', async () => {
    global.fetch = jest.fn(async (url) => {
      if (String(url).includes('himalayas.app')) {
        return {
          ok: true,
          json: async () => ({
            jobs: [{
              guid: 'him-1',
              title: 'Operations Director',
              companyName: 'CloudScale',
              locationRestrictions: ['LATAM', 'Worldwide'],
              minSalary: 90000,
              maxSalary: 120000,
              currency: 'USD',
              excerpt: '<p>Lead global ops</p>',
              applicationLink: 'https://himalayas.app/jobs/ops-director',
              pubDate: 1733000000,
            }],
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          jobs: [{
            id: 'job-99',
            jobTitle: 'Product Manager',
            companyName: 'LatamSaaS',
            jobGeo: 'LATAM',
            annualSalaryMin: 70000,
            annualSalaryMax: 90000,
            salaryCurrency: 'USD',
            jobExcerpt: 'Remote PM role',
            url: 'https://jobicy.com/jobs/99',
            pubDate: '2026-12-10T10:00:00Z',
          }],
        }),
      };
    });

    const him = await providers.searchHimalayas({ title: 'Operations Director' });
    expect(him).toHaveLength(1);
    expect(him[0]).toMatchObject({
      id: 'himalayas-him-1',
      title: 'Operations Director',
      company: 'CloudScale',
      location: 'LATAM, Worldwide',
      fuente: 'Himalayas',
      via: 'Himalayas',
    });

    // Segunda llamada usa caché en memoria sin re-consultar fetch
    const himCached = await providers.searchHimalayas({ title: 'Operations Director' });
    expect(himCached).toHaveLength(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const jobicy = await providers.searchJobicy({ title: 'Product Manager', location: 'Colombia' });
    expect(jobicy[0]).toMatchObject({
      id: 'jobicy-job-99',
      fuente: 'Jobicy',
      location: 'LATAM',
    });
    expect(global.fetch.mock.calls[1][0]).toContain('geo=latam');
  });

  test('searchWeWorkRemotely, searchRemoteOK y searchWorkingNomads parsean RSS/JSON y filtran consulta', async () => {
    global.fetch = jest.fn(async (url) => {
      const s = String(url);
      if (s.includes('weworkremotely.com')) {
        return {
          ok: true,
          text: async () => `
            <rss><channel>
              <item>
                <title><![CDATA[Acme Corp: Senior Product Manager]]></title>
                <link>https://weworkremotely.com/remote-jobs/acme-pm</link>
                <region>Latin America</region>
                <description><![CDATA[<p>Lead product roadmap</p>]]></description>
                <pubDate>Tue, 10 Dec 2026 12:00:00 +0000</pubDate>
              </item>
              <item>
                <title>Beta Inc: Ruby Nurse</title>
                <link>https://weworkremotely.com/remote-jobs/beta-nurse</link>
              </item>
            </channel></rss>
          `,
        };
      }
      if (s.includes('remoteok.com')) {
        return {
          ok: true,
          json: async () => ([
            { legal_notice: 'Remote OK attribution required' },
            {
              id: '555',
              position: 'Staff Product Manager',
              company: 'NomadCorp',
              location: 'Worldwide',
              salary_min: 100000,
              salary_max: 140000,
              description: '<p>Remote PM</p>',
              tags: ['product', 'saas'],
              url: 'https://remoteok.com/remote-jobs/555',
              date: '2026-12-10T00:00:00Z',
            },
          ]),
        };
      }
      if (s.includes('workingnomads.com')) {
        return {
          ok: true,
          json: async () => ([
            {
              title: 'Growth Product Manager',
              company_name: 'RemoteBuilders',
              location: 'Anywhere',
              description: 'Manage product lifecycle',
              tags: 'product,management',
              url: 'https://www.workingnomads.com/jobs/growth-pm',
              pub_date: '2026-12-09',
            },
          ]),
        };
      }
      return { ok: false, status: 500 };
    });

    const wwr = await providers.searchWeWorkRemotely({ title: 'Product Manager' });
    expect(wwr).toHaveLength(1);
    expect(wwr[0]).toMatchObject({
      title: 'Senior Product Manager',
      company: 'Acme Corp',
      fuente: 'We Work Remotely',
    });

    const rok = await providers.searchRemoteOK({ title: 'Product Manager' });
    expect(rok).toHaveLength(1);
    expect(rok[0].fuente).toBe('Remote OK');
    expect(rok[0].salary).toContain('100');

    const wn = await providers.searchWorkingNomads({ title: 'Product Manager' });
    expect(wn).toHaveLength(1);
    expect(wn[0].fuente).toBe('Working Nomads');
  });

  test('degradan con gracia ([]) si hay error de red o timeout', async () => {
    global.fetch = jest.fn(async () => { throw new Error('network timeout'); });

    const out = await Promise.all([
      providers.searchRemotive({ title: 'Product Manager' }),
      providers.searchHimalayas({ title: 'Product Manager' }),
      providers.searchJobicy({ title: 'Product Manager', location: 'México' }),
      providers.searchWeWorkRemotely({ title: 'Product Manager' }),
      providers.searchRemoteOK({ title: 'Product Manager' }),
      providers.searchWorkingNomads({ title: 'Product Manager' }),
    ]);

    out.forEach((arr) => expect(arr).toEqual([]));
  });

  test('jobs.service.findSimilar activa las 6 fuentes remotas cuando remoteOnly=true', async () => {
    const spyRem = jest.spyOn(providers, 'searchRemotive').mockResolvedValue([{ id: 'r1', title: 'Sales Manager', company: 'C1', location: 'Worldwide', fuente: 'Remotive' }]);
    const spyHim = jest.spyOn(providers, 'searchHimalayas').mockResolvedValue([{ id: 'h1', title: 'Head of Sales', company: 'C2', location: 'LATAM', fuente: 'Himalayas' }]);
    const spyJob = jest.spyOn(providers, 'searchJobicy').mockResolvedValue([]);
    const spyWwr = jest.spyOn(providers, 'searchWeWorkRemotely').mockResolvedValue([]);
    const spyRok = jest.spyOn(providers, 'searchRemoteOK').mockResolvedValue([{ id: 'k1', title: 'Revenue Lead', company: 'C3', location: 'USA, Worldwide', fuente: 'Remote OK' }]);
    const spyWn = jest.spyOn(providers, 'searchWorkingNomads').mockResolvedValue([]);
    jest.spyOn(providers, 'searchJooble').mockResolvedValue([]);
    jest.spyOn(providers, 'searchGoogleJobs').mockResolvedValue([]);
    jest.spyOn(providers, 'searchAdzuna').mockResolvedValue([]);
    jest.spyOn(providers, 'searchJSearch').mockResolvedValue([]);

    const res = await svc.findSimilar({
      keywords: 'Director Comercial',
      location: 'Ciudad de México, México',
      remoteOnly: 'true',
    });

    expect(spyRem).toHaveBeenCalled();
    expect(spyHim).toHaveBeenCalled();
    expect(spyJob).toHaveBeenCalled();
    expect(spyWwr).toHaveBeenCalled();
    expect(spyRok).toHaveBeenCalled();
    expect(spyWn).toHaveBeenCalled();
    expect(res.remoteMode).toBe(true);
    expect(res.total).toBe(3);

    jest.restoreAllMocks();
  });

  test('jobs.service.findSimilar en modoEmpresas filtra estrictamente empresas objetivo y marca emptyTargetCompanies', async () => {
    svc.clearSimilarCache();
    jest.spyOn(providers, 'searchGoogleJobs').mockResolvedValue([
      { id: 'g1', title: 'Gerente Logística', company: 'Hospital General', location: 'Ciudad de México', fuente: 'Google Jobs' },
    ]);
    jest.spyOn(providers, 'searchJooble').mockResolvedValue([
      { id: 'j1', title: 'Enfermero Especialista', company: 'Clínica Norte', location: 'CDMX', fuente: 'Jooble' },
    ]);
    jest.spyOn(providers, 'searchAdzuna').mockResolvedValue([]);
    jest.spyOn(providers, 'searchJSearch').mockResolvedValue([]);

    const emptyRes = await svc.findSimilar({
      keywords: 'Gerente Logística',
      location: 'Ciudad de México, México',
      companies: ['Bosch México', 'DHL Supply Chain'],
    });
    expect(emptyRes.modoEmpresas).toBe(true);
    expect(emptyRes.emptyTargetCompanies).toBe(true);
    expect(emptyRes.vacantes).toEqual([]);
    expect(emptyRes.total).toBe(0);

    // Ahora con coincidencia real en empresa objetivo (con/sin acentos)
    jest.spyOn(providers, 'searchGoogleJobs').mockResolvedValue([
      { id: 'g2', title: 'Gerente de Cadena de Suministro', company: 'Bosch Mexico', location: 'Ciudad de México', fuente: 'Google Jobs' },
      { id: 'g3', title: 'Vendedor Retail', company: 'Otra Empresa SA', location: 'Ciudad de México', fuente: 'Google Jobs' },
    ]);
    const matchRes = await svc.findSimilar({
      keywords: 'Gerente Logística',
      location: 'Ciudad de México, México',
      companies: ['Bosch México'],
    });
    expect(matchRes.modoEmpresas).toBe(true);
    expect(matchRes.emptyTargetCompanies).toBe(false);
    expect(matchRes.vacantes).toHaveLength(1);
    expect(matchRes.vacantes[0].company).toBe('Bosch Mexico');

    jest.restoreAllMocks();
  });

  test('searchAdzuna envía content-type con guion, header Accept JSON y mapea fuente Adzuna', async () => {
    const prevId = process.env.ADZUNA_APP_ID;
    const prevKey = process.env.ADZUNA_APP_KEY;
    process.env.ADZUNA_APP_ID = 'app-id-test';
    process.env.ADZUNA_APP_KEY = 'app-key-test';

    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            id: '991',
            title: 'Gerente de Logística',
            company: { display_name: 'LogiMX' },
            location: { display_name: 'Ciudad de México' },
            description: 'Gestión de cadena de suministro y WMS.',
            redirect_url: 'https://www.adzuna.com.mx/jobs/991',
            created: '2026-12-20T10:00:00Z',
          },
        ],
      }),
    }));

    try {
      const results = await providers.searchAdzuna({
        title: 'Gerente de Logística',
        location: 'Ciudad de México, México',
      });

      expect(global.fetch).toHaveBeenCalledTimes(1);
      const [rawUrl, opts] = global.fetch.mock.calls[0];
      const parsed = new URL(rawUrl);
      expect(parsed.origin + parsed.pathname).toBe('https://api.adzuna.com/v1/api/jobs/mx/search/1');
      expect(parsed.searchParams.get('content-type')).toBe('application/json');
      expect(parsed.searchParams.has('content_type')).toBe(false);
      expect(opts?.headers?.Accept).toBe('application/json');
      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        title: 'Gerente de Logística',
        company: 'LogiMX',
        fuente: 'Adzuna',
      });
    } finally {
      if (prevId === undefined) delete process.env.ADZUNA_APP_ID;
      else process.env.ADZUNA_APP_ID = prevId;
      if (prevKey === undefined) delete process.env.ADZUNA_APP_KEY;
      else process.env.ADZUNA_APP_KEY = prevKey;
    }
  });
});
