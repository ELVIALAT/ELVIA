const express = require('express')
const request = require('supertest')
const {
  STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  hasStaffPermission,
} = require('../../src/modules/identity/staffPermissions')
const {
  sanitizeAuditMetadata,
  hashIdentifier,
  recordAuditEvent,
} = require('../../src/modules/admin/audit.service')
const requireStaffPermission = require('../../src/middleware/requireStaffPermission')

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

  test('super_admin posee todas las capacidades', () => {
    expect(hasStaffPermission('super_admin', 'audit:view')).toBe(true)
    expect(hasStaffPermission('super_admin', 'franchises:manage')).toBe(true)
    expect(hasStaffPermission('super_admin', 'platform:config_manage')).toBe(true)
  })
})

describe('audit.service — sanitización PII y grabación append-only', () => {
  test('hashea correos electrónicos con SHA-256 y redacta secretos recursivamente', () => {
    const clean = sanitizeAuditMetadata({
      targetEmail: 'Candidato.Real@Empresa.com',
      api_token: 'sk-secret-123',
      nested: { note: 'Contacto ana@cliente.mx actualizado', count: 3 },
    })
    expect(clean.targetEmail).toMatch(/^sha256:[0-9a-f]{16}$/)
    expect(clean.api_token).toBe('[REDACTED]')
    expect(clean.nested.note).not.toContain('ana@cliente.mx')
    expect(clean.nested.note).toContain('sha256:')
    expect(clean.nested.count).toBe(3)
  })

  test('hashIdentifier devuelve null para entradas vacías y prefijo sha256 para IP', () => {
    expect(hashIdentifier('')).toBeNull()
    expect(hashIdentifier('192.168.1.50')).toMatch(/^sha256:[0-9a-f]{16}$/)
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
    expect(arg.metadata.email).toMatch(/^sha256:/)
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
