const express = require('express')
const request = require('supertest')

const mockSupabaseFrom = jest.fn()

jest.mock('../../src/lib/supabase', () => ({
  supabase: {},
  supabaseAdmin: {
    from: (...args) => mockSupabaseFrom(...args),
  },
}))

jest.mock('../../src/middleware/auth', () => (req, _res, next) => {
  const aal = req.headers['x-test-aal'] || 'aal2'
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(JSON.stringify({ sub: 'test', aal })).toString('base64url')
  req.user = { id: req.headers['x-test-user-id'] || '00000000-0000-4000-8000-000000000010' }
  req.token = `${header}.${payload}.sig`
  next()
})

jest.mock('../../src/middleware/requireStaffPermission', () => {
  const { hasStaffPermission } = require('../../src/modules/identity/staffPermissions')
  return (permission) => (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const actualRole = req.headers['x-test-role'] || 'super_admin'
    const perms = Array.isArray(permission) ? permission : [permission]
    if (!perms.some((p) => hasStaffPermission(actualRole, p))) {
      return res.status(403).json({ error: 'Forbidden' })
    }
    req.staffRole = actualRole
    next()
  }
})

jest.mock('../../src/middleware/dailyCap', () => ({
  dailyCap: (_req, _res, next) => next(),
}))

jest.mock('../../src/platform/ai/complete', () => ({
  complete: jest.fn(),
}))

jest.mock('../../src/platform/email/client', () => ({
  resend: { emails: { send: jest.fn(async () => ({ data: { id: 'mkt-mail-1' } })) } },
  FROM_EMAIL: 'noreply@elvia.lat',
  escapeHtml: (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;'),
}))

jest.mock('../../src/modules/admin/audit.service', () => {
  const actual = jest.requireActual('../../src/modules/admin/audit.service')
  return {
    ...actual,
    recordAuditEvent: jest.fn(async () => {}),
  }
})

const auth = require('../../src/middleware/auth')
const { complete } = require('../../src/platform/ai/complete')
const { TASKS, resolve } = require('../../src/platform/ai/policy')
const { resend } = require('../../src/platform/email/client')
const { recordAuditEvent } = require('../../src/modules/admin/audit.service')
const marketingRouter = require('../../src/modules/admin/admin.marketing')
const publicRouter = require('../../src/routes/public')

function makeChain(result, opsLog = []) {
  const chain = {
    then: (onFulfilled, onRejected) => Promise.resolve(result).then(onFulfilled, onRejected),
  }
  for (const method of ['select', 'eq', 'in', 'is', 'lt', 'neq', 'order', 'range', 'limit', 'maybeSingle', 'single', 'insert', 'update', 'upsert', 'delete']) {
    chain[method] = jest.fn((...args) => {
      opsLog.push([method, ...args])
      return chain
    })
  }
  return chain
}

const app = express()
app.use(express.json())
app.use('/api/admin/marketing', auth, marketingRouter)
app.use('/api/public', publicRouter)

const savedEnv = { ...process.env }

beforeEach(() => {
  jest.clearAllMocks()
  process.env = { ...savedEnv }
})

afterAll(() => {
  process.env = savedEnv
})

describe('Super Admin v2 Fase 5 — ELVIA Marketing & GTM Studio', () => {
  test('AI policy registra MARKETING_CONTENT_FACTORY y MARKETING_CREATIVE_DIRECTOR en Claude Sonnet con piiLock=true y neutralSpanish=true', () => {
    const cf = resolve(TASKS.MARKETING_CONTENT_FACTORY)
    const cd = resolve(TASKS.MARKETING_CREATIVE_DIRECTOR)
    expect(cf.provider).toBe('claude')
    expect(cf.piiLock).toBe(true)
    expect(cf.neutralSpanish).toBe(true)
    expect(cd.provider).toBe('claude')
    expect(cd.piiLock).toBe(true)
    expect(cd.neutralSpanish).toBe(true)
  })

  test('Fábrica Editorial: /content/ai-generate filtra citas alucinadas no devueltas por Firecrawl, limpia ELVIA®/Optima, y /api/public/content expone solo published', async () => {
    process.env.FIRECRAWL_API_KEY = 'fc-test-key'
    const originalFetch = global.fetch
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        data: [
          {
            title: 'Tendencias de Empleabilidad 2026',
            url: 'https://www.weforum.org/reports/future-of-jobs-2026',
            description: 'Habilidades clave para transición ejecutiva.',
          },
        ],
      }),
    }))

    complete.mockResolvedValueOnce(
      JSON.stringify({
        slug: 'guia-transicion-ejecutiva',
        read_minutes: 6,
        tags: ['empleabilidad', 'linkedin'],
        title_es: 'Guía de transición ejecutiva con ELVIA® y Optima',
        title_en: 'Executive Transition Guide with ELVIA®',
        summary_es: 'Cómo estructurar tus primeros 30 días de búsqueda estratégica.',
        summary_en: 'How to structure your first 30 days of strategic search.',
        sections_es: [{ t: 'intro', v: 'En ELVIA® cuentas con acompañamiento integral.' }],
        sections_en: [{ t: 'intro', v: 'At ELVIA you have comprehensive guidance.' }],
        infographic_spec: {
          eyebrow: 'ELVIA® · Estudio',
          headline: '3 pilares de recolocación',
          stats: [{ value: 'Paso 1', label: 'Autoconocimiento' }],
          takeaways: ['Optimiza tu perfil en LinkedIn® Pro.'],
        },
        citations: [
          { title: 'Fuente real', url: 'https://www.weforum.org/reports/future-of-jobs-2026', publisher: 'weforum.org' },
          { title: 'URL inventada por LLM', url: 'https://fake-hallucinated-study.example/report', publisher: 'fake' },
        ],
      })
    )

    try {
      const genRes = await request(app)
        .post('/api/admin/marketing/content/ai-generate')
        .set('x-test-role', 'marketing')
        .send({
          kind: 'infographic',
          category: 'LinkedIn',
          topic: 'Estrategia de transición ejecutiva 2026',
          useWebResearch: true,
        })
        .expect(200)

      expect(genRes.body.researchUsed).toBe(true)
      expect(genRes.body.draft.title_es).toBe('Guía de transición ejecutiva con ELVIA y ELVIA')
      expect(genRes.body.draft.title_es).not.toContain('ELVIA®')
      expect(genRes.body.draft.title_es).not.toContain('Optima')
      // Cita inventada descartada; solo sobrevive la URL verificada de Firecrawl
      expect(genRes.body.draft.citations).toHaveLength(1)
      expect(genRes.body.draft.citations[0].url).toBe('https://www.weforum.org/reports/future-of-jobs-2026')
    } finally {
      global.fetch = originalFetch
    }

    // Catálogo público /api/public/content filtra estrictamente status = 'published'
    const publicOps = []
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain(
        {
          data: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              kind: 'article',
              slug: 'guia-linkedin',
              category: 'LinkedIn',
              title_es: 'Optimiza LinkedIn® Pro',
              summary_es: 'Resumen ejecutivo',
              sections_es: [],
            },
          ],
          error: null,
        },
        publicOps
      )
    )

    const pubRes = await request(app).get('/api/public/content?kind=article').expect(200)
    expect(pubRes.body.items).toHaveLength(1)
    expect(publicOps).toContainEqual(['eq', 'status', 'published'])
    expect(publicOps).toContainEqual(['eq', 'kind', 'article'])
  })

  test('RBAC estricto en CRM de Leads B2B: finance y support reciben 403; KAM solo ve sus leads asignados y solo puede editar stage/notes propios; CS es solo lectura', async () => {
    const kamUserId = '00000000-0000-4000-8000-000000000055'
    const leadId = '22222222-2222-4222-8222-222222222222'

    for (const deniedRole of ['finance', 'support']) {
      await request(app).get('/api/admin/marketing/leads').set('x-test-role', deniedRole).expect(403)
      await request(app).get('/api/admin/marketing/overview').set('x-test-role', deniedRole).expect(403)
    }

    // KAM en GET /leads filtra obligatoriamente por assigned_kam_id = req.user.id
    const kamGetOps = []
    mockSupabaseFrom.mockImplementationOnce(() => makeChain({ data: [], error: null }, kamGetOps))
    await request(app)
      .get('/api/admin/marketing/leads')
      .set('x-test-role', 'kam')
      .set('x-test-user-id', kamUserId)
      .expect(200)
    expect(kamGetOps).toContainEqual(['eq', 'assigned_kam_id', kamUserId])

    // KAM intentando reasignar assigned_kam_id -> 403
    await request(app)
      .patch(`/api/admin/marketing/leads/${leadId}`)
      .set('x-test-role', 'kam')
      .set('x-test-user-id', kamUserId)
      .send({ assigned_kam_id: null })
      .expect(403)

    // KAM intentando actualizar stage en lead ajeno -> 403
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain({ data: { id: leadId, assigned_kam_id: 'otro-kam-uuid', stage: 'new' }, error: null })
    )
    await request(app)
      .patch(`/api/admin/marketing/leads/${leadId}`)
      .set('x-test-role', 'kam')
      .set('x-test-user-id', kamUserId)
      .send({ stage: 'contacted' })
      .expect(403)

    // KAM actualizando stage y notes en lead propio -> 200
    mockSupabaseFrom
      .mockImplementationOnce(() => makeChain({ data: { id: leadId, assigned_kam_id: kamUserId, stage: 'new' }, error: null }))
      .mockImplementationOnce(() => makeChain({ data: { id: leadId, assigned_kam_id: kamUserId, stage: 'demo_scheduled', notes: 'Demo jueves' }, error: null }))
    const kamPatch = await request(app)
      .patch(`/api/admin/marketing/leads/${leadId}`)
      .set('x-test-role', 'kam')
      .set('x-test-user-id', kamUserId)
      .send({ stage: 'demo_scheduled', notes: 'Demo jueves' })
      .expect(200)
    expect(kamPatch.body.lead.stage).toBe('demo_scheduled')

    // customer_success recibe 403 al intentar mutar leads
    await request(app)
      .patch(`/api/admin/marketing/leads/${leadId}`)
      .set('x-test-role', 'customer_success')
      .send({ stage: 'contacted' })
      .expect(403)
  })

  test('Webhook Meta/WhatsApp (/api/public/webhooks/leads) es fail-closed sin secreto, valida credencial timing-safe, maneja duplicados 23505 y hashea email en auditoría', async () => {
    delete process.env.MARKETING_WEBHOOK_SECRET
    delete process.env.MARKETING_WEBHOOK_VERIFY_TOKEN

    // Fail-closed 503 sin variables configuradas
    await request(app).get('/api/public/webhooks/leads?hub.mode=subscribe&hub.verify_token=x&hub.challenge=123').expect(503)
    await request(app)
      .post('/api/public/webhooks/leads')
      .send({ company_name: 'Beta SA', contact_name: 'Carlos Ruiz' })
      .expect(503)

    process.env.MARKETING_WEBHOOK_VERIFY_TOKEN = 'verify-tok-secret'
    process.env.MARKETING_WEBHOOK_SECRET = 'webhook-ingest-secret'

    // Verificación Meta challenge
    await request(app)
      .get('/api/public/webhooks/leads?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=98765')
      .expect(403)
    const challengeRes = await request(app)
      .get('/api/public/webhooks/leads?hub.mode=subscribe&hub.verify_token=verify-tok-secret&hub.challenge=98765')
      .expect(200)
    expect(challengeRes.text).toBe('98765')

    // Secret incorrecto -> 401
    await request(app)
      .post('/api/public/webhooks/leads')
      .set('x-elvia-webhook-secret', 'bad-secret')
      .send({ company_name: 'Beta SA', contact_name: 'Carlos Ruiz' })
      .expect(401)

    // Ingesta válida -> 201 + email hasheado en auditoría
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain({ data: { id: 'lead-wh-1', source: 'whatsapp', stage: 'new' }, error: null })
    )
    const whRes = await request(app)
      .post('/api/public/webhooks/leads')
      .set('x-elvia-webhook-secret', 'webhook-ingest-secret')
      .send({
        company_name: 'Grupo Andino',
        contact_name: 'Mariana Torres',
        contact_email: 'mariana@grupoandino.com',
        source: 'whatsapp',
        external_lead_id: 'wa-msg-9001',
      })
      .expect(201)
    expect(whRes.body).toEqual({ ok: true, duplicate: false, leadId: 'lead-wh-1' })

    const auditCall = recordAuditEvent.mock.calls.find((c) => c[0].action === 'marketing.lead_webhook_ingested')
    expect(auditCall[0].metadata.contact_email_hash).toMatch(/^hmac:/)
    expect(JSON.stringify(auditCall[0].metadata)).not.toContain('mariana@grupoandino.com')

    // Reintento idempotente (23505) -> 200 duplicate: true
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain({ data: null, error: { code: '23505' } })
    )
    const dupRes = await request(app)
      .post('/api/public/webhooks/leads')
      .set('x-elvia-webhook-secret', 'webhook-ingest-secret')
      .send({
        company_name: 'Grupo Andino',
        contact_name: 'Mariana Torres',
        source: 'whatsapp',
        external_lead_id: 'wa-msg-9001',
      })
      .expect(200)
    expect(dupRes.body.duplicate).toBe(true)
  })

  test('Campañas Email B2B: exige PUBLIC_API_URL (M3), exige MFA AAL2 (L6), usa MARKETING_FROM_EMAIL, pagina segmentos >100 leads, recupera sending atascado (M2) y aplica baja RFC 8058 solo en POST (M1)', async () => {
    process.env.MARKETING_FROM_EMAIL = 'ELVIA <hola@comunidad.elvia.lat>'
    delete process.env.PUBLIC_API_URL
    delete process.env.API_URL
    const campaignId = '33333333-3333-4333-8333-333333333333'
    const unsubToken = '44444444-4444-4444-8444-444444444444'

    // 0a (L6): sin AAL2 (aal1) recibe 403 MFA_REQUIRED antes de ejecutar envío
    await request(app)
      .post(`/api/admin/marketing/email-campaigns/${campaignId}/send`)
      .set('x-test-role', 'marketing')
      .set('x-test-aal', 'aal1')
      .expect(403)

    // 0b (M3): sin PUBLIC_API_URL ni API_URL responde 503 fail-closed
    await request(app)
      .post(`/api/admin/marketing/email-campaigns/${campaignId}/send`)
      .set('x-test-role', 'marketing')
      .expect(503)

    process.env.PUBLIC_API_URL = 'https://staging-api.elvia.lat'

    // 1. Si ya fue enviada, lock optimista devuelve null -> 409
    mockSupabaseFrom
      .mockImplementationOnce(() => makeChain({ data: null, error: null }))
      .mockImplementationOnce(() => makeChain({ data: { id: campaignId, status: 'sent', updated_at: new Date().toISOString() }, error: null }))
    await request(app)
      .post(`/api/admin/marketing/email-campaigns/${campaignId}/send`)
      .set('x-test-role', 'marketing')
      .expect(409)

    // 2 (M2): Envío válido paginando segmento de >100 leads (100 en página 1 + 20 en página 2 = 120) y recuperando campaña atascada en `sending` >10 min
    const staleIso = new Date(Date.now() - 15 * 60 * 1000).toISOString()
    const page1Leads = Array.from({ length: 100 }, (_, i) => ({
      id: `lead-p1-${i}`,
      company_name: 'Corporativo Pacífico',
      contact_name: 'Elena Soto',
      contact_email: `elena${i}@pacifico.com`,
      unsubscribe_token: unsubToken,
    }))
    const page2Leads = Array.from({ length: 20 }, (_, i) => ({
      id: `lead-p2-${i}`,
      company_name: 'Grupo Sur',
      contact_name: 'Diego Vega',
      contact_email: `diego${i}@gruposur.com`,
      unsubscribe_token: unsubToken,
    }))

    const leadsOps = []
    mockSupabaseFrom
      // Intento de lock inicial como draft -> null (porque quedó en sending hace 15 min)
      .mockImplementationOnce(() => makeChain({ data: null, error: null }))
      // Lectura de estado existente -> sending atascado
      .mockImplementationOnce(() => makeChain({ data: { id: campaignId, status: 'sending', updated_at: staleIso }, error: null }))
      // Recuperación atómica de sending atascado
      .mockImplementationOnce(() =>
        makeChain({
          data: {
            id: campaignId,
            name: 'Q4 CHRO Outbound',
            subject: 'Acompañamiento ejecutivo para {{empresa}}',
            preheader: 'Guía B2B',
            body_markdown: 'Hola {{nombre}},\n\nTe compartimos nuestro benchmark para {{empresa}}.',
            cta_label: 'Agendar conversación',
            cta_url: 'https://elvia.lat/acceso-empresas',
            locale: 'es',
            audience_filter: { stages: ['new', 'contacted'] },
            status: 'sending',
          },
          error: null,
        })
      )
      // Página 1 (0..99)
      .mockImplementationOnce((table) => {
        expect(table).toBe('marketing_b2b_leads')
        return makeChain({ data: page1Leads, error: null }, leadsOps)
      })
      // Página 2 (100..199)
      .mockImplementationOnce((table) => {
        expect(table).toBe('marketing_b2b_leads')
        return makeChain({ data: page2Leads, error: null }, leadsOps)
      })
      // Heartbeat N1 al cumplir 100 envíos
      .mockImplementationOnce((table) => {
        expect(table).toBe('marketing_email_campaigns')
        return makeChain({ data: null, error: null })
      })
      // Cierre campaña
      .mockImplementationOnce(() =>
        makeChain({
          data: { id: campaignId, status: 'sent', sent_count: 120, failed_count: 0 },
          error: null,
        })
      )

    const sendRes = await request(app)
      .post(`/api/admin/marketing/email-campaigns/${campaignId}/send`)
      .set('x-test-role', 'marketing')
      .expect(200)

    expect(sendRes.body.sentCount).toBe(120)
    expect(leadsOps).toContainEqual(['is', 'unsubscribed_at', null])
    expect(resend.emails.send).toHaveBeenCalledTimes(120)
    const mailArgs = resend.emails.send.mock.calls[0][0]
    expect(mailArgs.from).toBe('ELVIA <hola@comunidad.elvia.lat>')
    expect(mailArgs.subject).toBe('Acompañamiento ejecutivo para Corporativo Pacífico')
    expect(mailArgs.html).toContain('Elena Soto')
    expect(mailArgs.html).toContain('Corporativo Pacífico')
    expect(mailArgs.headers['List-Unsubscribe']).toBe(`<https://staging-api.elvia.lat/api/public/marketing/unsubscribe/${unsubToken}>`)

    // 3 (M1): GET /api/public/marketing/unsubscribe/:token NO muta estado en BD (protege contra Safe Links / Proofpoint)
    mockSupabaseFrom.mockClear()
    const getUnsubRes = await request(app)
      .get(`/api/public/marketing/unsubscribe/${unsubToken}`)
      .expect(200)
    expect(getUnsubRes.text).toContain('<form method="POST"')
    expect(mockSupabaseFrom).not.toHaveBeenCalled()

    // POST /api/public/marketing/unsubscribe/:token sí aplica unsubscribed_at sin exponer PII
    const unsubOps = []
    mockSupabaseFrom.mockImplementationOnce(() => makeChain({ data: null, error: null }, unsubOps))
    const postUnsubRes = await request(app)
      .post(`/api/public/marketing/unsubscribe/${unsubToken}`)
      .set('Accept', 'text/html')
      .expect(200)
    expect(postUnsubRes.text).toContain('Baja confirmada')
    expect(postUnsubRes.text).not.toContain('elena0@pacifico.com')
    expect(unsubOps).toContainEqual(['eq', 'unsubscribe_token', unsubToken])
  })

  test('L1 + L2 + L3: previene carrera TOCTOU si el lead se reasigna durante PATCH de KAM y rechaza http:// inseguro en cover_image_url / citations', async () => {
    const kamUserId = '00000000-0000-4000-8000-000000000055'
    const leadId = '22222222-2222-4222-8222-222222222229'

    // L1: SELECT inicial ve el lead asignado al KAM, pero entre SELECT y UPDATE otro admin lo reasigna -> UPDATE con .eq('assigned_kam_id', kamUserId) devuelve null -> 403
    const updateOps = []
    mockSupabaseFrom
      .mockImplementationOnce(() => makeChain({ data: { id: leadId, assigned_kam_id: kamUserId, stage: 'new' }, error: null }))
      .mockImplementationOnce(() => makeChain({ data: null, error: null }, updateOps))

    await request(app)
      .patch(`/api/admin/marketing/leads/${leadId}`)
      .set('x-test-role', 'kam')
      .set('x-test-user-id', kamUserId)
      .send({ stage: 'contacted' })
      .expect(403)
    expect(updateOps).toContainEqual(['eq', 'assigned_kam_id', kamUserId])

    // L2 + L3: cover_image_url y citations[].url con http:// son rechazadas con 400
    await request(app)
      .post('/api/admin/marketing/content')
      .set('x-test-role', 'marketing')
      .send({
        kind: 'infographic',
        title_es: 'Infografía prueba HTTPS',
        summary_es: 'Resumen válido para prueba de seguridad.',
        cover_image_url: 'http://insecure.example.com/banner.png',
      })
      .expect(400)

    await request(app)
      .post('/api/admin/marketing/content')
      .set('x-test-role', 'marketing')
      .send({
        kind: 'article',
        title_es: 'Artículo prueba citas HTTPS',
        summary_es: 'Resumen válido para prueba de citas.',
        citations: [{ title: 'Cita insegura', url: 'http://insecure.example.com/study' }],
      })
      .expect(400)
  })

  test('Gobernanza de Landing Pública: GET /api/public/landing-config y GET/PUT /api/admin/marketing/landing-experience con Zod y RBAC', async () => {
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain({
        data: [
          { config_key: 'seo_title', config_value: 'ELVIA Corporativo' },
          { config_key: 'landing_edition', config_value: 'executive' },
          { config_key: 'landing_focus', config_value: 'exec_transition' },
        ],
        error: null,
      })
    )

    const pubRes = await request(app).get('/api/public/landing-config').expect(200)
    expect(pubRes.body).toEqual({
      seo_title: 'ELVIA Corporativo',
      seo_meta_description: '',
      landing_edition: 'executive',
      landing_focus: 'exec_transition',
    })

    // finance y support no tienen marketing:manage -> 403
    await request(app)
      .put('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'finance')
      .send({ landing_edition: 'editorial', landing_focus: 'hr_corporate' })
      .expect(403)

    await request(app)
      .put('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'support')
      .send({ landing_edition: 'editorial', landing_focus: 'hr_corporate' })
      .expect(403)

    // sin MFA AAL2 -> 403
    await request(app)
      .put('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'marketing')
      .set('x-test-aal', 'aal1')
      .send({ landing_edition: 'editorial', landing_focus: 'hr_corporate' })
      .expect(403)

    // GET /landing-experience descarta valores fuera de enum y maneja error 503
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain({
        data: [
          { config_key: 'landing_edition', config_value: 'unknown' },
          { config_key: 'landing_focus', config_value: 'invalid' },
        ],
        error: null,
      })
    )
    const expFallback = await request(app)
      .get('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'marketing')
      .expect(200)
    expect(expFallback.body).toEqual({
      landing_edition: 'editorial',
      landing_focus: 'hr_corporate',
    })

    mockSupabaseFrom.mockImplementationOnce(() => makeChain({ data: null, error: new Error('db_down') }))
    await request(app)
      .get('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'marketing')
      .expect(503)

    // GET /api/public/landing-config descarta valores inválidos y vuelve a defaults ante fallo BD
    mockSupabaseFrom.mockImplementationOnce(() =>
      makeChain({
        data: [{ config_key: 'landing_edition', config_value: 'neon' }],
        error: null,
      })
    )
    const pubSanitized = await request(app).get('/api/public/landing-config').expect(200)
    expect(pubSanitized.body.landing_edition).toBe('editorial')

    mockSupabaseFrom.mockImplementationOnce(() => makeChain({ data: null, error: new Error('db_down') }))
    const pubErrFallback = await request(app).get('/api/public/landing-config').expect(200)
    expect(pubErrFallback.body).toEqual({
      seo_title: '',
      seo_meta_description: '',
      landing_edition: 'editorial',
      landing_focus: 'hr_corporate',
    })

    // edición desconocida -> 400
    await request(app)
      .put('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'marketing')
      .send({ landing_edition: 'neon-dark', landing_focus: 'hr_corporate' })
      .expect(400)

    const upsertOps = []
    mockSupabaseFrom.mockImplementationOnce(() => makeChain({ data: null, error: null }, upsertOps))
    const putRes = await request(app)
      .put('/api/admin/marketing/landing-experience')
      .set('x-test-role', 'marketing')
      .send({ landing_edition: 'editorial', landing_focus: 'hr_corporate' })
      .expect(200)
    expect(putRes.body).toEqual({
      ok: true,
      landing_edition: 'editorial',
      landing_focus: 'hr_corporate',
    })
    expect(upsertOps[0][0]).toBe('upsert')
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'marketing',
        action: 'marketing.landing_experience_updated',
        metadata: { landing_edition: 'editorial', landing_focus: 'hr_corporate' },
      }),
      expect.any(Object)
    )
  })
})
