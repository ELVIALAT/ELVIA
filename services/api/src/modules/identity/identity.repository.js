// identity.repository — ÚNICA capa del módulo identity que toca Supabase.
//
// Aísla las queries de resolución de identidad/rol que ANTES vivían inline en el
// middleware requireAdmin (anti-patrón: middleware con SQL es intesteable y
// acopla la auth al esquema). Extraerlas aquí las hace testeables y reutilizables
// fuera de Express (p.ej. futuros flujos de SSO, account management, jobs).
//
// Las queries de rol reciben `db` (el cliente autenticado del request, con RLS)
// — NO service_role. getUserFromToken usa el cliente base porque ESO es lo que
// autentica (valida la firma del JWT y resuelve el usuario).

const { supabase, supabaseAdmin } = require('../../lib/supabase')

// Valida el JWT vía Supabase Auth → { data: { user }, error }.
async function getUserFromToken(token) {
  return supabase.auth.getUser(token)
}

// Rol de super_admin desde administrators (B2C/global). Solo cuentas activas.
async function getAdministratorRole(db, userId) {
  return db
    .from('administrators')
    .select('role, is_active')
    .eq('id', userId)
    .eq('is_active', true)
    .single()
}

// Rol + company_id desde profiles (B2B company_admin).
async function getProfileRole(db, userId) {
  return db.from('profiles').select('role, company_id').eq('id', userId).single()
}

// Estado operativo + flag require_mfa de la empresa.
// Usa supabaseAdmin cuando está disponible para evitar fail-open por RLS pública
// (public_read_company_branding oculta filas con is_active = false).
async function getCompanyAccessState(db, companyId) {
  const client = supabaseAdmin || db
  const { data, error } = await client
    .from('companies')
    .select('is_active, require_mfa')
    .eq('id', companyId)
    .maybeSingle()
  if (error || !data) {
    return { isActive: false, mfaRequired: false }
  }
  return {
    isActive: data.is_active !== false,
    mfaRequired: Boolean(data.require_mfa),
  }
}

// Compatibilidad: expone flag require_mfa de la empresa.
async function getCompanyRequiresMfa(db, companyId) {
  const state = await getCompanyAccessState(db, companyId)
  return state.mfaRequired
}

module.exports = {
  getUserFromToken,
  getAdministratorRole,
  getProfileRole,
  getCompanyAccessState,
  getCompanyRequiresMfa,
}
