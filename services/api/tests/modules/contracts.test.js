const { assignedContracts, hrSummary } = require('../../src/modules/tenancy/contracts.repository')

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
  const { db, queries } = database([{ data: { kam_id: 'internal', seat_count: 10, license_days: 90,
    activation_calendar_days: 10, timezone: 'UTC' } }, { count: 4 }, { count: 2 }])
  expect(await hrSummary(db, 'empresa-a')).toEqual({ seat_count: 10, license_days: 90,
    activation_calendar_days: 10, timezone: 'UTC', activated: 4, pending: 2, available: 4 })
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
