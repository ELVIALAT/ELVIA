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

  test('purgeExpiredStorageCVs elimina solo archivos con updated_at > 180 días (respeta upsert reciente)', async () => {
    jest.resetModules()
    const { purgeExpiredStorageCVs } = require('../src/controllers/cronController')

    const { storage, bucket, removedBatches } = buildStorageMock({
      '': [
        { name: 'user-old', id: null, metadata: null },
        { name: 'user-active', id: null, metadata: null },
        {
          name: 'root-expired.pdf',
          id: 'obj-root',
          created_at: new Date(NOW - 220 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 220 * DAY_MS).toISOString(),
        },
      ],
      'user-old': [
        { name: '.emptyFolderPlaceholder', id: 'ph-1', created_at: new Date(NOW - 300 * DAY_MS).toISOString() },
        {
          name: 'cv_original.txt',
          id: 'obj-1',
          created_at: new Date(NOW - 250 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 181 * DAY_MS).toISOString(),
        },
      ],
      'user-active': [
        {
          // Creado hace 200 días pero actualizado vía upsert hace 10 días: NO debe purgarse
          name: 'cv_original.txt',
          id: 'obj-2',
          created_at: new Date(NOW - 200 * DAY_MS).toISOString(),
          updated_at: new Date(NOW - 10 * DAY_MS).toISOString(),
        },
        {
          // Exactamente dentro de 180 días: NO debe purgarse
          name: 'cv_reciente.pdf',
          id: 'obj-3',
          created_at: new Date(NOW - 179 * DAY_MS).toISOString(),
        },
      ],
    })

    const result = await purgeExpiredStorageCVs({ storage }, { dryRun: false, now: NOW })

    expect(result).toEqual({
      bucket: 'cvs',
      retention_days: 180,
      scanned: 4,
      expired: 2,
      deleted: 2,
      errors: 0,
    })
    expect(storage.from).toHaveBeenCalledWith('cvs')
    expect(bucket.remove).toHaveBeenCalledTimes(1)
    expect(removedBatches[0]).toEqual(['root-expired.pdf', 'user-old/cv_original.txt'])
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
    const fromMock = jest.fn(() => ({
      select: jest.fn(() => ({
        not: jest.fn(() => ({
          lt: jest.fn(async () => ({ count: 7, error: null })),
        })),
      })),
    }))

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

  test('endpoint devuelve 500 y ok:false si ocurre un error al eliminar en Storage (sin exponer PII)', async () => {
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
    expect(res.body.purged_count).toBe(2)
    expect(res.body.storage.errors).toBe(1)
    expect(JSON.stringify(res.body)).not.toContain('user-secret')
    expect(JSON.stringify(res.body)).not.toContain('cv_original.txt')
  })
})
