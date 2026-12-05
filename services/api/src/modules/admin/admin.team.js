const express = require('express')
const crypto = require('node:crypto')
const { z } = require('zod')
const { supabaseAdmin } = require('../../lib/supabase')
const { validate } = require('../../middleware/validate')
const { resend, FROM_EMAIL } = require('../../platform/email/client')
const { buildInternalStaffInviteEmail } = require('../../platform/email/tenancy')
const { MANAGEABLE_STAFF_ROLES } = require('../identity/staffPermissions')
const { recordAuditEvent } = require('./audit.service')

const router = express.Router()
const profile = z.enum(MANAGEABLE_STAFF_ROLES)
const newMember = z.object({
  email: z.string().trim().email().max(255).transform(value => value.toLowerCase()),
  nombre: z.string().trim().min(1).max(100),
  role: profile,
}).strict()
const memberUpdate = z.object({ role: profile.optional(), is_active: z.boolean().optional() })
  .strict().refine(value => Object.keys(value).length > 0)
const params = validate(z.object({ id: z.string().uuid() }), 'params')
const fields = 'id,email,nombre,role,is_active,invitation_sent_at'

const roleLabels = {
  kam: 'Key Account Manager (KAM)',
  customer_success: 'Customer Success',
  support: 'Analista de Soporte',
  marketing: 'Marketing & Growth',
  finance: 'Finanzas & RevOps',
}

function operation(handler) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!supabaseAdmin) return res.status(503).json({ error: 'Servicio de equipo no disponible.' })
    try {
      await handler(req, res, supabaseAdmin)
    } catch (err) {
      console.error('[admin:team] operation failed:', err?.code || err?.name || 'error')
      res.status(503).json({ error: 'No se pudo completar la gestión del equipo.' })
    }
  }
}

async function sendInvitation(db, member) {
  if (!resend) throw new Error('Correo no configurado')
  const frontend = new URL(process.env.FRONTEND_URL || 'https://elvia.lat')
  const redirectTo = new URL('/reset-password', frontend).href
  const { data, error } = await db.auth.admin.generateLink({ type: 'recovery', email: member.email, options: { redirectTo } })
  if (error || data.user?.id !== member.id || !data.properties?.action_link) throw new Error('Invitación no disponible')
  const action = new URL(data.properties.action_link)
  if (action.origin !== new URL(process.env.SUPABASE_URL).origin) throw new Error('Origen inválido')
  const mailContent = buildInternalStaffInviteEmail({
    nombre: member.nombre,
    roleLabel: roleLabels[member.role] || member.role,
    actionUrl: action.href,
    adminUrl: new URL('/admin', frontend).href,
  })
  const { data: delivery, error: deliveryError } = await resend.emails.send({
    from: FROM_EMAIL, to: member.email, subject: mailContent.subject, html: mailContent.html,
  })
  if (deliveryError || !delivery?.id) throw new Error('Envío no confirmado')
  const { error: recordError } = await db.from('administrators').update({ invitation_sent_at: new Date().toISOString() }).eq('id', member.id)
  if (recordError) throw recordError
}

router.get('/', operation(async (req, res, db) => {
  const offset = Number(req.query.offset || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) return res.status(400).json({ error: 'Página inválida.' })
  const { data, error } = await db.from('administrators').select(fields).order('id').range(offset, offset + 49)
  if (error) throw error
  res.json(data)
}))

router.post('/', validate(newMember), operation(async (req, res, db) => {
  const { email, nombre, role } = req.body
  const { data: existing, error: lookupError } = await db.from('administrators').select(fields).eq('email', email).maybeSingle()
  if (lookupError) throw lookupError
  if (existing) return res.status(409).json({ error: 'Esta persona ya figura en el equipo. Puedes gestionar su acceso en el listado.' })
  const { data, error } = await db.auth.admin.createUser({
    email, password: crypto.randomBytes(48).toString('base64url'), email_confirm: true,
    app_metadata: { elvia_staff_role: role, elvia_staff_name: nombre },
  })
  let userId = data?.user?.id
  if (error) {
    if (['email_exists', 'user_already_exists'].includes(error.code) || error.status === 422) {
      // Recuperar cuentas internas huérfanas cuyo paso en administrators falló previamente.
      if (db.auth?.admin?.getUserById) {
        const { data: prof } = await db.from('profiles').select('id,company_id,role').eq('email_principal', email).maybeSingle()
        if (prof?.id && !prof.company_id && prof.role !== 'company_admin') {
          const { data: authInfo } = await db.auth.admin.getUserById(prof.id)
          if (MANAGEABLE_STAFF_ROLES.includes(authInfo?.user?.app_metadata?.elvia_staff_role)) {
            userId = prof.id
          }
        }
      }
      if (!userId) {
        return res.status(409).json({ error: 'Este correo ya tiene una cuenta. Utiliza un correo dedicado al equipo interno.' })
      }
    } else {
      throw error
    }
  }
  const { data: member, error: memberError } = await db.from('administrators')
    .upsert({ id: userId, email, nombre, role, is_active: true }, { onConflict: 'id' })
    .select(fields)
    .single()
  if (memberError || !member) {
    if (data?.user?.id && db.auth?.admin?.deleteUser) await db.auth.admin.deleteUser(data.user.id).catch(() => {})
    throw new Error('Alta incompleta')
  }

  let sent = false
  try {
    await sendInvitation(db, member)
    sent = true
  } catch {
    sent = false
  }

  await recordAuditEvent(
    {
      category: 'team',
      action: 'team.invited',
      targetType: 'administrator',
      targetId: member.id,
      metadata: { role, email, sent },
      req,
      statusCode: 201,
    },
    { db }
  )

  if (sent) {
    return res.status(201).json({ sent: true })
  }
  return res.status(201).json({ sent: false, message: 'Cuenta creada. Envío sin confirmar. Usa Reenviar acceso en el listado.' })
}))

router.post('/:id/invitation', params, operation(async (req, res, db) => {
  const { data, error } = await db.from('administrators').select(fields).eq('id', req.params.id)
    .eq('is_active', true).in('role', MANAGEABLE_STAFF_ROLES).maybeSingle()
  if (error) throw error
  if (!data) return res.status(404).json({ error: 'No hay una cuenta interna habilitada que se pueda invitar.' })
  await sendInvitation(db, data)
  await recordAuditEvent(
    {
      category: 'team',
      action: 'team.invitation_resent',
      targetType: 'administrator',
      targetId: req.params.id,
      req,
      statusCode: 200,
    },
    { db }
  )
  res.json({ sent: true })
}))

router.patch(
  '/:id',
  (req, res, next) => {
    if (req.params.id === req.user?.id) {
      return res.status(400).json({ error: 'No puedes modificar ni desactivar tu propia cuenta.' })
    }
    return next()
  },
  params,
  validate(memberUpdate),
  operation(async (req, res, db) => {
    if (req.params.id === req.user?.id) {
      return res.status(400).json({ error: 'No puedes modificar ni desactivar tu propia cuenta.' })
    }
    const { data, error } = await db.from('administrators').update(req.body).eq('id', req.params.id)
      .in('role', MANAGEABLE_STAFF_ROLES).select(fields).maybeSingle()
    if (error) throw error
    if (!data) return res.status(404).json({ error: 'Perfil fuera del equipo gestionable.' })
    await recordAuditEvent(
      {
        category: 'team',
        action: 'team.updated',
        targetType: 'administrator',
        targetId: req.params.id,
        metadata: req.body,
        req,
        statusCode: 200,
      },
      { db }
    )
    res.json(data)
  })
)

module.exports = router
