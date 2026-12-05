const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const express = require('express')
const request = require('supertest')
const {
  STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  ALL_CAPABILITIES,
  STAFF_PERMISSIONS,
  hasStaffPermission,
} = require('../../src/modules/identity/staffPermissions')
const {
  sanitizeAuditMetadata,
  hashIdentifier,
  extractClientIp,
  recordAuditEvent,
} = require('../../src/modules/admin/audit.service')
const requireStaffPermission = require('../../src/middleware/requireStaffPermission')

beforeEach(() => {
  requireStaffPermission._clearDedupForTests()
})

describe('staffPermissions — matriz de 6 roles internos', () => {
  test('define los 6 roles activos y excluye super_admin de MANAGEABLE_STAFF_ROLES', () => {
    expect(STAFF_ROLES).toEqual([
      'super_admin',
      'kam',
      'customer_success',
      'support',
      'marketing',
      'finance',
    ])
    expect(MANAGEABLE_STAFF_ROLES).toEqual([
      'kam',
      'customer_success',
      'support',
      'marketing',
      'finance',
    ])
  })

  test('kam y customer_success pueden ver campañas asignadas pero no editar marketing global', () => {
    expect(hasStaffPermission('kam', 'marketing:view_assigned')).toBe(true)
    expect(hasStaffPermission('customer_success', 'marketing:view_assigned')).toBe(true)
    expect(hasStaffPermission('kam', 'marketing:manage')).toBe(false)
    expect(hasStaffPermission('customer_success', 'marketing:manage')).toBe(false)
    expect(hasStaffPermission('marketing', 'marketing:manage')).toBe(true)
  })

  test('finance accede a revenue y ai_cost pero no a team ni audit', () => {
    expect(hasStaffPermission('finance', 'revenue:view')).toBe(true)
    expect(hasStaffPermission('finance', 'ai_cost:view')).toBe(true)
    expect(hasStaffPermission('finance', 'team:manage')).toBe(false)
    expect(hasStaffPermission('finance', 'audit:view')).toBe(false)
  })

  test('super_admin posee todas las capacidades y separa knowledge_view vs knowledge_manage', () => {
    expect(hasStaffPermission('super_admin', 'audit:view')).toBe(true)
    expect(hasStaffPermission('super_admin', 'franchises:manage')).toBe(true)
    expect(hasStaffPermission('super_admin', 'platform:config_manage')).toBe(true)
    expect(hasStaffPermission('super_admin', 'platform:knowledge_view')).toBe(true)
    expect(hasStaffPermission('super_admin', 'platform:knowledge_manage')).toBe(true)

    expect(hasStaffPermission('customer_success', 'platform:knowledge_view')).toBe(true)
    expect(hasStaffPermission('customer_success', 'platform:knowledge_manage')).toBe(false)
    expect(hasStaffPermission('support', 'platform:knowledge_view')).toBe(true)
    expect(hasStaffPermission('support', 'platform:knowledge_manage')).toBe(false)
  })

  test('mantiene paridad exacta 1:1 con apps/web/src/features/staff/permissions.js', () => {
    const webPath = path.resolve(__dirname, '../../../../apps/web/src/features/staff/permissions.js')
    const esmSource = fs.readFileSync(webPath, 'utf8')
    const cjsSource =
      esmSource
        .replace(/export\s+const\s+/g, 'const ')
        .replace(/export\s+function\s+/g, 'function ') +
      '\nmodule.exports = { STAFF_ROLES, MANAGEABLE_STAFF_ROLES, ALL_CAPABILITIES, STAFF_PERMISSIONS };\n'
    const sandbox = { module: { exports: {} } }
    vm.runInNewContext(cjsSource, sandbox)
    const webPerms = sandbox.module.exports

    expect(webPerms.STAFF_ROLES).toEqual(STAFF_ROLES)
    expect(webPerms.MANAGEABLE_STAFF_ROLES).toEqual(MANAGEABLE_STAFF_ROLES)
    expect(webPerms.ALL_CAPABILITIES).toEqual(ALL_CAPABILITIES)
    expect(webPerms.STAFF_PERMISSIONS).toEqual(STAFF_PERMISSIONS)
  })
})

describe('audit.service — sanitización PII, HMAC-SHA256 con pepper e IP anti-spoofing', () => {
  test('hashea correos electrónicos con HMAC-SHA256 (96 bits) y redacta secretos recursivamente', () => {
    const clean = sanitizeAuditMetadata({
      targetEmail: 'Candidato.Real@Empresa.com',
      api_token: 'sk-secret-123',
      nested: { note: 'Contacto ana@cliente.mx actualizado', count: 3 },
    })
    expect(clean.targetEmail).toMatch(/^hmac:[0-9a-f]{24}$/)
    expect(clean.api_token).toBe('[REDACTED]')
    expect(clean.nested.note).not.toContain('ana@cliente.mx')
    expect(clean.nested.note).toContain('hmac:')
    expect(clean.nested.count).toBe(3)
  })

  test('hashIdentifier devuelve null sin AUDIT_HASH_PEPPER en producción (sin constante pública) e ignora headers IP falsificables', () => {
    expect(hashIdentifier('')).toBeNull()
    expect(hashIdentifier('192.168.1.50')).toMatch(/^hmac:[0-9a-f]{24}$/)

    const prevNodeEnv = process.env.NODE_ENV
    const prevPepper = process.env.AUDIT_HASH_PEPPER
    try {
      process.env.NODE_ENV = 'production'
      delete process.env.AUDIT_HASH_PEPPER
      expect(hashIdentifier('192.168.1.50')).toBeNull()
      const redacted = sanitizeAuditMetadata({ email: 'ana@empresa.com' })
      expect(redacted.email).toBe('[EMAIL_REDACTED]')
    } finally {
      process.env.NODE_ENV = prevNodeEnv
      if (prevPepper !== undefined) process.env.AUDIT_HASH_PEPPER = prevPepper
    }

    expect(
      extractClientIp({
        ip: '10.0.0.5',
        headers: { 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' },
      })
    ).toBe('10.0.0.5')
    expect(extractClientIp({ headers: { 'x-forwarded-for': '5.6.7.8' } })).toBeNull()
  })

  test('recordAuditEvent inserta fila sanitizada en platform_audit_logs', async () => {
    const insert = jest.fn().mockResolvedValue({ error: null })
    const fakeDb = { from: jest.fn(() => ({ insert })) }
    await recordAuditEvent(
      {
        actorId: 'u-1',
        actorRole: 'super_admin',
        category: 'team',
        action: 'team.invited',
        metadata: { email: 'nuevo@elvia.lat', role: 'customer_success' },
      },
      { db: fakeDb }
    )
    expect(fakeDb.from).toHaveBeenCalledWith('platform_audit_logs')
    const arg = insert.mock.calls[0][0]
    expect(arg.metadata.email).toMatch(/^hmac:/)
    expect(arg.metadata.role).toBe('customer_success')
  })
})

describe('requireStaffPermission — gating HTTP y auditoría 403', () => {
  test('permite paso con Cache-Control: no-store si el rol tiene el permiso', async () => {
    const app = express()
    const fakeDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { role: 'support', is_active: true }, error: null }),
            }),
          }),
        }),
      }),
    }
    app.use((req, _res, next) => {
      req.user = { id: 'u-sup' }
      req.supabase = fakeDb
      next()
    })
    app.get('/health', requireStaffPermission('platform:health_view'), (req, res) => {
      res.json({ role: req.staffRole })
    })

    const res = await request(app).get('/health').expect(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.body.role).toBe('support')
  })

  test('bloquea con 403 y graba security.permission_denied cuando el rol carece de capacidad', async () => {
    const auditInsert = jest.fn().mockResolvedValue({ error: null })
    const fakeAdminDb = { from: jest.fn(() => ({ insert: auditInsert })) }
    const fakeUserDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { role: 'marketing', is_active: true }, error: null }),
            }),
          }),
        }),
      }),
    }

    const app = express()
    app.use((req, _res, next) => {
      req.user = { id: 'u-mkt' }
      req.supabase = fakeUserDb
      next()
    })
    app.get('/audit', requireStaffPermission('audit:view', { auditDb: fakeAdminDb }), (_req, res) => {
      res.json({ ok: true })
    })

    await request(app).get('/audit').expect(403)
    expect(fakeAdminDb.from).toHaveBeenCalledWith('platform_audit_logs')
    expect(auditInsert.mock.calls[0][0].action).toBe('security.permission_denied')
    expect(auditInsert.mock.calls[0][0].severity).toBe('warning')
  })

  test('deduplica escrituras repetidas de 403 en ventana de 60s por usuario/ruta/permiso sin dejar de devolver 403', async () => {
    const auditInsert = jest.fn().mockResolvedValue({ error: null })
    const fakeAdminDb = { from: jest.fn(() => ({ insert: auditInsert })) }
    const fakeUserDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: { role: 'marketing', is_active: true }, error: null }),
            }),
          }),
        }),
      }),
    }

    const app = express()
    app.use((req, _res, next) => {
      req.user = { id: 'u-mkt-flood' }
      req.supabase = fakeUserDb
      next()
    })
    app.get('/audit-flood', requireStaffPermission('audit:view', { auditDb: fakeAdminDb }), (_req, res) => {
      res.json({ ok: true })
    })

    await request(app).get('/audit-flood').expect(403)
    await request(app).get('/audit-flood').expect(403)
    await request(app).get('/audit-flood').expect(403)

    expect(auditInsert).toHaveBeenCalledTimes(1)

    requireStaffPermission._clearDedupForTests()
    await request(app).get('/audit-flood').expect(403)
    expect(auditInsert).toHaveBeenCalledTimes(2)
  })
})

describe('auditAdmin — auditoría HTTP de respaldo en platform_audit_logs', () => {
  test('registra mutación HTTP en platform_audit_logs vía recordAuditEvent si req._auditRecorded no está marcado y omite cuando ya fue auditado', async () => {
    const insert = jest.fn().mockResolvedValue({ error: null })
    const fakeAdminDb = { from: jest.fn(() => ({ insert })) }
    let isolatedAuditAdmin
    let recordAuditSpy

    jest.isolateModules(() => {
      jest.doMock('../../src/lib/supabase', () => ({ supabaseAdmin: fakeAdminDb }))
      const auditService = require('../../src/modules/admin/audit.service')
      recordAuditSpy = jest.spyOn(auditService, 'recordAuditEvent')
      isolatedAuditAdmin = require('../../src/middleware/auditAdmin')
    })

    const app = express()
    app.use((req, _res, next) => {
      req.user = { id: 'u-staff-1' }
      req.staffRole = 'super_admin'
      next()
    })
    app.use(isolatedAuditAdmin)
    app.post('/team/invite', (_req, res) => res.status(201).json({ ok: true }))
    app.post('/team/semantic', (req, res) => {
      req._auditRecorded = true
      res.status(201).json({ ok: true })
    })

    await request(app).post('/team/invite').expect(201)
    await new Promise((resolve) => setImmediate(resolve))
    expect(recordAuditSpy).toHaveBeenCalledTimes(1)
    expect(fakeAdminDb.from).toHaveBeenCalledWith('platform_audit_logs')
    expect(insert).toHaveBeenCalledTimes(1)
    expect(insert.mock.calls[0][0]).toMatchObject({
      actor_id: 'u-staff-1',
      actor_role: 'super_admin',
      category: 'team',
      action: 'http.post',
      severity: 'info',
      http_method: 'POST',
      status_code: 201,
    })

    await request(app).post('/team/semantic').expect(201)
    await new Promise((resolve) => setImmediate(resolve))
    expect(recordAuditSpy).toHaveBeenCalledTimes(1)
    expect(insert).toHaveBeenCalledTimes(1)
  })
})
