// Tests de regresión de auditoría SuperAdmin → empresa → company_admin → MFA → portal HR
const express = require('express')
const request = require('supertest')

const identityService = require('../src/modules/identity/identity.service')
const identityRepo = require('../src/modules/identity/identity.repository')
const requireTenantContext = require('../src/middleware/requireTenantContext')
const tenancyRepo = require('../src/modules/tenancy/tenancy.repository')
const { allowlistBulk } = require('../src/modules/tenancy/tenancy.schemas')

function mockDb(rows = {}, { companiesError = null } = {}) {
  const make = (table) => {
    const chain = {
      select() { return chain },
      eq() { return chain },
      single: async () => (rows[table]
        ? { data: rows[table], error: null }
        : { data: null, error: { message: 'no rows' } }),
      maybeSingle: async () => {
        if (table === 'companies' && companiesError) {
          return { data: null, error: { message: companiesError } }
        }
        return { data: rows[table] ?? null, error: null }
      },
    }
    return chain
  }
  return { from: make }
}

describe('Auditoría Admin/HR — Seguridad de identidad y suspensión de tenant', () => {
  test('super_admin con is_active=false NO recibe privilegios super_admin', async () => {
    const db = mockDb({
      administrators: { role: 'super_admin', is_active: false },
      profiles: { role: 'user', company_id: null },
    })
    const ctx = await identityService.resolveAdminContext(db, 'u-disabled-admin')
    expect(ctx.role).toBe('user')
  })

  test('fallback de profiles NUNCA otorga super_admin (incluso si profiles.role="super_admin")', async () => {
    const db = mockDb({
      administrators: null,
      profiles: { role: 'super_admin', company_id: null },
    })
    const ctx = await identityService.resolveAdminContext(db, 'u-deactivated-super')
    expect(ctx.role).toBeNull()
  })

  test('getCompanyAccessState falla cerrado ante error de BD o data null', async () => {
    const dbErr = mockDb({}, { companiesError: 'db_down' })
    expect(await identityRepo.getCompanyAccessState(dbErr, 'co-1')).toEqual({
      isActive: false,
      mfaRequired: false,
    })

    const dbNull = mockDb({ companies: null })
    expect(await identityRepo.getCompanyAccessState(dbNull, 'co-missing')).toEqual({
      isActive: false,
      mfaRequired: false,
    })
  })

  test('integración requireRole → requireTenantContext bloquea con 403 COMPANY_INACTIVE si la empresa está suspendida', async () => {
    jest.resetModules()
    const suspendedCompanyDb = mockDb({
      administrators: null,
      profiles: { role: 'company_admin', company_id: 'co-suspended' },
      companies: { is_active: false, require_mfa: true },
    })
    jest.doMock('../src/lib/supabase', () => ({
      supabase: null,
      supabaseAdmin: suspendedCompanyDb,
    }))

    const requireRole = require('../src/middleware/requireAdmin')
    const tenantCtx = require('../src/middleware/requireTenantContext')

    const app = express()
    app.get(
      '/hr-test',
      (req, _res, next) => { req.user = { id: 'u-hr-susp' }; req.supabase = suspendedCompanyDb; next() },
      requireRole('company_admin'),
      tenantCtx,
      (_req, res) => res.json({ ok: true })
    )

    const res = await request(app).get('/hr-test')
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('COMPANY_INACTIVE')
  })

  test('getActiveCompanyBySlug selecciona require_mfa y listTenantUsers selecciona métricas de funnel/outcomes', async () => {
    const selectedFields = {}
    const spyDb = {
      from: (table) => {
        const chain = {
          select(fields) { selectedFields[table] = fields; return chain },
          eq() { return chain },
          order: async () => ({ data: [], error: null }),
          single: async () => ({ data: { id: 'co-1', require_mfa: true }, error: null }),
        }
        return chain
      },
    }

    await tenancyRepo.getActiveCompanyBySlug(spyDb, 'acme')
    expect(selectedFields.companies).toContain('require_mfa')

    await tenancyRepo.listTenantUsers(spyDb, 'co-1')
    expect(selectedFields.profiles).toContain('cv_optimizer_count')
    expect(selectedFields.profiles).toContain('cv_match_count')
    expect(selectedFields.profiles).toContain('hired_at')
    expect(selectedFields.profiles).toContain('hired_company')
  })
})

describe('Auditoría Admin/HR — Carga masiva allowlist CSV (Zod schema)', () => {
  test('acepta cohort_default=null y preserva area y cargo_actual', () => {
    const parsed = allowlistBulk.safeParse({
      cohort_default: null,
      rows: [
        {
          email: 'Candidato@Empresa.com',
          nombre: 'Ana',
          apellido: 'López',
          cohort: '',
          area: 'Operaciones',
          cargo_actual: 'Gerente Senior',
          license_days: 90,
        },
      ],
    })
    expect(parsed.success).toBe(true)
    expect(parsed.data.cohort_default).toBeNull()
    expect(parsed.data.rows[0].email).toBe('candidato@empresa.com')
    expect(parsed.data.rows[0].area).toBe('Operaciones')
    expect(parsed.data.rows[0].cargo_actual).toBe('Gerente Senior')
  })
})

describe('Auditoría Admin/HR — createTenant co-brandeado y sin fuga 5xx', () => {
  test('sector university genera URLs /universidades/:slug/hr y /activar, y propaga require_mfa', async () => {
    jest.resetModules()
    const repoMock = {
      findCompanyBySlug: jest.fn().mockResolvedValue(null),
      insertCompany: jest.fn().mockResolvedValue({ id: 'co-uni', slug: 'tec-demo' }),
      createHrAuthUser: jest.fn().mockResolvedValue({ data: { user: { id: 'hr-uni' } }, error: null }),
      upsertHrProfile: jest.fn().mockResolvedValue(undefined),
      generateRecoveryLink: jest.fn().mockResolvedValue({
        data: { properties: { action_link: 'https://supabase.co/verify?token=abc' } },
        error: null,
      }),
    }
    const sendWelcomeMock = jest.fn().mockResolvedValue({ ok: true })
    jest.doMock('../src/modules/admin/tenants/tenants.repository', () => repoMock)
    jest.doMock('../src/services/resendService', () => ({ sendHRWelcomeEmail: sendWelcomeMock }))
    jest.doMock('../src/lib/logAudit', () => jest.fn().mockResolvedValue(undefined))

    const tenantsService = require('../src/modules/admin/tenants/tenants.service')
    const result = await tenantsService.createTenant({
      nombre: 'Universidad Demo',
      slug: 'tec-demo',
      sector: 'university',
      require_mfa: true,
      hr_nombre: 'Laura',
      hr_email: 'laura@uni.edu',
    }, 'super-1')

    expect(repoMock.insertCompany).toHaveBeenCalledWith(expect.objectContaining({
      require_mfa: true,
      sector: 'university',
    }))
    expect(repoMock.generateRecoveryLink).toHaveBeenCalledWith(
      'laura@uni.edu',
      expect.stringContaining('/universidades/tec-demo/activar')
    )
    expect(result.hr_url).toContain('/universidades/tec-demo/hr')
    expect(result.email_sent).toBe(true)
  })

  test('rechaza sector inválido con INVALID_SECTOR y reporta email_sent=false si falla Resend', async () => {
    jest.resetModules()
    const repoMock = {
      findCompanyBySlug: jest.fn().mockResolvedValue(null),
      insertCompany: jest.fn().mockResolvedValue({ id: 'co-2', slug: 'acme-2' }),
      createHrAuthUser: jest.fn().mockResolvedValue({ data: { user: { id: 'hr-2' } }, error: null }),
      upsertHrProfile: jest.fn().mockResolvedValue(undefined),
      generateRecoveryLink: jest.fn().mockResolvedValue({ data: null, error: { name: 'AuthError' } }),
    }
    jest.doMock('../src/modules/admin/tenants/tenants.repository', () => repoMock)
    jest.doMock('../src/services/resendService', () => ({
      sendHRWelcomeEmail: jest.fn().mockRejectedValue(Object.assign(new Error('resend fail'), { code: 'RESEND_ERR' })),
    }))
    jest.doMock('../src/lib/logAudit', () => jest.fn().mockResolvedValue(undefined))

    const tenantsService = require('../src/modules/admin/tenants/tenants.service')
    await expect(tenantsService.createTenant({
      nombre: 'X', slug: 'x-co', sector: 'invalid-sector', hr_nombre: 'A', hr_email: 'a@x.com',
    }, 'super-1')).rejects.toMatchObject({ code: 'INVALID_SECTOR' })

    const res = await tenantsService.createTenant({
      nombre: 'Acme 2', slug: 'acme-2', hr_nombre: 'Luis', hr_email: 'luis@acme.com',
    }, 'super-1')
    expect(res.email_sent).toBe(false)
  })

  test('checkSlug no expone err.message interno en errores 500', async () => {
    jest.resetModules()
    jest.doMock('../src/modules/admin/tenants/tenants.service', () => ({
      DomainError: class extends Error {},
      checkSlug: jest.fn().mockRejectedValue(new Error('sensitive postgres connection string')),
    }))
    const ctrl = require('../src/modules/admin/tenants/tenants.controller')
    const app = express()
    app.get('/check/:slug', ctrl.checkSlug)

    const res = await request(app).get('/check/acme')
    expect(res.status).toBe(500)
    expect(res.body.error).not.toContain('postgres')
  })
})
