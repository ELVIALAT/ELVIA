const { assignedContracts, hrSummary, hrLicenses, hrLicensesPaginated, hrProgramAdmins } = require('../../src/modules/tenancy/contracts.repository')

function database(replies) {
  const queries = []
  const db = { from(table) {
    const calls = []
    queries.push({ table, calls })
    const query = { then(resolve, reject) { return Promise.resolve(replies.shift()).then(resolve, reject) } }
    for (const key of ['select','in','eq','not','neq','is','maybeSingle','range','order']) {
      query[key] = (...args) => { calls.push([key, ...args]); return query }
    }
    return query
  } }
  return { db, queries }
}

test('HR obtiene solo indicadores y cada lectura lleva el tenant autenticado', async () => {
  const { db, queries } = database([{ data: {
    seat_count: 10, license_days: 90, activation_calendar_days: 10, timezone: 'UTC',
    activated: 4, pending: 2, expired: 0, available: 4, reserved: 0, revoked: 0, reassigned: 0,
  } }])
  expect(await hrSummary(db, 'empresa-a')).toEqual({
    seat_count: 10, license_days: 90, activation_calendar_days: 10, timezone: 'UTC',
    activated: 4, pending: 2, expired: 0, available: 4, reserved: 0, revoked: 0, reassigned: 0,
  })
  for (const { calls } of queries) expect(calls).toContainEqual(['eq', 'company_id', 'empresa-a'])
})

test('la cartera KAM se restringe al responsable activo de la sesión', async () => {
  const { db, queries } = database([{ data: { role: 'support' } }, { data: [] }])
  expect(await assignedContracts(db, 'ejecutivo-a', 50)).toEqual([])
  expect(queries[0].calls).toContainEqual(['eq', 'is_active', true])
  expect(queries[1].calls).toContainEqual(['eq', 'kam_id', 'ejecutivo-a'])
  expect(queries[1].calls).toContainEqual(['range', 50, 99])
})

test.each([null, { role: 'billing' }, { role: 'auditor' }])('rechaza cuentas sin facultades KAM', async data => {
  const { db, queries } = database([{ data }])
  expect(await assignedContracts(db, 'persona', 0)).toBeNull()
  expect(queries).toHaveLength(1)
})

test('detalle de licencias filtra el tenant e incluye nombre, correo y área sin exponer id interno', async () => {
  const { db, queries } = database([{ data: [{
    id: 'license-id', email: 'ana@example.org', nombre: 'Ana', apellido: 'Paz', area: 'Finanzas',
    status: 'activated', activated_user_id: null, activated_at: '2026-01-01', license_expires_at: '2026-04-01',
    invitation_sent_at: null, activation_deadline: null, delivery_status: null,
  }] }])
  const result = await hrLicenses(db, 'empresa-a', 50)
  expect(queries[0].calls).toContainEqual(['eq', 'company_id', 'empresa-a'])
  expect(queries[0].calls).toContainEqual(['range', 50, 99])
  expect(result[0]).toEqual({
    code: expect.stringMatching(/^[A-F0-9]{12}$/),
    email: 'ana@example.org', nombre: 'Ana', apellido: 'Paz', area: 'Finanzas',
    status: 'activated', invitation_sent_at: null,
    activation_deadline: null, delivery_status: null,
    modules: null, reassignable: false,
    activated_at: '2026-01-01', license_expires_at: '2026-04-01',
  })
  expect(JSON.stringify(result)).not.toMatch(/license-id/i)
})

test('hrProgramAdmins filtra por company_id y role company_admin', async () => {
  const { db, queries } = database([{ data: [{
    id: 'adm-1', nombre1: 'Alejandro', apellido1: 'Paz', email_principal: 'director@apaz.com', suspended: false,
  }] }])
  const admins = await hrProgramAdmins(db, 'empresa-a')
  expect(queries[0].calls).toContainEqual(['eq', 'company_id', 'empresa-a'])
  expect(queries[0].calls).toContainEqual(['eq', 'role', 'company_admin'])
  expect(admins).toEqual([{
    id: 'adm-1', nombre: 'Alejandro', apellido: 'Paz', email: 'director@apaz.com', suspended: false,
  }])
})

test('hrLicensesPaginated filtra por estado, área, búsqueda, calcula counts y pagina en el tenant', async () => {
  const past = new Date(Date.now() - 86400000 * 5).toISOString()
  const future = new Date(Date.now() + 86400000 * 5).toISOString()
  const { db, queries } = database([
    {
      data: [
        { id: 'l-1', email: 'ana@x.com', nombre: 'Ana', apellido: 'Paz', area: 'Finanzas', status: 'activated', activated_user_id: 'u-1', activated_at: '2026-11-01T00:00:00Z', license_expires_at: future, invitation_sent_at: null, activation_deadline: null, delivery_status: null },
        { id: 'l-2', email: 'luis@x.com', nombre: 'Luis', apellido: 'Ríos', area: 'Ventas', status: 'pending', activated_user_id: null, activated_at: null, license_expires_at: null, invitation_sent_at: past, activation_deadline: past, delivery_status: 'sent' },
        { id: 'l-3', email: 'eva@x.com', nombre: 'Eva', apellido: 'Sol', area: 'Finanzas', status: 'pending', activated_user_id: null, activated_at: null, license_expires_at: null, invitation_sent_at: past, activation_deadline: future, delivery_status: 'sent' },
        { id: 'l-4', email: 'old@x.com', nombre: 'Old', apellido: 'Uno', area: 'Ventas', status: 'revoked', activated_user_id: null, activated_at: null, license_expires_at: null, invitation_sent_at: past, activation_deadline: past, delivery_status: 'sent' },
      ],
    },
    { data: [{ user_id: 'u-1', autoconocimiento: 100, cv: 50, linkedin: 0 }] },
  ])
  const res = await hrLicensesPaginated(db, 'empresa-a', { page: 1, limit: 10, status: 'all' })
  expect(queries[0].calls).toContainEqual(['eq', 'company_id', 'empresa-a'])
  expect(res.counts).toEqual({ all: 4, active: 1, pending: 1, reassignable: 1, completed: 0, revoked: 1 })
  expect(res.areas).toEqual(['Finanzas', 'Ventas'])
  expect(res.total).toBe(4)
  expect(res.items[0].id).toBe('l-2')
  expect(res.items[0].reassignable).toBe(true)
  expect(res.items[1].modules).toEqual({ autoconocimiento: 100, cv: 50, linkedin: 0 })

  const { db: db2 } = database([
    {
      data: [
        { id: 'l-2', email: 'luis@x.com', nombre: 'Luis', apellido: 'Ríos', area: 'Ventas', status: 'pending', activated_user_id: null, activated_at: null, license_expires_at: null, invitation_sent_at: past, activation_deadline: past, delivery_status: 'sent' },
        { id: 'l-3', email: 'eva@x.com', nombre: 'Eva', apellido: 'Sol', area: 'Finanzas', status: 'pending', activated_user_id: null, activated_at: null, license_expires_at: null, invitation_sent_at: past, activation_deadline: future, delivery_status: 'sent' },
      ],
    },
  ])
  const filtered = await hrLicensesPaginated(db2, 'empresa-a', { page: 1, limit: 10, status: 'reassignable', q: 'luis' })
  expect(filtered.total).toBe(1)
  expect(filtered.items[0].email).toBe('luis@x.com')
})
