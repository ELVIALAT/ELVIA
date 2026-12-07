// admin.codes — gestión server-side de llaves/códigos promocionales sin exponer PII de candidatos.
//   GET   /codes                → `codes:view` (super_admin, kam, marketing, finance)
//   POST  /codes                → `codes:manage` (super_admin, kam, marketing)
//   PATCH /codes/:id/deactivate → `codes:manage` (super_admin, kam, marketing)

const express = require('express')
const crypto = require('node:crypto')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { supabaseAdmin } = require('../../lib/supabase')
const { resend, FROM_EMAIL } = require('../../platform/email/client')
const { buildHrReferralRewardEmail } = require('../../platform/email/tenancy')
const { recordAuditEvent } = require('./audit.service')

const router = express.Router()

const ALLOWED_PLANS = new Set(['semanal', 'mensual', 'trimestral'])
const CODE_FORMAT_RE = /^[A-Z0-9_-]{2,32}$/

function computeReferralRewardTier(seatsEstimate) {
  const n = Math.max(1, Number(seatsEstimate) || 1)
  if (n <= 20) return { tier: '1-20', commissionPct: 5, bonusSeats: 4 }
  if (n <= 50) return { tier: '21-50', commissionPct: 10, bonusSeats: 8 }
  return { tier: '51+', commissionPct: 15, bonusSeats: 10 }
}

const createReferralSchema = z.object({
  code: z.preprocess(
    (v) =>
      typeof v === 'string' && v.trim() === ''
        ? undefined
        : typeof v === 'string'
          ? v.trim().toUpperCase()
          : v,
    z.string().regex(/^[A-Z0-9_-]{3,32}$/).optional()
  ),
  referrer_type: z.enum(['hr_champion', 'ambassador']).default('hr_champion'),
  referrer_company_id: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable().optional()
  ),
  referrer_user_id: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable().optional()
  ),
  referrer_contact_name: z.string().trim().min(2).max(120),
  referrer_contact_email: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().trim().email().max(255).nullable().optional()
  ),
  referrer_phone: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().trim().max(40).nullable().optional()
  ),
  reward_preference: z.enum(['seats', 'commission_pct']).default('seats'),
  referred_seats_estimate: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : v),
    z.coerce.number().int().min(1).max(100000).nullable().optional()
  ),
  commission_pct: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : v),
    z.coerce.number().min(0).max(50).nullable().optional()
  ),
  bonus_seats: z.coerce.number().int().min(0).max(500).optional(),
  referred_company_id: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().uuid().nullable().optional()
  ),
  notes: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.string().trim().max(400).nullable().optional()
  ),
}).superRefine((data, ctx) => {
  if (data.referrer_type === 'hr_champion' && !data.referrer_company_id) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['referrer_company_id'],
      message: 'Selecciona la empresa referente para un referido HR Champion.',
    })
  }
})

const patchReferralSchema = z.object({
  referred_company_id: z.preprocess(
    (v) => (v === '' ? null : v),
    z.string().uuid().nullable().optional()
  ),
  status: z.enum(['active', 'pending_approval', 'revoked']).optional(),
  reward_preference: z.enum(['seats', 'commission_pct']).optional(),
  bonus_seats: z.coerce.number().int().min(0).max(500).optional(),
  commission_pct: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : v),
    z.coerce.number().min(0).max(50).nullable().optional()
  ),
  referred_seats_estimate: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : v),
    z.coerce.number().int().min(1).max(100000).nullable().optional()
  ),
  notes: z.preprocess(
    (v) => (v === '' ? null : v),
    z.string().trim().max(400).nullable().optional()
  ),
})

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

// ── Programa de Referidos B2B ("HR Champions" + Embajadores Externos) ──────
router.get('/companies/:id/referral-candidates', auth, requireStaffPermission('codes:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  const companyId = String(req.params.id || '').trim()
  if (!z.string().uuid().safeParse(companyId).success) {
    return res.status(400).json({ error: 'Identificador de empresa inválido.' })
  }

  try {
    if (req.staffRole === 'kam') {
      const { data: contract, error: cErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id')
        .eq('company_id', companyId)
        .eq('kam_id', req.user.id)
        .maybeSingle()
      if (cErr) throw cErr
      if (!contract) {
        return res.status(403).json({
          error: 'Solo puedes consultar usuarios de empresas asignadas a tu cartera.',
        })
      }
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id,nombre1,apellido1,email,role,suspended')
      .eq('company_id', companyId)
      .eq('suspended', false)
      .order('role', { ascending: true })
      .range(0, 199)

    if (error) throw error

    const includeEmail = hasStaffPermission(req.staffRole, 'codes:manage')
    const users = (data || [])
      .sort((a, b) => {
        const aHr = a.role === 'company_admin' ? 0 : 1
        const bHr = b.role === 'company_admin' ? 0 : 1
        return aHr - bHr
      })
      .map((u) => {
        const fullName = [u.nombre1, u.apellido1].filter(Boolean).join(' ').trim() || u.email || 'Usuario registrado'
        return {
          id: u.id,
          full_name: fullName,
          email: includeEmail ? (u.email || null) : null,
          role: u.role || 'participant',
        }
      })

    return res.json({ users })
  } catch (err) {
    console.error('[admin.codes] GET /companies/:id/referral-candidates error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudieron consultar los usuarios de la empresa.' })
  }
})

router.get('/referrals', auth, requireStaffPermission('codes:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const canViewAllCompanies = hasStaffPermission(req.staffRole, 'companies:view_all')
    const canViewAssignedCompanies = hasStaffPermission(req.staffRole, 'companies:view_assigned')
    let assignedIds = null
    let ownCreatedOnly = false

    if (!canViewAllCompanies && canViewAssignedCompanies) {
      const { data: contracts, error: cErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id')
        .eq('kam_id', req.user.id)
        .range(0, 499)
      if (cErr) throw cErr
      assignedIds = (contracts || []).map((c) => c.company_id).filter(Boolean)
      if (assignedIds.length === 0) {
        ownCreatedOnly = true
      }
    } else if (!canViewAllCompanies) {
      ownCreatedOnly = true
    }

    const isSuperAdmin = req.staffRole === 'super_admin'
    const selectCols = isSuperAdmin
      ? 'id,code,referrer_type,referrer_company_id,referrer_user_id,referrer_contact_name,referrer_contact_email,referrer_phone,reward_preference,commission_pct,referred_seats_estimate,leads_count,bonus_seats,referred_company_id,status,notes,rewarded_at,created_at,referrer:referrer_company_id(name,slug,default_locale),referred:referred_company_id(name,slug)'
      : 'id,code,referrer_type,referrer_company_id,referrer_user_id,referrer_contact_name,reward_preference,commission_pct,referred_seats_estimate,leads_count,bonus_seats,referred_company_id,status,notes,rewarded_at,created_at,referrer:referrer_company_id(name,slug,default_locale),referred:referred_company_id(name,slug)'

    let q = supabaseAdmin
      .from('company_referrals')
      .select(selectCols)
      .order('created_at', { ascending: false })

    let extraAmbassadorsPromise = null
    if (ownCreatedOnly) {
      q = q.eq('created_by', req.user.id)
    } else if (assignedIds) {
      const safeIds = assignedIds.filter((id) => z.string().uuid().safeParse(id).success)
      if (safeIds.length > 0) {
        q = q.in('referrer_company_id', safeIds)
        extraAmbassadorsPromise = supabaseAdmin
          .from('company_referrals')
          .select(selectCols)
          .is('referrer_company_id', null)
          .eq('created_by', req.user.id)
          .order('created_at', { ascending: false })
          .range(0, 199)
      } else {
        q = q.eq('created_by', req.user.id)
      }
    }

    const [{ data, error }, extraRes] = await Promise.all([
      q.range(0, 199),
      extraAmbassadorsPromise || Promise.resolve({ data: [], error: null }),
    ])
    if (error) throw error
    if (extraRes?.error) throw extraRes.error

    const seenIds = new Set()
    const mergedRows = []
    for (const row of [...(data || []), ...(extraRes?.data || [])]) {
      if (row?.id && seenIds.has(row.id)) continue
      if (row?.id) seenIds.add(row.id)
      mergedRows.push(row)
    }

    const referrals = mergedRows.map((row) => {
      if (isSuperAdmin) return row
      const { referrer_contact_email: _hidden, referrer_phone: _hiddenPhone, ...rest } = row
      return rest
    })

    const summary = {
      activeCodes: referrals.filter((r) => r.status === 'active').length,
      totalLeads: referrals.reduce((acc, r) => acc + Number(r.leads_count || 0), 0),
      pendingApproval: referrals.filter((r) => r.status === 'pending_approval').length,
      rewarded: referrals.filter((r) => r.status === 'rewarded').length,
      totalBonusSeats: referrals
        .filter((r) => r.status === 'rewarded' && r.reward_preference !== 'commission_pct')
        .reduce((acc, r) => acc + Number(r.bonus_seats || 0), 0),
      totalCommissionReferrals: referrals.filter((r) => r.reward_preference === 'commission_pct').length,
    }

    return res.json({ referrals, summary })
  } catch (err) {
    console.error('[admin.codes] GET /referrals error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudieron consultar los referidos B2B.' })
  }
})

router.post('/referrals', auth, requireStaffPermission('codes:manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  const parsed = createReferralSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Datos de referido inválidos.' })
  }

  const {
    code: requestedCode,
    referrer_type,
    referrer_company_id,
    referrer_user_id,
    referrer_contact_name,
    referrer_contact_email,
    referrer_phone,
    reward_preference,
    referred_seats_estimate,
    commission_pct,
    bonus_seats,
    referred_company_id,
    notes,
  } = parsed.data

  const effectiveCompanyId = referrer_type === 'ambassador' ? null : referrer_company_id
  if (referred_company_id && effectiveCompanyId && referred_company_id === effectiveCompanyId) {
    return res.status(400).json({ error: 'La empresa referida no puede ser la misma empresa referente.' })
  }

  try {
    if (req.staffRole === 'kam' && effectiveCompanyId) {
      const { data: contract, error: cErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id')
        .eq('company_id', effectiveCompanyId)
        .eq('kam_id', req.user.id)
        .maybeSingle()
      if (cErr) throw cErr
      if (!contract) {
        return res.status(403).json({
          error: 'Solo puedes registrar referidos para empresas asignadas a tu cartera.',
        })
      }
    }

    const tierDefaults = computeReferralRewardTier(referred_seats_estimate || 20)
    const effectivePreference = reward_preference || (referrer_type === 'ambassador' ? 'commission_pct' : 'seats')
    const finalBonusSeats =
      effectivePreference === 'commission_pct'
        ? (bonus_seats !== undefined ? bonus_seats : 0)
        : (bonus_seats !== undefined ? Math.max(1, bonus_seats) : tierDefaults.bonusSeats)
    const finalCommissionPct =
      effectivePreference === 'commission_pct'
        ? (commission_pct != null ? commission_pct : tierDefaults.commissionPct)
        : commission_pct ?? null

    let finalCode = requestedCode
    if (!finalCode) {
      const rand4 = crypto.randomBytes(2).toString('hex').toUpperCase()
      if (referrer_type === 'ambassador') {
        const namePart = String(referrer_contact_name)
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8) || 'EMB'
        finalCode = `AMB-${namePart}-${rand4}`
      } else {
        let slugPart = 'HR'
        const { data: comp } = await supabaseAdmin
          .from('companies')
          .select('slug')
          .eq('id', effectiveCompanyId)
          .maybeSingle()
        if (comp?.slug) {
          slugPart = String(comp.slug).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'HR'
        }
        finalCode = `REF-${slugPart}-${rand4}`
      }
    }

    const initialStatus = referred_company_id ? 'pending_approval' : 'active'
    const insertPayload = {
      code: finalCode,
      referrer_type,
      referrer_company_id: effectiveCompanyId,
      referrer_user_id: referrer_user_id || null,
      referrer_contact_name,
      referrer_contact_email: referrer_contact_email || null,
      referrer_phone: referrer_phone || null,
      reward_preference: effectivePreference,
      commission_pct: finalCommissionPct,
      referred_seats_estimate: referred_seats_estimate || null,
      bonus_seats: finalBonusSeats,
      referred_company_id: referred_company_id || null,
      status: initialStatus,
      notes: notes || null,
      created_by: req.user.id,
    }

    const { data: created, error } = await supabaseAdmin
      .from('company_referrals')
      .insert(insertPayload)
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({ error: 'Este código de referido ya está en uso.' })
      }
      throw error
    }

    await recordAuditEvent(
      {
        category: 'marketing',
        action: 'referral.created',
        companyId: effectiveCompanyId,
        targetType: 'company_referral',
        targetId: created?.id || null,
        metadata: {
          code: finalCode,
          referrer_type,
          reward_preference: effectivePreference,
          bonus_seats: finalBonusSeats,
          commission_pct: finalCommissionPct,
          referrer_contact_email: referrer_contact_email || null,
        },
        req,
        statusCode: 201,
      },
      { db: supabaseAdmin }
    )

    return res.status(201).json({ ok: true, referral: created || insertPayload })
  } catch (err) {
    console.error('[admin.codes] POST /referrals error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo crear el código de referido.' })
  }
})

router.patch('/referrals/:id', auth, requireStaffPermission('codes:manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  const targetId = String(req.params.id || '').trim()
  if (!z.string().uuid().safeParse(targetId).success) {
    return res.status(400).json({ error: 'Identificador de referido inválido.' })
  }

  const parsed = patchReferralSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: 'Datos de actualización inválidos.' })
  }

  try {
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('company_referrals')
      .select('*')
      .eq('id', targetId)
      .maybeSingle()

    if (fetchErr) throw fetchErr
    if (!existing) {
      return res.status(404).json({ error: 'Referido no encontrado.' })
    }
    if (existing.status === 'rewarded') {
      return res.status(409).json({ error: 'Este referido ya fue acreditado y no puede modificarse.' })
    }

    const canViewAllCompanies = hasStaffPermission(req.staffRole, 'companies:view_all')
    const canViewAssignedCompanies = hasStaffPermission(req.staffRole, 'companies:view_assigned')

    if (!canViewAllCompanies && canViewAssignedCompanies && existing.referrer_company_id) {
      const { data: contract, error: cErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id')
        .eq('company_id', existing.referrer_company_id)
        .eq('kam_id', req.user.id)
        .maybeSingle()
      if (cErr) throw cErr
      if (!contract) {
        return res.status(403).json({
          error: 'Solo puedes modificar referidos de empresas asignadas a tu cartera.',
        })
      }
    } else if (!canViewAllCompanies) {
      if (existing.created_by !== req.user.id) {
        return res.status(403).json({
          error: 'Solo puedes modificar códigos de referido creados por tu cuenta.',
        })
      }
    }

    const {
      referred_company_id,
      status,
      notes,
      reward_preference,
      bonus_seats,
      commission_pct,
      referred_seats_estimate,
    } = parsed.data
    if (referred_company_id && existing.referrer_company_id && referred_company_id === existing.referrer_company_id) {
      return res.status(400).json({ error: 'La empresa referida no puede ser la misma empresa referente.' })
    }

    const updates = {}
    if (referred_company_id !== undefined) updates.referred_company_id = referred_company_id
    if (notes !== undefined) updates.notes = notes
    if (reward_preference !== undefined) updates.reward_preference = reward_preference
    if (bonus_seats !== undefined) updates.bonus_seats = bonus_seats
    if (commission_pct !== undefined) updates.commission_pct = commission_pct
    if (referred_seats_estimate !== undefined) updates.referred_seats_estimate = referred_seats_estimate

    if (status === 'revoked') {
      updates.status = 'revoked'
    } else if (referred_company_id) {
      updates.status = 'pending_approval'
    } else if (status) {
      updates.status = status
    }

    const { data: updated, error: updErr } = await supabaseAdmin
      .from('company_referrals')
      .update(updates)
      .eq('id', targetId)
      .neq('status', 'rewarded')
      .select()
      .maybeSingle()

    if (updErr) throw updErr
    if (!updated) {
      return res.status(409).json({ error: 'Este referido ya fue acreditado y no puede modificarse.' })
    }

    await recordAuditEvent(
      {
        category: 'marketing',
        action: 'referral.updated',
        companyId: existing.referrer_company_id,
        targetType: 'company_referral',
        targetId,
        metadata: updates,
        req,
        statusCode: 200,
      },
      { db: supabaseAdmin }
    )

    return res.json({ ok: true, referral: updated })
  } catch (err) {
    console.error('[admin.codes] PATCH /referrals/:id error:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'No se pudo actualizar el referido.' })
  }
})

router.post(
  '/referrals/:id/approve',
  auth,
  requireStaffPermission('companies:manage_all'),
  async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) {
      return res.status(503).json({ error: 'Servicio no disponible' })
    }

    const targetId = String(req.params.id || '').trim()
    if (!z.string().uuid().safeParse(targetId).success) {
      return res.status(400).json({ error: 'Identificador de referido inválido.' })
    }

    try {
      const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc(
        'approve_company_referral',
        {
          p_referral_id: targetId,
          p_actor_id: req.user.id,
        }
      )

      if (rpcError) {
        const msg = String(rpcError.message || '')
        if (rpcError.code === 'P0002' || msg.includes('referral_not_found')) {
          return res.status(404).json({ error: 'Referido no encontrado.' })
        }
        if (
          rpcError.code === '23505' ||
          msg.includes('referred_company_already_rewarded')
        ) {
          return res.status(409).json({
            error: 'Esta empresa referida ya generó cupos de cortesía en otro referido acreditado.',
          })
        }
        if (
          rpcError.code === 'P0001' ||
          msg.includes('referral_') ||
          msg.includes('referrer_contract_missing')
        ) {
          if (msg.includes('referral_already_rewarded')) {
            return res.status(409).json({ error: 'Este referido ya fue acreditado anteriormente.' })
          }
          if (msg.includes('referral_revoked')) {
            return res.status(409).json({ error: 'No se puede acreditar un referido revocado.' })
          }
          if (msg.includes('referral_missing_target_company')) {
            return res.status(409).json({
              error: 'Debes vincular primero la empresa referida antes de acreditar cupos.',
            })
          }
          if (msg.includes('referrer_contract_missing')) {
            return res.status(409).json({
              error: 'La empresa referente aún no tiene un contrato activo configurado.',
            })
          }
          return res.status(409).json({
            error: 'No se cumplen las condiciones para acreditar este referido.',
          })
        }
        throw rpcError
      }

      const rewarded = Array.isArray(rpcData) ? rpcData[0] : rpcData
      if (!rewarded) {
        return res.status(404).json({ error: 'Referido no encontrado.' })
      }

      await recordAuditEvent(
        {
          category: 'license',
          action: 'referral.rewarded',
          severity: 'info',
          companyId: rewarded.referrer_company_id,
          targetType: 'company_referral',
          targetId,
          metadata: {
            code: rewarded.code,
            bonus_seats: rewarded.bonus_seats,
            referred_company_id: rewarded.referred_company_id,
          },
          req,
          statusCode: 200,
        },
        { db: supabaseAdmin }
      )

      let emailSent = false
      if (rewarded.referrer_contact_email && resend) {
        try {
          const compIds = [rewarded.referrer_company_id, rewarded.referred_company_id].filter(Boolean)
          const { data: compRows } = await supabaseAdmin
            .from('companies')
            .select('id,name,default_locale')
            .in('id', compIds)
          const compMap = new Map((compRows || []).map((c) => [c.id, c]))
          const referrerComp = compMap.get(rewarded.referrer_company_id)
          const referredComp = compMap.get(rewarded.referred_company_id)

          const mail = buildHrReferralRewardEmail({
            contactName: rewarded.referrer_contact_name,
            referrerCompanyName: referrerComp?.name || (rewarded.referrer_type === 'ambassador' ? 'Programa de Embajadores ELVIA' : 'Tu organización'),
            referredCompanyName: referredComp?.name || 'Nueva organización aliada',
            bonusSeats: rewarded.bonus_seats,
            rewardPreference: rewarded.reward_preference || 'seats',
            commissionPct: rewarded.commission_pct,
            locale: referrerComp?.default_locale || 'es',
          })

          const sendRes = await resend.emails.send({
            from: FROM_EMAIL,
            to: rewarded.referrer_contact_email,
            reply_to: 'soporte@elvia.lat',
            subject: mail.subject,
            text: mail.text,
            html: mail.html,
          })
          if (!sendRes?.error) {
            emailSent = true
          }
        } catch (mailErr) {
          console.warn('[admin.codes] Error enviando correo HR Champions:', mailErr?.name || 'Error')
        }
      }

      return res.json({ ok: true, referral: rewarded, emailSent })
    } catch (err) {
      console.error('[admin.codes] POST /referrals/:id/approve error:', err?.code || err?.name || 'Error')
      return res.status(500).json({ error: 'No se pudo acreditar el referido.' })
    }
  }
)

module.exports = router
module.exports.computeReferralRewardTier = computeReferralRewardTier
