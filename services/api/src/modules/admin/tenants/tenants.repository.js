// tenants.repository — ÚNICA capa que toca Supabase para la gestión de tenants
// del super_admin (companies CRUD, perfil HR, logos en Storage).
//
// A diferencia de modules/tenancy (HR con company_id fijo), aquí el super_admin
// opera CROSS-TENANT por diseño: ve y administra TODAS las empresas. No hay un
// companyId para filtrar — la autorización la garantiza requireRole('super_admin')
// en las rutas. Por eso usa supabaseAdmin (service_role) directamente.

const { supabaseAdmin } = require('../../../lib/supabase')

const LOGO_BUCKET = 'tenant-logos'

// ── companies ──────────────────────────────────────────────────────────────

async function listCompanies() {
  const { data, error } = await supabaseAdmin
    .from('companies')
    .select('*, created_by')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

async function listAssignedCompanyIds(kamId) {
  const { data, error } = await supabaseAdmin
    .from('company_contracts')
    .select('company_id')
    .eq('kam_id', kamId)
    .range(0, 999)
  if (error) throw error
  return (data || []).map(r => r.company_id).filter(Boolean)
}

async function getCompanyById(companyId) {
  const { data, error } = await supabaseAdmin
    .from('companies')
    .select('id, name, slug, sector, plan, is_active, logo_url, primary_color, program_badge_text, hero_title, require_mfa, default_locale, allow_user_locale_override')
    .eq('id', companyId)
    .maybeSingle()
  if (error) throw error
  return data || null
}

async function listCompanyHrAdmins(companyId) {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, email_principal, nombre1, apellido1, created_at, suspended')
    .eq('company_id', companyId)
    .eq('role', 'company_admin')
    .order('created_at', { ascending: true })
    .range(0, 49)
  if (error) throw error
  return data || []
}

async function getCompanyHrAdmin(companyId, adminId) {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, email_principal, nombre1, apellido1, suspended, role, company_id')
    .eq('id', adminId)
    .eq('company_id', companyId)
    .eq('role', 'company_admin')
    .maybeSingle()
  if (error) throw error
  return data || null
}

async function updateHrProfileSuspended(companyId, adminId, suspended) {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .update({ suspended: Boolean(suspended) })
    .eq('id', adminId)
    .eq('company_id', companyId)
    .eq('role', 'company_admin')
    .select('id, email_principal, nombre1, apellido1, created_at, suspended')
    .maybeSingle()
  if (error) throw error
  return data || null
}

async function deleteHrProfile(companyId, adminId) {
  const { error } = await supabaseAdmin
    .from('profiles')
    .delete()
    .eq('id', adminId)
    .eq('company_id', companyId)
    .eq('role', 'company_admin')
  if (error) throw error
}

async function findExistingEmailAnywhere(email) {
  const clean = String(email || '').trim().toLowerCase()
  const [pRes, aRes, lRes] = await Promise.all([
    supabaseAdmin.from('profiles').select('id').eq('email_principal', clean).limit(1).maybeSingle(),
    supabaseAdmin.from('administrators').select('id').eq('email', clean).limit(1).maybeSingle(),
    supabaseAdmin.from('company_allowlist').select('id').eq('email', clean).neq('status', 'revoked').limit(1).maybeSingle(),
  ])
  if (pRes.error) throw pRes.error
  if (aRes.error) throw aRes.error
  if (lRes.error) throw lRes.error
  return Boolean(pRes.data?.id || aRes.data?.id || lRes.data?.id)
}

async function getAuthUserById(userId) {
  if (!supabaseAdmin?.auth?.admin?.getUserById) return null
  const { data } = await supabaseAdmin.auth.admin.getUserById(userId)
  return data?.user || null
}

async function updateAuthUserById(userId, attrs) {
  if (!supabaseAdmin?.auth?.admin?.updateUserById) return null
  return supabaseAdmin.auth.admin.updateUserById(userId, attrs)
}

async function getCompanySlug(companyId) {
  const { data, error } = await supabaseAdmin
    .from('companies')
    .select('slug')
    .eq('id', companyId)
    .single()
  if (error || !data) return null
  return data
}

async function findCompanyBySlug(slug) {
  const { data } = await supabaseAdmin
    .from('companies')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()
  return data || null
}

async function updateCompany(companyId, update) {
  const { data, error } = await supabaseAdmin
    .from('companies')
    .update(update)
    .eq('id', companyId)
    .select()
    .single()
  if (error) throw error
  return data
}

async function insertCompany(companyData) {
  const { data, error } = await supabaseAdmin
    .from('companies')
    .insert(companyData)
    .select()
    .single()
  if (error) throw error
  return data
}

async function deleteCompany(companyId) {
  return supabaseAdmin.from('companies').delete().eq('id', companyId)
}

// ── Supabase Auth (HR admin) ────────────────────────────────────────────────

async function createHrAuthUser(payload) {
  return supabaseAdmin.auth.admin.createUser(payload)
}

async function deleteAuthUser(userId) {
  return supabaseAdmin.auth.admin.deleteUser(userId)
}

async function generateRecoveryLink(email, redirectTo) {
  return supabaseAdmin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo },
  })
}

// Perfil del HR admin. UPSERT (no insert): el trigger handle_new_user ya creó
// la fila (id, email_principal) al crear el auth user; un insert puro chocaría
// con profiles_pkey. Ver memoria elvia-supabase-gotchas.
async function upsertHrProfile(profileData) {
  const { error } = await supabaseAdmin
    .from('profiles')
    .upsert(profileData, { onConflict: 'id' })
  if (error) throw error
}

// ── Storage (logos) ─────────────────────────────────────────────────────────

async function uploadLogo(path, buffer, contentType) {
  return supabaseAdmin.storage
    .from(LOGO_BUCKET)
    .upload(path, buffer, { contentType, upsert: true, cacheControl: '3600' })
}

function getLogoPublicUrl(path) {
  const { data } = supabaseAdmin.storage.from(LOGO_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

module.exports = {
  listCompanies,
  listAssignedCompanyIds,
  getCompanyById,
  listCompanyHrAdmins,
  getCompanyHrAdmin,
  updateHrProfileSuspended,
  deleteHrProfile,
  findExistingEmailAnywhere,
  getAuthUserById,
  updateAuthUserById,
  getCompanySlug,
  findCompanyBySlug,
  updateCompany,
  insertCompany,
  deleteCompany,
  createHrAuthUser,
  deleteAuthUser,
  generateRecoveryLink,
  upsertHrProfile,
  uploadLogo,
  getLogoPublicUrl,
}
