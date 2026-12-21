const tenantQuery = require('../../lib/tenantQuery')
const crypto = require('node:crypto')

const terms = 'seat_count,license_days,activation_calendar_days,timezone'
const adminContractFields = 'company_id,kam_id,' + terms + ',contract_starts_on,contract_ends_on,bonus_seats'
const indicators = 'activated,pending,expired,available,reserved,revoked,reassigned'
const kamRoles = ['kam', 'customer_success', 'support', 'super_admin']

async function result(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

function getContract(db, companyId) {
  return result(tenantQuery(db, companyId)('company_contracts').select(adminContractFields).maybeSingle())
}

function saveContract(db, companyId, input) {
  const payload = {
    kam_id: input.kam_id,
    seat_count: input.seat_count,
    license_days: input.license_days,
    activation_calendar_days: input.activation_calendar_days,
    timezone: input.timezone,
    contract_starts_on: input.contract_starts_on || null,
    contract_ends_on: input.contract_ends_on || null,
  }
  return result(tenantQuery(db, companyId).upsert('company_contracts', payload, { onConflict: 'company_id' }).select(adminContractFields).single())
}

function managers(db) {
  return result(db.from('administrators').select('id,nombre').in('role', kamRoles)
    .eq('is_active', true).order('nombre').range(0, 999))
}

async function assignedContracts(db, actor, offset) {
  const admin = await result(db.from('administrators').select('role').eq('id', actor)
    .eq('is_active', true).maybeSingle())
  if (!admin || !kamRoles.includes(admin.role)) return null
  return result(db.from('company_contracts').select('company_id,companies!inner(name,is_active),' + terms)
    .eq('kam_id', actor).eq('companies.is_active', true).order('company_id').range(offset, offset + 49))
}

async function hrSummary(db, companyId) {
  return result(tenantQuery(db, companyId)('company_portfolio').select(terms + ',' + indicators)
    .eq('has_contract', true).maybeSingle())
}

async function portfolio(db) {
  const accounts = []
  const limit = 500
  for (let offset = 0; ; offset += limit) {
    const page = await result(db.from('company_portfolio')
      .select('company_id,name,slug,sector,logo_url,plan,is_active,require_mfa,default_locale,allow_user_locale_override,created_at,has_contract,kam_id,' + terms + ',' + indicators + ',contract_starts_on,contract_ends_on,bonus_seats')
      .order('created_at', { ascending: false }).order('company_id').range(offset, offset + limit - 1))
    accounts.push(...page)
    if (page.length < limit) return accounts
  }
}

async function hrLicenses(db, companyId, offset) {
  const tq = tenantQuery(db, companyId)
  const rows = await result(tq('company_allowlist')
    .select('id,email,nombre,apellido,area,status,activated_user_id,activated_at,license_expires_at,license_days,invitation_sent_at,activation_deadline,delivery_status')
    .order('id').range(offset, offset + 49))
  const ids = rows.map(row => row.activated_user_id).filter(Boolean)
  const progress = ids.length ? await result(tq('company_module_progress')
    .select('user_id,autoconocimiento,cv,linkedin').in('user_id', ids).range(0,49)) : []
  const modules = new Map(progress.map(({user_id, autoconocimiento, cv, linkedin}) => [user_id, {autoconocimiento, cv, linkedin}]))
  return rows.map(row => ({
    code: crypto.createHash('sha256').update(companyId + ':' + row.id).digest('hex').slice(0, 12).toUpperCase(),
    email: row.email || null,
    nombre: row.nombre || null,
    apellido: row.apellido || null,
    area: row.area || null,
    status: row.status,
    invitation_sent_at: row.invitation_sent_at,
    activation_deadline: row.activation_deadline,
    delivery_status: row.delivery_status,
    modules: modules.get(row.activated_user_id) || null,
    reassignable: !row.activated_at && row.status !== 'revoked' && Boolean(row.activation_deadline) && Date.parse(row.activation_deadline) <= Date.now(),
    activated_at: row.activated_at,
    license_expires_at: row.license_expires_at || (row.activated_at
      ? new Date(Date.parse(row.activated_at) + (row.license_days || 90) * 86400000).toISOString() : null),
  }))
}

async function readAllTenantAllowlist(tq, pageSize = 1000) {
  const all = []
  for (let offset = 0; offset < 50000; offset += pageSize) {
    const page = await result(tq('company_allowlist')
      .select('id,email,nombre,apellido,area,status,activated_user_id,activated_at,license_expires_at,license_days,invitation_sent_at,activation_deadline,delivery_status')
      .order('id').range(offset, offset + pageSize - 1))
    if (!Array.isArray(page) || page.length === 0) break
    all.push(...page)
    if (page.length < pageSize) break
  }
  return all
}

async function hrLicensesPaginated(db, companyId, { page = 1, limit = 10, status = 'all', area = '', q = '' } = {}) {
  const tq = tenantQuery(db, companyId)
  const rawRows = await readAllTenantAllowlist(tq)
  const nowMs = Date.now()
  const counts = { all: 0, active: 0, pending: 0, reassignable: 0, completed: 0, revoked: 0 }
  const areaSet = new Set()

  const enriched = rawRows.map(row => {
    const licenseExpiresAt = row.license_expires_at || (row.activated_at
      ? new Date(Date.parse(row.activated_at) + (row.license_days || 90) * 86400000).toISOString()
      : null)
    const daysRemaining = licenseExpiresAt
      ? Math.max(0, Math.ceil((Date.parse(licenseExpiresAt) - nowMs) / 86400000))
      : null
    const reassignable = !row.activated_at && row.status !== 'revoked' && Boolean(row.activation_deadline) && Date.parse(row.activation_deadline) <= nowMs
    const computedStatus = row.status === 'revoked'
      ? 'revoked'
      : row.activated_at
        ? (daysRemaining === 0 ? 'completed' : 'active')
        : (reassignable ? 'reassignable' : 'pending')

    counts.all += 1
    counts[computedStatus] += 1
    const cleanArea = (row.area && String(row.area).trim()) ? String(row.area).trim() : 'General'
    areaSet.add(cleanArea)

    return {
      id: row.id,
      code: crypto.createHash('sha256').update(companyId + ':' + row.id).digest('hex').slice(0, 12).toUpperCase(),
      email: row.email || null,
      nombre: row.nombre || null,
      apellido: row.apellido || null,
      area: row.area || null,
      _areaNorm: cleanArea,
      _activatedUserId: row.activated_user_id || null,
      status: row.status,
      computed_status: computedStatus,
      invitation_sent_at: row.invitation_sent_at,
      activation_deadline: row.activation_deadline,
      delivery_status: row.delivery_status,
      reassignable,
      activated_at: row.activated_at,
      license_expires_at: licenseExpiresAt,
      days_remaining: daysRemaining,
    }
  })

  const areas = Array.from(areaSet).sort((a, b) => a.localeCompare(b, 'es'))
  const needle = String(q || '').trim().toLowerCase()
  const areaFilter = String(area || '').trim()

  const filtered = enriched.filter(item => {
    if (status === 'pending_all') {
      if (item.computed_status !== 'pending' && item.computed_status !== 'reassignable') return false
    } else if (status && status !== 'all' && item.computed_status !== status) {
      return false
    }
    if (areaFilter && item._areaNorm !== areaFilter) return false
    if (needle) {
      const fullName = [item.nombre, item.apellido].filter(Boolean).join(' ').toLowerCase()
      const haystack = [
        fullName,
        String(item.email || '').toLowerCase(),
        String(item.code || '').toLowerCase(),
        item._areaNorm.toLowerCase(),
      ]
      if (!haystack.some(val => val.includes(needle))) return false
    }
    return true
  })

  const statusOrder = { reassignable: 0, active: 1, pending: 2, completed: 3, revoked: 4 }
  filtered.sort((a, b) => {
    const orderDiff = (statusOrder[a.computed_status] ?? 9) - (statusOrder[b.computed_status] ?? 9)
    if (orderDiff !== 0) return orderDiff
    const nameA = [a.nombre, a.apellido].filter(Boolean).join(' ') || a.email || ''
    const nameB = [b.nombre, b.apellido].filter(Boolean).join(' ') || b.email || ''
    return nameA.localeCompare(nameB, 'es')
  })

  const safeLimit = [10, 30, 50].includes(Number(limit)) ? Number(limit) : 10
  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / safeLimit))
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages)
  const start = (safePage - 1) * safeLimit
  const slice = filtered.slice(start, start + safeLimit)

  const ids = slice.map(row => row._activatedUserId).filter(Boolean)
  const progress = ids.length ? await result(tq('company_module_progress')
    .select('user_id,autoconocimiento,cv,linkedin').in('user_id', ids).range(0, ids.length - 1)) : []
  const modulesMap = new Map((progress || []).map(({ user_id, autoconocimiento, cv, linkedin }) => [user_id, { autoconocimiento, cv, linkedin }]))

  const items = slice.map(({ _areaNorm, _activatedUserId, ...item }) => ({
    ...item,
    modules: _activatedUserId ? (modulesMap.get(_activatedUserId) || null) : null,
  }))

  return { items, total, page: safePage, limit: safeLimit, totalPages, counts, areas }
}

async function previewParticipants(db, companyId, emails) {
  // El listado completo nunca viaja al navegador para validar un archivo.
  const matches = await result(tenantQuery(db, companyId)('company_allowlist')
    .select('email,status,activated_at,delivery_status,invitation_sent_at')
    .in('email', emails).range(0, emails.length - 1))
  return matches.map(row => ({
    email: row.email,
    retry: !row.activated_at && row.status !== 'revoked' && row.delivery_status === 'failed' && !row.invitation_sent_at,
  }))
}
async function hrProgramAdmins(db, companyId) {
  const rows = await result(tenantQuery(db, companyId)('profiles')
    .select('id,nombre1,apellido1,email_principal,suspended,created_at')
    .eq('role', 'company_admin')
    .order('created_at', { ascending: true })
    .range(0, 49))
  return (rows || []).map(r => ({
    id: r.id,
    nombre: r.nombre1 || '',
    apellido: r.apellido1 || '',
    email: r.email_principal || '',
    suspended: Boolean(r.suspended),
  }))
}
module.exports = { getContract, saveContract, managers, assignedContracts, hrSummary, hrLicenses, hrLicensesPaginated, portfolio, previewParticipants, hrProgramAdmins }
