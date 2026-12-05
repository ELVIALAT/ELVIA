// admin.codes — gestión server-side de llaves/códigos promocionales sin exponer PII de candidatos.
//   GET   /codes                → `codes:view` (super_admin, kam, marketing, finance)
//   POST  /codes                → `codes:manage` (super_admin, kam, marketing)
//   PATCH /codes/:id/deactivate → `codes:manage` (super_admin, kam, marketing)

const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabaseAdmin } = require('../../lib/supabase')
const { recordAuditEvent } = require('./audit.service')

const router = express.Router()

const ALLOWED_PLANS = new Set(['semanal', 'mensual', 'trimestral'])
const CODE_FORMAT_RE = /^[A-Z0-9_-]{2,32}$/

router.get('/codes', auth, requireStaffPermission('codes:view'), async (_req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const [codesRes, redemptionsRes] = await Promise.all([
      supabaseAdmin
        .from('access_codes')
        .select('*, code_redemptions(count)')
        .order('created_at', { ascending: false })
        .range(0, 199),
      supabaseAdmin
        .from('code_redemptions')
        .select('id,code_id,redeemed_at,plan_granted,access_codes(code,plan)')
        .order('redeemed_at', { ascending: false })
        .range(0, 49),
    ])

    if (codesRes.error || redemptionsRes.error) {
      throw codesRes.error || redemptionsRes.error
    }

    return res.json({
      codes: codesRes.data || [],
      redemptions: redemptionsRes.data || [],
    })
  } catch (err) {
    console.error('[admin.codes] GET /codes error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudieron consultar los códigos promocionales.' })
  }
})

router.post('/codes', auth, requireStaffPermission('codes:manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : ''
  const plan = typeof req.body?.plan === 'string' ? req.body.plan.trim().toLowerCase() : ''
  const maxUses = Math.min(9999, Math.max(1, Number.parseInt(req.body?.max_uses, 10) || 1))
  const rawExpires = req.body?.expires_at ? String(req.body.expires_at).trim() : null
  const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 300) : null

  if (!rawCode || !CODE_FORMAT_RE.test(rawCode)) {
    return res.status(400).json({ error: 'Código inválido (usa 2 a 32 caracteres alfanuméricos).' })
  }
  if (!ALLOWED_PLANS.has(plan)) {
    return res.status(400).json({ error: 'Plan inválido. Usa: semanal, mensual o trimestral.' })
  }
  if (rawExpires && Number.isNaN(Date.parse(rawExpires))) {
    return res.status(400).json({ error: 'Fecha de vencimiento inválida.' })
  }

  try {
    const payload = {
      code: rawCode,
      plan,
      max_uses: maxUses,
      expires_at: rawExpires || null,
      notes,
    }

    const { data, error } = await supabaseAdmin
      .from('access_codes')
      .insert(payload)
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({ error: 'Este código ya está en uso.' })
      }
      throw error
    }

    await recordAuditEvent(
      {
        category: 'marketing',
        action: 'codes.created',
        metadata: { code: rawCode, plan },
        req,
        statusCode: 201,
      },
      { db: supabaseAdmin }
    )

    return res.status(201).json({ ok: true, code: data || payload })
  } catch (err) {
    console.error('[admin.codes] POST /codes error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo crear el código promocional.' })
  }
})

router.patch('/codes/:id/deactivate', auth, requireStaffPermission('codes:manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  const targetId = String(req.params.id || '').trim()
  if (!z.string().uuid().safeParse(targetId).success) {
    return res.status(400).json({ error: 'Identificador de código inválido.' })
  }

  try {
    const { data: updated, error } = await supabaseAdmin
      .from('access_codes')
      .update({ is_active: false })
      .eq('id', targetId)
      .select('id')
      .maybeSingle()

    if (error) throw error
    if (!updated) {
      return res.status(404).json({ error: 'Código promocional no encontrado.' })
    }

    await recordAuditEvent(
      {
        category: 'marketing',
        action: 'codes.deactivated',
        targetId,
        req,
        statusCode: 200,
      },
      { db: supabaseAdmin }
    )

    return res.json({ ok: true })
  } catch (err) {
    console.error('[admin.codes] PATCH /codes/:id/deactivate error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo revocar el código promocional.' })
  }
})

module.exports = router
