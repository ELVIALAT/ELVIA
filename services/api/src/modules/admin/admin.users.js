// admin.users — consulta paginada de usuarios/cohortes B2B y borrado permanente GDPR.
// - GET /users     → `users:view` (super_admin, customer_success, support)
// - GET /cohorts   → `cohorts:view` (super_admin, customer_success, kam acotado a su cartera)
// - POST /users/delete-otp-request/:id & DELETE /users/:id → exclusivo `super_admin` (GDPR + OTP).

const express = require('express')
const crypto = require('crypto')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const requireRole = require('../../middleware/requireAdmin')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { supabaseAdmin } = require('../../lib/supabase')
const { recordAuditEvent } = require('./audit.service')
const { createOTP, validateOTP } = require('../identity/identity.otp')
const { sendOTPEmail } = require('../../services/resendService')

const router = express.Router()

const FORMULA_INJECTION_RE = /^[=+\-@\t\r]|^\s+[=+\-@]/

function escapeIlike(str) {
  return String(str).replace(/[\\%_]/g, '\\$&')
}

function maskEmail(rawEmail) {
  if (!rawEmail || typeof rawEmail !== 'string') return null
  const trimmed = rawEmail.trim()
  const atIdx = trimmed.indexOf('@')
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '***'
  return `${trimmed[0]}***@${trimmed.slice(atIdx + 1)}`
}
const ALLOWED_EXPORT_COLUMNS = [
  'nombre',
  'email',
  'empresa',
  'area',
  'pais',
  'idioma',
  'rol',
  'estado',
  'uso_ia',
  'tiempo_plataforma',
  'recolocado',
  'creado',
]

function formatActiveMinutesLabel(mins) {
  const total = Math.max(0, Number(mins) || 0)
  if (total === 0) return '0 min'
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

const EXPORT_COLUMN_DEFS = {
  nombre: {
    header: 'Nombre',
    getValue: (u) => [u.nombre1, u.apellido1].filter(Boolean).join(' ').trim(),
  },
  email: {
    header: 'Correo electrónico',
    getValue: (u) => u.email_principal || '',
  },
  empresa: {
    header: 'Empresa',
    getValue: (u) => u.companies?.name || u.companies?.slug || '',
  },
  area: {
    header: 'Área',
    getValue: (u) => u.area || '',
  },
  pais: {
    header: 'País',
    getValue: (u) => u.pais || '',
  },
  idioma: {
    header: 'Idioma',
    getValue: (u) => u.preferred_locale || '',
  },
  rol: {
    header: 'Rol',
    getValue: (u) => u.role || 'user',
  },
  estado: {
    header: 'Estado',
    getValue: (u) => (u.suspended ? 'Bloqueado' : 'Activo'),
  },
  uso_ia: {
    header: 'Uso IA',
    getValue: (u) => u.usage_count ?? 0,
  },
  tiempo_plataforma: {
    header: 'Tiempo en plataforma',
    getValue: (u) => formatActiveMinutesLabel(u.active_minutes_total),
  },
  recolocado: {
    header: 'Recolocado',
    getValue: (u) => (u.is_placed ? 'Sí' : 'No'),
  },
  creado: {
    header: 'Fecha de alta',
    getValue: (u) => u.created_at || '',
  },
}

function escapeCsvCell(raw) {
  if (raw === null || raw === undefined) return ''
  let str = String(raw)
  if (FORMULA_INJECTION_RE.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

async function resolveFilteredUsersQuery(
  queryParams = {},
  { withCount = false, allowEmailSubstringSearch = false } = {}
) {
  const companyId = queryParams.company_id ? String(queryParams.company_id).trim() : ''
  if (companyId && !z.string().uuid().safeParse(companyId).success) {
    return { validationError: 'Identificador de empresa inválido.' }
  }

  const area = queryParams.area ? String(queryParams.area).trim().slice(0, 120) : ''
  let areaUserIds = null
  if (area) {
    let allowlistQ = supabaseAdmin
      .from('company_allowlist')
      .select('activated_user_id')
      .ilike('area', escapeIlike(area))
      .not('activated_user_id', 'is', null)
    if (companyId) allowlistQ = allowlistQ.eq('company_id', companyId)
    const { data: allowRows, error: allowErr } = await allowlistQ.range(0, 4999)
    if (allowErr) throw allowErr
    areaUserIds = [...new Set((allowRows || []).map((r) => r.activated_user_id).filter(Boolean))]
    if (areaUserIds.length === 0) {
      return { empty: true }
    }
  }

  const selectCols =
    'id,nombre1,apellido1,email_principal,pais,preferred_locale,plan,role,company_id,suspended,usage_count,created_at,hired_at,companies:company_id(name,slug)'
  let query = supabaseAdmin
    .from('profiles')
    .select(selectCols, withCount ? { count: 'exact' } : undefined)
    .order('created_at', { ascending: false })

  if (companyId) query = query.eq('company_id', companyId)
  if (areaUserIds) query = query.in('id', areaUserIds)

  const pais = queryParams.pais ? String(queryParams.pais).trim().slice(0, 80) : ''
  if (pais) query = query.eq('pais', pais)

  const locale = queryParams.locale ? String(queryParams.locale).trim().toLowerCase() : ''
  if (locale === 'es' || locale === 'en') {
    query = query.eq('preferred_locale', locale)
  }

  // Por defecto el directorio muestra solo participantes reales (no HR ni staff admin).
  const roleParam = queryParams.role !== undefined ? String(queryParams.role).trim() : 'user'
  if (roleParam === '' || roleParam === 'user') {
    query = query.eq('role', 'user')
    try {
      const { data: admRows } = await supabaseAdmin
        .from('administrators')
        .select('id')
        .range(0, 499)
      const adminIds = (admRows || []).map((a) => a?.id).filter(Boolean)
      if (adminIds.length > 0 && typeof query.not === 'function') {
        query = query.not('id', 'in', `(${adminIds.join(',')})`)
      }
    } catch {
      // Silenciar si el mock de pruebas no implementa administrators
    }
  } else if (roleParam === 'company_admin') {
    query = query.eq('role', 'company_admin')
  } else if (roleParam !== 'all') {
    query = query.eq('role', 'user')
  }

  const status = queryParams.status ? String(queryParams.status).trim().toLowerCase() : ''
  if (status === 'active') {
    query = query.eq('suspended', false)
  } else if (status === 'suspended') {
    query = query.eq('suspended', true)
  }

  const rawSearch = queryParams.search ? String(queryParams.search).trim().slice(0, 120) : ''
  if (rawSearch) {
    if (rawSearch.includes('@')) {
      const safeEmail = rawSearch.replace(/[^\p{L}\p{N}@._+-]/gu, '').trim().toLowerCase()
      if (safeEmail) {
        if (allowEmailSubstringSearch) {
          query = query.ilike('email_principal', `%${escapeIlike(safeEmail)}%`)
        } else {
          query = query.ilike('email_principal', escapeIlike(safeEmail))
        }
      }
    } else {
      const safeTerm = rawSearch.replace(/[^\p{L}\p{N}._\s-]/gu, '').trim()
      if (safeTerm) {
        const escapedTerm = escapeIlike(safeTerm)
        const orFilter = allowEmailSubstringSearch
          ? `email_principal.ilike.%${escapedTerm}%,nombre1.ilike.%${escapedTerm}%,apellido1.ilike.%${escapedTerm}%`
          : `nombre1.ilike.%${escapedTerm}%,apellido1.ilike.%${escapedTerm}%`
        query = query.or(orFilter)
      }
    }
  }

  return { query }
}

async function enrichUsersWithAreaAndSanitize(rows = [], { includeRawEmail = false } = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return []
  const userIds = rows.map((u) => u.id).filter(Boolean)
  const areaByUser = new Map()
  const placementByUser = new Map()
  const activityByUser = new Map()

  if (userIds.length > 0) {
    try {
      const { data: allowRows } = await supabaseAdmin
        .from('company_allowlist')
        .select('activated_user_id,area')
        .in('activated_user_id', userIds)
        .range(0, Math.max(1999, userIds.length))
      for (const r of allowRows || []) {
        if (r?.activated_user_id && r.area && !areaByUser.has(r.activated_user_id)) {
          areaByUser.set(r.activated_user_id, String(r.area).trim())
        }
      }
    } catch {
      // Fallback limpio si company_allowlist no devuelve filas en mocks unitarios simples.
    }

    try {
      const { data: placementRows } = await supabaseAdmin
        .from('participant_placements')
        .select('user_id,days_in_program,created_at')
        .in('user_id', userIds)
        .range(0, Math.max(1999, userIds.length))
      for (const p of placementRows || []) {
        if (p?.user_id && !placementByUser.has(p.user_id)) {
          placementByUser.set(p.user_id, p)
        }
      }
    } catch {
      // Fallback limpio si participant_placements aún no existe o no responde en mocks
    }

    try {
      const { data: actRows, error: actErr } = await supabaseAdmin
        .from('profiles')
        .select('id,active_minutes_total,last_active_at')
        .in('id', userIds)
        .range(0, Math.max(1999, userIds.length))
      if (!actErr) {
        for (const a of actRows || []) {
          if (a?.id) activityByUser.set(a.id, a)
        }
      }
    } catch {
      // Fallback limpio si las columnas de actividad aún no están migradas
    }
  }

  const nowMs = Date.now()
  return rows.map((u) => {
    const { salario_monto: _s, salario_esperado: _se, job_search_profile: _j, hired_at: _ha, ...safe } = u || {}
    const placement = placementByUser.get(u.id)
    const activity = activityByUser.get(u.id)
    const placedAt = placement?.created_at || u.hired_at || null
    const daysInPlatform = u.created_at
      ? Math.max(0, Math.floor((nowMs - Date.parse(u.created_at)) / 86400000))
      : 0

    return {
      ...safe,
      email_principal: includeRawEmail
        ? u.email_principal || null
        : maskEmail(u.email_principal),
      area: areaByUser.get(u.id) || u.area || null,
      preferred_locale: u.preferred_locale || null,
      active_minutes_total: Number(activity?.active_minutes_total ?? u.active_minutes_total ?? 0),
      last_active_at: activity?.last_active_at || u.last_active_at || null,
      days_in_platform: Number.isFinite(daysInPlatform) ? daysInPlatform : 0,
      is_placed: Boolean(placement || u.hired_at),
      placed_at: placedAt,
      placement_days: placement?.days_in_program ?? null,
    }
  })
}

function computePillarProgress(u, documents = []) {
  const jp = u?.job_search_profile || {}
  const dPerfil = jp.perfil
  const campos = ['nombre1', 'apellido1', 'pais', 'ciudad', 'salario_esperado']
  const filled = campos.filter((c) => {
    if (c === 'salario_esperado') {
      return Boolean(u?.salario_esperado || u?.salario_monto || dPerfil?.salario_esperado || dPerfil?.salario_monto)
    }
    return Boolean(u?.[c] || dPerfil?.[c])
  }).length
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

    const isSuperAdmin = req.staffRole === 'super_admin'
    const resolved = await resolveFilteredUsersQuery(req.query, {
      withCount: true,
      allowEmailSubstringSearch: isSuperAdmin,
    })
    if (resolved.validationError) {
      return res.status(400).json({ error: resolved.validationError })
    }
    if (resolved.empty) {
      return res.json({ users: [], total: 0 })
    }

    const { data, count, error } = await resolved.query.range(offset, offset + limit - 1)
    if (error) throw error

    const users = await enrichUsersWithAreaAndSanitize(data || [], {
      includeRawEmail: req.staffRole === 'super_admin',
    })
    return res.json({ users, total: count || 0 })
  } catch (err) {
    console.error('[Admin] Error listando usuarios:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'Error consultando usuarios' })
  }
})

// ── Exportación CSV multicriterio (`users:view`, email solo `super_admin`) ──
router.get('/users/export', auth, requireStaffPermission('users:view'), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Servicio no disponible' })
  }

  try {
    const rawColumns = req.query.columns ? String(req.query.columns).trim() : ''
    let requestedColumns = ALLOWED_EXPORT_COLUMNS
    if (rawColumns) {
      requestedColumns = [
        ...new Set(
          rawColumns
            .split(',')
            .map((c) => c.trim().toLowerCase())
            .filter((c) => ALLOWED_EXPORT_COLUMNS.includes(c))
        ),
      ]
      if (requestedColumns.length === 0) {
        return res.status(400).json({ error: 'Selecciona al menos una columna válida para exportar.' })
      }
    }

    const effectiveColumns =
      req.staffRole === 'super_admin'
        ? requestedColumns
        : requestedColumns.filter((col) => col !== 'email')

    if (effectiveColumns.length === 0) {
      return res.status(400).json({ error: 'Sin columnas permitidas para tu perfil.' })
    }

    const isSuperAdmin = req.staffRole === 'super_admin'
    const resolved = await resolveFilteredUsersQuery(req.query, {
      withCount: false,
      allowEmailSubstringSearch: isSuperAdmin,
    })
    if (resolved.validationError) {
      return res.status(400).json({ error: resolved.validationError })
    }

    let enrichedRows = []
    let truncated = false
    if (!resolved.empty) {
      const { data, error } = await resolved.query.range(0, 2000)
      if (error) throw error
      const rawRows = Array.isArray(data) ? data : []
      truncated = rawRows.length > 2000
      const limitedRows = truncated ? rawRows.slice(0, 2000) : rawRows
      enrichedRows = await enrichUsersWithAreaAndSanitize(limitedRows, {
        includeRawEmail: isSuperAdmin,
      })
    }

    const appliedFilters = {
      company_id: req.query.company_id ? String(req.query.company_id).trim() : null,
      area: req.query.area ? String(req.query.area).trim().slice(0, 120) : null,
      pais: req.query.pais ? String(req.query.pais).trim().slice(0, 80) : null,
      locale: req.query.locale ? String(req.query.locale).trim().toLowerCase() : null,
      role: req.query.role ? String(req.query.role).trim() : null,
      status: req.query.status ? String(req.query.status).trim().toLowerCase() : null,
      has_search: Boolean(req.query.search && String(req.query.search).trim()),
    }

    await recordAuditEvent(
      {
        category: 'export',
        action: 'users.exported',
        severity: 'warning',
        metadata: {
          count: enrichedRows.length,
          truncated,
          columns: effectiveColumns,
          filters: appliedFilters,
        },
        req,
        statusCode: 200,
      },
      { db: supabaseAdmin }
    )

    const headerLine = effectiveColumns
      .map((col) => escapeCsvCell(EXPORT_COLUMN_DEFS[col].header))
      .join(',')
    const dataLines = enrichedRows.map((u) =>
      effectiveColumns.map((col) => escapeCsvCell(EXPORT_COLUMN_DEFS[col].getValue(u))).join(',')
    )

    const csvBody = '\uFEFF' + [headerLine, ...dataLines].join('\r\n')
    res.set('Content-Type', 'text/csv; charset=utf-8')
    res.set('Content-Disposition', 'attachment; filename="elvia-usuarios-reporte.csv"')
    res.set('X-Export-Truncated', truncated ? 'true' : 'false')
    return res.status(200).send(csvBody)
  } catch (err) {
    console.error('[Admin] Error exportando usuarios:', err?.code || err?.name || 'Error')
    return res.status(500).json({ error: 'Error exportando reporte de usuarios' })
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
        'id,nombre1,apellido1,email_principal,pais,ciudad,salario_esperado,created_at,company_id,job_search_profile,companies:company_id(name,slug)'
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
