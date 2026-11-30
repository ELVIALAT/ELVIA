const express = require('express')
const request = require('supertest')

describe('Cron purge-expired-cvs: retención >180 días en Storage bucket cvs + dryRun', () => {
  const prevSecret = process.env.CRON_SECRET
  const DAY_MS = 24 * 60 * 60 * 1000
  const NOW = Date.parse('2026-11-30T03:00:00.000Z')

  beforeEach(() => {
    process.env.CRON_SECRET = 'test-cron-secret-storage-180d'
  })

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = prevSecret
  })

  function buildProfilesFromMock(activePaths = [], { error = null, cvResultsCount = 0 } = {}) {
    return jest.fn((table) => {
      if (table === 'profiles') {
        return {
          select: jest.fn(() => ({
            not: jest.fn(() => ({
              range: jest.fn(async (from, to) => {
                if (error) return { data: null, error: { message: error } }
                const rows = activePaths.slice(from, to + 1).map((cv_path) => ({ cv_path }))
                return { data: rows, error: null }
              }),
            })),
          })),
        }
      }
      return {
        select: jest.fn(() => ({
          not: jest.fn(() => ({
            lt: jest.fn(async () => ({ count: cvResultsCount, error: null })),
          })),
        })),
      }
    })
  }

  function buildStorageMock(tree, { removeError = null, listErrorPrefix = null } = {}) {
    const removedBatches = []
    const bucket = {
      list: jest.fn(async (prefix, { limit = 100, offset = 0 } = {}) => {
        if (listErrorPrefix !== null && prefix === listErrorPrefix) {
          return { data: null, error: { message: 'storage_list_failed' } }
        }
        const entries = tree[prefix] || []
        return { data: entries.slice(offset, offset + limit), error: null }
      }),
      remove: jest.fn(async (paths) => {
        removedBatches.push(paths)
        if (removeError) return { data: null, error: { message: removeError } }
        return { data: paths.map((name) => ({ name })), error: null }
      }),
    }
    return {
      storage: { from: jest.fn(() => bucket) },
      bucket,
      removedBatches,
    }
  }

  test('purgeExpiredStorageCVs elimina solo archivos huérfanos >180 días y protege CVs referenciados en profiles.cv_path', async () => {
    jest.resetModules()
    const { purgeExpiredStorageCVs } = require('../src/controllers/cronController')

    const { storage, bucket, removedBatches } = buildStorageMock({
      '': [
        { name: 'user-orphan', id: null, metadata: null },
        { name: 'user-active-master', id: null, metadata: null },
        { name: 'user-recent-upsert', id: null, metadata: null },
        {
          name: 'root-expired.pdf',
          id: 'obj-root',
          created_at: new Date(NOW - 220 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 220 * DAY_MS).toISOString(),
        },
      ],
      'user-orphan': [
        { name: '.emptyFolderPlaceholder', id: 'ph-1', created_at: new Date(NOW - 300 * DAY_MS).toISOString() },
        {
          name: 'cv_original.txt',
          id: 'obj-1',
          created_at: new Date(NOW - 250 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 181 * DAY_MS).toISOString(),
        },
      ],
      'user-active-master': [
        {
          // Archivo >180 días pero referenciado en profiles.cv_path: NO debe eliminarse
          name: 'cv_original.txt',
          id: 'obj-master',
          created_at: new Date(NOW - 260 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 260 * DAY_MS).toISOString(),
        },
      ],
      'user-recent-upsert': [
        {
          // Creado hace 200 días pero actualizado vía upsert hace 10 días: NO debe purgarse
          name: 'cv_original.txt',
          id: 'obj-2',
          created_at: new Date(NOW - 200 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 10 * DAY_MS).toISOString(),
        },
        {
          name: 'cv_reciente.pdf',
          id: 'obj-3',
          created_at: new Date(NOW - 179 * DAY_MS).toISOString(),
        },
      ],
    })

    const from = buildProfilesFromMock(['user-active-master/cv_original.txt'])
    const result = await purgeExpiredStorageCVs({ storage, from }, { dryRun: false, now: NOW })

    expect(result).toEqual({
      bucket: 'cvs',
      retention_days: 180,
      scanned: 5,
      expired: 2,
      deleted: 2,
      protected_active_refs: 1,
      skipped_prefixes: 0,
      truncated: false,
      errors: 0,
    })
    expect(storage.from).toHaveBeenCalledWith('cvs')
    expect(bucket.remove).toHaveBeenCalledTimes(1)
    expect(removedBatches[0]).toEqual(['root-expired.pdf', 'user-orphan/cv_original.txt'])
  })

  test('falla cerrado si falla la lectura de profiles.cv_path (0 borrados, errors: 1)', async () => {
    jest.resetModules()
    const { purgeExpiredStorageCVs } = require('../src/controllers/cronController')

    const { storage, bucket } = buildStorageMock({
      '': [{ name: 'old.pdf', id: 'id-1', created_at: new Date(NOW - 300 * DAY_MS).toISOString() }],
    })
    const from = buildProfilesFromMock([], { error: 'db_timeout' })

    const result = await purgeExpiredStorageCVs({ storage, from }, { dryRun: false, now: NOW })

    expect(result.errors).toBe(1)
    expect(result.deleted).toBe(0)
    expect(result.truncated).toBe(true)
    expect(bucket.list).not.toHaveBeenCalled()
    expect(bucket.remove).not.toHaveBeenCalled()
  })

  test('reporta truncated=true y skipped_prefixes>0 cuando se excede maxDepth o maxPrefixes', async () => {
    jest.resetModules()
    const { purgeExpiredStorageCVs } = require('../src/controllers/cronController')

    const { storage } = buildStorageMock({
      '': [{ name: 'lvl1', id: null }],
      lvl1: [{ name: 'lvl2', id: null }],
      'lvl1/lvl2': [{ name: 'lvl3', id: null }],
      'lvl1/lvl2/lvl3': [{ name: 'lvl4', id: null }],
    })

    const depthResult = await purgeExpiredStorageCVs({ storage }, { dryRun: true, now: NOW, maxDepth: 2 })
    expect(depthResult.truncated).toBe(true)
    expect(depthResult.skipped_prefixes).toBe(1)

    const budgetResult = await purgeExpiredStorageCVs({ storage }, { dryRun: true, now: NOW, maxPrefixes: 1 })
    expect(budgetResult.truncated).toBe(true)
    expect(budgetResult.skipped_prefixes).toBe(1)
  })

  test('purgeExpiredStorageCVs en modo dryRun contabiliza vencidos pero NO llama remove()', async () => {
    jest.resetModules()
    const { purgeExpiredStorageCVs } = require('../src/controllers/cronController')

    const { storage, bucket } = buildStorageMock({
      '': [{ name: 'u1', id: null }],
      u1: [
        {
          name: 'cv_original.txt',
          id: 'obj-old',
          updated_at: new Date(NOW - 190 * DAY_MS).toISOString(),
        },
      ],
    })

    const result = await purgeExpiredStorageCVs({ storage }, { dryRun: true, now: NOW })

    expect(result).toEqual({
      bucket: 'cvs',
      retention_days: 180,
      scanned: 1,
      expired: 1,
      deleted: 0,
      protected_active_refs: 0,
      skipped_prefixes: 0,
      truncated: false,
      errors: 0,
    })
    expect(bucket.remove).not.toHaveBeenCalled()
  })

  test('pagina list() (>100 objetos) y elimina en lotes de 100', async () => {
    jest.resetModules()
    const { purgeExpiredStorageCVs } = require('../src/controllers/cronController')

    const manyExpired = Array.from({ length: 125 }, (_, i) => ({
      name: `cv_${i}.txt`,
      id: `id-${i}`,
      updated_at: new Date(NOW - 200 * DAY_MS).toISOString(),
    }))

    const { storage, bucket, removedBatches } = buildStorageMock({
      '': [{ name: 'bulk-user', id: null }],
      'bulk-user': manyExpired,
    })

    const result = await purgeExpiredStorageCVs({ storage }, { dryRun: false, now: NOW })

    expect(result.scanned).toBe(125)
    expect(result.expired).toBe(125)
    expect(result.deleted).toBe(125)
    expect(result.errors).toBe(0)
    expect(bucket.remove).toHaveBeenCalledTimes(2)
    expect(removedBatches[0]).toHaveLength(100)
    expect(removedBatches[1]).toHaveLength(25)
  })

  test('endpoint rechaza dryRun inválido (?dryRun=1, ?dryRun=TRUE, { dryRun: "yes" }) con 400 sin borrar nada', async () => {
    jest.resetModules()
    const rpcMock = jest.fn()
    const { storage, bucket } = buildStorageMock({})

    jest.doMock('../src/lib/supabase', () => ({
      supabaseAdmin: { rpc: rpcMock, storage },
    }))
    jest.doMock('../src/services/resendService', () => ({
      sendOnboarding1Email: jest.fn(),
      sendOnboarding3Email: jest.fn(),
      sendRecap7Email: jest.fn(),
    }))

    const cronRouter = require('../src/modules/admin/admin.cron')
    const app = express()
    app.use(express.json())
    app.use('/api/admin', cronRouter)

    const r1 = await request(app)
      .post('/api/admin/cron/purge-expired-cvs?dryRun=1')
      .set('Authorization', 'Bearer test-cron-secret-storage-180d')
    expect(r1.status).toBe(400)

    const r2 = await request(app)
      .post('/api/admin/cron/purge-expired-cvs?dryRun=TRUE')
      .set('Authorization', 'Bearer test-cron-secret-storage-180d')
    expect(r2.status).toBe(400)

    const r3 = await request(app)
      .post('/api/admin/cron/purge-expired-cvs')
      .set('Authorization', 'Bearer test-cron-secret-storage-180d')
      .send({ dryRun: 'yes' })
    expect(r3.status).toBe(400)

    expect(rpcMock).not.toHaveBeenCalled()
    expect(bucket.remove).not.toHaveBeenCalled()
  })

  test('endpoint POST /api/admin/cron/purge-expired-cvs?dryRun=true no ejecuta RPC destructiva ni remove()', async () => {
    jest.resetModules()
    const rpcMock = jest.fn()
    const { storage, bucket } = buildStorageMock({
      '': [
        {
          name: 'legacy.pdf',
          id: 'obj-legacy',
          created_at: new Date(Date.now() - 250 * DAY_MS).toISOString(),
        },
      ],
    })
    const fromMock = buildProfilesFromMock([], { cvResultsCount: 7 })

    jest.doMock('../src/lib/supabase', () => ({
      supabaseAdmin: { rpc: rpcMock, from: fromMock, storage },
    }))
    jest.doMock('../src/services/resendService', () => ({
      sendOnboarding1Email: jest.fn(),
      sendOnboarding3Email: jest.fn(),
      sendRecap7Email: jest.fn(),
    }))

    const cronRouter = require('../src/modules/admin/admin.cron')
    const app = express()
    app.use(express.json())
    app.use('/api/admin', cronRouter)

    const res = await request(app)
      .post('/api/admin/cron/purge-expired-cvs?dryRun=true')
      .set('Authorization', 'Bearer test-cron-secret-storage-180d')

    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.dry_run).toBe(true)
    expect(res.body.purged_count).toBe(7)
    expect(res.body.storage).toEqual(
      expect.objectContaining({ bucket: 'cvs', scanned: 1, expired: 1, deleted: 0, errors: 0 })
    )
    expect(rpcMock).not.toHaveBeenCalled()
    expect(bucket.remove).not.toHaveBeenCalled()
  })

  test('endpoint devuelve 500, ok:false y partial:true si ocurre error en Storage tras purga BD (sin PII)', async () => {
    jest.resetModules()
    const rpcMock = jest.fn().mockResolvedValue({ data: [{ purged_count: 2 }], error: null })
    const { storage } = buildStorageMock(
      {
        '': [
          {
            name: 'user-secret/cv_original.txt',
            id: 'obj-1',
            created_at: new Date(Date.now() - 250 * DAY_MS).toISOString(),
          },
        ],
      },
      { removeError: 'storage_remove_denied' }
    )

    jest.doMock('../src/lib/supabase', () => ({
      supabaseAdmin: { rpc: rpcMock, storage },
    }))
    jest.doMock('../src/services/resendService', () => ({
      sendOnboarding1Email: jest.fn(),
      sendOnboarding3Email: jest.fn(),
      sendRecap7Email: jest.fn(),
    }))

    const cronRouter = require('../src/modules/admin/admin.cron')
    const app = express()
    app.use(express.json())
    app.use('/api/admin', cronRouter)

    const res = await request(app)
      .post('/api/admin/cron/purge-expired-cvs')
      .set('Authorization', 'Bearer test-cron-secret-storage-180d')

    expect(res.status).toBe(500)
    expect(res.body.ok).toBe(false)
    expect(res.body.partial).toBe(true)
    expect(res.body.purged_count).toBe(2)
    expect(res.body.storage.errors).toBe(1)
    expect(JSON.stringify(res.body)).not.toContain('user-secret')
    expect(JSON.stringify(res.body)).not.toContain('cv_original.txt')
  })
})
