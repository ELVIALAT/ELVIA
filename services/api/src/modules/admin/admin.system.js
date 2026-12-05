// admin.system — salud de integraciones externas, preparación MFA 2FA del equipo interno
// y resumen agregado server-side para Overview.

const express = require('express')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabase, supabaseAdmin } = require('../../lib/supabase')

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
    let assignedIds = null
    if (req.staffRole === 'kam') {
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
      })
    }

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

    const openTicketsPromise = (() => {
      let q = supabaseAdmin
        .from('company_support_tickets')
        .select('id', { count: 'exact', head: true })
        .neq('status', 'resolved')
      if (assignedIds) q = q.in('company_id', assignedIds)
      return q
    })()

    const [totalRes, b2bRes, compRes, ticketRes] = await Promise.all([
      totalUsersPromise,
      b2bParticipantsPromise,
      activeCompaniesPromise,
      openTicketsPromise,
    ])

    if (totalRes.error || b2bRes.error || compRes.error || ticketRes.error) {
      throw totalRes.error || b2bRes.error || compRes.error || ticketRes.error
    }

    return res.json({
      totalUsers: totalRes.count || 0,
      b2bParticipants: b2bRes.count || 0,
      activeCompanies: compRes.count || 0,
      openTickets: ticketRes.count || 0,
      role: req.staffRole,
    })
  } catch (err) {
    console.error('[admin.system] overview-summary error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo obtener el resumen operativo.' })
  }
})

module.exports = router
