// admin.aiCost — Costo IA 2.0 (desglose por tenant, modelo/TTS, tarea, top usuarios y presupuestos/alertas).
// Permisos:
//   - `ai_cost:view` (`super_admin` y `finance`): lectura multidimensional + estado de presupuestos.
//     Para `finance` se anonimizan estrictamente los top usuarios (`Participante #xxxxxxxx` sin consultar
//     `profiles`) y se enmascara `alert_email`.
//   - `ai_cost:manage` (exclusivo `super_admin`): CRUD sobre `ai_cost_budgets` y evaluación bajo demanda.

const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const { validate } = require('../../middleware/validate')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { supabaseAdmin } = require('../../lib/supabase')
const { estimateCost } = require('../../platform/ai/cost/rates')
const { ELIGIBLE_VOLUME_TASKS } = require('../../platform/ai/policy')
const {
  DEFAULT_ROUTING_CONFIG,
  loadRoutingSnapshot,
  invalidateRoutingCache,
} = require('../../platform/ai/routingConfig')
const claudeProvider = require('../../platform/ai/providers/claude')
const geminiProvider = require('../../platform/ai/providers/gemini')
const {
  maskEmail,
  computeExtendedTotals,
  aggregateByTenant,
  aggregateByModel,
  aggregateByTask,
  aggregateTopUsers,
} = require('../../platform/ai/cost/report')
const emailClient = require('../../platform/email/client')
const { buildAiBudgetAlertEmail } = require('../../platform/email/transactional')
const { hashIdentifier, recordAuditEvent } = require('./audit.service')

const router = express.Router()

const round2 = (n) => Math.round(Number(n || 0) * 100) / 100
const round6 = (n) => Math.round(Number(n || 0) * 1e6) / 1e6

function safeRpc(fn, args, db = supabaseAdmin) {
  if (!db || typeof db.rpc !== 'function') {
    return Promise.resolve({ data: [], error: null })
  }
  return Promise.resolve(db.rpc(fn, args))
    .then((r) => {
      if (!r) return { data: [], error: null }
      if (r.error) {
        console.error(`[admin.aiCost] RPC ${fn} error:`, r.error.code || r.error.name || 'RPC_ERR')
        return { data: [], error: r.error }
      }
      return { data: r.data || [], error: null }
    })
    .catch((err) => {
      console.error(`[admin.aiCost] RPC ${fn} exception:`, err?.code || err?.name || 'ERR')
      return { data: [], error: err }
    })
}

async function fetchPeriodSummaryStrict(args, db = supabaseAdmin) {
  if (!db || typeof db.rpc !== 'function') {
    return []
  }
  const r = await Promise.resolve(db.rpc('ai_usage_period_summary', args))
  if (r?.error) {
    console.error(
      '[admin.aiCost] ai_usage_period_summary error:',
      r.error.code || r.error.name || 'RPC_ERR'
    )
    throw r.error
  }
  return r?.data || []
}

function getCurrentUtcMonthBounds(now = new Date()) {
  const year = now.getUTCFullYear()
  const monthIdx = now.getUTCMonth()
  const mm = String(monthIdx + 1).padStart(2, '0')
  const periodMonth = `${year}-${mm}-01`
  const monthStartIso = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0)).toISOString()
  const nextMonthStartIso = new Date(Date.UTC(year, monthIdx + 1, 1, 0, 0, 0, 0)).toISOString()
  return { periodMonth, monthStartIso, nextMonthStartIso }
}

function computeMtdSpendMap(periodRows = []) {
  let globalMtdSpendUsd = 0
  const companyMtdSpend = {}

  for (const r of periodRows) {
    if (!r) continue
    const rowCost = estimateCost({
      model: r.model,
      inputTokens: Number(r.input_tokens || 0),
      outputTokens: Number(r.output_tokens || 0),
      cacheReadTokens: Number(r.cache_read_tokens || 0),
      cacheWriteTokens: Number(r.cache_write_tokens || 0),
    })
    globalMtdSpendUsd += rowCost
    if (r.company_id) {
      companyMtdSpend[r.company_id] = (companyMtdSpend[r.company_id] || 0) + rowCost
    }
  }

  return { globalMtdSpendUsd, companyMtdSpend }
}

function formatBudgetsStatus(budgetRows = [], { globalMtdSpendUsd = 0, companyMtdSpend = {}, companyNames = {}, isSuperAdmin = false, periodMonth } = {}) {
  return (budgetRows || []).map((b) => {
    const monthlyBudgetUsd = round2(b.monthly_budget_usd)
    const rawSpend = b.scope_type === 'global'
      ? globalMtdSpendUsd
      : Number(companyMtdSpend[b.company_id] || 0)
    const mtdSpendUsd = round6(rawSpend)
    const utilizationPct = monthlyBudgetUsd > 0 ? round2((rawSpend / monthlyBudgetUsd) * 100) : 0
    const status = utilizationPct >= 100
      ? 'exceeded'
      : utilizationPct >= 90
        ? 'critical'
        : utilizationPct >= 70
          ? 'warning'
          : 'ok'

    const companyName = b.scope_type === 'company' ? (companyNames[b.company_id] || null) : null
    const scopeLabel = b.scope_type === 'global'
      ? 'Plataforma Global ELVIA'
      : (companyName || b.company_id || 'Empresa')

    return {
      id: b.id,
      scope_type: b.scope_type,
      company_id: b.company_id || null,
      company_name: companyName,
      scope_label: scopeLabel,
      monthly_budget_usd: monthlyBudgetUsd,
      mtd_spend_usd: mtdSpendUsd,
      utilization_pct: utilizationPct,
      status,
      alert_email: b.alert_email
        ? (isSuperAdmin ? b.alert_email : (maskEmail(b.alert_email) || null))
        : null,
      notify_70: Boolean(b.notify_70),
      notify_90: Boolean(b.notify_90),
      notify_100: Boolean(b.notify_100),
      is_active: Boolean(b.is_active),
      period_month: periodMonth || null,
      last_alert_period: b.last_alert_period || null,
      last_alert_threshold: Number(b.last_alert_threshold || 0),
      updated_at: b.updated_at || null,
    }
  })
}

const budgetUpsertSchema = z.object({
  scope_type: z.enum(['global', 'company']),
  company_id: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable().optional()
  ),
  monthly_budget_usd: z.number().positive().max(1000000),
  alert_email: z.preprocess(
    (v) => {
      if (v === undefined || v === null) return null
      if (typeof v === 'string') {
        const t = v.trim()
        return t === '' ? null : t
      }
      return v
    },
    z.string().email().max(254).nullable().optional()
  ),
  notify_70: z.boolean().optional().default(true),
  notify_90: z.boolean().optional().default(true),
  notify_100: z.boolean().optional().default(true),
  is_active: z.boolean().optional().default(true),
}).refine(
  (v) => (v.scope_type === 'global' && !v.company_id) || (v.scope_type === 'company' && Boolean(v.company_id)),
  {
    message: 'scope_type global no admite company_id y scope_type company requiere company_id válido.',
    path: ['company_id'],
  }
)

const idParamSchema = z.object({ id: z.string().uuid() })

router.get('/ai-cost', auth, requireStaffPermission('ai_cost:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Supabase service role no configurado' })
  }

  const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30))
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
  const { periodMonth, monthStartIso, nextMonthStartIso } = getCurrentUtcMonthBounds()

  try {
    const primaryRes = await supabaseAdmin.rpc('ai_usage_summary', { p_since: since })
    if (primaryRes?.error) throw primaryRes.error
    const rows = primaryRes?.data || []

    const [taskRes, topUsersRes, mtdRes, budgetsRes] = await Promise.all([
      safeRpc('ai_usage_by_task', { p_since: since }, supabaseAdmin),
      safeRpc('ai_usage_top_users', { p_since: since, p_limit: 25 }, supabaseAdmin),
      safeRpc('ai_usage_period_summary', { p_from: monthStartIso, p_to: nextMonthStartIso }, supabaseAdmin),
      Promise.resolve(
        supabaseAdmin
          .from('ai_cost_budgets')
          .select('*')
          .eq('is_active', true)
          .order('scope_type', { ascending: false })
          .range(0, 199)
      ).catch(() => ({ data: [], error: null })),
    ])

    const taskRows = taskRes?.data || []
    const topUserRows = topUsersRes?.data || []
    const mtdRows = mtdRes?.data || []
    const budgetRows = budgetsRes?.data || []

    // Resolver nombres de tenant para mostrar (no exponer solo UUIDs).
    const companyIds = [
      ...new Set(
        [
          ...rows.map((r) => r?.company_id),
          ...topUserRows.map((r) => r?.company_id),
          ...budgetRows.map((b) => b?.company_id),
        ].filter(Boolean)
      ),
    ]
    const names = {}
    if (companyIds.length > 0) {
      const { data: comps } = await supabaseAdmin
        .from('companies')
        .select('id, name, slug')
        .in('id', companyIds)
        .range(0, 499)
      for (const c of comps || []) {
        names[c.id] = c.name || c.slug || null
      }
    }

    // Privacidad estricta: NUNCA consultar PII de `profiles` cuando el rol no es `super_admin` (ej. `finance`).
    const isSuperAdmin = req.staffRole === 'super_admin'
    const topUserIds = [...new Set(topUserRows.map((r) => r?.user_id).filter(Boolean))]
    const userProfiles = {}
    if (isSuperAdmin && topUserIds.length > 0) {
      const { data: profs } = await supabaseAdmin
        .from('profiles')
        .select('id,nombre1,apellido1,email_principal')
        .in('id', topUserIds)
        .range(0, 99)
      for (const p of profs || []) {
        userProfiles[p.id] = p
      }
    }

    const { tenants } = aggregateByTenant(rows, names)
    const totals = computeExtendedTotals(rows)
    const byModel = aggregateByModel(rows)
    const byTask = aggregateByTask(taskRows)
    const topUsers = aggregateTopUsers(topUserRows, {
      companyNames: names,
      userProfiles,
      includePii: isSuperAdmin,
    })

    const budgetsUnavailable = Boolean(mtdRes?.error || budgetsRes?.error)
    const { globalMtdSpendUsd, companyMtdSpend } = computeMtdSpendMap(mtdRows)
    const budgetsStatus = formatBudgetsStatus(budgetRows, {
      globalMtdSpendUsd,
      companyMtdSpend,
      companyNames: names,
      isSuperAdmin,
      periodMonth,
    })

    return res.json({
      since,
      days,
      canManageBudgets: hasStaffPermission(req.staffRole, 'ai_cost:manage'),
      budgetsUnavailable,
      totals,
      tenants,
      byModel,
      byTask,
      topUsers,
      budgetsStatus,
    })
  } catch (err) {
    console.error('[admin.aiCost] Error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo obtener el costo de IA' })
  }
})

router.get('/ai-cost/budgets', auth, requireStaffPermission('ai_cost:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Supabase service role no configurado' })
  }

  const { periodMonth, monthStartIso, nextMonthStartIso } = getCurrentUtcMonthBounds()

  try {
    const [budgetsRes, mtdRows] = await Promise.all([
      supabaseAdmin
        .from('ai_cost_budgets')
        .select('*')
        .order('scope_type', { ascending: false })
        .range(0, 199),
      fetchPeriodSummaryStrict({ p_from: monthStartIso, p_to: nextMonthStartIso }, supabaseAdmin),
    ])

    if (budgetsRes?.error) throw budgetsRes.error
    const budgetRows = budgetsRes?.data || []
    const companyIds = [...new Set(budgetRows.map((b) => b?.company_id).filter(Boolean))]
    const names = {}

    if (companyIds.length > 0) {
      const { data: comps } = await supabaseAdmin
        .from('companies')
        .select('id, name, slug')
        .in('id', companyIds)
        .range(0, 499)
      for (const c of comps || []) {
        names[c.id] = c.name || c.slug || null
      }
    }

    const { globalMtdSpendUsd, companyMtdSpend } = computeMtdSpendMap(mtdRows)
    const budgetsStatus = formatBudgetsStatus(budgetRows, {
      globalMtdSpendUsd,
      companyMtdSpend,
      companyNames: names,
      isSuperAdmin: req.staffRole === 'super_admin',
      periodMonth,
    })

    return res.json({ budgets: budgetsStatus })
  } catch (err) {
    console.error('[admin.aiCost] GET budgets error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudieron consultar los presupuestos de IA' })
  }
})

router.put(
  '/ai-cost/budgets',
  auth,
  requireStaffPermission('ai_cost:manage'),
  validate(budgetUpsertSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    const body = req.body
    const nowIso = new Date().toISOString()

    try {
      let existingQuery = supabaseAdmin.from('ai_cost_budgets').select('*').eq('scope_type', body.scope_type)
      if (body.scope_type === 'company') {
        existingQuery = existingQuery.eq('company_id', body.company_id)
      }
      const { data: existing, error: findErr } = await existingQuery.maybeSingle()
      if (findErr) throw findErr

      const payload = {
        scope_type: body.scope_type,
        company_id: body.scope_type === 'company' ? body.company_id : null,
        monthly_budget_usd: round2(body.monthly_budget_usd),
        alert_email: body.alert_email || null,
        notify_70: Boolean(body.notify_70),
        notify_90: Boolean(body.notify_90),
        notify_100: Boolean(body.notify_100),
        is_active: Boolean(body.is_active),
        updated_by: req.user.id,
        updated_at: nowIso,
      }

      let saved = null
      if (existing?.id) {
        if (payload.monthly_budget_usd > Number(existing.monthly_budget_usd || 0)) {
          payload.last_alert_threshold = 0
        }
        const { data, error } = await supabaseAdmin
          .from('ai_cost_budgets')
          .update(payload)
          .eq('id', existing.id)
          .select('*')
          .single()
        if (error) throw error
        saved = data
      } else {
        const { data, error } = await supabaseAdmin
          .from('ai_cost_budgets')
          .insert(payload)
          .select('*')
          .single()
        if (error) throw error
        saved = data
      }

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'ai_cost.budget_saved',
          companyId: saved?.company_id || payload.company_id || null,
          targetType: 'ai_cost_budget',
          targetId: saved?.id || null,
          metadata: {
            scope_type: payload.scope_type,
            monthly_budget_usd: payload.monthly_budget_usd,
            has_alert_email: Boolean(payload.alert_email),
            alert_email_hash: payload.alert_email ? hashIdentifier(payload.alert_email) : null,
            notify_70: payload.notify_70,
            notify_90: payload.notify_90,
            notify_100: payload.notify_100,
            is_active: payload.is_active,
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      return res.json({ ok: true, budget: saved })
    } catch (err) {
      if (err?.code === '23505') {
        return res.status(409).json({
          error: 'Ya existe un presupuesto configurado para este alcance; vuelve a intentarlo.',
        })
      }
      if (err?.code === '23503') {
        return res.status(400).json({ error: 'La empresa indicada no existe.' })
      }
      console.error('[admin.aiCost] PUT budget error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo guardar el presupuesto de IA' })
    }
  }
)

router.delete(
  '/ai-cost/budgets/:id',
  auth,
  requireStaffPermission('ai_cost:manage'),
  validate(idParamSchema, 'params'),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    try {
      const { data: deleted, error } = await supabaseAdmin
        .from('ai_cost_budgets')
        .delete()
        .eq('id', req.params.id)
        .select('id,scope_type,company_id,monthly_budget_usd')
        .maybeSingle()

      if (error) throw error
      if (!deleted) {
        return res.status(404).json({ error: 'Presupuesto no encontrado' })
      }

      await recordAuditEvent(
        {
          category: 'finance',
          action: 'ai_cost.budget_deleted',
          companyId: deleted.company_id || null,
          targetType: 'ai_cost_budget',
          targetId: deleted.id,
          metadata: {
            scope_type: deleted.scope_type,
            monthly_budget_usd: Number(deleted.monthly_budget_usd || 0),
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      return res.json({ ok: true })
    } catch (err) {
      console.error('[admin.aiCost] DELETE budget error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo eliminar el presupuesto de IA' })
    }
  }
)

async function evaluateAiBudgetsAndNotify({ db = supabaseAdmin, now = new Date(), req = null } = {}) {
  if (!db) {
    return { evaluatedCount: 0, alertsTriggered: 0 }
  }

  const nowDate = now instanceof Date ? now : new Date(now)
  const nowIso = nowDate.toISOString()
  const { periodMonth, monthStartIso, nextMonthStartIso } = getCurrentUtcMonthBounds(nowDate)

  const { data: activeBudgets, error: budgetsErr } = await db
    .from('ai_cost_budgets')
    .select('*')
    .eq('is_active', true)
    .range(0, 199)

  if (budgetsErr) throw budgetsErr
  const budgets = activeBudgets || []
  if (budgets.length === 0) {
    return { evaluatedCount: 0, alertsTriggered: 0 }
  }

  const mtdRows = await fetchPeriodSummaryStrict(
    { p_from: monthStartIso, p_to: nextMonthStartIso },
    db
  )
  const { globalMtdSpendUsd, companyMtdSpend } = computeMtdSpendMap(mtdRows)

  const companyIds = [...new Set(budgets.map((b) => b?.company_id).filter(Boolean))]
  const companyMap = {}
  if (companyIds.length > 0) {
    const { data: comps } = await db
      .from('companies')
      .select('id, name, slug, default_locale')
      .in('id', companyIds)
      .range(0, 499)
    for (const c of comps || []) {
      companyMap[c.id] = c
    }
  }

  let fallbackAdminsEmails = null
  const loadFallbackRecipients = async () => {
    if (fallbackAdminsEmails !== null) return fallbackAdminsEmails
    const { data: admins } = await db
      .from('administrators')
      .select('email, role')
      .in('role', ['super_admin', 'finance'])
      .eq('is_active', true)
      .range(0, 99)
    fallbackAdminsEmails = [
      ...new Set(
        (admins || [])
          .map((a) => (typeof a?.email === 'string' ? a.email.trim() : ''))
          .filter(Boolean)
      ),
    ]
    return fallbackAdminsEmails
  }

  let alertsTriggered = 0

  for (const budget of budgets) {
    const monthlyBudgetUsd = Number(budget.monthly_budget_usd || 0)
    if (monthlyBudgetUsd <= 0) continue

    const mtdSpendUsd = budget.scope_type === 'global'
      ? globalMtdSpendUsd
      : Number(companyMtdSpend[budget.company_id] || 0)

    const utilizationPct = (mtdSpendUsd / monthlyBudgetUsd) * 100

    let crossed = 0
    if (budget.notify_100 && utilizationPct >= 100) crossed = 100
    else if (budget.notify_90 && utilizationPct >= 90) crossed = 90
    else if (budget.notify_70 && utilizationPct >= 70) crossed = 70

    if (crossed === 0) continue

    const lastPeriod = budget.last_alert_period ? String(budget.last_alert_period).slice(0, 10) : null
    const alreadySent = lastPeriod === periodMonth ? Number(budget.last_alert_threshold || 0) : 0
    if (crossed <= alreadySent) continue

    // Guard optimista para impedir doble disparo ante corridas concurrentes.
    const optimisticOr = `last_alert_period.is.null,last_alert_period.neq.${periodMonth},and(last_alert_period.eq.${periodMonth},last_alert_threshold.lt.${crossed})`
    const { data: claimedData, error: claimErr } = await db
      .from('ai_cost_budgets')
      .update({
        last_alert_period: periodMonth,
        last_alert_threshold: crossed,
        updated_at: nowIso,
      })
      .eq('id', budget.id)
      .or(optimisticOr)
      .select('id')
      .maybeSingle()

    if (claimErr) {
      console.error('[admin.aiCost] Optimistic claim error:', claimErr?.code || 'ERR')
      continue
    }

    const claimedRow = Array.isArray(claimedData) ? claimedData[0] : claimedData
    if (!claimedRow?.id) {
      continue
    }

    const recipients = budget.alert_email && String(budget.alert_email).trim()
      ? [String(budget.alert_email).trim()]
      : await loadFallbackRecipients()

    const companyInfo = budget.company_id ? companyMap[budget.company_id] : null
    const scopeLabel = budget.scope_type === 'global'
      ? 'Plataforma Global ELVIA'
      : (companyInfo?.name || companyInfo?.slug || budget.company_id)
    const locale = companyInfo?.default_locale || 'es'

    const builtEmail = buildAiBudgetAlertEmail({
      scopeLabel,
      mtdSpendUsd,
      monthlyBudgetUsd,
      utilizationPct,
      threshold: crossed,
      periodMonth: periodMonth.slice(0, 7),
      locale,
    })

    const resendInstance = emailClient.resend
    let deliveredCount = 0
    let failedCount = 0
    if (resendInstance && typeof resendInstance.emails?.send === 'function' && recipients.length > 0) {
      for (const to of recipients) {
        try {
          const sendRes = await resendInstance.emails.send({
            from: emailClient.FROM_EMAIL,
            to,
            subject: builtEmail.subject,
            text: builtEmail.text,
            html: builtEmail.html,
          })
          if (sendRes?.error) {
            failedCount += 1
            console.error('[admin.aiCost] Budget alert email error:', sendRes.error.code || sendRes.error.name || 'EmailError')
          } else {
            deliveredCount += 1
          }
        } catch (mailErr) {
          failedCount += 1
          console.error('[admin.aiCost] Budget alert email error:', mailErr?.code || mailErr?.name || 'EmailError')
        }
      }
    }

    const allRecipientsFailed = Boolean(
      resendInstance && recipients.length > 0 && deliveredCount === 0 && failedCount > 0
    )

    if (allRecipientsFailed) {
      const { error: rollbackErr } = await db
        .from('ai_cost_budgets')
        .update({
          last_alert_period: budget.last_alert_period || null,
          last_alert_threshold: Number(budget.last_alert_threshold || 0),
          updated_at: nowIso,
        })
        .eq('id', budget.id)
        .eq('last_alert_period', periodMonth)
        .eq('last_alert_threshold', crossed)
      if (rollbackErr) {
        console.error('[admin.aiCost] Threshold rollback error:', rollbackErr.code || 'ERR')
      }
    }

    const deliveryStatus = !resendInstance || recipients.length === 0
      ? 'skipped_no_transport'
      : allRecipientsFailed
        ? 'failed'
        : failedCount > 0
          ? 'partial'
          : 'delivered'

    await recordAuditEvent(
      {
        category: 'finance',
        action: 'ai_cost.budget_alert_triggered',
        severity: crossed >= 100 ? 'critical' : 'warning',
        companyId: budget.company_id || null,
        targetType: 'ai_cost_budget',
        targetId: budget.id,
        metadata: {
          scope_type: budget.scope_type,
          threshold: crossed,
          period_month: periodMonth,
          mtd_spend_usd: round6(mtdSpendUsd),
          monthly_budget_usd: round2(monthlyBudgetUsd),
          utilization_pct: round2(utilizationPct),
          recipients_count: recipients.length,
          delivered_count: deliveredCount,
          failed_count: failedCount,
          delivery_status: deliveryStatus,
        },
        req,
        statusCode: req ? 200 : null,
      },
      { db }
    )

    if (!allRecipientsFailed) {
      alertsTriggered += 1
    }
  }

  return {
    evaluatedCount: budgets.length,
    alertsTriggered,
  }
}

router.post(
  '/ai-cost/budgets/check',
  auth,
  requireStaffPermission('ai_cost:manage'),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }

    try {
      const { evaluatedCount, alertsTriggered } = await evaluateAiBudgetsAndNotify({
        db: supabaseAdmin,
        req,
      })
      return res.json({ ok: true, evaluatedCount, alertsTriggered })
    } catch (err) {
      console.error('[admin.aiCost] POST budgets/check error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudieron evaluar las alertas de presupuesto IA' })
    }
  }
)

router.evaluateAiBudgetsAndNotify = evaluateAiBudgetsAndNotify

const routingUpdateSchema = z.object({
  mode: z.enum(['claude_only', 'hybrid_finops', 'auto_budget']),
  volume_model: z.enum(['claude-haiku-4-5-20251001', 'gemini-2.5-flash-lite', 'gemini-2.5-flash']),
  auto_downgrade_enabled: z.boolean(),
  auto_downgrade_threshold_pct: z.number().int().min(50).max(100),
  auto_downgrade_target_model: z.enum(['gemini-2.5-flash-lite', 'gemini-2.5-flash']),
}).strict()

const companyLockSchema = z.object({
  ai_provider_lock: z.enum(['claude']).nullable(),
}).strict()

router.get(
  '/ai-cost/routing',
  auth,
  requireStaffPermission('ai_cost:view'),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }
    try {
      const [snapshot, compRes] = await Promise.all([
        loadRoutingSnapshot(supabaseAdmin),
        supabaseAdmin
          .from('companies')
          .select('id,name,slug,ai_provider_lock')
          .eq('is_active', true)
          .order('name', { ascending: true })
          .range(0, 499),
      ])
      return res.json({
        config: snapshot.config || DEFAULT_ROUTING_CONFIG,
        providers: {
          claudeReady: claudeProvider.isReady(),
          geminiReady: geminiProvider.isReady(),
        },
        globalBudgetPct: snapshot.globalBudgetPct,
        eligibleTasks: Array.from(ELIGIBLE_VOLUME_TASKS),
        companies: compRes?.data || [],
      })
    } catch (err) {
      console.error('[admin.aiCost] GET /ai-cost/routing error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo consultar la configuración del router IA' })
    }
  }
)

router.put(
  '/ai-cost/routing',
  auth,
  requireStaffPermission('ai_cost:manage'),
  validate(routingUpdateSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }
    try {
      const payload = {
        id: 1,
        ...req.body,
        updated_by: req.user?.id || null,
      }
      const { data, error } = await supabaseAdmin
        .from('ai_routing_config')
        .upsert(payload, { onConflict: 'id' })
        .select('id,mode,volume_model,auto_downgrade_enabled,auto_downgrade_threshold_pct,auto_downgrade_target_model,updated_at')
        .single()

      if (error) {
        console.error('[admin.aiCost] PUT /ai-cost/routing error:', error.code || 'DB_ERR')
        return res.status(500).json({ error: 'No se pudo guardar la regla del router IA' })
      }

      invalidateRoutingCache()
      await recordAuditEvent(
        {
          category: 'finance',
          action: 'ai.routing_updated',
          severity: 'info',
          targetType: 'ai_routing_config',
          targetId: '1',
          metadata: req.body,
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      return res.json({ config: data })
    } catch (err) {
      console.error('[admin.aiCost] PUT /ai-cost/routing exception:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo actualizar la regla del router IA' })
    }
  }
)

router.patch(
  '/ai-cost/routing/company-lock/:companyId',
  auth,
  requireStaffPermission('ai_cost:manage'),
  validate(companyLockSchema),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Supabase service role no configurado' })
    }
    const { companyId } = req.params
    if (!z.string().uuid().safeParse(companyId).success) {
      return res.status(400).json({ error: 'Identificador de compañía inválido' })
    }
    try {
      const { data, error } = await supabaseAdmin
        .from('companies')
        .update({ ai_provider_lock: req.body.ai_provider_lock })
        .eq('id', companyId)
        .select('id,name,ai_provider_lock')
        .maybeSingle()
      if (error || !data) {
        return res.status(error ? 500 : 404).json({ error: 'No se pudo actualizar el candado del cliente' })
      }
      invalidateRoutingCache()
      await recordAuditEvent(
        {
          category: 'finance',
          action: 'ai.company_lock_updated',
          severity: 'info',
          companyId,
          targetType: 'company',
          targetId: companyId,
          metadata: { ai_provider_lock: req.body.ai_provider_lock },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )
      return res.json({ company: data })
    } catch (err) {
      console.error('[admin.aiCost] PATCH company-lock error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo actualizar el candado del cliente' })
    }
  }
)

module.exports = router
