// tenants.service — lógica de negocio del super_admin sobre empresas/tenants:
// listar, patch de branding/config, upload de logo, check-slug y el wizard
// transaccional (crea empresa + HR admin).
//
// Errores de dominio: DomainError({ status, code, message }) para mapear a HTTP.

const crypto = require('crypto')
const repo = require('./tenants.repository')
const { supabaseAdmin } = require('../../../lib/supabase')
const logAudit = require('../../../lib/logAudit')
const { sendHRWelcomeEmail } = require('../../../services/resendService')

class DomainError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Whitelist de campos editables vía PATCH /companies/:id.
const COMPANY_PATCHABLE_FIELDS = [
  'is_active', 'name', 'sector', 'plan', 'country',
  'logo_url', 'logo_secondary',
  'primary_color', 'secondary_color', 'accent_color',
  'hero_title', 'hero_subtitle', 'welcome_message',
  'branding_mode', 'show_program_badge', 'program_badge_text',
  'allowed_email_domain', 'require_allowlist', 'require_invite', 'require_mfa',
  'contact_email', 'support_email',
  'default_locale', 'allow_user_locale_override',
]
const ALLOWED_BRANDING_MODES = ['cobranded', 'tenant_only', 'elvia_only']
const ALLOWED_SECTORS = ['corporate', 'university', 'government']
const ALLOWED_LOCALES = ['es', 'en']
const SLUG_RE = /^[a-z0-9-]{2,60}$/

// ── Listado ──────────────────────────────────────────────────────────────

async function listCompanies({ staffRole, actorId } = {}) {
  const companies = await repo.listCompanies()
  if (staffRole === 'kam') {
    if (!actorId || !repo.listAssignedCompanyIds) return []
    const assignedIds = await repo.listAssignedCompanyIds(actorId)
    const allowed = new Set(assignedIds)
    return (companies || []).filter(c => allowed.has(c.id))
  }
  return companies
}

// ── PATCH company (whitelist + enums + audit) ──────────────────────────────

async function patchCompany(companyId, body, actorUserId) {
  const update = {}
  for (const key of COMPANY_PATCHABLE_FIELDS) {
    if (body[key] !== undefined) update[key] = body[key]
  }
  if (Object.keys(update).length === 0) {
    throw new DomainError(400, 'NO_FIELDS', 'No hay campos válidos para actualizar')
  }
  if (update.branding_mode && !ALLOWED_BRANDING_MODES.includes(update.branding_mode)) {
    throw new DomainError(400, 'INVALID_BRANDING_MODE', 'branding_mode inválido')
  }
  if (update.sector && !ALLOWED_SECTORS.includes(update.sector)) {
    throw new DomainError(400, 'INVALID_SECTOR', 'sector inválido')
  }
  if (update.default_locale !== undefined && !ALLOWED_LOCALES.includes(update.default_locale)) {
    throw new DomainError(400, 'INVALID_DEFAULT_LOCALE', 'default_locale inválido')
  }
  if (update.allow_user_locale_override !== undefined && typeof update.allow_user_locale_override !== 'boolean') {
    throw new DomainError(400, 'INVALID_LOCALE_OVERRIDE', 'allow_user_locale_override inválido')
  }

  const company = await repo.updateCompany(companyId, update)

  logAudit(supabaseAdmin, {
    company_id: companyId,
    user_id: actorUserId,
    action: 'config_changed',
    entity: 'companies',
    entity_id: companyId,
    metadata: { fields: Object.keys(update) },
  }).catch(e => console.error('[Audit] config_changed:', e.message))

  return company
}

// ── Logo upload ────────────────────────────────────────────────────────────

async function uploadLogo(companyId, file, which, actorUserId) {
  if (!file) throw new DomainError(400, 'NO_FILE', 'No se recibió archivo (campo: logo)')
  const slot = which === 'secondary' ? 'secondary' : 'primary'

  const company = await repo.getCompanySlug(companyId)
  if (!company) throw new DomainError(404, 'COMPANY_NOT_FOUND', 'Empresa no encontrada')

  // Path determinístico: {slug}/logo_{slot}.{ext}
  const ext = file.mimetype.split('/')[1].replace('svg+xml', 'svg')
  const path = `${company.slug}/logo_${slot}.${ext}`

  const { error: upErr } = await repo.uploadLogo(path, file.buffer, file.mimetype)
  if (upErr) {
    console.error('[Admin] Logo upload:', upErr.message)
    throw new DomainError(500, 'LOGO_UPLOAD_FAILED', 'No se pudo subir el logo de la empresa')
  }

  const logoUrl = repo.getLogoPublicUrl(path)
  const updateField = slot === 'secondary' ? 'logo_secondary' : 'logo_url'
  await repo.updateCompany(companyId, { [updateField]: logoUrl })

  logAudit(supabaseAdmin, {
    company_id: companyId,
    user_id: actorUserId,
    action: 'config_changed',
    entity: 'companies',
    entity_id: companyId,
    metadata: { logo_uploaded: slot, path },
  }).catch(e => console.error('[Audit] logo upload:', e.message))

  return { [updateField]: logoUrl, path }
}

// ── Check slug ─────────────────────────────────────────────────────────────

async function checkSlug(slug) {
  if (!SLUG_RE.test(slug)) {
    return { available: false, reason: 'Solo letras minúsculas, números y guiones (2-60 chars)' }
  }
  const existing = await repo.findCompanyBySlug(slug)
  return { available: !existing, slug }
}

async function provisionHrAdminForCompany(company, hrItem) {
  const initialPassword = crypto.randomBytes(32).toString('hex')
  const hrEmail = String(hrItem.email || '').trim().toLowerCase()
  const hrNombre = String(hrItem.nombre || '').trim()
  const hrApellido = String(hrItem.apellido || '').trim()

  const { data: authUser, error: authErr } = await repo.createHrAuthUser({
    email: hrEmail,
    password: initialPassword,
    email_confirm: true,
    user_metadata: { nombre: hrNombre, apellido: hrApellido },
  })
  if (authErr) {
    console.error('[Admin/Tenants] createHrAuthUser falló:', authErr.code || authErr.name || 'auth_error')
    if (['email_exists', 'user_already_exists'].includes(authErr.code) || authErr.status === 422) {
      throw new DomainError(409, 'HR_EMAIL_EXISTS', `El correo ${hrEmail} ya está registrado en ELVIA`)
    }
    throw new DomainError(500, 'HR_AUTH_FAILED', 'No se pudo crear el usuario administrador HR')
  }
  const hrUserId = authUser.user.id

  try {
    await repo.upsertHrProfile({
      id: hrUserId,
      email_principal: hrEmail,
      nombre1: hrNombre,
      apellido1: hrApellido,
      role: 'company_admin',
      company_id: company.id,
      plan: 'business',
      is_admin: false,
    })
  } catch (profileErr) {
    await repo.deleteAuthUser(hrUserId).catch(() => {})
    console.error('[Admin/Tenants] upsertHrProfile falló:', profileErr.code || profileErr.name || 'profile_error')
    throw new DomainError(500, 'HR_PROFILE_FAILED', 'No se pudo crear el perfil administrador HR')
  }

  const frontendUrl = process.env.FRONTEND_URL || 'https://www.elvia.lat'
  const sectorPath = company.sector === 'university' ? 'universidades' : 'empresas'
  const hrUrl = `${frontendUrl}/${sectorPath}/${company.slug}/hr`
  const activateUrl = `${frontendUrl}/${sectorPath}/${company.slug}/activar`
  const { data: linkData, error: linkErr } = await repo.generateRecoveryLink(hrEmail, activateUrl)
  if (linkErr) {
    console.error('[Admin/Tenants] generateLink falló:', linkErr.code || linkErr.name || 'link_error')
  }
  const setupLink = linkData?.properties?.action_link || activateUrl

  let emailSent = true
  try {
    await sendHRWelcomeEmail(hrEmail, {
      hrNombre,
      companyName: company.name,
      hrUrl,
      setupLink,
      sector: company.sector,
      plan: company.plan,
      programName: company.program_badge_text || company.hero_title || null,
      companyLogoUrl: company.logo_url || null,
      primaryColor: company.primary_color,
      requireMfa: Boolean(company.require_mfa),
      locale: company.default_locale || 'es',
    })
  } catch (e) {
    emailSent = false
    console.error('[Admin/Tenants] Email HR no enviado:', e.code || e.name || 'email_error')
  }

  return { id: hrUserId, email: hrEmail, nombre: hrNombre, apellido: hrApellido, hrUrl, emailSent }
}

async function listCompanyHrAdmins(companyId) {
  const rows = await repo.listCompanyHrAdmins(companyId)
  const enriched = await Promise.all(rows.map(async (row) => {
    let lastSignInAt = null
    try {
      const authUser = repo.getAuthUserById ? await repo.getAuthUserById(row.id) : null
      lastSignInAt = authUser?.last_sign_in_at || null
    } catch { /* fallback sin bloquear listado */ }
    const activation_status = row.suspended
      ? 'suspended'
      : (lastSignInAt ? 'active' : 'pending_activation')
    return { ...row, last_sign_in_at: lastSignInAt, activation_status }
  }))
  return enriched
}

async function addCompanyHrAdmin(companyId, body, actorUserId) {
  const company = await repo.getCompanyById(companyId)
  if (!company) throw new DomainError(404, 'COMPANY_NOT_FOUND', 'Empresa no encontrada')
  if (company.is_active === false) {
    throw new DomainError(409, 'COMPANY_INACTIVE', 'No se pueden agregar responsables a una empresa suspendida')
  }
  const cleanEmail = String(body.email || '').trim().toLowerCase()
  if (repo.findExistingEmailAnywhere && await repo.findExistingEmailAnywhere(cleanEmail)) {
    throw new DomainError(409, 'HR_EMAIL_EXISTS', `El correo ${cleanEmail} ya está registrado en ELVIA`)
  }
  const created = await provisionHrAdminForCompany(company, body)
  await logAudit(supabaseAdmin, {
    company_id: companyId,
    user_id: actorUserId,
    action: 'hr_admin_added',
    entity: 'profiles',
    entity_id: created.id,
    metadata: { email_sent: created.emailSent },
  }).catch(() => {})
  return { ...created, activation_status: 'pending_activation' }
}

async function toggleCompanyHrAdmin(companyId, adminId, suspended, actorUserId) {
  const target = await repo.getCompanyHrAdmin(companyId, adminId)
  if (!target) throw new DomainError(404, 'HR_ADMIN_NOT_FOUND', 'Responsable HR no encontrado en esta empresa')
  if (repo.updateAuthUserById) {
    const authRes = await repo.updateAuthUserById(adminId, { ban_duration: suspended ? '876000h' : 'none' })
    if (authRes?.error) {
      throw new DomainError(503, 'HR_AUTH_SUSPEND_FAILED', 'No se pudo actualizar el acceso del responsable HR')
    }
  }
  const updated = await repo.updateHrProfileSuspended(companyId, adminId, suspended)
  await logAudit(supabaseAdmin, {
    company_id: companyId,
    user_id: actorUserId,
    action: suspended ? 'hr_admin_suspended' : 'hr_admin_reactivated',
    entity: 'profiles',
    entity_id: adminId,
  }).catch(() => {})
  return updated
}

async function removeCompanyHrAdmin(companyId, adminId, actorUserId) {
  const target = await repo.getCompanyHrAdmin(companyId, adminId)
  if (!target) throw new DomainError(404, 'HR_ADMIN_NOT_FOUND', 'Responsable HR no encontrado en esta empresa')
  const delRes = await repo.deleteAuthUser(adminId)
  if (delRes?.error) {
    throw new DomainError(503, 'HR_AUTH_DELETE_FAILED', 'No se pudo eliminar la cuenta del responsable HR')
  }
  await repo.deleteHrProfile(companyId, adminId)
  await logAudit(supabaseAdmin, {
    company_id: companyId,
    user_id: actorUserId,
    action: 'hr_admin_deleted',
    entity: 'profiles',
    entity_id: adminId,
  }).catch(() => {})
  return { deleted: true, id: adminId }
}

// ── Wizard: crear empresa + 1..N HR admins (saga con rollback) ──────────────

async function createTenant(body, actorUserId) {
  const {
    nombre, slug,
    sector = 'corporate', plan = 'professional', country = 'MX',
    logo_url, primary_color = '#0066FF', secondary_color = '#0D1B2A', accent_color = '#00D4FF',
    hero_title, hero_subtitle, welcome_message,
    branding_mode = 'cobranded', show_program_badge = true, program_badge_text,
    allowed_email_domain, require_allowlist = false, require_invite = false, require_mfa = false,
    default_locale = 'es', allow_user_locale_override = true,
    hr_nombre, hr_email, hr_apellido = '', hr_admins,
  } = body

  if (!ALLOWED_BRANDING_MODES.includes(branding_mode)) {
    throw new DomainError(400, 'INVALID_BRANDING_MODE', 'branding_mode inválido')
  }
  if (!ALLOWED_SECTORS.includes(sector)) {
    throw new DomainError(400, 'INVALID_SECTOR', 'sector inválido')
  }
  if (!ALLOWED_LOCALES.includes(default_locale)) {
    throw new DomainError(400, 'INVALID_DEFAULT_LOCALE', 'default_locale inválido')
  }
  if (typeof allow_user_locale_override !== 'boolean') {
    throw new DomainError(400, 'INVALID_LOCALE_OVERRIDE', 'allow_user_locale_override inválido')
  }

  const rawAdmins = Array.isArray(hr_admins) && hr_admins.length > 0
    ? hr_admins
    : (hr_nombre && hr_email ? [{ nombre: hr_nombre, apellido: hr_apellido, email: hr_email }] : [])

  const seenEmails = new Set()
  const adminList = []
  for (const item of rawAdmins) {
    const cleanEmail = String(item?.email || '').trim().toLowerCase()
    const cleanNombre = String(item?.nombre || '').trim()
    if (!cleanNombre || !cleanEmail) continue
    if (seenEmails.has(cleanEmail)) continue
    seenEmails.add(cleanEmail)
    adminList.push({ nombre: cleanNombre, apellido: String(item?.apellido || '').trim(), email: cleanEmail })
  }

  if (!nombre || !slug || adminList.length === 0) {
    throw new DomainError(400, 'MISSING_FIELDS', 'nombre, slug y al menos un responsable HR son requeridos')
  }
  if (!SLUG_RE.test(slug)) {
    throw new DomainError(400, 'INVALID_SLUG', 'Slug inválido: solo letras minúsculas, números y guiones (2-60 chars)')
  }

  const existing = await repo.findCompanyBySlug(slug)
  if (existing) {
    throw new DomainError(409, 'SLUG_CONFLICT', `El slug "${slug}" ya está en uso`)
  }

  let company = null
  const createdIds = []

  try {
    // 1. Crear empresa.
    const companyPayload = {
      name: nombre, slug, sector, plan, country,
      logo_url: logo_url || null,
      primary_color, secondary_color, accent_color,
      hero_title: hero_title || null,
      hero_subtitle: hero_subtitle || null,
      welcome_message: welcome_message || null,
      branding_mode,
      show_program_badge,
      program_badge_text: program_badge_text || null,
      allowed_email_domain: allowed_email_domain || null,
      require_allowlist, require_invite, require_mfa: Boolean(require_mfa),
      default_locale,
      allow_user_locale_override,
      is_active: true, is_template: false,
      created_by: actorUserId,
    }
    company = await repo.insertCompany(companyPayload)
    const fullCompany = { ...companyPayload, ...company }

    // 2. Provisionar 1..N gestores HR.
    const createdAdmins = []
    try {
      for (const hrItem of adminList) {
        const resAdmin = await provisionHrAdminForCompany(fullCompany, hrItem)
        createdIds.push(resAdmin.id)
        createdAdmins.push(resAdmin)
      }
    } catch (adminErr) {
      for (const uid of createdIds) await repo.deleteAuthUser(uid).catch(() => {})
      await repo.deleteCompany(company.id).catch(() => {})
      throw adminErr
    }

    const emailSent = createdAdmins.every(a => a.emailSent)
    const hrUrl = createdAdmins[0].hrUrl

    // 3. Audit log.
    await logAudit(supabaseAdmin, {
      company_id: company.id,
      user_id: actorUserId,
      action: 'tenant_created',
      entity: 'companies',
      entity_id: company.id,
      metadata: { slug, sector, plan, require_mfa: Boolean(require_mfa), hr_count: createdAdmins.length, email_sent: emailSent },
    })

    console.log(`[Admin] Tenant "${slug}" creado por ${actorUserId} (hr_count=${createdAdmins.length}, email_sent=${emailSent})`)
    return { company, hr_email: createdAdmins[0].email, hr_admins: createdAdmins, hr_url: hrUrl, email_sent: emailSent }
  } catch (err) {
    if (err instanceof DomainError) throw err
    console.error('[Admin/Tenants] Error:', err.message)
    throw new DomainError(500, 'TENANT_CREATE_FAILED', 'No se pudo crear la empresa cliente')
  }
}

module.exports = {
  DomainError,
  COMPANY_PATCHABLE_FIELDS,
  ALLOWED_BRANDING_MODES,
  ALLOWED_SECTORS,
  listCompanies,
  patchCompany,
  uploadLogo,
  checkSlug,
  createTenant,
  listCompanyHrAdmins,
  addCompanyHrAdmin,
  toggleCompanyHrAdmin,
  removeCompanyHrAdmin,
}
