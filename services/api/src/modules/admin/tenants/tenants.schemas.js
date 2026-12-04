// Schemas Zod del sub-módulo tenants (admin super_admin).
// Movido desde src/schemas/index.js (Fase 2).
const { z } = require('zod')

const email = z.string().trim().toLowerCase().email('correo inválido').max(254)
const nombre = z.string().trim().min(1).max(100)
const optionalShortText = z.string().trim().max(200).optional()

const hrAdminItem = z.object({
  nombre: nombre,
  apellido: z.string().trim().max(100).optional().default(''),
  email: email,
}).strict()

// ── POST /admin/tenants (crear empresa + 1..N gestores HR) ──
const adminCreateTenant = z.object({
  nombre: nombre,
  slug: z.string().trim().regex(/^[a-z0-9-]{2,60}$/, 'slug inválido (a-z, 0-9, guiones, 2-60)'),
  sector: optionalShortText,
  plan: optionalShortText,
  country: z.string().trim().max(4).optional(),
  hr_nombre: nombre.optional(),
  hr_email: email.optional(),
  hr_apellido: z.string().trim().max(100).optional().default(''),
  hr_admins: z.array(hrAdminItem).min(1).max(10).optional(),
  branding_mode: z.enum(['cobranded', 'tenant_only', 'elvia_only']).optional(),
  allowed_email_domain: z.string().trim().max(120).optional(),
  require_allowlist: z.boolean().optional(),
  require_invite: z.boolean().optional(),
  require_mfa: z.boolean().optional(),
  default_locale: z.enum(['es', 'en'], { error: 'default_locale inválido' }).optional(),
  allow_user_locale_override: z.boolean().optional(),
}).passthrough().refine(
  val => (Array.isArray(val.hr_admins) && val.hr_admins.length > 0) || (Boolean(val.hr_nombre) && Boolean(val.hr_email)),
  { message: 'Debes indicar al menos un gestor HR (nombre y correo)' },
)

const hrAdminPatch = z.object({
  suspended: z.boolean(),
}).strict()

const companyIdParams = z.object({
  id: z.string().uuid('id de empresa inválido'),
})

const hrAdminParams = z.object({
  id: z.string().uuid('id de empresa inválido'),
  adminId: z.string().uuid('id de responsable inválido'),
})

module.exports = { adminCreateTenant, hrAdminItem, hrAdminPatch, companyIdParams, hrAdminParams }
