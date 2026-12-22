const {
  normalizeSearchQuery,
  buildRelevanceTokens,
  matchesQueryRelevance,
  fetchRemoteJobs,
  clearRemoteJobsCache,
} = require('../src/modules/entrepreneurship/remoteJobs.service');

describe('remoteJobs.service — normalización de typos y relevancia', () => {
  beforeEach(() => clearRemoteJobsCache());

  test('normalizeSearchQuery corrige errores tipográficos frecuentes', () => {
    expect(normalizeSearchQuery('suply chian mananger')).toBe('supply chain manager');
    expect(normalizeSearchQuery('gernte logisitca')).toBe('gerente logistica');
  });

  test('matchesQueryRelevance descarta roles Developer no relacionados al buscar Supply Chain', () => {
    const groups = buildRelevanceTokens('suply chian');
    expect(matchesQueryRelevance({ title: 'Senior Supply Chain Manager', tags: ['logistics'], snippet: '' }, groups)).toBe(true);
    expect(matchesQueryRelevance({ title: 'Senior React Developer', tags: ['javascript'], snippet: 'Build web UIs' }, groups)).toBe(false);
    expect(matchesQueryRelevance({ title: 'Gerente de Logística y Distribución', tags: [], snippet: '' }, buildRelevanceTokens('logisitca'))).toBe(true);
  });

  test('fetchRemoteJobs aplica corrección de typos y filtro de relevancia sobre los resultados', async () => {
    const mockFetch = async (url) => {
      if (String(url).includes('remotive.com')) {
        return {
          ok: true,
          json: async () => ({
            jobs: [
              { id: 1, title: 'Supply Chain Operations Lead', company_name: 'LogiCorp', candidate_required_location: 'LATAM', description: 'Manage global supply chain with strong team experience', url: 'https://remotive.com/1' },
              { id: 2, title: 'Backend Python Developer', company_name: 'CodeInc', candidate_required_location: 'Worldwide', description: 'Build APIs with Python experience team', url: 'https://remotive.com/2' },
            ],
          }),
        };
      }
      return { ok: false, status: 500 };
    };

    const res = await fetchRemoteJobs({
      query: 'suply chian',
      candidateIdiomas: [{ idioma: 'Inglés', nivel: 'C1' }],
      fetchImpl: mockFetch,
      bypassCache: true,
    });
    expect(res.jobs).toHaveLength(1);
    expect(res.jobs[0].title).toBe('Supply Chain Operations Lead');
  });
});
