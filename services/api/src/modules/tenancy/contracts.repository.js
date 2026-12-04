const tenantQuery = require('../../lib/tenantQuery')

const terms = 'seat_count,license_days,activation_calendar_days,timezone'
const fields = 'company_id,kam_id,' + terms

async function result(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

function getContract(db, companyId) {
  return result(tenantQuery(db, companyId)('company_contracts').select(fields).maybeSingle())
}

function saveContract(db, companyId, input) {
  return result(tenantQuery(db, companyId).upsert('company_contracts', input, { onConflict: 'company_id' }).select(fields).single())
}

function managers(db) {
  return result(db.from('administrators').select('id,nombre').in('role', ['super_admin','support'])
    .eq('is_active', true).order('nombre').range(0, 999))
}

async function assignedContracts(db, actor, offset) {
  const admin = await result(db.from('administrators').select('role').eq('id', actor)
    .eq('is_active', true).maybeSingle())
  if (!admin || !['super_admin','support'].includes(admin.role)) return null
  return result(db.from('company_contracts').select('company_id,companies!inner(name,is_active),' + terms)
    .eq('kam_id', actor).eq('companies.is_active', true).order('company_id').range(offset, offset + 49))
}

async function hrSummary(db, companyId) {
  const contract = await getContract(db, companyId)
  if (!contract) return null
  const tq = tenantQuery(db, companyId)
  async function count(activated) {
    let q = tq('company_allowlist').select('id', { count: 'exact', head: true })
    q = activated ? q.not('activated_at','is',null) : q.is('activated_at', null).neq('status','revoked')
    const { count, error } = await q
    if (error) throw error
    return count
  }
  const [activated, pending] = await Promise.all([count(true), count(false)])
  return { seat_count: contract.seat_count, license_days: contract.license_days,
    activation_calendar_days: contract.activation_calendar_days, timezone: contract.timezone,
    activated, pending, available: Math.max(0, contract.seat_count - activated - pending) }
}
module.exports = { getContract, saveContract, managers, assignedContracts, hrSummary }
