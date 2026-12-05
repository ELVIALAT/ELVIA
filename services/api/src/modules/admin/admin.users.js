// admin.users — consulta paginada de usuarios/cohortes B2B y borrado permanente GDPR.
// - GET /users     → `users:view` (super_admin, customer_success, support)
// - GET /cohorts   → `cohorts:view` (super_admin, customer_success, kam acotado a su cartera)
// - POST /users/delete-otp-request/:id & DELETE /users/:id → exclusivo `super_admin` (GDPR + OTP).

const express = require('express')
const crypto = require('crypto')
const auth = require('../../middleware/auth')
const requireRole = require('../../middleware/requireAdmin')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabaseAdmin } = require('../../lib/supabase')
const { createOTP, validateOTP } = require('../identity/identity.otp')
const { sendOTPEmail } = require('../../services/resendService')

const router = express.Router()

function computePillarProgress(u, documents = []) {
  const jp = u?.job_search_profile || {}
  const dPerfil = jp.perfil
  const campos = ['nombre1', 'apellido1', 'pais', 'ciudad', 'salario_monto']
  const filled = campos.filter((c) => u?.[c] || dPerfil?.[c]).length
  const perfil = Math.round((filled / campos.length) * 100)

  const dAuto = jp.autoconocimiento
  const hs = (dAuto?.hard_skills || []).length
  const ss = (dAuto?.soft_skills || []).length
  const autoconocimiento = Math.min(100, Math.round((hs >= 2 ? 50 : hs * 25) + (ss >= 2 ? 50 : ss * 25)))

  const dRecursos = jp.recursos
  const activos = (dRecursos?.recursos || []).filter((r) => r?.tengo).length
  const recursos = activos >= 1 ? 100 : 0

  const dSemana = jp.semana
  const bloques = Object.values(dSemana?.bloques || {}).filter(Boolean).length
  const semana = bloques >= 1 ? 100 : 0

  const dOferta = jp.oferta
  const oferta = dOferta?.oferta_valor?.length > 20 ? 100 : 0

  const hasCv = documents.some(
    (doc) => doc.user_id === u?.id && (doc.tipo === 'optimize' || doc.tipo === 'original')
  )
  const documentos = hasCv ? 100 : 0

  return { perfil, autoconocimiento, recursos, semana, oferta, documentos }
}

// ── Listado paginado de usuarios (`users:view`) ────────────────────────────
router.get('/users', auth, requireStaffPermission('users:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100))
    const offset = Math.max(0, Number(req.query.offset) || 0)

    let query = supabaseAdmin
      .from('profiles')
      .select(
        'id,nombre1,apellido1,email_principal,pais,plan,role,company_id,suspended,usage_count,created_at,companies:company_id(name,slug)',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })

    if (req.query.company_id) {
      query = query.eq('company_id', String(req.query.company_id).trim())
    }
    if (req.query.search && String(req.query.search).trim()) {
      const cleanSearch = String(req.query.search).trim().slice(0, 120)
      query = query.ilike('email_principal', `%${cleanSearch}%`)
    }

    const { data, count, error } = await query.range(offset, offset + limit - 1)
    if (error) throw error

    return res.json({ users: data || [], total: count || 0 })
  } catch (err) {
    console.error('[Admin] Error listando usuarios:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'Error consultando usuarios' })
  }
})

// ── Seguimiento de cohortes B2B server-side (`cohorts:view`) ───────────────
router.get('/cohorts', auth, requireStaffPermission('cohorts:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 24))
    const requestedCompanyId = req.query.company_id ? String(req.query.company_id).trim() : null

    let assignedIds = null
    if (req.staffRole === 'kam') {
      const { data: contracts, error: cErr } = await supabaseAdmin
        .from('company_contracts')
        .select('company_id')
        .eq('kam_id', req.user.id)
        .range(0, 499)
      if (cErr) throw cErr
      assignedIds = (contracts || []).map((c) => c.company_id).filter(Boolean)
      if (assignedIds.length === 0) {
        return res.json({ profiles: [], events: [], documents: [] })
      }
      if (requestedCompanyId && !assignedIds.includes(requestedCompanyId)) {
        return res.json({ profiles: [], events: [], documents: [] })
      }
    }

    let profileQuery = supabaseAdmin
      .from('profiles')
      .select(
        'id,nombre1,apellido1,email_principal,pais,ciudad,salario_monto,created_at,company_id,job_search_profile,companies:company_id(name,slug)'
      )
      .not('company_id', 'is', null)
      .neq('role', 'company_admin')
      .order('created_at', { ascending: false })

    if (requestedCompanyId) {
      profileQuery = profileQuery.eq('company_id', requestedCompanyId)
    } else if (assignedIds) {
      profileQuery = profileQuery.in('company_id', assignedIds)
    }

    const { data: perfiles, error: pErr } = await profileQuery.range(0, limit - 1)
    if (pErr) throw pErr

    const userIds = (perfiles || []).map((p) => p.id).filter(Boolean)
    if (userIds.length === 0) {
      return res.json({ profiles: [], events: [], documents: [] })
    }

    const [evRes, docRes] = await Promise.all([
      supabaseAdmin
        .from('user_events')
        .select('id,user_id,feature,event,created_at')
        .in('user_id', userIds)
        .order('created_at', { ascending: false })
        .range(0, 199),
      supabaseAdmin
        .from('cv_results')
        .select('id,user_id,tipo,created_at')
        .in('user_id', userIds)
        .order('created_at', { ascending: false })
        .range(0, 99),
    ])

    if (evRes.error || docRes.error) {
      throw evRes.error || docRes.error
    }

    const docs = docRes.data || []
    const isSuperAdmin = req.staffRole === 'super_admin'
    const minimizedProfiles = (perfiles || []).map((p) => ({
      id: p.id,
      nombre1: p.nombre1 || null,
      apellido1: p.apellido1 || null,
      email_principal: isSuperAdmin ? (p.email_principal || null) : null,
      created_at: p.created_at || null,
      company_id: p.company_id || null,
      companies: p.companies || null,
      pillarProgress: computePillarProgress(p, docs),
    }))

    return res.json({
      profiles: minimizedProfiles,
      events: evRes.data || [],
      documents: docs,
    })
  } catch (err) {
    console.error('[Admin] Error consultando cohortes:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'Error consultando cohortes B2B' })
  }
})

// ── Paso 1: solicitar OTP (exclusivo super_admin) ──────────────────────────
router.post('/users/delete-otp-request/:id', auth, requireRole('super_admin'), async (req, res) => {
  const targetId = req.params.id

  // Evitar que un admin se borre a sí mismo.
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta desde el admin.' })
  }

  // Verificar que el usuario a borrar existe.
  const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(targetId)
  const targetUser = userData?.user || userData
  if (userError || !targetUser) {
    return res.status(404).json({ error: 'Usuario no encontrado' })
  }

  const targetEmail = targetUser.email || targetUser.user_metadata?.email || 'Usuario desconocido'
  const otp = createOTP(req.user.id, req.user.email)

  try {
    await sendOTPEmail(req.user.email, otp, targetEmail)
    res.json({
      ok: true,
      message: 'Código OTP enviado a tu email. Válido por 10 minutos.',
      targetEmail,
    })
  } catch (err) {
    console.error('[Admin] Error enviando OTP:', err.message)
    res.status(500).json({ error: 'No se pudo enviar el OTP. Intenta de nuevo.' })
  }
})

// ── Paso 2: borrar (requiere OTP válido, exclusivo super_admin) ────────────
router.delete('/users/:id', auth, requireRole('super_admin'), async (req, res) => {
  const { data: profile } = await req.supabase
    .from('profiles')
    .select('email_principal')
    .eq('id', req.user.id)
    .single()

  const targetId = req.params.id
  const { otp } = req.body

  // Evitar auto-borrado.
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta desde el admin.' })
  }

  // Validar OTP.
  const otpValidation = validateOTP(req.user.id, otp)
  if (!otpValidation.valid) {
    return res.status(403).json({ error: otpValidation.error })
  }

  // Datos del usuario a borrar (para audit log).
  // supabase-js v2 devuelve { data: { user }, error }; soportamos también forma plana para tests.
  const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(targetId)
  const targetUser = userData?.user || userData
  if (userError || !targetUser) {
    return res.status(404).json({ error: 'Usuario no encontrado' })
  }

  try {
    // Hash SHA256 del email (GDPR). NULL si el usuario no tenía email (evita colisión de hash vacío).
    const targetEmail = targetUser.email || targetUser.user_metadata?.email || ''
    const emailHash = targetEmail ? crypto.createHash('sha256').update(targetEmail).digest('hex') : null
    const emailDomain = targetEmail.includes('@') ? targetEmail.split('@')[1] : null

    // Audit log ANTES de borrar (por si falla el borrado).
    const { error: auditError } = await supabaseAdmin
      .from('deletion_audit_log')
      .insert({
        deleted_user_id: targetId,
        deleted_user_email_hash: emailHash,
        deleted_user_email_domain: emailDomain,
        admin_id: req.user.id,
        admin_email: profile?.email_principal || req.user.email || null,
        status: 'completed',
        completed_at: new Date().toISOString(),
      })

    if (auditError) {
      console.error('[Admin] Error registrando audit log:', auditError.message)
      return res.status(500).json({
        error: 'Error al procesar solicitud. Contacta a soporte.',
        errorCode: 'AUDIT_LOG_FAILED',
      })
    }

    // Borrar usuario (cascade a profiles por FK).
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(targetId)

    if (deleteError) {
      console.error('[Admin] Error eliminando usuario:', deleteError.message)
      await supabaseAdmin
        .from('deletion_audit_log')
        .update({ status: 'failed' })
        .eq('deleted_user_id', targetId)
        .catch((err) => console.error('[Admin] Error updating audit log:', err))

      return res.status(500).json({
        error: 'Error al eliminar usuario. Contacta a soporte.',
        errorCode: 'DELETE_USER_FAILED',
      })
    }

    console.log(`[Admin] Usuario ${targetId} eliminado por ${req.user.id}`)
    res.json({ ok: true, deleted: targetId, audited: true })
  } catch (err) {
    console.error('[Admin] Error en proceso de eliminación:', err.message)
    res.status(500).json({ error: 'Error inesperado durante la eliminación' })
  }
})

module.exports = router
