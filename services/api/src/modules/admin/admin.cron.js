// admin.cron — endpoint disparado por Railway Cron (diario).
//
// ⚠️ Se monta ANTES de auth+auditAdmin en admin.routes.js: NO requiere sesión de
// usuario. Su única protección es CRON_SECRET en el header Authorization.

const express = require('express')
const crypto = require('crypto')
const { supabaseAdmin } = require('../../lib/supabase')
const { runEmailTriggers, runPurgeExpiredCVs } = require('../../controllers/cronController')
const aiCostRouter = require('./admin.aiCost')
const { runWeeklyDigestJob } = require('../competencies/weeklyDigest.job')
const { runMasterCron } = require('../mailings/mailings.service')
const { runGuardianL1Cycle } = require('../monitoring/guardian.service')

const router = express.Router()

// Gate por CRON_SECRET (Bearer) con comparación en tiempo constante.
// 503 si no está configurado, 401 si no coincide.
function requireCronSecret(req, res, next) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[Cron] CRON_SECRET no configurado — endpoint deshabilitado')
    return res.status(503).json({ error: 'Endpoint no disponible' })
  }
  const authHeader = String(req.headers.authorization || '')
  const expected = `Bearer ${secret}`
  const a = Buffer.from(authHeader)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'No autorizado' })
  }
  next()
}

router.post('/cron/email-triggers', requireCronSecret, runEmailTriggers)
router.post('/cron/purge-expired-cvs', requireCronSecret, runPurgeExpiredCVs)
router.post('/cron/check-ai-budgets', requireCronSecret, async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ ok: false, error: 'Supabase admin no configurado' })
  }
  try {
    const { evaluatedCount, alertsTriggered } = await aiCostRouter.evaluateAiBudgetsAndNotify({
      db: supabaseAdmin,
    })
    return res.json({
      ok: true,
      evaluatedCount,
      alertsTriggered,
      executed_at: new Date().toISOString(),
    })
  } catch (err) {
    console.error('[Cron] check-ai-budgets error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ ok: false, error: 'Error evaluando presupuestos de IA' })
  }
})

router.post('/cron/send-weekly-digest', requireCronSecret, async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ ok: false, error: 'Supabase admin no configurado' })
  }
  try {
    const dryRun = Boolean(req.body?.dryRun || req.query?.dryRun === 'true')
    const batchLimit = req.body?.batchLimit || req.query?.batchLimit || 200
    const summary = await runWeeklyDigestJob({
      db: supabaseAdmin,
      dryRun,
      batchLimit,
    })
    return res.json({
      ...summary,
      executed_at: new Date().toISOString(),
    })
  } catch (err) {
    console.error('[Cron] send-weekly-digest error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ ok: false, error: 'Error enviando resumen semanal' })
  }
})

router.post('/cron/run-mailings', requireCronSecret, async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ ok: false, error: 'Supabase admin no configurado' })
  }
  try {
    const dryRun = req.body?.dryRun === true || req.query?.dryRun === 'true'
    const summary = await runMasterCron(supabaseAdmin, { dryRun })
    return res.json(summary)
  } catch (err) {
    console.error('[Cron] run-mailings error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ ok: false, error: 'Error ejecutando cron maestro de mailings' })
  }
})

router.post('/cron/guardian-l1', requireCronSecret, async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ ok: false, error: 'Supabase admin no configurado' })
  }
  try {
    const result = await runGuardianL1Cycle(supabaseAdmin, { triggerType: 'cron' })
    return res.json(result)
  } catch (err) {
    console.error('[Cron] guardian-l1 error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ ok: false, error: 'Error ejecutando Guardián L1' })
  }
})

module.exports = router
