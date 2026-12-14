const crypto = require('node:crypto')
const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const role = require('../../middleware/requireAdmin')
const tenant = require('../../middleware/requireTenantContext')
const mfa = require('../../middleware/requireMFA')
const auditAdmin = require('../../middleware/auditAdmin')
const { validate } = require('../../middleware/validate')
const { dailyCap } = require('../../middleware/dailyCap')
const { hasStaffPermission, STAFF_ROLES } = require('../identity/staffPermissions')
const tenantQuery = require('../../lib/tenantQuery')
const { getClient } = require('./tenancy.client')
const { complete } = require('../../platform/ai/complete')
const { TASKS } = require('../../platform/ai/policy')
const { resolveRuntimeRoute } = require('../../platform/ai/routingConfig')
const { getAiContext, normalizeAiLocale } = require('../../platform/ai/context')

const router = express.Router()
const MIN_K_ANONYMITY = 5
const ONE_DAY_MS = 24 * 3600000

const hr = [auth, role('company_admin'), tenant, mfa]
const fail = (status, message) => Object.assign(new Error(message), { status })

async function read(query) {
  const { data, error } = await query
  if (error) throw fail(500, 'No se pudo consultar el Indicador ELVIA')
  return data
}

async function readAllPages(makeQuery, pageSize = 500) {
  const all = []
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const page = await read(makeQuery(offset, offset + pageSize - 1))
    if (!Array.isArray(page) || page.length === 0) break
    all.push(...page)
    if (page.length < pageSize) break
  }
  return all
}

function run(fn) {
  return async (req, res, next) => {
    try {
      const db = getClient()
      if (!db) throw fail(503, 'Servicio no disponible')
      res.set('Cache-Control', 'no-store')
      res.json(await fn(db, req))
    } catch (error) {
      next(error)
    }
  }
}

const kamRead = [
  auth,
  mfa.requireSuperAdminMFA,
  auditAdmin,
  async (req, res, next) => {
    try {
      const id = req.params.companyId
      if (!z.string().uuid().safeParse(id).success) return res.sendStatus(400)
      const db = getClient()
      const staff = await read(
        db.from('administrators')
          .select('role')
          .eq('id', req.user.id)
          .eq('is_active', true)
          .maybeSingle()
      )
      if (!staff || !STAFF_ROLES.includes(staff.role)) return res.sendStatus(403)
      if (!hasStaffPermission(staff.role, 'companies:view_assigned')) return res.sendStatus(403)

      let q = tenantQuery(db, id)('company_contracts')
        .select('kam_id,companies!inner(is_active)')
        .eq('companies.is_active', true)
      if (!hasStaffPermission(staff.role, 'companies:view_all')) {
        q = q.eq('kam_id', req.user.id)
      }
      const contract = await read(q.maybeSingle())
      if (!contract) return res.sendStatus(403)
      req.companyId = id
      req.staffRole = staff.role
      next()
    } catch (error) {
      next(error)
    }
  },
]

function computePulseUserHash(userId, companyId) {
  const secret = process.env.AUDIT_HASH_PEPPER || 'elvia-exit-pulse-domain-salt'
  return crypto
    .createHmac('sha256', secret)
    .update(`${companyId}:${userId}`)
    .digest('hex')
}

function round1(num) {
  return Math.round(Number(num || 0) * 10) / 10
}

function computePulseMetrics(rows = []) {
  const count = rows.length
  if (count === 0) return null

  let sumTreat = 0
  let sumLead = 0
  let sumCulture = 0
  let sumGrowth = 0
  let promoters = 0
  let detractors = 0

  for (const r of rows) {
    sumTreat += Number(r.exit_treatment_score || 0)
    sumLead += Number(r.leadership_score || 0)
    sumCulture += Number(r.culture_score || 0)
    sumGrowth += Number(r.growth_score || 0)
    const enps = Number(r.enps_score ?? 0)
    if (enps >= 9) promoters += 1
    else if (enps <= 6) detractors += 1
  }

  const exitTreatment = round1(sumTreat / count)
  const leadership = round1(sumLead / count)
  const culture = round1(sumCulture / count)
  const growth = round1(sumGrowth / count)
  const overallScore = round1((exitTreatment + leadership + culture + growth) / 4)
  const enps = Math.round(((promoters - detractors) / count) * 100)

  return {
    overallScore,
    enps,
    dimensions: { exitTreatment, leadership, culture, growth },
  }
}

function canRefreshInsight(responseCount, cachedInsight, nowMs = Date.now()) {
  if (responseCount < MIN_K_ANONYMITY) return false
  if (!cachedInsight) return true
  const prevCount = Number(cachedInsight.response_count_snapshot || 0)
  if (responseCount - prevCount >= 2) return true
  const genMs = cachedInsight.generated_at ? Date.parse(cachedInsight.generated_at) : 0
  if (responseCount > prevCount && Number.isFinite(genMs) && nowMs - genMs >= ONE_DAY_MS) {
    return true
  }
  return false
}

function parseAiInsightJson(rawText, locale) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  try {
    const parsed = JSON.parse(cleaned)
    const strList = (arr) =>
      Array.isArray(arr) ? arr.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 5) : []
    return {
      executive_summary: String(parsed.executive_summary || '').trim(),
      praise_points: strList(parsed.praise_points),
      critical_points: strList(parsed.critical_points),
      hr_recommendations: strList(parsed.hr_recommendations),
    }
  } catch {
    return {
      executive_summary: locale === 'en'
        ? 'Aggregated sentiment captured from anonymous cohort reflections.'
        : 'Síntesis agregada generada a partir de las percepciones anónimas de la cohorte.',
      praise_points: [],
      critical_points: [],
      hr_recommendations: [],
    }
  }
}

async function resolveParticipantB2B(db, userId) {
  const profile = await read(
    db.from('profiles')
      .select('id,company_id,companies!profiles_company_id_fkey(id,name,is_active)')
      .eq('id', userId)
      .maybeSingle()
  )
  const activeCompany = profile?.company_id && profile?.companies?.is_active ? profile.companies : null
  if (!activeCompany) return { eligible: false, activeCompany: null, allowlist: null }

  const allowlist = await read(
    tenantQuery(db, activeCompany.id)('company_allowlist')
      .select('id,activated_at')
      .eq('activated_user_id', userId)
      .eq('status', 'activated')
      .limit(1)
      .maybeSingle()
  )
  if (!allowlist) return { eligible: false, activeCompany, allowlist: null }
  return { eligible: true, activeCompany, allowlist }
}

const pulseSubmitSchema = z.object({
  exit_treatment_score: z.number().int().min(1).max(5),
  leadership_score: z.number().int().min(1).max(5),
  culture_score: z.number().int().min(1).max(5),
  growth_score: z.number().int().min(1).max(5),
  enps_score: z.number().int().min(0).max(10),
  praise_text: z.string().trim().max(600).nullable().optional(),
  critical_text: z.string().trim().max(600).nullable().optional(),
}).strict()

router.get('/participant/exit-pulse/status', auth, run(async (db, req) => {
  const { eligible, activeCompany, allowlist } = await resolveParticipantB2B(db, req.user.id)
  if (!eligible || !activeCompany) {
    return { eligible: false, submitted: false, daysActive: 0, companyName: null }
  }
  const userHash = computePulseUserHash(req.user.id, activeCompany.id)
  const existing = await read(
    tenantQuery(db, activeCompany.id)('company_exit_pulses')
      .select('id,created_at')
      .eq('user_hash', userHash)
      .maybeSingle()
  )
  const daysActive = allowlist?.activated_at
    ? Math.max(0, Math.floor((Date.now() - Date.parse(allowlist.activated_at)) / 86400000))
    : 0
  return {
    eligible: true,
    submitted: Boolean(existing),
    daysActive,
    companyName: activeCompany.name,
  }
}))

router.post('/participant/exit-pulse', auth, validate(pulseSubmitSchema), run(async (db, req) => {
  const { eligible, activeCompany } = await resolveParticipantB2B(db, req.user.id)
  if (!eligible || !activeCompany) {
    throw fail(403, 'Se requiere un programa corporativo activo')
  }

  const userHash = computePulseUserHash(req.user.id, activeCompany.id)
  const existing = await read(
    tenantQuery(db, activeCompany.id)('company_exit_pulses')
      .select('id')
      .eq('user_hash', userHash)
      .maybeSingle()
  )
  if (existing) {
    return { ok: true, alreadySubmitted: true }
  }

  await read(
    tenantQuery(db, activeCompany.id).insert('company_exit_pulses', {
      user_hash: userHash,
      exit_treatment_score: req.body.exit_treatment_score,
      leadership_score: req.body.leadership_score,
      culture_score: req.body.culture_score,
      growth_score: req.body.growth_score,
      enps_score: req.body.enps_score,
      praise_text: req.body.praise_text ? req.body.praise_text.trim() : null,
      critical_text: req.body.critical_text ? req.body.critical_text.trim() : null,
    }).select('id').single()
  )

  return { ok: true, alreadySubmitted: false }
}))

async function readCompanyIndicador(db, companyId, locale) {
  const tq = tenantQuery(db, companyId)
  const rows = await readAllPages((from, to) =>
    tq('company_exit_pulses')
      .select('exit_treatment_score,leadership_score,culture_score,growth_score,enps_score,praise_text,critical_text,created_at')
      .order('created_at', { ascending: false })
      .range(from, to)
  )

  const responseCount = rows.length
  if (responseCount < MIN_K_ANONYMITY) {
    return {
      unlocked: false,
      responseCount,
      minRequired: MIN_K_ANONYMITY,
      metrics: null,
      insights: null,
      canRefresh: false,
    }
  }

  const metrics = computePulseMetrics(rows)
  const cached = await read(
    tq('company_exit_insights')
      .select('company_id,locale,response_count_snapshot,provider_used,model_used,summary_json,generated_at')
      .eq('locale', locale)
      .maybeSingle()
  )

  return {
    unlocked: true,
    responseCount,
    minRequired: MIN_K_ANONYMITY,
    metrics,
    insights: cached || null,
    canRefresh: canRefreshInsight(responseCount, cached),
  }
}

async function analyzeCompanyIndicador(db, companyId, locale) {
  const tq = tenantQuery(db, companyId)
  const rows = await readAllPages((from, to) =>
    tq('company_exit_pulses')
      .select('exit_treatment_score,leadership_score,culture_score,growth_score,enps_score,praise_text,critical_text')
      .order('created_at', { ascending: false })
      .range(from, to)
  )

  const responseCount = rows.length
  if (responseCount < MIN_K_ANONYMITY) {
    throw fail(409, `Se requieren al menos ${MIN_K_ANONYMITY} respuestas anónimas para generar la síntesis`)
  }

  const cached = await read(
    tq('company_exit_insights')
      .select('company_id,locale,response_count_snapshot,provider_used,model_used,summary_json,generated_at')
      .eq('locale', locale)
      .maybeSingle()
  )

  if (cached && !canRefreshInsight(responseCount, cached)) {
    return {
      insights: cached,
      cached: true,
    }
  }

  const metrics = computePulseMetrics(rows)
  const praiseNotes = rows.map((r) => r.praise_text).filter(Boolean).slice(0, 60)
  const criticalNotes = rows.map((r) => r.critical_text).filter(Boolean).slice(0, 60)

  const system = locale === 'en'
    ? 'You synthesize anonymous post-exit organizational pulses for Human Resources ("Indicador ELVIA"). STRICT PRIVACY RULES: Never cite verbatim quotes, never name people, never mention unique roles or dates that could identify a respondent. Synthesize collective recurring themes only. OUTPUT FORMAT: Return valid JSON only (no Markdown fences) matching: {"executive_summary":"string","praise_points":["string"],"critical_points":["string"],"hr_recommendations":["string"]}. Neutral international corporate English.'
    : 'Sintetizas pulsos organizacionales anónimos para el equipo de Recursos Humanos ("Indicador ELVIA"). REGLAS ESTRICTAS DE ANONIMATO: Prohibido citar frases textuales, prohibido mencionar nombres propios, fechas o cargos únicos que puedan identificar a un colaborador. Resume únicamente patrones colectivos recurrentes. IDIOMA: Español neutro con tuteo estándar y CERO voseo. FORMATO OBLIGATORIO: Devuelve únicamente JSON válido (sin bloques Markdown) con esta estructura exacta: {"executive_summary":"string","praise_points":["string"],"critical_points":["string"],"hr_recommendations":["string"]}.'

  const userContent = JSON.stringify({
    responseCount,
    metrics,
    praiseComments: praiseNotes,
    criticalComments: criticalNotes,
  })

  const routeUsed = await resolveRuntimeRoute(TASKS.HR_EXIT_PULSE_SYNTHESIS, { tenantId: companyId })
  const rawReply = await complete({
    task: TASKS.HR_EXIT_PULSE_SYNTHESIS,
    tenant: companyId,
    locale,
    maxTokens: 700,
    system,
    messages: [{ role: 'user', content: userContent }],
  })

  const summaryJson = parseAiInsightJson(rawReply, locale)
  const nowIso = new Date().toISOString()

  const saved = await read(
    tq.upsert(
      'company_exit_insights',
      {
        locale,
        response_count_snapshot: responseCount,
        provider_used: routeUsed.provider,
        model_used: routeUsed.model,
        summary_json: summaryJson,
        generated_at: nowIso,
      },
      { onConflict: 'company_id,locale' }
    )
      .select('company_id,locale,response_count_snapshot,provider_used,model_used,summary_json,generated_at')
      .single()
  )

  return {
    insights: saved,
    cached: false,
  }
}

router.get('/hr/indicador-elvia', ...hr, run(async (db, req) => {
  const rawLocale = req.headers?.['x-elvia-locale'] || getAiContext().locale || 'es'
  const locale = normalizeAiLocale(Array.isArray(rawLocale) ? rawLocale[0] : rawLocale)
  return readCompanyIndicador(db, req.companyId, locale)
}))

router.post('/hr/indicador-elvia/analyze', ...hr, dailyCap, run(async (db, req) => {
  const rawLocale = req.headers?.['x-elvia-locale'] || req.body?.locale || getAiContext().locale || 'es'
  const locale = normalizeAiLocale(Array.isArray(rawLocale) ? rawLocale[0] : rawLocale)
  return analyzeCompanyIndicador(db, req.companyId, locale)
}))

router.get('/kam/:companyId/indicador-elvia', ...kamRead, run(async (db, req) => {
  const rawLocale = req.headers?.['x-elvia-locale'] || getAiContext().locale || 'es'
  const locale = normalizeAiLocale(Array.isArray(rawLocale) ? rawLocale[0] : rawLocale)
  return readCompanyIndicador(db, req.companyId, locale)
}))

router.post('/kam/:companyId/indicador-elvia/analyze', ...kamRead, run(async (db, req) => {
  const rawLocale = req.headers?.['x-elvia-locale'] || req.body?.locale || getAiContext().locale || 'es'
  const locale = normalizeAiLocale(Array.isArray(rawLocale) ? rawLocale[0] : rawLocale)
  return analyzeCompanyIndicador(db, req.companyId, locale)
}))

router.MIN_K_ANONYMITY = MIN_K_ANONYMITY
router.computePulseUserHash = computePulseUserHash
router.computePulseMetrics = computePulseMetrics
router.canRefreshInsight = canRefreshInsight

module.exports = router
