jest.mock('../../src/modules/tenancy/contracts.repository', () => ({ getContract: jest.fn() }))
jest.mock('../../src/modules/tenancy/tenancy.repository')

const { getContract } = require('../../src/modules/tenancy/contracts.repository')
const repo = require('../../src/modules/tenancy/tenancy.repository')
const { confirmActivation } = require('../../src/modules/tenancy/tenancy.registration.service')
const actor = { userId: 'participant', userEmail: 'participant@example.org' }
const db = {}

beforeEach(() => {
  jest.resetAllMocks()
  repo.getOwnProfile.mockResolvedValue({ company_id: 'tenant', role: 'user' })
})

test('una invitación antigua no da acceso al contrato gestionado', async () => {
  getContract.mockResolvedValue({ seat_count: 10 })
  await expect(confirmActivation(db, actor)).rejects.toMatchObject({ code: 'KAM_MANAGED' })
  expect(repo.claimPendingActivation).not.toHaveBeenCalled()
})

test('la cuenta administradora HR completa el acceso sin consumir licencia', async () => {
  repo.getOwnProfile.mockResolvedValue({ company_id: 'tenant', role: 'company_admin' })
  await expect(confirmActivation(db, actor)).resolves.toEqual({ ok: true, skipped: true })
  expect(repo.getAllowlistByEmail).not.toHaveBeenCalled()
})

test('un reintento de alta anterior conserva el vencimiento original', async () => {
  const saved = { id: 'license', status: 'activated', activated_user_id: actor.userId,
    activated_at: '2026-01-01T00:00:00.000Z', license_expires_at: '2026-04-01T00:00:00.000Z' }
  repo.getAllowlistByEmail.mockResolvedValue(saved)
  await expect(confirmActivation(db, actor)).resolves.toEqual({ ok: true })
  expect(repo.claimPendingActivation).not.toHaveBeenCalled()
  expect(repo.updateOwnProfile).toHaveBeenCalledWith(db, 'tenant', actor.userId,
    expect.objectContaining({ plan_expires_at: saved.license_expires_at }))
})
