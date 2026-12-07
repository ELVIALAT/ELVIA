const express = require('express')
const { z } = require('zod')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission } = require('../identity/staffPermissions')
const { supabaseAdmin } = require('../../lib/supabase')
const tenantQuery = require('../../lib/tenantQuery')
const { hrSummary } = require('../tenancy/contracts.repository')
const { recordAuditEvent } = require('./audit.service')

const router = express.Router()
const guard = [requireStaffPermission('cohorts:view')]

const fail = (status, message) => Object.assign(new Error(message), { status })

function maskEmail(rawEmail) {
  if (!rawEmail || typeof rawEmail !== 'string') return null
  const trimmed = rawEmail.trim()
  const atIdx = trimmed.indexOf('@')
  if (atIdx <= 0) return null
  return `${trimmed[0]}***${trimmed.slice(atIdx)}`
}

async function readAllPages(makeQuery, pageSize = 500) {
  const all = []
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const { data, error } = await makeQuery(offset, offset + pageSize - 1)
    if (error) throw error
    if (!Array.isArray(data) || data.length === 0) break
    all.push(...data)
    if (data.length < pageSize) break
  }
  return all
}

async function resolveScopedCompanyIds(db, req) {
  const canViewAll = hasStaffPermission(req.staffRole, 'companies:view_all')
  if (canViewAll) {
    const rows = await readAllPages((from, to) =>
      db.from('companies')
        .select('id,name,slug,sector,default_locale')
        .eq('is_active', true)
        .order('name', { ascending: true })
        .range(from, to)
    )
    return { canViewAll: true, companies: rows, allowedIds: null }
  }

  const contracts = await readAllPages((from, to) =>
    db.from('company_contracts')
      .select('company_id,companies!inner(id,name,slug,sector,default_locale,is_active)')
      .eq('kam_id', req.user.id)
      .eq('companies.is_active', true)
      .order('company_id')
      .range(from, to)
  )
  const companies = contracts
    .map((c) => c.companies)
    .filter(Boolean)
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
  return {
    canViewAll: false,
    companies,
    allowedIds: companies.map((c) => c.id),
  }
}

router.get('/placements', ...guard, async (req, res, next) => {
  try {
    const db = supabaseAdmin
    if (!db) throw fail(503, 'Servicio no disponible')

    const scope = await resolveScopedCompanyIds(db, req)
    const filterCompanyId = req.query.companyId && z.string().uuid().safeParse(req.query.companyId).success
      ? req.query.companyId
      : null
    const filterOutcome = ['employment', 'consulting', 'entrepreneurship'].includes(req.query.outcomeType)
      ? req.query.outcomeType
      : null
    const filter90 = req.query.interested90Days === 'true'
      ? true
      : req.query.interested90Days === 'false'
        ? false
        : null
    const search = String(req.query.search || '').trim().toLowerCase()

    if (!scope.canViewAll && scope.allowedIds.length === 0) {
      return res.json({
        summary: { total: 0, avgDaysInProgram: null, interested90DaysCount: 0, avgSatisfaction: null, avgNps: null },
        placements: [],
        companies: [],
      })
    }

    if (filterCompanyId && !scope.canViewAll && !scope.allowedIds.includes(filterCompanyId)) {
      return res.sendStatus(403)
    }

    const rows = await readAllPages((from, to) => {
      let q = db.from('participant_placements')
        .select('id,user_id,company_id,outcome_type,new_company,new_role,city,country,work_modality,start_date,currency,base_salary,salary_period,bonus_variable,discovery_channel,share_name_with_hr,days_in_program,satisfaction_score,nps_score,satisfaction_comment,interested_in_90days,ninety_days_interest_at,ninety_days_promo_code,diploma_sent_at,hr_notified_at,created_at')
        .order('created_at', { ascending: false })
        .order('id')
      if (filterCompanyId) {
        q = q.eq('company_id', filterCompanyId)
      } else if (!scope.canViewAll) {
        q = q.in('company_id', scope.allowedIds)
      }
      if (filterOutcome) q = q.eq('outcome_type', filterOutcome)
      if (filter90 !== null) q = q.eq('interested_in_90days', filter90)
      return q.range(from, to)
    })

    const userIds = Array.from(new Set(rows.map((r) => r.user_id).filter(Boolean)))
    const companyMap = new Map(scope.companies.map((c) => [c.id, c]))
    const profileMap = new Map()
    for (let i = 0; i < userIds.length; i += 200) {
      const chunk = userIds.slice(i, i + 200)
      const { data: profs, error } = await db
        .from('profiles')
        .select('id,nombre1,apellido1,email_principal')
        .in('id', chunk)
        .range(0, 199)
      if (error) throw error
      for (const p of (profs || [])) {
        profileMap.set(p.id, p)
      }
    }

    const allowFullEmail = req.staffRole === 'super_admin'
    const decorated = rows
      .map((row) => {
        const prof = profileMap.get(row.user_id)
        const company = row.company_id ? companyMap.get(row.company_id) : null
        const participantName = [prof?.nombre1, prof?.apellido1].filter(Boolean).join(' ').trim() || 'Participante ELVIA'
        const participantEmail = allowFullEmail
          ? (prof?.email_principal || null)
          : maskEmail(prof?.email_principal)
        return {
          ...row,
          participant_name: participantName,
          participant_email: participantEmail,
          company_name: company?.name || 'Programa Directo',
        }
      })
      .filter((item) => {
        if (!search) return true
        return (
          item.participant_name.toLowerCase().includes(search) ||
          item.company_name.toLowerCase().includes(search) ||
          String(item.new_company || '').toLowerCase().includes(search) ||
          String(item.new_role || '').toLowerCase().includes(search) ||
          String(item.city || '').toLowerCase().includes(search)
        )
      })

    const daysList = decorated.map((d) => d.days_in_program).filter((n) => Number.isFinite(n))
    const satList = decorated.map((d) => d.satisfaction_score).filter((n) => Number.isFinite(n))
    const npsList = decorated.map((d) => d.nps_score).filter((n) => Number.isFinite(n))

    const avg = (arr, decimals = 0) => {
      if (arr.length === 0) return null
      const factor = 10 ** decimals
      return Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * factor) / factor
    }

    res.json({
      summary: {
        total: decorated.length,
        avgDaysInProgram: avg(daysList, 0),
        interested90DaysCount: decorated.filter((d) => d.interested_in_90days).length,
        avgSatisfaction: avg(satList, 1),
        avgNps: avg(npsList, 0),
      },
      placements: decorated.slice(0, 500),
      companies: scope.companies,
    })
  } catch (err) {
    next(err)
  }
})

router.get('/placements/client-report/:companyId', ...guard, async (req, res, next) => {
  try {
    const db = supabaseAdmin
    if (!db) throw fail(503, 'Servicio no disponible')

    const { companyId } = req.params
    if (!z.string().uuid().safeParse(companyId).success) {
      return res.status(400).json({ error: 'Identificador de compañía inválido' })
    }

    const scope = await resolveScopedCompanyIds(db, req)
    if (!scope.canViewAll && !scope.allowedIds.includes(companyId)) {
      return res.sendStatus(403)
    }

    const company = scope.companies.find((c) => c.id === companyId)
    if (!company) return res.status(404).json({ error: 'Compañía no encontrada' })

    const [portfolio, rows] = await Promise.all([
      hrSummary(db, companyId),
      readAllPages((from, to) =>
        tenantQuery(db, companyId)('participant_placements')
          .select('user_id,outcome_type,discovery_channel,share_name_with_hr,days_in_program,satisfaction_score,created_at')
          .order('created_at', { ascending: false })
          .range(from, to)
      ),
    ])

    const sharedIds = rows.filter((r) => r.share_name_with_hr).map((r) => r.user_id)
    const nameMap = new Map()
    for (let i = 0; i < sharedIds.length; i += 200) {
      const chunk = sharedIds.slice(i, i + 200)
      const { data: profs, error } = await db
        .from('profiles')
        .select('id,nombre1,apellido1')
        .in('id', chunk)
        .range(0, 199)
      if (error) throw error
      for (const p of (profs || [])) {
        nameMap.set(p.id, [p.nombre1, p.apellido1].filter(Boolean).join(' ').trim() || 'Participante')
      }
    }

    const totalPlaced = rows.length
    const activatedSeats = Number(portfolio?.activated ?? 0)
    const placementRatePct = activatedSeats > 0 ? Math.min(100, Math.round((totalPlaced / activatedSeats) * 100)) : null
    const daysList = rows.map((r) => r.days_in_program).filter((n) => Number.isFinite(n))
    const satList = rows.map((r) => r.satisfaction_score).filter((n) => Number.isFinite(n))

    const byOutcome = { employment: 0, consulting: 0, entrepreneurship: 0 }
    const byChannel = {}
    for (const r of rows) {
      if (r.outcome_type in byOutcome) byOutcome[r.outcome_type] += 1
      const ch = r.discovery_channel || 'other'
      byChannel[ch] = (byChannel[ch] || 0) + 1
    }

    // Reporte estrictamente seguro para el cliente: jamás expone empresa nueva, cargo, salario ni correo
    const authorizedParticipants = rows
      .filter((r) => r.share_name_with_hr)
      .map((r) => ({
        displayName: nameMap.get(r.user_id) || 'Participante',
        outcomeType: r.outcome_type,
        daysInProgram: r.days_in_program,
        placedMonth: r.created_at ? String(r.created_at).slice(0, 7) : null,
      }))

    await recordAuditEvent(
      {
        actorId: req.user.id,
        actorRole: req.staffRole,
        companyId,
        category: 'tenancy',
        action: 'placements.client_report_generated',
        targetType: 'company',
        targetId: companyId,
        metadata: {
          totalPlaced,
          authorizedNamedCount: authorizedParticipants.length,
        },
        req,
        statusCode: 200,
      },
      { db }
    )

    res.json({
      company: {
        id: company.id,
        name: company.name,
        slug: company.slug,
      },
      generatedAt: new Date().toISOString(),
      metrics: {
        seatCount: Number(portfolio?.seat_count ?? 0),
        activatedSeats,
        totalPlaced,
        placementRatePct,
        avgDaysInProgram: daysList.length ? Math.round(daysList.reduce((a, b) => a + b, 0) / daysList.length) : null,
        avgSatisfaction: satList.length ? Math.round((satList.reduce((a, b) => a + b, 0) / satList.length) * 10) / 10 : null,
        anonymousCount: rows.length - authorizedParticipants.length,
        byOutcome,
        byChannel,
      },
      authorizedParticipants,
      privacyNotice: 'Reporte ejecutivo libre de salario, nueva empresa, cargo y datos de contacto del participante.',
    })
  } catch (err) {
    next(err)
  }
})

module.exports = router
