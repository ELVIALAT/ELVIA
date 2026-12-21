const crypto = require('node:crypto')
const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const { validate } = require('../../middleware/validate')
const tenantQuery = require('../../lib/tenantQuery')
const { getClient } = require('./tenancy.client')
const { getContract } = require('./contracts.repository')
const { resend, FROM_EMAIL, SUCCESS_FROM_EMAIL } = require('../../platform/email/client')
const {
  buildPlacementHrEmail,
  buildPlacementInternalEmail,
  buildPlacementDiplomaEmail,
} = require('../../platform/email/tenancy')
const { recordAuditEvent, hashIdentifier } = require('../admin/audit.service')
const { normalizeAiLocale } = require('../../platform/ai/context')

const router = express.Router()
const fail = (status, message) => Object.assign(new Error(message), { status })

async function read(query) {
  const { data, error } = await query
  if (error) throw fail(500, 'No se pudo consultar la recolocación')
  return data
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

function frontendBase() {
  return (process.env.FRONTEND_URL || 'https://www.elvia.lat').replace(/\/+$/, '')
}

function computeDaysInProgram(startIso) {
  if (!startIso) return null
  const ms = Date.parse(startIso)
  if (!Number.isFinite(ms)) return null
  const diff = Math.floor((Date.now() - ms) / 86400000)
  return diff >= 0 ? diff : 0
}

function buildFullName(profile, user) {
  const parts = [profile?.nombre1, profile?.apellido1].filter((v) => v && String(v).trim())
  if (parts.length > 0) return parts.join(' ').trim()
  const metaName = user?.user_metadata?.nombre || user?.user_metadata?.full_name
  if (metaName && String(metaName).trim()) return String(metaName).trim()
  const email = user?.email || profile?.email_principal || ''
  return email ? email.split('@')[0] : 'Participante ELVIA'
}

function generatePromoCode() {
  return `ELVIA90-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

async function resolveParticipantContext(db, req) {
  const profile = await read(
    db.from('profiles')
      .select('id,nombre1,apellido1,email_principal,company_id,created_at,preferred_locale,companies!profiles_company_id_fkey(id,name,logo_url,primary_color,default_locale,is_active)')
      .eq('id', req.user.id)
      .maybeSingle()
  )
  const activeCompany = profile?.company_id && profile?.companies?.is_active ? profile.companies : null
  let allowlistSeat = null
  if (activeCompany) {
    allowlistSeat = await read(
      tenantQuery(db, activeCompany.id)('company_allowlist')
        .select('id,activated_at')
        .eq('activated_user_id', req.user.id)
        .eq('status', 'activated')
        .limit(1)
        .maybeSingle()
    )
  }
  const activatedAt = allowlistSeat?.activated_at || profile?.created_at || null
  const daysInProgram = computeDaysInProgram(activatedAt)
  const rawLocale = profile?.preferred_locale || activeCompany?.default_locale || req.headers?.['x-elvia-locale'] || 'es'
  const locale = normalizeAiLocale(Array.isArray(rawLocale) ? rawLocale[0] : rawLocale)
  return {
    profile,
    activeCompany,
    allowlistSeat,
    activatedAt,
    daysInProgram,
    fullName: buildFullName(profile, req.user),
    email: (req.user?.email || profile?.email_principal || '').trim().toLowerCase() || null,
    locale,
  }
}

async function resolveInternalRecipients(db, companyId) {
  const recipients = new Set()
  if (companyId) {
    const contract = await getContract(db, companyId)
    if (contract?.kam_id) {
      const manager = await read(
        db.from('administrators')
          .select('email')
          .eq('id', contract.kam_id)
          .eq('is_active', true)
          .maybeSingle()
      )
      if (manager?.email) recipients.add(manager.email.trim().toLowerCase())
    }
  }
  const csFallback = (process.env.CUSTOMER_SUCCESS_EMAIL || process.env.HR_SUPPORT_EMAIL || '').trim().toLowerCase()
  if (csFallback) recipients.add(csFallback)
  return Array.from(recipients)
}

const optionalMoneyField = z.preprocess((val) => {
  if (val === '' || val === undefined || val === null) return null
  const num = Number(val)
  return Number.isFinite(num) ? num : val
}, z.number().min(0).max(1000000000).nullable().optional())

const placementSchema = z.object({
  outcome_type: z.enum(['employment', 'consulting', 'entrepreneurship']).default('employment'),
  new_company: z.string().trim().min(1).max(200),
  new_role: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(120),
  country: z.string().trim().max(80).nullable().optional(),
  work_modality: z.enum(['onsite', 'hybrid', 'remote']).default('hybrid'),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  currency: z.string().trim().min(3).max(6).default('MXN'),
  base_salary: optionalMoneyField,
  salary_period: z.enum(['monthly', 'annual']).default('monthly'),
  bonus_variable: optionalMoneyField,
  benefits_summary: z.string().trim().max(1500).nullable().optional(),
  discovery_channel: z.enum(['elvia', 'linkedin', 'headhunter', 'network', 'job_board', 'other']).nullable().optional(),
  share_name_with_hr: z.boolean().default(true),
  share_company_with_hr: z.boolean().default(false),
  source_saved_job_id: z.string().uuid().nullable().optional(),
}).strict()

const placementFeedbackSchema = z.object({
  satisfaction_score: z.number().int().min(1).max(5),
  nps_score: z.number().int().min(0).max(10),
  satisfaction_comment: z.string().trim().max(1500).nullable().optional(),
}).strict()

router.get('/participant/placement', auth, run(async (db, req) => {
  const [ctx, placement] = await Promise.all([
    resolveParticipantContext(db, req),
    read(db.from('participant_placements').select('*').eq('user_id', req.user.id).maybeSingle()),
  ])

  return {
    placement: placement || null,
    profileSummary: {
      fullName: ctx.fullName,
      companyName: ctx.activeCompany?.name || null,
      activatedAt: ctx.activatedAt,
      daysInProgram: ctx.daysInProgram,
      hasCompany: Boolean(ctx.activeCompany?.id),
    },
  }
}))

router.post('/participant/placement', auth, validate(placementSchema), run(async (db, req) => {
  const ctx = await resolveParticipantContext(db, req)
  const existing = await read(
    db.from('participant_placements')
      .select('*')
      .eq('user_id', req.user.id)
      .maybeSingle()
  )

  const b = req.body
  const daysInProgram = existing?.days_in_program ?? ctx.daysInProgram
  const payload = {
    user_id: req.user.id,
    company_id: ctx.activeCompany?.id || null,
    outcome_type: b.outcome_type,
    new_company: b.new_company,
    new_role: b.new_role,
    city: b.city,
    country: b.country ? b.country.trim() : null,
    work_modality: b.work_modality,
    start_date: b.start_date,
    currency: b.currency.toUpperCase(),
    base_salary: b.base_salary ?? null,
    salary_period: b.salary_period,
    bonus_variable: b.bonus_variable ?? null,
    benefits_summary: b.benefits_summary ? b.benefits_summary.trim() : null,
    discovery_channel: b.discovery_channel || null,
    share_name_with_hr: Boolean(b.share_name_with_hr),
    share_company_with_hr: Boolean(b.share_company_with_hr),
    days_in_program: daysInProgram,
    source_saved_job_id: b.source_saved_job_id || existing?.source_saved_job_id || null,
  }

  let saved = await read(
    db.from('participant_placements')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*')
      .single()
  )

  // Sincronizar resultado en company_feedback únicamente si ya existe respuesta previa del periodo actual
  if (ctx.activeCompany?.id && ctx.allowlistSeat) {
    const period = new Date().toISOString().slice(0, 7) + '-01'
    const tq = tenantQuery(db, ctx.activeCompany.id)
    const currentFeedback = await read(
      tq('company_feedback')
        .select('id')
        .eq('user_id', req.user.id)
        .eq('period', period)
        .maybeSingle()
    )
    if (currentFeedback?.id) {
      await read(
        tq('company_feedback')
          .update({ outcome: 'placed' })
          .eq('id', currentFeedback.id)
      )
    } else if (saved.satisfaction_score) {
      await read(
        tq.upsert(
          'company_feedback',
          {
            period,
            user_id: req.user.id,
            audience: 'participant',
            score: saved.satisfaction_score,
            outcome: 'placed',
          },
          { onConflict: 'company_id,user_id,period' }
        )
      )
    }
  }

  const notifications = {
    diplomaSent: Boolean(saved.diploma_sent_at),
    hrNotified: Boolean(saved.hr_notified_at),
    internalNotified: Boolean(saved.internal_notified_at),
  }
  const timestampPatch = {}

  if (resend) {
    const completedDate = (saved.created_at || new Date().toISOString()).slice(0, 10)
    const diplomaUrl = `${frontendBase()}/mi-nuevo-empleo`
    const surveyUrl = `${frontendBase()}/mi-nuevo-empleo#encuesta`

    // 1. Correo automático de Diploma + encuesta al participante
    if (!saved.diploma_sent_at && ctx.email) {
      try {
        const mailTpl = buildPlacementDiplomaEmail({
          participantName: ctx.fullName,
          companyName: ctx.activeCompany?.name || null,
          completedDate,
          diplomaUrl,
          surveyUrl,
          locale: ctx.locale,
        })
        const resEmail = await resend.emails.send(
          {
            from: SUCCESS_FROM_EMAIL,
            to: ctx.email,
            subject: mailTpl.subject,
            text: mailTpl.text,
            html: mailTpl.html,
          },
          { idempotencyKey: `placement-diploma-${saved.id}` }
        )
        if (!resEmail?.error) {
          timestampPatch.diploma_sent_at = new Date().toISOString()
          notifications.diplomaSent = true
        }
      } catch {
        // El envío de correo no bloquea el registro del logro
      }
    }

    // 2. Correo confidencial al responsable HR de la empresa patrocinadora (cero salario/rol/empresa nueva)
    if (!saved.hr_notified_at && ctx.activeCompany?.id) {
      try {
        const hrAdmins = await read(
          tenantQuery(db, ctx.activeCompany.id)('profiles')
            .select('id,email_principal')
            .eq('role', 'company_admin')
            .eq('suspended', false)
            .range(0, 19)
        )
        const hrEmails = (hrAdmins || [])
          .map((a) => String(a.email_principal || '').trim().toLowerCase())
          .filter(Boolean)

        if (hrEmails.length > 0) {
          const hrMailTpl = buildPlacementHrEmail({
            participantName: ctx.fullName,
            shareNameWithHr: Boolean(saved.share_name_with_hr),
            companyName: ctx.activeCompany.name,
            companyLogoUrl: ctx.activeCompany.logo_url,
            primaryColor: ctx.activeCompany.primary_color,
            locale: ctx.activeCompany.default_locale || ctx.locale,
          })
          let anySent = false
          for (const hrEmail of hrEmails) {
            const resHr = await resend.emails.send(
              {
                from: FROM_EMAIL,
                to: hrEmail,
                subject: hrMailTpl.subject,
                text: hrMailTpl.text,
                html: hrMailTpl.html,
              },
              { idempotencyKey: `placement-hr-${saved.id}-${hashIdentifier(hrEmail) || hrEmail}` }
            )
            if (!resHr?.error) anySent = true
          }
          if (anySent) {
            timestampPatch.hr_notified_at = new Date().toISOString()
            notifications.hrNotified = true
          }
        }
      } catch {
        // No bloquea
      }
    }

    // 3. Correo interno al KAM y Customer Success de ELVIA
    if (!saved.internal_notified_at) {
      try {
        const internalRecipients = await resolveInternalRecipients(db, ctx.activeCompany?.id || null)
        if (internalRecipients.length > 0) {
          const internalTpl = buildPlacementInternalEmail({
            participantName: ctx.fullName,
            participantEmail: ctx.email,
            companyName: ctx.activeCompany?.name || null,
            outcomeType: saved.outcome_type,
            newCompany: saved.new_company,
            newRole: saved.new_role,
            city: saved.city,
            startDate: saved.start_date,
            daysInProgram: saved.days_in_program,
            interestedIn90Days: Boolean(saved.interested_in_90days),
            promoCode: saved.ninety_days_promo_code,
            eventKind: 'placed',
            locale: 'es',
          })
          let anySent = false
          for (const rec of internalRecipients) {
            const resInt = await resend.emails.send(
              {
                from: FROM_EMAIL,
                to: rec,
                subject: internalTpl.subject,
                text: internalTpl.text,
                html: internalTpl.html,
              },
              { idempotencyKey: `placement-internal-${saved.id}-${hashIdentifier(rec) || rec}` }
            )
            if (!resInt?.error) anySent = true
          }
          if (anySent) {
            timestampPatch.internal_notified_at = new Date().toISOString()
            notifications.internalNotified = true
          }
        }
      } catch {
        // No bloquea
      }
    }
  }

  if (Object.keys(timestampPatch).length > 0) {
    saved = await read(
      db.from('participant_placements')
        .update(timestampPatch)
        .eq('id', saved.id)
        .select('*')
        .single()
    )
  }

  await recordAuditEvent(
    {
      actorId: req.user.id,
      actorRole: 'user',
      companyId: ctx.activeCompany?.id || null,
      category: 'tenancy',
      action: 'participant.placed',
      targetType: 'participant_placement',
      targetId: saved.id,
      metadata: {
        outcomeType: saved.outcome_type,
        shareNameWithHr: Boolean(saved.share_name_with_hr),
        daysInProgram: saved.days_in_program,
        emailHash: hashIdentifier(ctx.email),
      },
      req,
      statusCode: 200,
    },
    { db }
  )

  return { placement: saved, notifications }
}))

router.post('/participant/placement/feedback', auth, validate(placementFeedbackSchema), run(async (db, req) => {
  const existing = await read(
    db.from('participant_placements')
      .select('id,company_id')
      .eq('user_id', req.user.id)
      .maybeSingle()
  )
  if (!existing) throw fail(404, 'Primero registra tu nueva oportunidad laboral')

  const saved = await read(
    db.from('participant_placements')
      .update({
        satisfaction_score: req.body.satisfaction_score,
        nps_score: req.body.nps_score,
        satisfaction_comment: req.body.satisfaction_comment ? req.body.satisfaction_comment.trim() : null,
      })
      .eq('id', existing.id)
      .select('*')
      .single()
  )

  const ctx = await resolveParticipantContext(db, req)
  if (ctx.activeCompany?.id && ctx.allowlistSeat && await getContract(db, ctx.activeCompany.id)) {
    const period = new Date().toISOString().slice(0, 7) + '-01'
    await read(
      tenantQuery(db, ctx.activeCompany.id).upsert(
        'company_feedback',
        {
          period,
          user_id: req.user.id,
          audience: 'participant',
          score: req.body.satisfaction_score,
          outcome: 'placed',
        },
        { onConflict: 'company_id,user_id,period' }
      )
    )
  }

  return { placement: saved }
}))

router.post('/participant/placement/90days-interest', auth, run(async (db, req) => {
  const existing = await read(
    db.from('participant_placements')
      .select('*')
      .eq('user_id', req.user.id)
      .maybeSingle()
  )
  if (!existing) throw fail(404, 'Primero registra tu nueva oportunidad laboral')

  const ctx = await resolveParticipantContext(db, req)
  const promoCode = existing.ninety_days_promo_code || generatePromoCode()
  const nowIso = new Date().toISOString()

  let saved = await read(
    db.from('participant_placements')
      .update({
        interested_in_90days: true,
        ninety_days_interest_at: existing.ninety_days_interest_at || nowIso,
        ninety_days_promo_code: promoCode,
      })
      .eq('id', existing.id)
      .select('*')
      .single()
  )

  if (resend && !saved.ninety_days_notified_at) {
    try {
      const internalRecipients = await resolveInternalRecipients(db, ctx.activeCompany?.id || null)
      if (internalRecipients.length > 0) {
        const internalTpl = buildPlacementInternalEmail({
          participantName: ctx.fullName,
          participantEmail: ctx.email,
          companyName: ctx.activeCompany?.name || null,
          outcomeType: saved.outcome_type,
          newCompany: saved.new_company,
          newRole: saved.new_role,
          city: saved.city,
          startDate: saved.start_date,
          daysInProgram: saved.days_in_program,
          interestedIn90Days: true,
          promoCode: saved.ninety_days_promo_code,
          eventKind: '90days_interest',
          locale: 'es',
        })
        let anySent = false
        for (const rec of internalRecipients) {
          const resInt = await resend.emails.send(
            {
              from: FROM_EMAIL,
              to: rec,
              subject: internalTpl.subject,
              text: internalTpl.text,
              html: internalTpl.html,
            },
            { idempotencyKey: `placement-90days-${saved.id}-${hashIdentifier(rec) || rec}` }
          )
          if (!resInt?.error) anySent = true
        }
        if (anySent) {
          saved = await read(
            db.from('participant_placements')
              .update({ ninety_days_notified_at: new Date().toISOString() })
              .eq('id', saved.id)
              .select('*')
              .single()
          )
        }
      }
    } catch {
      // No bloquea
    }
  }

  return { placement: saved }
}))

module.exports = router
