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
  test('cv.routes, jobs.routes y notifications.routes montan rate-limit y dailyCap en rutas críticas', () => {
    const cvRoutes = fs.readFileSync(path.join(__dirname, '../src/modules/cv/cv.routes.js'), 'utf8')
    const jobsRoutes = fs.readFileSync(path.join(__dirname, '../src/modules/jobs/jobs.routes.js'), 'utf8')
    const notifRoutes = fs.readFileSync(path.join(__dirname, '../src/modules/notifications/notifications.routes.js'), 'utf8')

    expect(cvRoutes).toMatch(/post\(['"]\/extract-profile['"],.*limiterResumen.*dailyCap/)
    expect(cvRoutes).toMatch(/post\(['"]\/infografia-proyecto['"],.*limiterResumen.*dailyCap/)
    expect(cvRoutes).toMatch(/post\(['"]\/oferta-valor-ia['"],.*limiterResumen.*dailyCap/)

    expect(jobsRoutes).toMatch(/post\(['"]\/fetch-url['"],.*limiterMatch/)
    expect(jobsRoutes).toMatch(/post\(['"]\/compatibility['"],.*limiterMatch.*dailyCap/)

    expect(notifRoutes).toMatch(/post\(['"]\/send-cv['"],.*limiterMatch/)
  })

  test('fusionarResumen no filtra err.message interno en respuesta 500', async () => {
    jest.resetModules()
    jest.doMock('../src/platform/ai', () => ({
      fusionarResumen: jest.fn().mockRejectedValue(new Error('internal_secret_api_key_trace')),
      optimizarResumen: jest.fn().mockRejectedValue(new Error('internal_secret_trace')),
      optimizarDescripcionExp: jest.fn(),
      generarInfografiaProyecto: jest.fn(),
      generarOfertaValorIA: jest.fn(),
      generarCartaPresentacion: jest.fn(),
      extractProfileFromCV: jest.fn(),
      optimizeCV: jest.fn(),
      matchCVToJob: jest.fn(),
      generateInfographic: jest.fn(),
    }))
    const { fusionarResumen } = require('../src/modules/cv/cv.controller')
    const app = express()
    app.use(express.json())
    app.post('/fusionar', fusionarResumen)

    const res = await request(app)
      .post('/fusionar')
      .send({ cv_resumen: 'Resumen base', oferta_valor: 'Oferta base' })

    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('internal_secret_api_key_trace')
  })

  test('admin.knowledge.js no interpola err.message en 500', () => {
    const src = fs.readFileSync(path.join(__dirname, '../src/modules/admin/admin.knowledge.js'), 'utf8')
    expect(src).not.toContain('${err.message}')
  })
})
