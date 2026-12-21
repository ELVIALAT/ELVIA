// Tests del módulo jobs (SSRF + service con mocks).
jest.mock('../../src/modules/jobs/jobs.repository');
const { isAllowedJobUrl } = require('../../src/modules/jobs/jobs.ssrf');
const repo = require('../../src/modules/jobs/jobs.repository');
const svc = require('../../src/modules/jobs/jobs.service');

describe('jobs.ssrf.isAllowedJobUrl', () => {
  test('acepta dominios de empleo whitelisteados', () => {
    expect(isAllowedJobUrl('https://www.linkedin.com/jobs/view/123')).toBe(true);
    expect(isAllowedJobUrl('https://computrabajo.com/oferta')).toBe(true);
    expect(isAllowedJobUrl('https://jobs.lever.co/acme/123')).toBe(true);
    // subdominios de un dominio permitido también pasan
    expect(isAllowedJobUrl('https://mx.indeed.com/viewjob')).toBe(true);
  });

  test('rechaza dominios no permitidos (anti-SSRF)', () => {
    expect(isAllowedJobUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedJobUrl('http://localhost:3000/admin')).toBe(false);
    expect(isAllowedJobUrl('https://evil.com/phishing')).toBe(false);
  });

  test('rechaza protocolos no http(s)', () => {
    expect(isAllowedJobUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedJobUrl('ftp://linkedin.com')).toBe(false);
  });

  test('rechaza URLs malformadas', () => {
    expect(isAllowedJobUrl('no-es-una-url')).toBe(false);
    expect(isAllowedJobUrl('')).toBe(false);
  });
});

describe('jobs.service.checkCompatibility', () => {
  beforeEach(() => jest.clearAllMocks());

  test('devuelve resultado cacheado sin llamar a IA', async () => {
    repo.getCachedCheck.mockResolvedValue({ score: 75, motivos: ['ok'] });
    const out = await svc.checkCompatibility({}, 'u1', { cvText: 'CV', jobTitle: 'Dev' });
    expect(out).toEqual({ score: 75, motivos: ['ok'], fromCache: true });
  });

  test('rechaza CV demasiado largo (413)', async () => {
    repo.getCachedCheck.mockResolvedValue(null);
    const cvLargo = 'x'.repeat(50001);
    await expect(svc.checkCompatibility({}, 'u1', { cvText: cvLargo, jobTitle: 'Dev' }))
      .rejects.toMatchObject({ status: 413 });
  });
});

describe('jobs.service.findSimilar — caché 12h y ahorro SerpAPI', () => {
  const providers = require('../../src/modules/jobs/jobs.providers');

  beforeEach(() => {
    jest.restoreAllMocks();
    providers.clearProviderCache();
    svc.clearSimilarCache();
  });

  test('llama searchGoogleJobs 1 sola vez aunque expanda cargo y sirve 2da búsqueda desde caché', async () => {
    const gSpy = jest.spyOn(providers, 'searchGoogleJobs').mockResolvedValue([
      { id: 'serp-1', title: 'Director General', company: 'StubHub', location: 'Ciudad de México', fuente: 'Google Jobs' },
    ]);
    const jSpy = jest.spyOn(providers, 'searchJooble').mockResolvedValue([
      { id: 'j-1', title: 'Country Manager', company: 'Acme', location: 'Mexico', fuente: 'Jooble' },
    ]);
    jest.spyOn(providers, 'searchAdzuna').mockResolvedValue([]);
    jest.spyOn(providers, 'searchJSearch').mockResolvedValue([]);

    const r1 = await svc.findSimilar({ keywords: 'Director General', location: 'Ciudad de México', companies: [] });
    expect(gSpy).toHaveBeenCalledTimes(1);
    expect(jSpy).toHaveBeenCalledTimes(2);
    expect(r1.vacantes).toHaveLength(2);
    expect(r1.fromCache).toBeUndefined();

    const r2 = await svc.findSimilar({ keywords: 'Director General', location: 'Ciudad de México', companies: [] });
    expect(r2.fromCache).toBe(true);
    expect(r2.vacantes).toHaveLength(2);
    expect(gSpy).toHaveBeenCalledTimes(1);
    expect(jSpy).toHaveBeenCalledTimes(2);
  });

  test('en modoEmpresas con 3 empresas invoca searchGoogleJobs 1 sola vez', async () => {
    const gSpy = jest.spyOn(providers, 'searchGoogleJobs').mockResolvedValue([
      { id: 'serp-2', title: 'Director General', company: 'BBVA', location: 'Ciudad de México', fuente: 'Google Jobs' },
    ]);
    const jSpy = jest.spyOn(providers, 'searchJooble').mockResolvedValue([]);
    jest.spyOn(providers, 'searchAdzuna').mockResolvedValue([]);
    jest.spyOn(providers, 'searchJSearch').mockResolvedValue([]);

    await svc.findSimilar({
      keywords: 'Director General',
      location: 'Ciudad de México',
      companies: ['BBVA', 'Amazon', 'Mercado Libre'],
    });
    expect(gSpy).toHaveBeenCalledTimes(1);
    expect(jSpy).toHaveBeenCalledTimes(3);
  });
});
