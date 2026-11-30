// Tests de regresión de auditoría SuperAdmin → empresa → company_admin → MFA → portal HR
const fs = require('fs')
const path = require('path')
const express = require('express')
const request = require('supertest')

const identityService = require('../src/modules/identity/identity.service')
const requireTenantContext = require('../src/middleware/requireTenantContext')
const { allowlistBulk } = require('../src/modules/tenancy/tenancy.schemas')

function mockDb(rows = {}) {
  const make = (table) => {
    const chain = {
      select() { return chain },
      eq() { return chain },
      single: async () => (rows[table]
        ? { data: rows[table], error: null }
        : { data: null, error: { message: 'no rows' } }),
      maybeSingle: async () => ({ data: rows[table] ?? null, error: null }),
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

  test('company_admin cuya empresa está suspendida (is_active=false) devuelve companyActive=false y requireTenantContext bloquea con 403', async () => {
    const db = mockDb({
      administrators: null,
      profiles: { role: 'company_admin', company_id: 'co-suspended' },
      companies: { is_active: false, require_mfa: true },
    })
    const ctx = await identityService.resolveAdminContext(db, 'u-hr-suspended')
    expect(ctx.role).toBe('company_admin')
    expect(ctx.companyActive).toBe(false)
    expect(ctx.mfaRequired).toBe(true)

    const res = {
      statusCode: null,
      body: null,
      status(c) { this.statusCode = c; return this },
      json(b) { this.body = b; return this },
    }
    const next = jest.fn()
    requireTenantContext({ companyId: ctx.companyId, companyActive: ctx.companyActive }, res, next)
    expect(res.statusCode).toBe(403)
    expect(res.body.code).toBe('COMPANY_INACTIVE')
    expect(next).not.toHaveBeenCalled()
  })

  test('COMPANY_PUBLIC_FIELDS incluye require_mfa y listTenantUsers incluye campos de funnel/outcomes', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../src/modules/tenancy/tenancy.repository.js'),
      'utf8'
    )
    const publicFieldsBlock = src.slice(src.indexOf('COMPANY_PUBLIC_FIELDS'), src.indexOf('COMPANY_MYTENANT_FIELDS'))
    expect(publicFieldsBlock).toContain('require_mfa')
    expect(src).toContain('cv_optimizer_count')
    expect(src).toContain('cv_match_count')
    expect(src).toContain('hired_at')
    expect(src).toContain('hired_company')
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
