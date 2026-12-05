const express = require('express')
const { z } = require('zod')
const { supabaseAdmin } = require('../../lib/supabase')
const { validate } = require('../../middleware/validate')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const requireMFA = require('../../middleware/requireMFA')
const { dailyCap } = require('../../middleware/dailyCap')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { complete } = require('../../platform/ai/complete')
const { TASKS } = require('../../platform/ai/policy')
const { resend, FROM_EMAIL } = require('../../platform/email/client')
const { buildMarketingCampaignEmail } = require('../../platform/email/tenancy')
const { recordAuditEvent, hashIdentifier } = require('./audit.service')

const keys = ['seo_title', 'seo_meta_description']
const LANDING_EDITIONS = ['editorial', 'executive']
const LANDING_FOCUSES = ['hr_corporate', 'exec_transition']
const CONTENT_KINDS = ['article', 'infographic']
const CONTENT_STATUSES = ['draft', 'published', 'archived']
const CONTENT_CATEGORIES = ['Entrevistas', 'LinkedIn', 'CV', 'Networking', 'Empleabilidad', 'Bienestar']
const SOCIAL_CHANNELS = ['linkedin', 'instagram', 'youtube', 'newsletter', 'webinar']
const SOCIAL_FORMATS = ['post', 'carousel', 'video_script', 'article', 'event']
const SOCIAL_STATUSES = ['idea', 'draft', 'approved', 'scheduled', 'published']
const LEAD_SOURCES = ['manual', 'web_form', 'meta_ads', 'whatsapp', 'linkedin', 'referral', 'event']
const LEAD_STAGES = ['new', 'contacted', 'demo_scheduled', 'proposal', 'won', 'lost']
const PLAYBOOK_CATEGORIES = ['outbound_sequence', 'discovery_script', 'objection_handling', 'expansion_upsell', 'launch_checklist']
const KAM_ASSIGNEE_ROLES = ['super_admin', 'kam']
const MAX_CAMPAIGN_RECIPIENTS = 1000
const STALE_SENDING_MS = 10 * 60 * 1000
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const EMAIL_CHECK_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const router = express.Router()

const requireStepUpMFA = (req, res, next) => {
  if (typeof requireMFA.verifyAal2 === 'function') return requireMFA.verifyAal2(req, res, next)
  if (typeof requireMFA.requireSuperAdminMFA === 'function') return requireMFA.requireSuperAdminMFA(req, res, next)
  return next()
}

function slugifyText(raw, fallback = 'recurso-elvia') {
  const base = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
  return base.length >= 3 ? base : fallback
}

function isValidHttpUrl(val) {
  try {
    const parsed = new URL(String(val).trim())
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function isStrictHttpsUrl(val) {
  try {
    const parsed = new URL(String(val).trim())
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(isValidHttpUrl, { message: 'URL inválida (debe iniciar con https:// o http://)' })
  .nullable()
  .optional()

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine(isStrictHttpsUrl, { message: 'URL inválida (debe iniciar con https://)' })
  .nullable()
  .optional()

function stripUnverifiedUrls(str, allowedUrlSet = new Set()) {
  return String(str || '').replace(/https?:\/\/[^\s)\]]+/gi, (match) =>
    allowedUrlSet.has(match) ? match : ''
  ).replace(/\s{2,}/g, ' ').trim()
}

function sanitizeBranding(str) {
  return String(str || '')
    .replace(/ELVIA\s*®/gi, 'ELVIA')
    .replace(/\bOptima\b/gi, 'ELVIA')
}

function extractJsonObject(rawText) {
  const text = String(rawText || '').trim()
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : text
  const firstBrace = candidate.indexOf('{')
  const lastBrace = candidate.lastIndexOf('}')
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('invalid_ai_json')
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1))
}

async function researchVerifiedSources(topic) {
  const apiKey = (process.env.FIRECRAWL_API_KEY || '').trim()
  if (!apiKey || typeof fetch !== 'function') {
    return { researchUsed: false, sources: [] }
  }
  try {
    const res = await fetch('https://api.firecrawl.dev/v1/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: `${topic} empleabilidad recursos humanos LATAM`, limit: 4 }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(7000) : undefined,
    })
    if (!res.ok) return { researchUsed: false, sources: [] }
    const json = await res.json().catch(() => null)
    const rawItems = Array.isArray(json?.data) ? json.data : []
    const sources = []
    for (const item of rawItems) {
      const urlStr = String(item?.url || '').trim()
      try {
        const parsed = new URL(urlStr)
        if (parsed.protocol !== 'https:') continue
        sources.push({
          title: sanitizeBranding(item?.title || parsed.hostname).slice(0, 160),
          url: parsed.toString(),
          publisher: parsed.hostname.replace(/^www\./, '').slice(0, 80),
          snippet: sanitizeBranding(item?.description || item?.markdown || '').slice(0, 280),
        })
      } catch {
        // Ignorar URL malformada
      }
      if (sources.length >= 4) break
    }
    return { researchUsed: sources.length > 0, sources }
  } catch {
    return { researchUsed: false, sources: [] }
  }
}

// ── 1. SEO & Campañas de Activación B2B (retrocompatibles Fase 1) ────────────
router.get('/seo', requireStaffPermission('marketing:view_assigned'), async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('landing_config')
      .select('config_key,config_value')
      .in('config_key', keys)
    if (error) throw error
    res.json(data)
  } catch {
    res.status(503).json({ error: 'No se pudo consultar la configuración SEO.' })
  }
})

router.put(
  '/seo',
  requireStaffPermission('marketing:manage'),
  validate(z.object({ config_key: z.enum(keys), config_value: z.string().max(1000) }).strict()),
  async (req, res) => {
    try {
      const { error } = await supabaseAdmin
        .from('landing_config')
        .upsert({ ...req.body, updated_at: new Date().toISOString() }, { onConflict: 'config_key' })
      if (error) throw error
      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.seo_updated',
          metadata: { config_key: req.body.config_key },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      res.json({ ok: true })
    } catch {
      res.status(503).json({ error: 'No se pudo guardar la configuración SEO.' })
    }
  }
)

router.get('/landing-experience', requireStaffPermission('marketing:view_assigned'), async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('landing_config')
      .select('config_key,config_value')
      .in('config_key', ['landing_edition', 'landing_focus'])
    if (error) throw error

    const rows = data || []
    const rawEdition = rows.find((r) => r.config_key === 'landing_edition')?.config_value
    const rawFocus = rows.find((r) => r.config_key === 'landing_focus')?.config_value

    res.json({
      landing_edition: LANDING_EDITIONS.includes(rawEdition) ? rawEdition : 'editorial',
      landing_focus: LANDING_FOCUSES.includes(rawFocus) ? rawFocus : 'hr_corporate',
    })
  } catch {
    res.status(503).json({ error: 'No se pudo consultar la apariencia de la Landing.' })
  }
})

router.put(
  '/landing-experience',
  requireStaffPermission('marketing:manage'),
  requireStepUpMFA,
  validate(
    z.object({
      landing_edition: z.enum(LANDING_EDITIONS),
      landing_focus: z.enum(LANDING_FOCUSES),
    }).strict()
  ),
  async (req, res) => {
    try {
      const now = new Date().toISOString()
      const { landing_edition, landing_focus } = req.body
      const { error } = await supabaseAdmin
        .from('landing_config')
        .upsert(
          [
            { config_key: 'landing_edition', config_value: landing_edition, updated_at: now },
            { config_key: 'landing_focus', config_value: landing_focus, updated_at: now },
          ],
          { onConflict: 'config_key' }
        )
      if (error) throw error

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.landing_experience_updated',
          metadata: { landing_edition, landing_focus },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      res.json({ ok: true, landing_edition, landing_focus })
    } catch {
      res.status(503).json({ error: 'No se pudo guardar la apariencia de la Landing.' })
    }
  }
)

router.get('/campaigns-summary', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    let query = supabaseAdmin
      .from('company_portfolio')
      .select('company_id,name,slug,is_active,has_contract,kam_id,seat_count,activated,pending,expired,available,default_locale')
      .order('name')

    if (req.staffRole === 'kam') {
      query = query.eq('kam_id', req.user.id)
    }

    const { data, error } = await query.range(0, 199)
    if (error) throw error

    const canViewClientIdentity = hasStaffPermission(req.staffRole, 'companies:view_assigned')
    const rawCampaigns = data || []
    const campaigns = canViewClientIdentity
      ? rawCampaigns
      : rawCampaigns.length === 0
        ? []
        : [
            rawCampaigns.reduce(
              (acc, c) => ({
                ...acc,
                seat_count: acc.seat_count + (Number(c.seat_count) || 0),
                activated: acc.activated + (Number(c.activated) || 0),
                pending: acc.pending + (Number(c.pending) || 0),
                expired: acc.expired + (Number(c.expired) || 0),
                available: acc.available + (Number(c.available) || 0),
              }),
              {
                company_id: 'global-b2b-aggregate',
                name: 'Consolidado Global Programas B2B',
                slug: null,
                is_active: true,
                has_contract: true,
                kam_id: null,
                seat_count: 0,
                activated: 0,
                pending: 0,
                expired: 0,
                available: 0,
                default_locale: null,
              }
            ),
          ]

    res.json({
      campaigns,
      canManageMarketing: hasStaffPermission(req.staffRole, 'marketing:manage'),
    })
  } catch {
    res.status(503).json({ error: 'No se pudo consultar el resumen de campañas por cliente.' })
  }
})

// ── 2. Resumen Ejecutivo de Marketing & GTM Studio ───────────────────────────
router.get('/overview', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    const canManage = hasStaffPermission(req.staffRole, 'marketing:manage')

    let leadsQ = supabaseAdmin
      .from('marketing_b2b_leads')
      .select('stage,contact_email,unsubscribed_at')
      .range(0, 1999)
    if (!canManage) {
      leadsQ = leadsQ.eq('assigned_kam_id', req.user.id)
    }

    let contentQ = supabaseAdmin
      .from('marketing_content_items')
      .select('kind,status')
      .range(0, 499)
    if (!canManage) {
      contentQ = contentQ.eq('status', 'published')
    }

    const socialQ = supabaseAdmin
      .from('marketing_social_posts')
      .select('status')
      .range(0, 499)

    const campaignsPromise = canManage
      ? supabaseAdmin.from('marketing_email_campaigns').select('status,sent_count').range(0, 499)
      : Promise.resolve({ data: [], error: null })

    const [leadsRes, contentRes, socialRes, emailRes] = await Promise.all([
      leadsQ,
      contentQ,
      socialQ,
      campaignsPromise,
    ])
    if (leadsRes.error || contentRes.error || socialRes.error || emailRes.error) {
      throw new Error('overview_query_failed')
    }

    const funnel = { new: 0, contacted: 0, demo_scheduled: 0, proposal: 0, won: 0, lost: 0, total: 0 }
    let optInLeads = 0
    for (const l of leadsRes.data || []) {
      if (l.stage && l.stage in funnel) funnel[l.stage] += 1
      funnel.total += 1
      if (l.contact_email && !l.unsubscribed_at) optInLeads += 1
    }

    const content = { publishedArticles: 0, publishedInfographics: 0, drafts: 0 }
    for (const item of contentRes.data || []) {
      if (item.status === 'published' && item.kind === 'article') content.publishedArticles += 1
      else if (item.status === 'published' && item.kind === 'infographic') content.publishedInfographics += 1
      else if (item.status === 'draft') content.drafts += 1
    }

    const social = { scheduled: 0, published: 0, drafts: 0 }
    for (const p of socialRes.data || []) {
      if (p.status === 'scheduled' || p.status === 'approved') social.scheduled += 1
      else if (p.status === 'published') social.published += 1
      else social.drafts += 1
    }

    let campaignsSent = 0
    let emailsDelivered = 0
    for (const c of emailRes.data || []) {
      if (c.status === 'sent') campaignsSent += 1
      emailsDelivered += Number(c.sent_count) || 0
    }

    res.json({
      funnel,
      content,
      social,
      email: {
        campaignsSent,
        emailsDelivered,
        optInLeads: canManage ? optInLeads : 0,
      },
      integrations: {
        senderDomainConfigured: Boolean((process.env.MARKETING_FROM_EMAIL || '').trim()),
        firecrawlConfigured: Boolean((process.env.FIRECRAWL_API_KEY || '').trim()),
        webhookConfigured: Boolean((process.env.MARKETING_WEBHOOK_SECRET || '').trim()),
      },
    })
  } catch {
    res.status(503).json({ error: 'No se pudo cargar el pulso de Marketing & GTM Studio.' })
  }
})

// ── 3. Fábrica Editorial (`Biblioteca` + `Infografías`) ─────────────────────
const sectionItemSchema = z.object({
  t: z.enum(['intro', 'h2', 'p', 'ul', 'ol', 'tip']),
  v: z.union([
    z.string().trim().min(1).max(3000),
    z.array(z.string().trim().min(1).max(600)).min(1).max(20),
  ]),
  title: z.string().trim().max(120).optional(),
}).strict()

const infographicSpecSchema = z.object({
  eyebrow: z.string().trim().max(100).optional(),
  headline: z.string().trim().min(3).max(180),
  subheadline: z.string().trim().max(320).optional(),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  stats: z.array(z.object({
    value: z.string().trim().min(1).max(40),
    label: z.string().trim().min(2).max(140),
  }).strict()).max(6).default([]),
  takeaways: z.array(z.string().trim().min(3).max(280)).max(8).default([]),
  footerSource: z.string().trim().max(200).optional(),
}).strict()

const citationItemSchema = z.object({
  title: z.string().trim().min(1).max(180),
  url: z.string().trim().max(500).refine(isStrictHttpsUrl, { message: 'URL de cita inválida (requiere https://)' }),
  publisher: z.string().trim().max(100).optional(),
  snippet: z.string().trim().max(320).optional(),
}).strict()

router.get('/content', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    const canManage = hasStaffPermission(req.staffRole, 'marketing:manage')
    let q = supabaseAdmin
      .from('marketing_content_items')
      .select('*')
      .order('created_at', { ascending: false })

    if (!canManage) {
      q = q.eq('status', 'published')
    } else if (req.query.status && CONTENT_STATUSES.includes(req.query.status)) {
      q = q.eq('status', req.query.status)
    }
    if (req.query.kind && CONTENT_KINDS.includes(req.query.kind)) {
      q = q.eq('kind', req.query.kind)
    }

    const { data, error } = await q.range(0, 99)
    if (error) throw error
    res.json({ items: data || [] })
  } catch {
    res.status(503).json({ error: 'No se pudo consultar el catálogo editorial.' })
  }
})

const aiGenerateContentSchema = z.object({
  kind: z.enum(CONTENT_KINDS),
  topic: z.string().trim().min(5).max(400),
  category: z.enum(CONTENT_CATEGORIES).default('LinkedIn'),
  useWebResearch: z.boolean().optional(),
}).strict()

router.post(
  '/content/ai-generate',
  requireStaffPermission('marketing:manage'),
  validate(aiGenerateContentSchema),
  dailyCap,
  async (req, res) => {
    try {
      const { kind, topic, category, useWebResearch = true } = req.body
      const research = useWebResearch ? await researchVerifiedSources(topic) : { researchUsed: false, sources: [] }
      const verifiedByUrl = new Map(research.sources.map((s) => [s.url, s]))

      const system = [
        'Eres el Director Editorial Ejecutivo de ELVIA, plataforma B2B de transición laboral y empleabilidad en Hispanoamérica.',
        'REGLAS ESTRICTAS DE MARCA E IDIOMA:',
        '- Usa siempre "ELVIA" (JAMÁS "ELVIA®" ni "Optima") y "LinkedIn® Pro" cuando menciones ese módulo.',
        '- Español neutro con tuteo estándar ("tú": tienes, cuentas, puedes, necesitas) y CERO voseo ("vos", "tenés", "podés").',
        '- Inglés corporativo internacional claro y natural en los campos *_en.',
        '- PROHIBIDO inventar URLs, estudios o porcentajes estadísticos no respaldados por las fuentes verificadas adjuntas. Si `verifiedSources` está vacío, usa `citations: []` y presenta principios ejecutivos prácticos sin atribuir cifras inventadas.',
        'Responde ÚNICAMENTE con un objeto JSON válido (sin texto adicional fuera del JSON) con esta estructura exacta:',
        '{"slug":"slug-en-minusculas","read_minutes":5,"tags":["tag1","tag2"],"title_es":"...","title_en":"...","summary_es":"...","summary_en":"...","sections_es":[{"t":"intro","v":"..."},{"t":"h2","v":"..."},{"t":"p","v":"..."},{"t":"ul","v":["...","..."]},{"t":"tip","title":"Consejo clave","v":"..."}],"sections_en":[{"t":"intro","v":"..."},{"t":"h2","v":"..."},{"t":"p","v":"..."}],"infographic_spec":{"eyebrow":"ELVIA · Inteligencia de Carrera","headline":"...","subheadline":"...","accentColor":"#14B8A6","stats":[{"value":"Paso 1","label":"..."},{"value":"Paso 2","label":"..."},{"value":"Paso 3","label":"..."}],"takeaways":["...","...","..."],"footerSource":"ELVIA · Guía Ejecutiva"},"citations":[{"title":"...","url":"https://...","publisher":"..."}]}',
      ].join('\n')

      const userPayload = JSON.stringify({
        kind,
        category,
        topic,
        verifiedSources: research.sources,
      })

      const rawReply = await complete({
        task: TASKS.MARKETING_CONTENT_FACTORY,
        maxTokens: 1800,
        locale: 'es',
        system,
        messages: [{ role: 'user', content: userPayload }],
      })

      const parsed = extractJsonObject(rawReply)
      const safeCitations = Array.isArray(parsed.citations)
        ? parsed.citations
            .filter((c) => c && typeof c.url === 'string' && verifiedByUrl.has(c.url))
            .map((c) => verifiedByUrl.get(c.url))
        : []

      const allowedUrlSet = new Set(research.sources.map((s) => s.url))
      const normalizeSections = (arr) =>
        Array.isArray(arr)
          ? arr
              .map((s) => sectionItemSchema.safeParse({
                t: s?.t,
                v: Array.isArray(s?.v)
                  ? s.v.map((x) => stripUnverifiedUrls(sanitizeBranding(x), allowedUrlSet).slice(0, 600))
                  : stripUnverifiedUrls(sanitizeBranding(s?.v), allowedUrlSet).slice(0, 2800),
                ...(s?.title ? { title: sanitizeBranding(s.title).slice(0, 120) } : {}),
              }))
              .filter((r) => r.success)
              .map((r) => r.data)
          : []

      let safeInfographic = null
      if (parsed.infographic_spec || kind === 'infographic') {
        const candidateSpec = infographicSpecSchema.safeParse({
          eyebrow: sanitizeBranding(parsed.infographic_spec?.eyebrow || 'ELVIA · Inteligencia de Carrera').slice(0, 100),
          headline: sanitizeBranding(parsed.infographic_spec?.headline || parsed.title_es || topic).slice(0, 180),
          subheadline: sanitizeBranding(parsed.infographic_spec?.subheadline || parsed.summary_es || '').slice(0, 320),
          accentColor: /^#[0-9A-Fa-f]{6}$/.test(parsed.infographic_spec?.accentColor || '')
            ? parsed.infographic_spec.accentColor
            : '#14B8A6',
          stats: Array.isArray(parsed.infographic_spec?.stats)
            ? parsed.infographic_spec.stats.slice(0, 4).map((st) => ({
                value: sanitizeBranding(st?.value || '•').slice(0, 40),
                label: sanitizeBranding(st?.label || topic).slice(0, 140),
              }))
            : [],
          takeaways: Array.isArray(parsed.infographic_spec?.takeaways)
            ? parsed.infographic_spec.takeaways.slice(0, 5).map((tk) => sanitizeBranding(tk).slice(0, 280))
            : [],
          footerSource: sanitizeBranding(parsed.infographic_spec?.footerSource || 'ELVIA · Estudio de Transición Laboral').slice(0, 200),
        })
        if (candidateSpec.success) safeInfographic = candidateSpec.data
      }

      const titleEs = sanitizeBranding(parsed.title_es || topic).trim().slice(0, 200)
      const summaryEs = sanitizeBranding(parsed.summary_es || topic).trim().slice(0, 600)

      res.json({
        researchUsed: research.researchUsed,
        draft: {
          kind,
          category,
          slug: slugifyText(parsed.slug || titleEs),
          read_minutes: Math.min(60, Math.max(1, Number(parsed.read_minutes) || 5)),
          tags: Array.isArray(parsed.tags)
            ? parsed.tags.slice(0, 6).map((t) => sanitizeBranding(t).toLowerCase().trim().slice(0, 32)).filter(Boolean)
            : [],
          title_es: titleEs,
          title_en: sanitizeBranding(parsed.title_en || '').trim().slice(0, 200),
          summary_es: summaryEs.length >= 5 ? summaryEs : `${summaryEs} · Guía ELVIA`,
          summary_en: sanitizeBranding(parsed.summary_en || '').trim().slice(0, 600),
          sections_es: normalizeSections(parsed.sections_es),
          sections_en: normalizeSections(parsed.sections_en),
          infographic_spec: safeInfographic,
          citations: safeCitations,
        },
      })
    } catch {
      res.status(502).json({ error: 'No se pudo generar el borrador editorial con IA. Intenta ajustar el tema.' })
    }
  }
)

const createContentSchema = z.object({
  kind: z.enum(CONTENT_KINDS),
  slug: z.string().trim().min(3).max(120).optional(),
  status: z.enum(CONTENT_STATUSES).default('draft'),
  category: z.enum(CONTENT_CATEGORIES).default('LinkedIn'),
  read_minutes: z.number().int().min(1).max(60).default(5),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  title_es: z.string().trim().min(3).max(200),
  title_en: z.string().trim().max(200).default(''),
  summary_es: z.string().trim().min(5).max(600),
  summary_en: z.string().trim().max(600).default(''),
  sections_es: z.array(sectionItemSchema).max(30).default([]),
  sections_en: z.array(sectionItemSchema).max(30).default([]),
  infographic_spec: infographicSpecSchema.nullable().optional(),
  cover_image_url: optionalHttpsUrl,
  citations: z.array(citationItemSchema).max(10).default([]),
}).strict()

router.post(
  '/content',
  requireStaffPermission('marketing:manage'),
  validate(createContentSchema),
  async (req, res) => {
    try {
      const body = req.body
      const slug = body.slug && SLUG_RE.test(body.slug) ? body.slug : slugifyText(body.slug || body.title_es)
      const now = new Date().toISOString()

      const { data, error } = await supabaseAdmin
        .from('marketing_content_items')
        .insert({
          kind: body.kind,
          slug,
          status: body.status,
          category: body.category,
          read_minutes: body.read_minutes,
          tags: body.tags,
          title_es: sanitizeBranding(body.title_es),
          title_en: sanitizeBranding(body.title_en),
          summary_es: sanitizeBranding(body.summary_es),
          summary_en: sanitizeBranding(body.summary_en),
          sections_es: body.sections_es,
          sections_en: body.sections_en,
          infographic_spec: body.infographic_spec || null,
          cover_image_url: body.cover_image_url || null,
          citations: body.citations,
          author_id: req.user?.id || null,
          published_at: body.status === 'published' ? now : null,
          updated_at: now,
        })
        .select('*')
        .single()

      if (error) {
        if (error.code === '23505') {
          return res.status(409).json({ error: 'Ya existe una pieza editorial con ese slug.' })
        }
        throw error
      }

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.content_created',
          targetType: 'marketing_content',
          targetId: data.id,
          metadata: { kind: data.kind, slug: data.slug, status: data.status },
          req,
          statusCode: 201,
        },
        { db: supabaseAdmin }
      )
      res.status(201).json({ item: data })
    } catch {
      res.status(503).json({ error: 'No se pudo guardar la pieza editorial.' })
    }
  }
)

const patchContentSchema = z.object({
  status: z.enum(CONTENT_STATUSES).optional(),
  category: z.enum(CONTENT_CATEGORIES).optional(),
  read_minutes: z.number().int().min(1).max(60).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  title_es: z.string().trim().min(3).max(200).optional(),
  title_en: z.string().trim().max(200).optional(),
  summary_es: z.string().trim().min(5).max(600).optional(),
  summary_en: z.string().trim().max(600).optional(),
  sections_es: z.array(sectionItemSchema).max(30).optional(),
  sections_en: z.array(sectionItemSchema).max(30).optional(),
  infographic_spec: infographicSpecSchema.nullable().optional(),
  cover_image_url: optionalHttpsUrl,
  citations: z.array(citationItemSchema).max(10).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: 'Sin cambios para aplicar' })

router.patch(
  '/content/:id',
  requireStaffPermission('marketing:manage'),
  validate(patchContentSchema),
  async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Identificador inválido' })
    }
    try {
      const { data: existing, error: findErr } = await supabaseAdmin
        .from('marketing_content_items')
        .select('id,status,published_at,slug,kind')
        .eq('id', req.params.id)
        .maybeSingle()
      if (findErr) throw findErr
      if (!existing) return res.status(404).json({ error: 'Pieza editorial no encontrada' })

      const now = new Date().toISOString()
      const patch = { ...req.body, updated_at: now }
      if (patch.title_es !== undefined) patch.title_es = sanitizeBranding(patch.title_es)
      if (patch.title_en !== undefined) patch.title_en = sanitizeBranding(patch.title_en)
      if (patch.summary_es !== undefined) patch.summary_es = sanitizeBranding(patch.summary_es)
      if (patch.summary_en !== undefined) patch.summary_en = sanitizeBranding(patch.summary_en)
      if (patch.status === 'published' && !existing.published_at) {
        patch.published_at = now
      }

      const { data, error } = await supabaseAdmin
        .from('marketing_content_items')
        .update(patch)
        .eq('id', existing.id)
        .select('*')
        .single()
      if (error) throw error

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.content_updated',
          targetType: 'marketing_content',
          targetId: existing.id,
          metadata: { slug: existing.slug, status: data.status },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      res.json({ item: data })
    } catch {
      res.status(503).json({ error: 'No se pudo actualizar la pieza editorial.' })
    }
  }
)

// ── 4. Calendario Social & Agente Director Creativo B2B ──────────────────────
const socialSlideSchema = z.object({
  heading: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(600),
}).strict()

router.get('/social', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    let q = supabaseAdmin
      .from('marketing_social_posts')
      .select('*')
      .order('scheduled_for', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })

    if (req.query.status && SOCIAL_STATUSES.includes(req.query.status)) {
      q = q.eq('status', req.query.status)
    }
    if (req.query.channel && SOCIAL_CHANNELS.includes(req.query.channel)) {
      q = q.eq('channel', req.query.channel)
    }

    const { data, error } = await q.range(0, 99)
    if (error) throw error
    res.json({ posts: data || [] })
  } catch {
    res.status(503).json({ error: 'No se pudo cargar el calendario de redes sociales.' })
  }
})

const creativeDirectorSchema = z.object({
  channel: z.enum(SOCIAL_CHANNELS),
  format: z.enum(SOCIAL_FORMATS).default('post'),
  brief: z.string().trim().min(5).max(800),
  locale: z.enum(['es', 'en']).default('es'),
}).strict()

router.post(
  '/creative-director',
  requireStaffPermission('marketing:manage'),
  validate(creativeDirectorSchema),
  dailyCap,
  async (req, res) => {
    try {
      const { channel, format, brief, locale } = req.body
      const system = locale === 'en'
        ? 'You are the Executive B2B Creative Director of ELVIA, an enterprise career transition and outplacement SaaS platform. Brand rules: Always write "ELVIA" (NEVER "ELVIA®" or "Optima") and "LinkedIn® Pro". Tone: empathetic, executive, authoritative, warm, zero corporate coldness, neutral international English. Return ONLY valid JSON: {"title":"...","body_copy":"...","slides":[{"heading":"Slide 1","body":"..."}],"campaign_tag":"b2b-outplacement"}'
        : 'Eres el Director Creativo B2B de ELVIA, plataforma líder de transición laboral y outplacement ejecutivo en Hispanoamérica. Reglas estrictas: usa siempre "ELVIA" (NUNCA "ELVIA®" ni "Optima") y "LinkedIn® Pro". Español neutro con tuteo cercano ("tú": tienes, puedes, cuentas) y CERO voseo. Sin frialdad corporativa ni promesas exageradas. Responde ÚNICAMENTE con un objeto JSON válido: {"title":"...","body_copy":"...","slides":[{"heading":"Lámina 1","body":"..."}],"campaign_tag":"transicion-laboral"}'

      const rawReply = await complete({
        task: TASKS.MARKETING_CREATIVE_DIRECTOR,
        maxTokens: 1100,
        locale,
        system,
        messages: [{ role: 'user', content: JSON.stringify({ channel, format, brief }) }],
      })

      const parsed = extractJsonObject(rawReply)
      const slides = Array.isArray(parsed.slides)
        ? parsed.slides
            .slice(0, 10)
            .map((s) => ({
              heading: sanitizeBranding(s?.heading || 'Idea clave').trim().slice(0, 160),
              body: sanitizeBranding(s?.body || '').trim().slice(0, 600),
            }))
            .filter((s) => s.body.length > 0)
        : []

      res.json({
        suggestion: {
          title: sanitizeBranding(parsed.title || brief).trim().slice(0, 200),
          body_copy: sanitizeBranding(parsed.body_copy || brief).trim().slice(0, 5000),
          slides,
          campaign_tag: slugifyText(parsed.campaign_tag || channel, 'gtm-elvia').slice(0, 80),
        },
      })
    } catch {
      res.status(502).json({ error: 'El Director Creativo IA no pudo generar la propuesta en este momento.' })
    }
  }
)

const createSocialSchema = z.object({
  channel: z.enum(SOCIAL_CHANNELS),
  format: z.enum(SOCIAL_FORMATS).default('post'),
  status: z.enum(SOCIAL_STATUSES).default('draft'),
  scheduled_for: z.string().datetime({ offset: true }).nullable().optional(),
  title: z.string().trim().min(3).max(200),
  body_copy: z.string().trim().min(5).max(5000),
  slides: z.array(socialSlideSchema).max(12).default([]),
  cta_url: optionalHttpUrl,
  campaign_tag: z.string().trim().max(80).nullable().optional(),
}).strict()

router.post(
  '/social',
  requireStaffPermission('marketing:manage'),
  validate(createSocialSchema),
  async (req, res) => {
    try {
      const b = req.body
      const { data, error } = await supabaseAdmin
        .from('marketing_social_posts')
        .insert({
          channel: b.channel,
          format: b.format,
          status: b.status,
          scheduled_for: b.scheduled_for || null,
          title: sanitizeBranding(b.title),
          body_copy: sanitizeBranding(b.body_copy),
          slides: b.slides,
          cta_url: b.cta_url || null,
          campaign_tag: b.campaign_tag || null,
          author_id: req.user?.id || null,
        })
        .select('*')
        .single()
      if (error) throw error

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.social_post_created',
          targetType: 'social_post',
          targetId: data.id,
          metadata: { channel: data.channel, format: data.format, status: data.status },
          req,
          statusCode: 201,
        },
        { db: supabaseAdmin }
      )
      res.status(201).json({ post: data })
    } catch {
      res.status(503).json({ error: 'No se pudo guardar la publicación en el calendario.' })
    }
  }
)

const patchSocialSchema = z.object({
  status: z.enum(SOCIAL_STATUSES).optional(),
  scheduled_for: z.string().datetime({ offset: true }).nullable().optional(),
  title: z.string().trim().min(3).max(200).optional(),
  body_copy: z.string().trim().min(5).max(5000).optional(),
  slides: z.array(socialSlideSchema).max(12).optional(),
  cta_url: optionalHttpUrl,
  campaign_tag: z.string().trim().max(80).nullable().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: 'Sin cambios' })

router.patch(
  '/social/:id',
  requireStaffPermission('marketing:manage'),
  validate(patchSocialSchema),
  async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Identificador inválido' })
    }
    try {
      const patch = { ...req.body, updated_at: new Date().toISOString() }
      if (patch.title !== undefined) patch.title = sanitizeBranding(patch.title)
      if (patch.body_copy !== undefined) patch.body_copy = sanitizeBranding(patch.body_copy)

      const { data, error } = await supabaseAdmin
        .from('marketing_social_posts')
        .update(patch)
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle()
      if (error) throw error
      if (!data) return res.status(404).json({ error: 'Publicación no encontrada' })

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.social_post_updated',
          targetType: 'social_post',
          targetId: data.id,
          metadata: { status: data.status },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      res.json({ post: data })
    } catch {
      res.status(503).json({ error: 'No se pudo actualizar la publicación.' })
    }
  }
)

// ── 5. CRM Ligero de Leads B2B ───────────────────────────────────────────────
router.get('/kam-assignees', requireStaffPermission('marketing:view_assigned'), async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('administrators')
      .select('id,nombre,role')
      .eq('is_active', true)
      .in('role', KAM_ASSIGNEE_ROLES)
      .order('nombre', { ascending: true })
      .range(0, 199)
    if (error) throw error
    res.json({
      kams: (data || []).map((a) => ({
        id: a.id,
        nombre: a.nombre || 'Ejecutivo ELVIA',
        role: a.role,
      })),
    })
  } catch {
    res.status(503).json({ error: 'No se pudo cargar el listado de ejecutivos KAM.' })
  }
})

const leadSelectFields = 'id,company_name,contact_name,contact_email,contact_phone,country,estimated_seats,source,stage,assigned_kam_id,notes,unsubscribed_at,last_contacted_at,created_at,updated_at,assigned_kam:administrators!marketing_b2b_leads_assigned_kam_id_fkey(id,nombre,role)'

router.get('/leads', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    const canManage = hasStaffPermission(req.staffRole, 'marketing:manage')
    let q = supabaseAdmin
      .from('marketing_b2b_leads')
      .select(leadSelectFields)
      .order('created_at', { ascending: false })

    if (!canManage) {
      q = q.eq('assigned_kam_id', req.user.id)
    }
    if (req.query.stage && LEAD_STAGES.includes(req.query.stage)) {
      q = q.eq('stage', req.query.stage)
    }
    if (req.query.source && LEAD_SOURCES.includes(req.query.source)) {
      q = q.eq('source', req.query.source)
    }

    const { data, error } = await q.range(0, 199)
    if (error) throw error
    res.json({ leads: data || [] })
  } catch {
    res.status(503).json({ error: 'No se pudo consultar el pipeline de prospectos B2B.' })
  }
})

const createLeadSchema = z.object({
  company_name: z.string().trim().min(2).max(160),
  contact_name: z.string().trim().min(2).max(140),
  contact_email: z.string().trim().email().max(254).nullable().optional(),
  contact_phone: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(60).nullable().optional(),
  estimated_seats: z.number().int().min(0).max(100000).nullable().optional(),
  source: z.enum(LEAD_SOURCES).default('manual'),
  stage: z.enum(LEAD_STAGES).default('new'),
  assigned_kam_id: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
}).strict()

router.post(
  '/leads',
  requireStaffPermission('marketing:manage'),
  validate(createLeadSchema),
  async (req, res) => {
    try {
      const b = req.body
      if (b.assigned_kam_id) {
        const { data: kamRow } = await supabaseAdmin
          .from('administrators')
          .select('id,role,is_active')
          .eq('id', b.assigned_kam_id)
          .eq('is_active', true)
          .maybeSingle()
        if (!kamRow || !KAM_ASSIGNEE_ROLES.includes(kamRow.role)) {
          return res.status(400).json({ error: 'Ejecutivo asignado no disponible' })
        }
      }

      const cleanEmail = b.contact_email ? b.contact_email.toLowerCase() : null
      const { data, error } = await supabaseAdmin
        .from('marketing_b2b_leads')
        .insert({
          company_name: b.company_name,
          contact_name: b.contact_name,
          contact_email: cleanEmail,
          contact_phone: b.contact_phone || null,
          country: b.country || null,
          estimated_seats: b.estimated_seats ?? null,
          source: b.source,
          stage: b.stage,
          assigned_kam_id: b.assigned_kam_id || null,
          notes: b.notes || null,
        })
        .select(leadSelectFields)
        .single()
      if (error) throw error

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.lead_created',
          targetType: 'marketing_lead',
          targetId: data.id,
          metadata: {
            source: data.source,
            stage: data.stage,
            assigned_kam_id: data.assigned_kam_id,
            contact_email_hash: hashIdentifier(cleanEmail),
          },
          req,
          statusCode: 201,
        },
        { db: supabaseAdmin }
      )
      res.status(201).json({ lead: data })
    } catch {
      res.status(503).json({ error: 'No se pudo registrar el prospecto B2B.' })
    }
  }
)

const patchLeadSchema = z.object({
  company_name: z.string().trim().min(2).max(160).optional(),
  contact_name: z.string().trim().min(2).max(140).optional(),
  contact_email: z.string().trim().email().max(254).nullable().optional(),
  contact_phone: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(60).nullable().optional(),
  estimated_seats: z.number().int().min(0).max(100000).nullable().optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  stage: z.enum(LEAD_STAGES).optional(),
  assigned_kam_id: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: 'Sin cambios' })

router.patch(
  '/leads/:id',
  requireStaffPermission('marketing:view_assigned'),
  validate(patchLeadSchema),
  async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Identificador inválido' })
    }
    try {
      const canManage = hasStaffPermission(req.staffRole, 'marketing:manage')
      if (!canManage && req.staffRole !== 'kam') {
        return res.status(403).json({ error: 'Sin permisos para modificar prospectos comerciales' })
      }
      if (!canManage) {
        const forbiddenFields = Object.keys(req.body).filter((k) => k !== 'stage' && k !== 'notes')
        if (forbiddenFields.length > 0) {
          return res.status(403).json({ error: 'Solo puedes actualizar etapa y notas en tus prospectos asignados' })
        }
      }

      const { data: existing, error: findErr } = await supabaseAdmin
        .from('marketing_b2b_leads')
        .select('id,assigned_kam_id,stage')
        .eq('id', req.params.id)
        .maybeSingle()
      if (findErr) throw findErr
      if (!existing) return res.status(404).json({ error: 'Prospecto no encontrado' })

      if (!canManage && existing.assigned_kam_id !== req.user.id) {
        return res.status(403).json({ error: 'Este prospecto no pertenece a tu cartera asignada' })
      }

      if (canManage && req.body.assigned_kam_id) {
        const { data: kamRow } = await supabaseAdmin
          .from('administrators')
          .select('id,role,is_active')
          .eq('id', req.body.assigned_kam_id)
          .eq('is_active', true)
          .maybeSingle()
        if (!kamRow || !KAM_ASSIGNEE_ROLES.includes(kamRow.role)) {
          return res.status(400).json({ error: 'Ejecutivo asignado no disponible' })
        }
      }

      const now = new Date().toISOString()
      const patch = { ...req.body, updated_at: now }
      if (patch.contact_email) patch.contact_email = patch.contact_email.toLowerCase()
      if (patch.stage && patch.stage !== 'new' && patch.stage !== existing.stage) {
        patch.last_contacted_at = now
      }

      let updateQ = supabaseAdmin
        .from('marketing_b2b_leads')
        .update(patch)
        .eq('id', existing.id)
      if (!canManage) {
        updateQ = updateQ.eq('assigned_kam_id', req.user.id)
      }
      const { data, error } = await updateQ
        .select(leadSelectFields)
        .maybeSingle()
      if (error) throw error
      if (!data) {
        return res.status(403).json({ error: 'Este prospecto ya no pertenece a tu cartera asignada' })
      }

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.lead_updated',
          targetType: 'marketing_lead',
          targetId: existing.id,
          metadata: { stage: data.stage, assigned_kam_id: data.assigned_kam_id },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      res.json({ lead: data })
    } catch {
      res.status(503).json({ error: 'No se pudo actualizar el prospecto B2B.' })
    }
  }
)

// ── 6. Campañas de Email Comercial B2B (exclusivo prospectos B2B con opt-in) ─
router.get('/email-campaigns', requireStaffPermission('marketing:manage'), async (_req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('marketing_email_campaigns')
      .select('*')
      .order('created_at', { ascending: false })
      .range(0, 99)
    if (error) throw error
    res.json({ campaigns: data || [] })
  } catch {
    res.status(503).json({ error: 'No se pudo cargar el historial de campañas de correo.' })
  }
})

const createEmailCampaignSchema = z.object({
  name: z.string().trim().min(3).max(160),
  subject: z.string().trim().min(3).max(200),
  preheader: z.string().trim().max(200).nullable().optional(),
  body_markdown: z.string().trim().min(10).max(8000),
  cta_label: z.string().trim().max(80).nullable().optional(),
  cta_url: optionalHttpUrl,
  locale: z.enum(['es', 'en']).default('es'),
  audience_filter: z.object({
    stages: z.array(z.enum(LEAD_STAGES)).min(1).max(6).optional(),
    country: z.string().trim().max(60).optional(),
  }).strict().default({}),
}).strict()

router.post(
  '/email-campaigns',
  requireStaffPermission('marketing:manage'),
  validate(createEmailCampaignSchema),
  async (req, res) => {
    try {
      const b = req.body
      const { data, error } = await supabaseAdmin
        .from('marketing_email_campaigns')
        .insert({
          name: sanitizeBranding(b.name),
          subject: sanitizeBranding(b.subject),
          preheader: b.preheader ? sanitizeBranding(b.preheader) : null,
          body_markdown: sanitizeBranding(b.body_markdown),
          cta_label: b.cta_label ? sanitizeBranding(b.cta_label) : null,
          cta_url: b.cta_url || null,
          locale: b.locale,
          audience_filter: b.audience_filter || {},
          status: 'draft',
          created_by: req.user?.id || null,
        })
        .select('*')
        .single()
      if (error) throw error

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.email_campaign_created',
          targetType: 'email_campaign',
          targetId: data.id,
          metadata: { locale: data.locale, audience_filter: data.audience_filter },
          req,
          statusCode: 201,
        },
        { db: supabaseAdmin }
      )
      res.status(201).json({ campaign: data })
    } catch {
      res.status(503).json({ error: 'No se pudo crear la campaña de correo B2B.' })
    }
  }
)

router.post('/email-campaigns/:id/send', requireStaffPermission('marketing:manage'), requireStepUpMFA, async (req, res) => {
  if (!z.string().uuid().safeParse(req.params.id).success) {
    return res.status(400).json({ error: 'Identificador inválido' })
  }
  if (!resend) {
    return res.status(503).json({ error: 'Servicio de envío Resend no configurado en este entorno.' })
  }

  const rawApiBase = (process.env.PUBLIC_API_URL || process.env.API_URL || '').trim().replace(/\/+$/, '')
  if (!rawApiBase || !isValidHttpUrl(rawApiBase)) {
    return res.status(503).json({
      error: 'Configura PUBLIC_API_URL antes de enviar campañas comerciales para garantizar enlaces de baja válidos.',
    })
  }

  try {
    const nowMs = Date.now()
    const now = new Date(nowMs).toISOString()
    // Bloqueo optimista: solo una campaña en estado `draft` puede pasar a `sending`
    let { data: locked, error: lockErr } = await supabaseAdmin
      .from('marketing_email_campaigns')
      .update({ status: 'sending', updated_at: now })
      .eq('id', req.params.id)
      .eq('status', 'draft')
      .select('*')
      .maybeSingle()
    if (lockErr) throw lockErr

    if (!locked) {
      const { data: exists } = await supabaseAdmin
        .from('marketing_email_campaigns')
        .select('id,status,updated_at')
        .eq('id', req.params.id)
        .maybeSingle()
      if (!exists) return res.status(404).json({ error: 'Campaña no encontrada' })

      // Recuperación automática si un proceso previo quedó en `sending` por más de 10 minutos
      const updatedMs = exists.updated_at ? Date.parse(exists.updated_at) : NaN
      if (exists.status === 'sending' && Number.isFinite(updatedMs) && nowMs - updatedMs > STALE_SENDING_MS) {
        const staleCutoffIso = new Date(nowMs - STALE_SENDING_MS).toISOString()
        const { data: recovered, error: recErr } = await supabaseAdmin
          .from('marketing_email_campaigns')
          .update({ status: 'sending', updated_at: now })
          .eq('id', req.params.id)
          .eq('status', 'sending')
          .lt('updated_at', staleCutoffIso)
          .select('*')
          .maybeSingle()
        if (recErr) throw recErr
        locked = recovered
      }

      if (!locked) {
        return res.status(409).json({ error: 'Esta campaña ya fue enviada o está en proceso de envío.' })
      }
    }

    const stages = Array.isArray(locked.audience_filter?.stages) && locked.audience_filter.stages.length > 0
      ? locked.audience_filter.stages
      : ['new', 'contacted', 'demo_scheduled', 'proposal']

    const allRawLeads = []
    const pageSize = 100
    for (let offset = 0; offset <= MAX_CAMPAIGN_RECIPIENTS; offset += pageSize) {
      let pageQ = supabaseAdmin
        .from('marketing_b2b_leads')
        .select('id,company_name,contact_name,contact_email,unsubscribe_token')
        .is('unsubscribed_at', null)
        .in('stage', stages)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(offset, offset + pageSize - 1)

      if (locked.audience_filter?.country) {
        pageQ = pageQ.eq('country', locked.audience_filter.country)
      }

      const { data: pageRows, error: leadsErr } = await pageQ
      if (leadsErr) {
        await supabaseAdmin
          .from('marketing_email_campaigns')
          .update({ status: 'draft', updated_at: new Date().toISOString() })
          .eq('id', locked.id)
        throw leadsErr
      }
      if (!Array.isArray(pageRows) || pageRows.length === 0) break
      allRawLeads.push(...pageRows)
      if (pageRows.length < pageSize) break
    }

    const recipients = allRawLeads.filter((l) => l.contact_email && EMAIL_CHECK_RE.test(l.contact_email))
    if (recipients.length === 0) {
      await supabaseAdmin
        .from('marketing_email_campaigns')
        .update({ status: 'draft', updated_at: new Date().toISOString() })
        .eq('id', locked.id)
      return res.status(400).json({ error: 'No hay prospectos B2B suscritos con correo válido para el segmento elegido.' })
    }
    if (allRawLeads.length > MAX_CAMPAIGN_RECIPIENTS || recipients.length > MAX_CAMPAIGN_RECIPIENTS) {
      await supabaseAdmin
        .from('marketing_email_campaigns')
        .update({ status: 'draft', updated_at: new Date().toISOString() })
        .eq('id', locked.id)
      return res.status(400).json({
        error: `El segmento supera el tope seguro por lote (${MAX_CAMPAIGN_RECIPIENTS} destinatarios). Acota por país o etapa.`,
      })
    }

    const senderEmail = (process.env.MARKETING_FROM_EMAIL || '').trim() || FROM_EMAIL
    const apiBase = rawApiBase

    let sentCount = 0
    let failedCount = 0
    let processedCount = 0

    for (const lead of recipients) {
      const unsubscribeUrl = `${apiBase}/api/public/marketing/unsubscribe/${encodeURIComponent(lead.unsubscribe_token)}`
      const tpl = buildMarketingCampaignEmail({
        contactName: lead.contact_name,
        companyName: lead.company_name,
        subject: locked.subject,
        preheader: locked.preheader,
        bodyMarkdown: locked.body_markdown,
        ctaLabel: locked.cta_label,
        ctaUrl: locked.cta_url,
        unsubscribeUrl,
        locale: locked.locale || 'es',
      })
      try {
        const result = await resend.emails.send(
          {
            from: senderEmail,
            to: lead.contact_email,
            subject: tpl.subject,
            text: tpl.text,
            html: tpl.html,
            headers: {
              'List-Unsubscribe': `<${unsubscribeUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          },
          { idempotencyKey: `mkt-camp-${locked.id}-${lead.id}` }
        )
        if (result?.error) failedCount += 1
        else sentCount += 1
      } catch {
        failedCount += 1
      }

      processedCount += 1
      if (processedCount % 100 === 0 && processedCount < recipients.length) {
        await supabaseAdmin
          .from('marketing_email_campaigns')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', locked.id)
          .eq('status', 'sending')
      }
    }

    const finalStatus = sentCount > 0 ? 'sent' : 'failed'
    const finishedAt = new Date().toISOString()
    const { data: updatedCampaign, error: finErr } = await supabaseAdmin
      .from('marketing_email_campaigns')
      .update({
        status: finalStatus,
        sent_count: sentCount,
        failed_count: failedCount,
        sent_at: sentCount > 0 ? finishedAt : null,
        updated_at: finishedAt,
      })
      .eq('id', locked.id)
      .select('*')
      .single()
    if (finErr) throw finErr

    await recordAuditEvent(
      {
        category: 'marketing',
        action: 'marketing.email_campaign_sent',
        targetType: 'email_campaign',
        targetId: locked.id,
        metadata: {
          status: finalStatus,
          sent_count: sentCount,
          failed_count: failedCount,
          dedicated_sender: Boolean((process.env.MARKETING_FROM_EMAIL || '').trim()),
        },
        req,
        statusCode: 200,
      },
      { db: supabaseAdmin }
    )

    res.json({ campaign: updatedCampaign, sentCount, failedCount })
  } catch {
    res.status(503).json({ error: 'No se pudo completar el envío de la campaña comercial.' })
  }
})

// ── 7. Playbooks GTM B2B ─────────────────────────────────────────────────────
router.get('/playbooks', requireStaffPermission('marketing:view_assigned'), async (req, res) => {
  try {
    const canManage = hasStaffPermission(req.staffRole, 'marketing:manage')
    let q = supabaseAdmin
      .from('marketing_gtm_playbooks')
      .select('*')
      .order('created_at', { ascending: true })
    if (!canManage) {
      q = q.eq('is_active', true)
    }
    const { data, error } = await q.range(0, 99)
    if (error) throw error
    res.json({ playbooks: data || [] })
  } catch {
    res.status(503).json({ error: 'No se pudieron consultar los Playbooks GTM.' })
  }
})

const createPlaybookSchema = z.object({
  slug: z.string().trim().min(3).max(120).optional(),
  category: z.enum(PLAYBOOK_CATEGORIES),
  title: z.string().trim().min(3).max(180),
  target_persona: z.string().trim().min(2).max(140).default('CHRO / Dirección RR. HH.'),
  summary: z.string().trim().min(5).max(500),
  content_markdown: z.string().trim().min(10).max(12000),
  is_active: z.boolean().default(true),
}).strict()

router.post(
  '/playbooks',
  requireStaffPermission('marketing:manage'),
  validate(createPlaybookSchema),
  async (req, res) => {
    try {
      const b = req.body
      const slug = b.slug && SLUG_RE.test(b.slug) ? b.slug : slugifyText(b.slug || b.title, 'playbook-elvia')
      const { data, error } = await supabaseAdmin
        .from('marketing_gtm_playbooks')
        .insert({
          slug,
          category: b.category,
          title: sanitizeBranding(b.title),
          target_persona: sanitizeBranding(b.target_persona),
          summary: sanitizeBranding(b.summary),
          content_markdown: sanitizeBranding(b.content_markdown),
          is_active: b.is_active,
          updated_by: req.user?.id || null,
        })
        .select('*')
        .single()
      if (error) {
        if (error.code === '23505') {
          return res.status(409).json({ error: 'Ya existe un Playbook con ese identificador.' })
        }
        throw error
      }

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.playbook_created',
          targetType: 'gtm_playbook',
          targetId: data.id,
          metadata: { slug: data.slug, category: data.category },
          req,
          statusCode: 201,
        },
        { db: supabaseAdmin }
      )
      res.status(201).json({ playbook: data })
    } catch {
      res.status(503).json({ error: 'No se pudo guardar el Playbook GTM.' })
    }
  }
)

const patchPlaybookSchema = z.object({
  category: z.enum(PLAYBOOK_CATEGORIES).optional(),
  title: z.string().trim().min(3).max(180).optional(),
  target_persona: z.string().trim().min(2).max(140).optional(),
  summary: z.string().trim().min(5).max(500).optional(),
  content_markdown: z.string().trim().min(10).max(12000).optional(),
  is_active: z.boolean().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: 'Sin cambios' })

router.patch(
  '/playbooks/:id',
  requireStaffPermission('marketing:manage'),
  validate(patchPlaybookSchema),
  async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Identificador inválido' })
    }
    try {
      const patch = { ...req.body, updated_at: new Date().toISOString(), updated_by: req.user?.id || null }
      if (patch.title !== undefined) patch.title = sanitizeBranding(patch.title)
      if (patch.summary !== undefined) patch.summary = sanitizeBranding(patch.summary)
      if (patch.content_markdown !== undefined) patch.content_markdown = sanitizeBranding(patch.content_markdown)

      const { data, error } = await supabaseAdmin
        .from('marketing_gtm_playbooks')
        .update(patch)
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle()
      if (error) throw error
      if (!data) return res.status(404).json({ error: 'Playbook no encontrado' })

      await recordAuditEvent(
        {
          category: 'marketing',
          action: 'marketing.playbook_updated',
          targetType: 'gtm_playbook',
          targetId: data.id,
          metadata: { slug: data.slug, is_active: data.is_active },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      res.json({ playbook: data })
    } catch {
      res.status(503).json({ error: 'No se pudo actualizar el Playbook GTM.' })
    }
  }
)

module.exports = router
