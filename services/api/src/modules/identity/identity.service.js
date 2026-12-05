// identity.service — lógica de dominio de identidad/autorización.
// Sin dependencias de Express: los middleware (auth, requireRole) son adaptadores
// finos que delegan aquí. Esto hace la resolución de identidad testeable y
// reutilizable a medida que ELVIA escala (SSO, MFA enroll, account management).

const repo = require('./identity.repository')
const { STAFF_ROLES, getRolePermissions } = require('./staffPermissions')

const ACTIVE_STAFF_SET = new Set(STAFF_ROLES)

// Autentica un token JWT. Devuelve { user } o { user: null, error }.
async function authenticate(token) {
  const { data, error } = await repo.getUserFromToken(token)
  if (error || !data?.user) {
    return { user: null, error: error || new Error('Usuario no resuelto') }
  }
  return { user: data.user }
}

// Roles permitidos vía fallback de profiles. `super_admin` SOLO puede otorgarse
// desde un registro activo en `administrators` (jamás desde profiles.role).
const PROFILE_ALLOWED_ROLES = new Set(['company_admin', 'user'])

// Resuelve el contexto admin de un usuario:
//   1. administrators (is_active=true) → super_admin (global).
//   2. profiles → únicamente `company_admin` o `user`; si tiene company_id,
//      resuelve estado operativo + require_mfa de la empresa.
// Devuelve { role, companyId, profile, mfaRequired, [companyActive] }. role=null ⇒ sin acceso.
async function resolveAdminContext(db, userId, { adminDb = null } = {}) {
  // 1. ¿super_admin activo en administrators?
  const { data: adminRecord, error: adminError } = await repo.getAdministratorRole(db, userId)
  if (!adminError && adminRecord && adminRecord.role === 'super_admin' && adminRecord.is_active !== false) {
    return { role: 'super_admin', companyId: null, profile: adminRecord, mfaRequired: false }
  }

  // 2. Fallback a profiles (únicamente company_admin / user activos y no suspendidos).
  const { data: userProfile, error } = await repo.getProfileRole(db, userId)
  if (!error && userProfile) {
    if (userProfile.suspended === true || !PROFILE_ALLOWED_ROLES.has(userProfile.role)) {
      return { role: null, companyId: null, profile: null, mfaRequired: false }
    }
    let mfaRequired = false
    let companyActive = true
    if (userProfile.company_id) {
      const state = await repo.getCompanyAccessState(db, userProfile.company_id, adminDb)
      mfaRequired = state.mfaRequired
      companyActive = state.isActive
    }
    return {
      role: userProfile.role,
      companyId: userProfile.company_id,
      profile: userProfile,
      mfaRequired,
      companyActive,
    }
  }

  return { role: null, companyId: null, profile: null, mfaRequired: false }
}

// Resuelve el contexto de staff interno desde `administrators` (6 roles activos).
// Devuelve { role, profile, permissions }. role=null ⇒ sin cuenta interna activa.
async function resolveStaffContext(db, userId) {
  const { data: adminRecord, error } = await repo.getAdministratorRole(db, userId)
  if (error || !adminRecord || adminRecord.is_active === false || !ACTIVE_STAFF_SET.has(adminRecord.role)) {
    return { role: null, profile: null, permissions: [] }
  }
  return {
    role: adminRecord.role,
    profile: adminRecord,
    permissions: getRolePermissions(adminRecord.role),
  }
}

module.exports = { authenticate, resolveAdminContext, resolveStaffContext }
