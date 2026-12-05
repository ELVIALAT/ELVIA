// admin.system — salud de integraciones externas, preparación MFA 2FA del equipo interno
// y resumen agregado server-side para Overview.

const express = require('express')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { supabase, supabaseAdmin } = require('../../lib/supabase')
const { aggregateByTenant } = require('../../platform/ai/cost/report')
const { computeRenewalMeta } = require('./healthScore')

const router = express.Router()

router.get('/system-status', auth, requireStaffPermission('platform:health_view'), async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  const hasTts = Boolean(process.env.GOOGLE_TTS_API_KEY || process.env.GOOGLE_APPLICATION_CREDENTIALS)

  const results = {
    database: { name: 'Supabase DB', status: 'unknown', details: '' },
    auth: {
      name: 'Supabase Auth',
      status: process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY ? 'active' : 'inactive',
      details: process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY ? 'JWT + TOTP ready' : 'Missing Auth config',
    },
    ai: { name: 'Anthropic (Claude)', status: 'unknown', details: '' },
    email: { name: 'Resend (Email)', status: 'unknown', details: '' },
    sentry: { name: 'Sentry (Error Monitoring)', status: 'unknown', details: '' },
    tts: {
      name: 'Google Cloud TTS (Chirp 3 HD)',
      status: hasTts ? 'configured' : 'inactive',
      details: hasTts ? 'Chirp 3 HD ready' : 'Browser TTS fallback',
    },
    retentionCron: {
      name: 'Purga Automática CV (180d)',
      status: process.env.CRON_SECRET ? 'configured' : 'active',
      details: 'pg_cron + /api/admin/cron/purge-expired-cvs',
    },
  }

  // 1. Supabase (DB) — latencia de un count liviano.
  try {
    const dbClient = supabase || supabaseAdmin
    if (!dbClient) throw new Error('DB_UNCONFIGURED')
    const t0 = Date.now()
    const { error } = await dbClient.from('profiles').select('count', { count: 'exact', head: true })
    if (error) throw error
    results.database.status = 'active'
    results.database.details = `Latency: ${Date.now() - t0}ms`
  } catch {
    results.database.status = 'error'
    results.database.details = 'Database check failed'
  }

  // 2. Anthropic — presencia de API key y proveedor Non-PII configurado.
  if (process.env.ANTHROPIC_API_KEY) {
    results.ai.status = 'configured'
    results.ai.details = `API Key present · Provider: ${process.env.AI_NONPII_PROVIDER || 'claude'}`
  } else {
    results.ai.status = 'inactive'
    results.ai.details = 'Missing API Key'
  }

  // 3. Resend.
  if (process.env.RESEND_API_KEY) {
    results.email.status = 'configured'
    results.email.details = 'API Key present'
  } else {
    results.email.status = 'inactive'
    results.email.details = 'Missing API Key'
  }

  // 4. Sentry.
  if (process.env.SENTRY_DSN) {
    results.sentry.status = 'active'
    results.sentry.details = 'DSN configured'
  } else {
    results.sentry.status = 'inactive'
    results.sentry.details = 'No Sentry DSN provided'
  }

  return res.json(results)
})

router.get('/mfa-readiness', auth, requireStaffPermission('platform:config_manage'), async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const { data: rows, error } = await supabaseAdmin
      .from('administrators')
      .select('id,nombre,email,role,is_active')
      .order('nombre')
      .range(0, 99)

    if (error) throw error

    const members = await Promise.all(
      (rows || []).map(async (m) => {
        let totpVerified = false
        if (m.is_active !== false && supabaseAdmin.auth?.admin?.mfa?.listFactors) {
          try {
            const factorRes = await supabaseAdmin.auth.admin.mfa.listFactors({ userId: m.id })
            const factors = factorRes?.data?.factors || (Array.isArray(factorRes?.data) ? factorRes.data : [])
            totpVerified = factors.some((f) => f.factor_type === 'totp' && f.status === 'verified')
          } catch {
            totpVerified = false
          }
        }
        return {
          id: m.id,
          nombre: m.nombre,
          email: m.email,
          role: m.role,
          is_active: Boolean(m.is_active),
          totpVerified,
        }
      })
    )

    return res.json({
      requireSuperAdminMfa: process.env.REQUIRE_SUPER_ADMIN_MFA === 'true',
      members,
    })
  } catch (err) {
    console.error('[admin.system] mfa-readiness error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo consultar el estado MFA del equipo.' })
  }
})

router.get('/overview-summary', auth, requireStaffPermission('dashboard:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const canViewAllCompanies = hasStaffPermission(req.staffRole, 'companies:view_all')
    const canViewAssignedCompanies = hasStaffPermission(req.staffRole, 'companies:view_assigned')
    const canViewSupport = hasStaffPermission(req.staffRole, 'support:view')
    const aggregateOnly = !canViewAllCompanies && !canViewAssignedCompanies

    let assignedIds = null
    if (!canViewAllCompanies && canViewAssignedCompanies) {
      const { data: contracts, error: cErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id')
        .eq('kam_id', req.user.id)
        .range(0, 499)
      if (cErr) throw cErr
      assignedIds = (contracts || []).map((c) => c.company_id).filter(Boolean)
    }

    if (assignedIds && assignedIds.length === 0) {
      return res.json({
        totalUsers: 0,
        b2bParticipants: 0,
        activeCompanies: 0,
        openTickets: 0,
        role: req.staffRole,
        licenses: {
          contractedSeats: 0,
          activatedSeats: 0,
          pendingInvites: 0,
          utilizationPct: 0,
          expiringContracts30d: 0,
        },
        activity30d: {
          cvsGenerated: 0,
          linkedinAnalyses: 0,
          platformEvents: 0,
        },
        support: {
          openCount: 0,
          workingCount: 0,
          staleOver24hCount: 0,
          avgFirstResponseHours: null,
        },
        satisfaction: {
          avgCsat: null,
          totalResponses: 0,
          placedCount: 0,
          placementRatePct: null,
        },
        aiCost30dUsd: null,
        alerts: [],
      })
    }

    const nowMs = Date.now()
    const since30d = new Date(nowMs - 30 * 86400000).toISOString()
    const canViewAiCost = hasStaffPermission(req.staffRole, 'ai_cost:view')
    const includeSupportMetrics = canViewSupport || canViewAllCompanies

    const totalUsersPromise = (() => {
      let q = supabaseAdmin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q
    })()

    const b2bParticipantsPromise = (() => {
      let q = supabaseAdmin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .not('company_id', 'is', null)
        .eq('role', 'user')
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q
    })()

    const activeCompaniesPromise = (() => {
      let q = supabaseAdmin
        .from('companies')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
      if (assignedIds) q = q.in('id', assignedIds)
      return q
    })()

    const openTicketsPromise = includeSupportMetrics
      ? (() => {
          let q = supabaseAdmin
            .from('company_support_tickets')
            .select('id', { count: 'exact', head: true })
            .neq('status', 'resolved')
          if (assignedIds) q = q.in('company_id', assignedIds)
          return q
        })()
      : Promise.resolve({ count: 0, error: null })

    const portfolioPromise = (() => {
      let q = supabaseAdmin
        .from('company_portfolio')
        .select(
          'company_id,name,is_active,created_at,has_contract,kam_id,seat_count,activated,pending,reserved,contract_starts_on,contract_ends_on,bonus_seats'
        )
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q.range(0, 999)
    })()

    const cv30dPromise = (() => {
      let q = supabaseAdmin
        .from('cv_results')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since30d)
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q
    })()

    const li30dPromise = (() => {
      let q = supabaseAdmin
        .from('linkedin_analyses')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since30d)
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q
    })()

    const ev30dPromise = !assignedIds
      ? supabaseAdmin
          .from('user_events')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', since30d)
      : Promise.resolve({ count: 0, error: null })

    const activeTicketRowsPromise = includeSupportMetrics
      ? (() => {
          let q = supabaseAdmin
            .from('company_support_tickets')
            .select('id,company_id,status,created_at,companies(name)')
            .in('status', ['open', 'working'])
            .order('created_at', { ascending: true })
          if (assignedIds) q = q.in('company_id', assignedIds)
          return q.range(0, 999)
        })()
      : Promise.resolve({ data: [], error: null })

    const slaTicketRowsPromise = includeSupportMetrics
      ? (() => {
          let q = supabaseAdmin
            .from('company_support_tickets')
            .select('created_at,attended_at')
            .gte('created_at', since30d)
            .not('attended_at', 'is', null)
          if (assignedIds) q = q.in('company_id', assignedIds)
          return q.range(0, 1999)
        })()
      : Promise.resolve({ data: [], error: null })

    const feedbackPromise = (() => {
      let q = supabaseAdmin
        .from('company_feedback_summary')
        .select('company_id,responses,score,placed,outcome_responses')
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q.range(0, 999)
    })()

    const aiCostPromise = canViewAiCost && typeof supabaseAdmin.rpc === 'function'
      ? Promise.resolve(supabaseAdmin.rpc('ai_usage_summary', { p_since: since30d })).catch(() => null)
      : Promise.resolve(null)

    const [
      totalRes,
      b2bRes,
      compRes,
      ticketRes,
      portfolioRes,
      cv30dRes,
      li30dRes,
      ev30dRes,
      activeTicketRowsRes,
      slaTicketRowsRes,
      fbRes,
      aiCostRes,
    ] = await Promise.all([
      totalUsersPromise,
      b2bParticipantsPromise,
      activeCompaniesPromise,
      openTicketsPromise,
      portfolioPromise,
      cv30dPromise,
      li30dPromise,
      ev30dPromise,
      activeTicketRowsPromise,
      slaTicketRowsPromise,
      feedbackPromise,
      aiCostPromise,
    ])

    if (totalRes.error || b2bRes.error || compRes.error || ticketRes.error) {
      throw totalRes.error || b2bRes.error || compRes.error || ticketRes.error
    }

    const portfolioRows = Array.isArray(portfolioRes?.data) ? portfolioRes.data : []
    const portfolioByCompany = new Map(portfolioRows.map((r) => [r.company_id, r]))

    let contractedSeats = 0
    let activatedSeats = 0
    let pendingInvites = 0
    let expiringContracts30d = 0
    const rawAlerts = []

    for (const r of portfolioRows) {
      if (r.is_active === false || !r.has_contract) continue
      const seats = Number(r.seat_count || 0)
      const act = Number(r.activated || 0)
      const pend = Number(r.pending || 0)
      contractedSeats += seats
      activatedSeats += act
      pendingInvites += pend

      const { daysUntilRenewal, renewalStatus } = computeRenewalMeta(r.contract_ends_on, nowMs)
      if (renewalStatus === 'expiring_soon') {
        expiringContracts30d += 1
        if (!aggregateOnly) {
          rawAlerts.push({
            id: `contract_expiring:${r.company_id}`,
            severity: 'warning',
            type: 'contract_expiring',
            title: `${r.name || 'Empresa'}: contrato por vencer`,
            detail: `Renueva en ${daysUntilRenewal} día(s).`,
            companyId: r.company_id,
            companyName: r.name || 'Empresa',
            targetTab: 'b2b',
          })
        }
      } else if (renewalStatus === 'expired' && !aggregateOnly) {
        rawAlerts.push({
          id: `contract_expired:${r.company_id}`,
          severity: 'critical',
          type: 'contract_expired',
          title: `${r.name || 'Empresa'}: contrato vencido`,
          detail: `Venció hace ${Math.abs(daysUntilRenewal || 0)} día(s).`,
          companyId: r.company_id,
          companyName: r.name || 'Empresa',
          targetTab: 'b2b',
        })
      }

      const daysSinceCreated = r.created_at
        ? Math.floor((nowMs - Date.parse(r.created_at)) / 86400000)
        : 30
      if (!aggregateOnly && daysSinceCreated > 14 && seats >= 5 && act / seats < 0.3) {
        const pct = Math.round((act / seats) * 100)
        rawAlerts.push({
          id: `low_activation:${r.company_id}`,
          severity: 'warning',
          type: 'low_activation',
          title: `${r.name || 'Empresa'}: baja activación (${pct}%)`,
          detail: `${act} de ${seats} cupos activados tras más de 14 días.`,
          companyId: r.company_id,
          companyName: r.name || 'Empresa',
          targetTab: 'b2b',
        })
      }
    }

    const utilizationPct =
      contractedSeats > 0 ? Math.min(100, Math.round((activatedSeats / contractedSeats) * 100)) : 0

    const activeTicketRows = Array.isArray(activeTicketRowsRes?.data) ? activeTicketRowsRes.data : []
    const slaTicketRows = Array.isArray(slaTicketRowsRes?.data) ? slaTicketRowsRes.data : []
    let openCount = 0
    let workingCount = 0
    let staleOver24hCount = 0
    let responseHoursSum = 0
    let responseCount = 0
    const staleByCompany = new Map()

    for (const t of activeTicketRows) {
      if (t.status === 'open') {
        openCount += 1
        if (t.created_at && nowMs - Date.parse(t.created_at) > 86400000) {
          staleOver24hCount += 1
          const cid = t.company_id
          if (cid && !aggregateOnly) {
            const cname =
              t.companies?.name || portfolioByCompany.get(cid)?.name || 'Cliente B2B'
            const prev = staleByCompany.get(cid) || { count: 0, name: cname }
            staleByCompany.set(cid, { count: prev.count + 1, name: prev.name })
          }
        }
      } else if (t.status === 'working') {
        workingCount += 1
      }
    }

    for (const t of slaTicketRows) {
      if (t.attended_at && t.created_at) {
        const diffMs = Date.parse(t.attended_at) - Date.parse(t.created_at)
        if (!Number.isNaN(diffMs) && diffMs >= 0) {
          responseHoursSum += diffMs / 3600000
          responseCount += 1
        }
      }
    }

    for (const [cid, info] of staleByCompany.entries()) {
      rawAlerts.push({
        id: `stale_tickets:${cid}`,
        severity: 'critical',
        type: 'stale_tickets',
        title: `${info.name}: ${info.count} consulta(s) sin atender >24h`,
        detail: 'Ticket abierto en Soporte B2B supera el umbral de 24 horas.',
        companyId: cid,
        companyName: info.name,
        targetTab: 'soporte-b2b',
      })
    }

    const avgFirstResponseHours =
      responseCount > 0 ? Math.round((responseHoursSum / responseCount) * 10) / 10 : null

    const fbRows = Array.isArray(fbRes?.data) ? fbRes.data : []
    let totalResponses = 0
    let weightedCsat = 0
    let placedCount = 0
    let outcomeResponses = 0
    for (const f of fbRows) {
      const resp = Number(f.responses || 0)
      totalResponses += resp
      weightedCsat += Number(f.score || 0) * resp
      placedCount += Number(f.placed || 0)
      outcomeResponses += Number(f.outcome_responses || 0)
    }
    const avgCsat =
      totalResponses > 0 ? Math.round((weightedCsat / totalResponses) * 10) / 10 : null
    const placementRatePct =
      outcomeResponses > 0 ? Math.round((placedCount / outcomeResponses) * 100) : null

    let aiCost30dUsd = null
    if (canViewAiCost) {
      const aiRows = Array.isArray(aiCostRes?.data) ? aiCostRes.data : []
      aiCost30dUsd = aggregateByTenant(aiRows).totals.costUsd
    }

    const severityRank = { critical: 0, warning: 1 }
    const alerts = aggregateOnly
      ? []
      : rawAlerts
          .sort((a, b) => (severityRank[a.severity] ?? 2) - (severityRank[b.severity] ?? 2))
          .slice(0, 10)

    return res.json({
      totalUsers: totalRes.count || 0,
      b2bParticipants: b2bRes.count || 0,
      activeCompanies: compRes.count || 0,
      openTickets: includeSupportMetrics ? ticketRes.count || 0 : 0,
      role: req.staffRole,
      licenses: {
        contractedSeats,
        activatedSeats,
        pendingInvites,
        utilizationPct,
        expiringContracts30d,
      },
      activity30d: {
        cvsGenerated: cv30dRes?.count || 0,
        linkedinAnalyses: li30dRes?.count || 0,
        platformEvents: ev30dRes?.count || 0,
      },
      support: {
        openCount,
        workingCount,
        staleOver24hCount,
        avgFirstResponseHours,
      },
      satisfaction: {
        avgCsat,
        totalResponses,
        placedCount,
        placementRatePct,
      },
      aiCost30dUsd,
      alerts,
    })
  } catch (err) {
    console.error('[admin.system] overview-summary error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo obtener el resumen operativo.' })
  }
})

module.exports = router
