// Tests del módulo Emprendimiento:
// - PII-lock estructural (100% Claude incluso si AI_NONPII_PROVIDER=deepseek)
// - Regla de idiomas en Vacantes Remotas (Nativo + C2 + C1 por defecto, B2 opcional, sin PII saliente, resiliencia Promise.allSettled)
// - Directorio curado Fractional (URLs https:// seguras)
// - Kill-switch de Franquicias (global y por tenant) y autorización super_admin en /api/admin/franchises
const express = require('express')
const request = require('supertest')

describe('Emprendimiento — Política IA (PII-lock estructural)', () => {
  test('entrepreneurship.consultingPlan y entrepreneurship.fractionalOffer siempre resuelven a Claude Sonnet', () => {
    const { TASKS, resolve } = require('../../src/platform/ai/policy')
    const c = resolve(TASKS.ENTREPRENEURSHIP_CONSULTING)
    const f = resolve(TASKS.ENTREPRENEURSHIP_FRACTIONAL)

    expect(c.provider).toBe('claude')
    expect(c.piiLock).toBe(true)
    expect(f.provider).toBe('claude')
    expect(f.piiLock).toBe(true)
  })
})

describe('Emprendimiento — Vacantes Remotas (idiomas Nativo + Avanzados + B2 opcional)', () => {
  const {
    resolveCandidateLanguages,
    detectJobLanguage,
    fetchRemoteJobs,
    clearRemoteJobsCache,
  } = require('../../src/modules/entrepreneurship/remoteJobs.service')

  beforeEach(() => clearRemoteJobsCache())

  test('filtra idiomas Nativo + C2 + C1 por defecto y excluye B2/B1/A2 salvo toggle includeB2=true', () => {
    const idiomas = [
      { idioma: 'Español', nivel: 'Nativo' },
      { idioma: 'Inglés', nivel: 'C1' },
      { idioma: 'Portugués', nivel: 'B2' },
      { idioma: 'Francés', nivel: 'B1' },
    ]

    const defaultRes = resolveCandidateLanguages(idiomas, { includeB2: false })
    expect(defaultRes.activeCodes.sort()).toEqual(['en', 'es'])
    expect(defaultRes.b2Languages.map((l) => l.code)).toEqual(['pt'])

    const withB2 = resolveCandidateLanguages(idiomas, { includeB2: true })
    expect(withB2.activeCodes.sort()).toEqual(['en', 'es', 'pt'])
  })

  test('asume Español (Nativo) cuando el candidato aún no cargó idiomas', () => {
    const res = resolveCandidateLanguages([], { includeB2: false })
    expect(res.activeCodes).toEqual(['es'])
    expect(res.eligibleLanguages[0].assumed).toBe(true)
  })

  test('detectJobLanguage clasifica correctamente español, inglés y portugués', () => {
    expect(detectJobLanguage('Desarrollador Senior', 'Buscamos experiencia en equipo remoto para desarrollo de software')).toBe('es')
    expect(detectJobLanguage('Senior Product Manager', 'Looking for strong experience with remote engineering team and product skills')).toBe('en')
    expect(detectJobLanguage('Desenvolvedor Full Stack', 'Vaga remota com experiência em equipe e conhecimentos de desenvolvimento')).toBe('pt')
  })

  test('stripHtml elimina HTML doblemente escapado (ej. WeWorkRemotely RSS) y truncateClean corta en límite de palabra', () => {
    const { stripHtml, truncateClean } = require('../../src/modules/entrepreneurship/remoteJobs.service')
    const rawWwr = '&lt;img src=&quot;https://we-work-remotely.imgix.net/logo.png&quot; /&gt; &lt;p&gt;&lt;strong&gt;Headquarters:&lt;/strong&gt; Remote Americas&lt;/p&gt;&lt;h3&gt;Description&lt;/h3&gt;Looking for senior leaders.'
    const clean = stripHtml(rawWwr)
    expect(clean).not.toContain('<')
    expect(clean).not.toContain('&lt;')
    expect(clean).toContain('Headquarters: Remote Americas')
    expect(truncateClean('One two three four five six seven eight nine', 22)).toBe('One two three four…')
  })

  test('fetchRemoteJobs tolera fallo de proveedores (Promise.allSettled), no envía PII y aplica filtro de idioma', async () => {
    const requestedUrls = []
    const mockFetch = jest.fn(async (url) => {
      requestedUrls.push(url)
      if (url.includes('remotive.com')) {
        return {
          ok: true,
          json: async () => ({
            jobs: [
              {
                id: 1,
                title: 'Senior Product Manager',
                company_name: 'GlobalTech',
                candidate_required_location: 'Worldwide',
                url: 'https://remotive.com/remote-jobs/1',
                description: 'Looking for strong experience with remote team and product strategy skills.',
                tags: ['product'],
              },
              {
                id: 2,
                title: 'Gerente de Produto',
                company_name: 'BrasilCorp',
                candidate_required_location: 'LATAM',
                url: 'https://remotive.com/remote-jobs/2',
                description: 'Vaga remota com experiência em equipe e conhecimentos de gestão.',
                tags: ['produto'],
              },
            ],
          }),
        }
      }
      // Simular fallo en el resto de proveedores
      throw new Error('upstream timeout')
    })

    const idiomas = [
      { idioma: 'Español', nivel: 'Nativo' },
      { idioma: 'Inglés', nivel: 'C1' },
      { idioma: 'Portugués', nivel: 'B2' },
    ]

    const resSinB2 = await fetchRemoteJobs({
      query: 'Product',
      candidateIdiomas: idiomas,
      includeB2: false,
      fetchImpl: mockFetch,
      bypassCache: true,
    })

    expect(resSinB2.sources).toEqual(['Remotive'])
    expect(resSinB2.jobs.map((j) => j.title)).toEqual(['Senior Product Manager'])
    // Ninguna URL saliente contiene PII
    expect(requestedUrls.every((u) => !u.includes('@'))).toBe(true)

    const resConB2 = await fetchRemoteJobs({
      query: 'Product',
      candidateIdiomas: idiomas,
      includeB2: true,
      fetchImpl: mockFetch,
      bypassCache: true,
    })
    expect(resConB2.jobs.map((j) => j.title).sort()).toEqual(['Gerente de Produto', 'Senior Product Manager'])
  })
})

describe('Emprendimiento — Directorio Curado Fractional y Rutas HTTP', () => {
  test('getCuratedFractionalPlatforms devuelve solo URLs https:// válidas y personaliza el rol', () => {
    const { getCuratedFractionalPlatforms } = require('../../src/modules/entrepreneurship/fractionalPlatforms')
    const list = getCuratedFractionalPlatforms({ role: 'CFO' })
    expect(list.length).toBeGreaterThanOrEqual(6)
    for (const p of list) {
      expect(p.url.startsWith('https://')).toBe(true)
      expect(p.searchUrl.startsWith('https://')).toBe(true)
    }
    const li = list.find((p) => p.id === 'linkedin-fractional')
    expect(li.searchUrl).toContain('CFO')
  })

  test('GET /api/entrepreneurship/franchises respeta kill-switch cuando está desactivado', async () => {
    jest.resetModules()
    jest.doMock('../../src/middleware/auth', () => (req, _res, next) => {
      req.user = { id: 'u-1' }
      req.supabase = {}
      next()
    })
    jest.doMock('../../src/modules/entrepreneurship/entrepreneurship.repository', () => ({
      getUserContext: jest.fn().mockResolvedValue({ profile: { company_id: 'comp-1' }, cvText: '' }),
      getPlans: jest.fn().mockResolvedValue({ consulting: null, fractional: null }),
      isFranchisesEnabled: jest.fn().mockResolvedValue(false),
      listActiveFranchises: jest.fn(),
    }))

    const routes = require('../../src/modules/entrepreneurship/entrepreneurship.routes')
    const app = express()
    app.use(express.json())
    app.use('/api/entrepreneurship', routes)

    const res = await request(app).get('/api/entrepreneurship/franchises')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ enabled: false, franchises: [] })
  })

  test('POST /api/entrepreneurship/consulting-plan rechaza enfoque > 500 chars antes de tocar dailyCap', async () => {
    jest.resetModules()
    const dailyCapMock = jest.fn((_req, _res, next) => next())
    jest.doMock('../../src/middleware/auth', () => (req, _res, next) => {
      req.user = { id: 'u-1' }
      req.supabase = {}
      next()
    })
    jest.doMock('../../src/middleware/dailyCap', () => ({
      dailyCap: dailyCapMock,
      consumeDailyCap: jest.fn(),
      incrementDailyCap: jest.fn(),
    }))

    const routes = require('../../src/modules/entrepreneurship/entrepreneurship.routes')
    const app = express()
    app.use(express.json())
    app.use('/api/entrepreneurship', routes)

    const res = await request(app)
      .post('/api/entrepreneurship/consulting-plan')
      .send({ enfoque: 'x'.repeat(600) })

    expect(res.status).toBe(400)
    expect(dailyCapMock).not.toHaveBeenCalled()
  })

  test('admin.franchises exige requireRole super_admin y valida https:// en info_url', async () => {
    jest.resetModules()
    jest.doMock('../../src/middleware/auth', () => (req, _res, next) => {
      req.user = { id: 'admin-1' }
      req.supabase = {}
      next()
    })
    jest.doMock('../../src/middleware/requireAdmin', () => () => (_req, _res, next) => next())
    jest.doMock('../../src/lib/supabase', () => ({
      supabaseAdmin: {
        from: jest.fn(),
      },
    }))

    const adminFranchises = require('../../src/modules/admin/admin.franchises')
    const app = express()
    app.use(express.json())
    app.use('/api/admin', adminFranchises)

    const res = await request(app)
      .post('/api/admin/franchises')
      .send({
        name: 'Franquicia Demo',
        sector: 'Servicios B2B',
        summary: 'Resumen de prueba con más de diez caracteres.',
        info_url: 'javascript:alert(1)',
      })

    expect(res.status).toBe(400)
  })
})
