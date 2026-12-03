// Tests de regresión pre-cutover:
// - URLs y logos unificados en templates de correo (sin gestioncv ni optima_logo)
// - Sin exposición de err.message crudo en 5xx en admin.knowledge y cv.controller
// - Rate-limit y dailyCap aplicados a rutas IA / outbound email en cv, jobs y notifications
const fs = require('fs')
const path = require('path')
const express = require('express')
const request = require('supertest')

describe('Pre-cutover polish — Templates de correo sin URLs legacy ni logos rotos', () => {
  const emailRoutePath = path.join(__dirname, '../src/routes/email.js')
  const nurturePath = path.join(__dirname, '../src/platform/email/nurture.js')
  const waitlistPath = path.join(__dirname, '../src/platform/email/waitlist.js')

  test('email.js, nurture.js y waitlist.js no referencian logos rotos ni links legacy gestioncv/optima en HTML', () => {
    const emailSrc = fs.readFileSync(emailRoutePath, 'utf8')
    const nurtureSrc = fs.readFileSync(nurturePath, 'utf8')
    const waitlistSrc = fs.readFileSync(waitlistPath, 'utf8')

    expect(emailSrc).not.toContain('optima_logo_v3_clean_1.png')
    expect(emailSrc).not.toContain('elvia-logo-transparent.png')
    expect(emailSrc).not.toContain('https://gestioncv.netlify.app/cv-optimizer')
    expect(emailSrc).not.toContain('https://gestioncv.netlify.app/privacidad')
    expect(emailSrc).toContain('/LOGOS/ELVIA_logo_fondo_transparente.png')

    expect(waitlistSrc).not.toContain('elvia-logo-transparent.png')
    expect(waitlistSrc).toContain('/LOGOS/ELVIA_logo_fondo_transparente.png')

    expect(nurtureSrc).not.toContain('https://elvia.lat/login')
    expect(nurtureSrc).not.toContain('**CV optimizado**')
  })
})

describe('Pre-cutover polish — Endurecimiento de rutas IA y 5xx sin err.message crudo', () => {
  test('rate limiters de fetch-url, compatibility y send-cv son buckets dedicados (no comparten limiterMatch)', () => {
    const limiters = require('../src/middleware/rateLimiter')
    expect(typeof limiters.limiterFetchUrl).toBe('function')
    expect(typeof limiters.limiterCompatibility).toBe('function')
    expect(typeof limiters.limiterSendCv).toBe('function')
    expect(limiters.limiterFetchUrl).not.toBe(limiters.limiterMatch)
    expect(limiters.limiterCompatibility).not.toBe(limiters.limiterMatch)
    expect(limiters.limiterSendCv).not.toBe(limiters.limiterMatch)
    expect(limiters.limiterFetchUrl).not.toBe(limiters.limiterSendCv)

    const cvRoutes = fs.readFileSync(path.join(__dirname, '../src/modules/cv/cv.routes.js'), 'utf8')
    const cvController = fs.readFileSync(path.join(__dirname, '../src/modules/cv/cv.controller.js'), 'utf8')
    const jobsRoutes = fs.readFileSync(path.join(__dirname, '../src/modules/jobs/jobs.routes.js'), 'utf8')
    const notifRoutes = fs.readFileSync(path.join(__dirname, '../src/modules/notifications/notifications.routes.js'), 'utf8')

    expect(cvRoutes).toMatch(/post\(['"]\/extract-profile['"],.*limiterResumen.*dailyCap/)
    expect(cvRoutes).toMatch(/post\(['"]\/infografia-proyecto['"],.*limiterResumen.*generarInfografiaProyecto/)
    expect(cvController).toMatch(/source_hash[\s\S]*?consumeDailyCap\(userId\)/)
    expect(cvRoutes).toMatch(/post\(['"]\/oferta-valor-ia['"],.*limiterResumen.*dailyCap/)

    expect(jobsRoutes).toMatch(/post\(['"]\/fetch-url['"],.*limiterFetchUrl.*validate/)
    expect(jobsRoutes).toMatch(/post\(['"]\/compatibility['"],.*limiterCompatibility.*validate/)

    expect(notifRoutes).toMatch(/post\(['"]\/send-cv['"],.*limiterSendCv.*validate/)
  })

  test('fusionarResumen y optimizarResumen no filtran err.message interno en respuesta de error', async () => {
    jest.resetModules()
    jest.doMock('../src/platform/ai', () => ({
      fusionarResumen: jest.fn().mockRejectedValue(new Error('internal_secret_api_key_trace')),
      optimizarResumen: jest.fn().mockRejectedValue(new Error('internal_secret_resumen_trace')),
      optimizarDescripcionExp: jest.fn(),
      generarInfografiaProyecto: jest.fn(),
      generarOfertaValorIA: jest.fn(),
      generarCartaPresentacion: jest.fn(),
      extractProfileFromCV: jest.fn(),
      optimizeCV: jest.fn(),
      matchCVToJob: jest.fn(),
      generateInfographic: jest.fn(),
    }))
    const { fusionarResumen, optimizarResumen } = require('../src/modules/cv/cv.controller')
    const app = express()
    app.use(express.json())
    app.post('/fusionar', fusionarResumen)
    app.post('/optimizar-resumen', optimizarResumen)

    const resFusion = await request(app)
      .post('/fusionar')
      .send({ cv_resumen: 'Resumen base', oferta_valor: 'Oferta base' })
    expect(resFusion.status).toBe(500)
    expect(JSON.stringify(resFusion.body)).not.toContain('internal_secret_api_key_trace')

    const resOpt = await request(app)
      .post('/optimizar-resumen')
      .send({ resumen: 'Profesional con experiencia en finanzas corporativas' })
    expect(JSON.stringify(resOpt.body)).not.toContain('internal_secret_resumen_trace')
  })

  test('POST /api/jobs/compatibility no consume dailyCap en payload inválido (400) ni en cache hit, y sí lo aplica en cache miss', async () => {
    jest.resetModules()
    const consumeDailyCap = jest.fn().mockResolvedValue({ allowed: true, date: '2026-11-30' })
    const getCachedCheck = jest.fn()
    const saveCheck = jest.fn().mockResolvedValue()
    const analizarCompatibilidadVacante = jest.fn().mockResolvedValue({ score: 82, motivos: ['Buen fit'] })

    jest.doMock('../src/middleware/auth', () => (req, _res, next) => {
      req.user = { id: 'user-123' }
      req.supabase = {}
      next()
    })
    jest.doMock('../src/middleware/dailyCap', () => ({
      dailyCap: (_req, _res, next) => next(),
      consumeDailyCap,
      incrementDailyCap: jest.fn(),
    }))
    jest.doMock('../src/modules/jobs/jobs.repository', () => ({
      getCachedCheck,
      saveCheck,
    }))
    jest.doMock('../src/platform/ai', () => ({
      limpiarDescripcionVacante: jest.fn(),
      filtrarVacantesIndices: jest.fn(),
      analizarCompatibilidadVacante,
      isProviderReady: jest.fn().mockReturnValue(true),
      TASKS: { JOBS_COMPAT: 'jobs.compat', JOBS_FILTER: 'jobs.filter' },
    }))

    const jobsRouter = require('../src/modules/jobs/jobs.routes')
    const app = express()
    app.use(express.json())
    app.use('/api/jobs', jobsRouter)

    // 1. Payload inválido -> 400 sin tocar dailyCap ni caché
    const res400 = await request(app).post('/api/jobs/compatibility').send({ jobTitle: 'Sin CV' })
    expect(res400.status).toBe(400)
    expect(consumeDailyCap).not.toHaveBeenCalled()

    // 2. Cache hit -> 200 fromCache: true sin consumir dailyCap ni llamar a Claude
    getCachedCheck.mockResolvedValueOnce({ score: 88, motivos: ['Cacheado'] })
    const resCache = await request(app).post('/api/jobs/compatibility').send({
      cvText: 'Ingeniero senior con 10 años de experiencia en productos SaaS B2B',
      jobTitle: 'Staff Engineer',
      jobCompany: 'Acme',
    })
    expect(resCache.status).toBe(200)
    expect(resCache.body.fromCache).toBe(true)
    expect(consumeDailyCap).not.toHaveBeenCalled()
    expect(analizarCompatibilidadVacante).not.toHaveBeenCalled()

    // 3. Cache miss con cap alcanzado -> 429 con scope/retryAfter sin llamar a Claude
    getCachedCheck.mockResolvedValueOnce(null)
    consumeDailyCap.mockResolvedValueOnce({
      allowed: false,
      scope: 'user',
      error: 'Alcanzaste tu límite diario de análisis. Intenta de nuevo mañana.',
      retryAfter: '2026-12-01',
    })
    const res429 = await request(app).post('/api/jobs/compatibility').send({
      cvText: 'Ingeniero senior con 10 años de experiencia en productos SaaS B2B',
      jobTitle: 'VP Engineering',
      jobCompany: 'Globex',
    })
    expect(res429.status).toBe(429)
    expect(res429.body.scope).toBe('user')
    expect(res429.body.retryAfter).toBe('2026-12-01')
    expect(consumeDailyCap).toHaveBeenCalledTimes(1)
    expect(analizarCompatibilidadVacante).not.toHaveBeenCalled()
  })

  test('admin.knowledge.js no interpola err.message en 500', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/modules/admin/admin.knowledge.js'), 'utf8')
    expect(src).not.toContain('${err.message}')
  })
})
