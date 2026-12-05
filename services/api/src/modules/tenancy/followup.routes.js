const express = require('express')
const { z } = require('zod')
const auth = require('../../middleware/auth')
const role = require('../../middleware/requireAdmin')
const requireStaffPermission = require('../../middleware/requireStaffPermission')
const { hasStaffPermission, STAFF_ROLES } = require('../identity/staffPermissions')
const tenant = require('../../middleware/requireTenantContext')
const mfa = require('../../middleware/requireMFA')
const auditAdmin = require('../../middleware/auditAdmin')
const { validate } = require('../../middleware/validate')
const { dailyCap } = require('../../middleware/dailyCap')
const chatLimit = require('../../middleware/manualChatLimit')
const { complete } = require('../../platform/ai/complete')
const { TASKS } = require('../../platform/ai/policy')
const { getAiContext, normalizeAiLocale } = require('../../platform/ai/context')
const { resend, FROM_EMAIL } = require('../../platform/email/client')
const { buildSupportTicketEmail } = require('../../platform/email/tenancy')
const tenantQuery = require('../../lib/tenantQuery')
const { getClient } = require('./tenancy.client')
const { hrSummary, getContract } = require('./contracts.repository')

const router = express.Router()
const hr = [auth, role('company_admin'), tenant, mfa]
const supportView = [auth, requireStaffPermission('support:view'), mfa.requireSuperAdminMFA, auditAdmin]
const supportManage = [auth, requireStaffPermission('support:manage'), mfa.requireSuperAdminMFA, auditAdmin]
const datePattern = /^\d{4}-(0[1-9]|1[0-2])$/
const fail = (status, message) => Object.assign(new Error(message), { status })
async function read(query) {
  const { data, error } = await query
  if (error) throw new Error('No se pudo consultar el seguimiento')
  return data
}
async function readAllPages(makeQuery, pageSize = 1000) {
  const all = []
  for (let offset = 0; offset < 50000; offset += pageSize) {
    const page = await read(makeQuery(offset, offset + pageSize - 1))
    if (!Array.isArray(page) || page.length === 0) break
    all.push(...page)
    if (page.length < pageSize) break
  }
  return all
}
function normalizeAssistantHistory(rawHistory) {
  const clean = []
  for (const item of (rawHistory || [])) {
    const content = String(item?.content || '').trim()
    if (!content) continue
    const msgRole = item.role === 'assistant' ? 'assistant' : 'user'
    if (clean.length === 0 && msgRole !== 'user') continue
    if (clean.length > 0 && clean[clean.length - 1].role === msgRole) {
      clean[clean.length - 1] = { role: msgRole, content }
      continue
    }
    clean.push({ role: msgRole, content })
  }
  if (clean.length > 0 && clean[clean.length - 1].role === 'user') {
    clean.pop()
  }
  return clean
}
function run(fn) {
  return async (req, res, next) => {
    try {
      const db = getClient()
      if (!db) throw fail(503, 'Servicio no disponible')
      res.set('Cache-Control', 'no-store')
      res.json(await fn(db, req))
    } catch (error) { next(error) }
  }
}
function makeKamCompanyGuard(mode) {
  return [auth, mfa.requireSuperAdminMFA, auditAdmin, async (req, res, next) => {
    try {
      const id = req.params.companyId
      if (!z.string().uuid().safeParse(id).success) return res.sendStatus(400)
      const db = getClient()
      const staff = await read(db.from('administrators').select('role').eq('id', req.user.id).eq('is_active', true).maybeSingle())
      if (!staff || !STAFF_ROLES.includes(staff.role)) return res.sendStatus(403)

      let canProceed = false
      let skipKamIdFilter = false
      if (mode === 'read') {
        canProceed = hasStaffPermission(staff.role, 'companies:view_assigned')
        skipKamIdFilter = hasStaffPermission(staff.role, 'companies:view_all')
      } else if (mode === 'notes_write') {
        canProceed = hasStaffPermission(staff.role, 'companies:manage_assigned')
        skipKamIdFilter = hasStaffPermission(staff.role, 'companies:manage_all')
      } else if (mode === 'ticket_write') {
        canProceed = hasStaffPermission(staff.role, 'support:manage') || hasStaffPermission(staff.role, 'companies:manage_assigned')
        skipKamIdFilter = hasStaffPermission(staff.role, 'support:manage') || hasStaffPermission(staff.role, 'companies:manage_all')
      }
      if (!canProceed) return res.sendStatus(403)

      let contractQuery = tenantQuery(db, id)('company_contracts')
        .select('kam_id,companies!inner(is_active)')
        .eq('companies.is_active', true)
      if (!skipKamIdFilter) {
        contractQuery = contractQuery.eq('kam_id', req.user.id)
      }
      const contract = await read(contractQuery.maybeSingle())
      if (!contract || (!skipKamIdFilter && contract.kam_id !== req.user.id)) return res.sendStatus(403)
      req.companyId = id
      req.staffRole = staff.role
      next()
    } catch (error) { next(error) }
  }]
}
const kamRead = makeKamCompanyGuard('read')
const kamNotesWrite = makeKamCompanyGuard('notes_write')
const kamTicketWrite = makeKamCompanyGuard('ticket_write')
const ticketFields = 'id,subject,status,created_at,attended_at,resolved_at,notified_at'
async function report(db, req) {
  const companyId = req.companyId
  const month = req.query.period || new Date().toISOString().slice(0,7)
  if (!datePattern.test(month)) throw fail(400,'Mes inválido')
  const start = month + '-01'
  const end = new Date(start + 'T00:00:00Z')
  end.setUTCMonth(end.getUTCMonth()+1)
  const tq = tenantQuery(db,companyId)
  async function count(query) {
    const { count, error } = await query
    if (error) throw new Error('Error al leer el indicador')
    return count
  }
  const countAll = table => tq(table).select('*',{ count:'exact',head:true })
  const currentPeriod = new Date().toISOString().slice(0, 7) + '-01'
  const [summary, feedback, tickets, ai, auto, cv, linkedin, total, activated, allowlistRows, progressRows, ownFeedback] = await Promise.all([
    hrSummary(db,companyId),
    read(tq('company_feedback_summary').select('audience,responses,score,searching,placed,outcome_responses').eq('period',start)),
    count(countAll('company_support_tickets').gte('created_at',start).lt('created_at',end.toISOString())),
    count(countAll('ai_usage').neq('provider','google_tts').neq('provider','openai_tts').gte('created_at',start).lt('created_at',end.toISOString())),
    ...['autoconocimiento','cv','linkedin'].map(k=>count(countAll('company_module_progress').eq(k,100))),
    count(countAll('company_module_progress')),
    count(countAll('company_allowlist').gte('activated_at',start).lt('activated_at',end.toISOString())),
    readAllPages((from, to) => tq('company_allowlist').select('area,status,activated_at,activated_user_id').neq('status','revoked').order('id').range(from, to)),
    readAllPages((from, to) => tq('company_module_progress').select('user_id,autoconocimiento,cv,linkedin').order('user_id').range(from, to)),
    req.user?.id
      ? read(tq('company_feedback').select('score,created_at').eq('user_id', req.user.id).eq('period', currentPeriod).maybeSingle())
      : Promise.resolve(null),
  ])
  const progressByUser = new Map((progressRows || []).map(r => [r.user_id, r]))
  const areaMap = new Map()
  for (const row of (allowlistRows || [])) {
    const areaName = (row.area && row.area.trim()) ? row.area.trim() : 'General'
    if (!areaMap.has(areaName)) {
      areaMap.set(areaName, { area: areaName, invited: 0, activated: 0, autoconocimiento: 0, cv: 0, linkedin: 0 })
    }
    const bucket = areaMap.get(areaName)
    bucket.invited += 1
    if (row.activated_at) {
      bucket.activated += 1
      const prog = row.activated_user_id ? progressByUser.get(row.activated_user_id) : null
      if (prog?.autoconocimiento === 100) bucket.autoconocimiento += 1
      if (prog?.cv === 100) bucket.cv += 1
      if (prog?.linkedin === 100) bucket.linkedin += 1
    }
  }
  const byArea = Array.from(areaMap.values()).sort((a, b) => b.invited - a.invited)
  return {
    period: month,
    summary,
    feedback,
    tickets,
    ai,
    activated,
    modules: { autoconocimiento: auto, cv, linkedin, total },
    byArea,
    myFeedbackSubmitted: Boolean(ownFeedback),
  }
}
router.get('/hr/report', ...hr, run(report))
router.get('/kam/:companyId/report', ...kamRead, run(report))
async function tickets(db,req) {
  const offset=Number(req.query.offset||0)
  if(!Number.isSafeInteger(offset)||offset<0) throw fail(400,'Página inválida')
  return read(tenantQuery(db,req.companyId)('company_support_tickets').select(ticketFields).order('created_at',{ascending:false}).order('id').range(offset,offset+49))
}
router.get('/hr/tickets',...hr,run(tickets))
router.get('/kam/:companyId/tickets',...kamRead,run(tickets))
router.get('/admin/tickets', ...supportView, run(async (db, req) => {
  const offset = Number(req.query.offset || 0)
  if (!Number.isSafeInteger(offset) || offset < 0) throw fail(400, 'Página inválida')

  let assignedIds = null
  if (req.staffRole === 'kam') {
    const contracts = await read(db.from('company_contracts').select('company_id').eq('kam_id', req.user.id).range(0, 499))
    assignedIds = (contracts || []).map(c => c.company_id).filter(Boolean)
    if (assignedIds.length === 0) return []
    if (req.query.companyId && z.string().uuid().safeParse(req.query.companyId).success && !assignedIds.includes(req.query.companyId)) {
      return []
    }
  }

  let q = db.from('company_support_tickets')
    .select('id,company_id,subject,status,created_at,attended_at,resolved_at,notified_at,companies(name,slug)')
    .order('created_at', { ascending: false })
    .order('id')
  if (req.query.status && ['open', 'working', 'resolved'].includes(req.query.status)) {
    q = q.eq('status', req.query.status)
  }
  if (req.query.companyId && z.string().uuid().safeParse(req.query.companyId).success) {
    q = q.eq('company_id', req.query.companyId)
  } else if (assignedIds) {
    q = q.in('company_id', assignedIds)
  }
  return read(q.range(offset, offset + 49))
}))
router.patch('/admin/tickets/:id', ...supportManage, validate(z.object({ status: z.enum(['working', 'resolved']) }).strict()), run(async (db, req) => {
  if (!z.string().uuid().safeParse(req.params.id).success) throw fail(400, 'Identificador inválido')
  const ticket = await read(db.from('company_support_tickets').select('id,company_id,' + ticketFields).eq('id', req.params.id).maybeSingle())
  if (!ticket) throw fail(404, 'Consulta no encontrada')
  if (ticket.status === 'resolved') return ticket
  const now = new Date().toISOString()
  return read(db.from('company_support_tickets')
    .update({
      status: req.body.status,
      attended_at: ticket.attended_at || now,
      resolved_at: req.body.status === 'resolved' ? now : null,
    })
    .eq('id', ticket.id)
    .neq('status', 'resolved')
    .select('id,company_id,subject,status,created_at,attended_at,resolved_at,notified_at,companies(name,slug)')
    .maybeSingle())
}))
router.post('/hr/tickets',...hr,validate(z.object({id:z.string().uuid(),subject:z.string().trim().min(5).max(1200)}).strict()),run(async(db,req)=>{
  const tq=tenantQuery(db,req.companyId)
  const { id, subject }=req.body
  const contract=await getContract(db,req.companyId)
  if(!contract) throw fail(409,'Primero se requiere un contrato')
  await read(tq.upsert('company_support_tickets',{id,subject},{onConflict:'id',ignoreDuplicates:true}))
  const ticket=await read(tq('company_support_tickets').select(ticketFields).eq('id',id).single())
  if(ticket.subject!==subject) throw fail(409,'Consulta ya registrada')
  if(ticket.notified_at) return ticket
  const [manager, companyRow] = await Promise.all([
    read(db.from('administrators').select('email').eq('id',contract.kam_id).eq('is_active',true).maybeSingle()),
    read(db.from('companies').select('name,default_locale').eq('id',req.companyId).maybeSingle()),
  ])
  const recipient=manager?.email || process.env.HR_SUPPORT_EMAIL
  if(!recipient || !resend) return ticket
  try {
    const mailTpl = buildSupportTicketEmail({
      ticketId: id,
      companyName: companyRow?.name || 'Cliente Corporativo',
      subject,
      locale: companyRow?.default_locale || 'es',
    })
    const result=await resend.emails.send({from:FROM_EMAIL,to:recipient,subject:mailTpl.subject,
      text:mailTpl.text,html:mailTpl.html},{idempotencyKey:'hr-ticket-'+id})
    if(result.error) return ticket
  } catch { return ticket }
  return read(tq('company_support_tickets').update({notified_at:new Date().toISOString()}).eq('id',id).select(ticketFields).single())
}))
router.patch('/kam/:companyId/tickets/:id',...kamTicketWrite,validate(z.object({status:z.enum(['working','resolved'])}).strict()),run(async(db,req)=>{
  if (!z.string().uuid().safeParse(req.params.id).success) throw fail(400, 'Identificador inválido')
  const tq=tenantQuery(db,req.companyId)
  const ticket=await read(tq('company_support_tickets').select(ticketFields).eq('id',req.params.id).maybeSingle())
  if(!ticket) throw fail(404,'Consulta no encontrada')
  if(ticket.status==='resolved') return ticket
  const now=new Date().toISOString()
  return read(tq('company_support_tickets').update({status:req.body.status,attended_at:ticket.attended_at||now,
    resolved_at:req.body.status==='resolved'?now:null}).eq('id',ticket.id).neq('status','resolved').select(ticketFields).maybeSingle())
}))
router.get('/kam/:companyId/notes',...kamRead,run((db,req)=>read(tenantQuery(db,req.companyId)('company_followups').select('id,note,due_on,created_at').order('created_at',{ascending:false}).range(0,49))))
router.post('/kam/:companyId/notes',...kamNotesWrite,validate(z.object({note:z.string().trim().min(1).max(2000),due_on:z.string().date().nullable()})),run((db,req)=>read(tenantQuery(db,req.companyId).insert('company_followups',{...req.body,author_id:req.user.id}).select('id').single())))
const feedback = validate(z.object({score:z.number().int().min(1).max(5),outcome:z.enum(['searching','placed','other']).nullable().optional()}).strict())
async function saveFeedback(db,req) {
  const company=req.companyId
  if(!await getContract(db,company)) throw fail(403,'Sin contrato activo')
  const audience=req.adminRole==='company_admin'?'hr':'participant'
  if(audience==='participant') {
    const seat=await read(tenantQuery(db,company)('company_allowlist').select('id').eq('activated_user_id',req.user.id).eq('status','activated').limit(1).maybeSingle())
    if(!seat) throw fail(403,'Se requiere una licencia activada')
  }
  await read(tenantQuery(db,company).upsert('company_feedback',{period:new Date().toISOString().slice(0,7)+'-01',
    user_id:req.user.id,audience,score:req.body.score,outcome:audience==='participant'?req.body.outcome:null},{onConflict:'company_id,user_id,period'}))
  return {ok:true}
}
router.post('/hr/feedback',...hr,feedback,run(saveFeedback))
router.get('/participant/feedback/status', auth, run(async (db, req) => {
  const profile = await read(db.from('profiles').select('company_id,created_at,companies!inner(is_active)').eq('id', req.user.id).eq('role', 'user').eq('companies.is_active', true).maybeSingle())
  if (!profile?.company_id) return { eligible: false, submitted: false }
  const seat = await read(tenantQuery(db, profile.company_id)('company_allowlist').select('activated_at').eq('activated_user_id', req.user.id).eq('status', 'activated').limit(1).maybeSingle())
  if (!seat) return { eligible: false, submitted: false }
  const period = new Date().toISOString().slice(0, 7) + '-01'
  const existing = await read(tenantQuery(db, profile.company_id)('company_feedback').select('score').eq('user_id', req.user.id).eq('period', period).maybeSingle())
  const daysActive = seat.activated_at ? Math.floor((Date.now() - Date.parse(seat.activated_at)) / 86400000) : 0
  return { eligible: true, submitted: Boolean(existing), daysActive }
}))
router.post('/participant/feedback',auth,feedback,run(async(db,req)=>{
  const profile=await read(db.from('profiles').select('company_id,companies!inner(is_active)').eq('id',req.user.id).eq('role','user').eq('companies.is_active',true).maybeSingle())
  if(!profile?.company_id) throw fail(403,'Sin programa activo')
  req.companyId=profile.company_id
  return saveFeedback(db,req)
}))
const assistantSchema = z.object({
  question: z.string().trim().min(2).max(600),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(1200),
  })).max(8).optional(),
}).strict()
router.post('/hr/assistant',...hr,chatLimit,validate(assistantSchema),dailyCap,run(async(db,req)=>{
  const data=await report(db,req)
  const rawLocale = req.headers?.['x-elvia-locale'] || req.body?.locale || getAiContext().locale || 'es'
  const locale = normalizeAiLocale(Array.isArray(rawLocale) ? rawLocale[0] : rawLocale)
  const prior = normalizeAssistantHistory(req.body.history)
  const system = locale === 'en'
    ? 'You are ELVIA, executive advisor for the client company\'s Human Resources team. IMPORTANT ABOUT USER ROLE: The person speaking with you is a corporate client HR leader or manager (NEVER an internal ELVIA administrator or "Super Admin"). FORBIDDEN: Never use the term "Super Admin" or instruct them to send invitations from an administrative panel. If there are available seats to assign or they want to add participants or departments, warmly advise them to send the participant list to their ELVIA Key Account Manager (KAM) or open a Support ticket so our team can schedule and send the invitations. MANDATORY LANGUAGE: Clear, natural, neutral international corporate English. FORMATTING RULES: Never use Markdown headings (#, ##), horizontal dividers (---), or robotic footers. Reply in 1 or 2 short paragraphs (and simple "- " bullet points only when listing numbers). Rely solely on the company\'s real indicators and the guide; never invent figures or claim you executed changes. Guide: ELVIA supports employee career transitions with Self-Discovery, Harvard ATS Executive Resume, LinkedIn® Pro, Interview Simulator, and Search Manager. Participant uploads, invitation dispatch, and expired-invitation reassignments are handled directly by the Key Account Manager (KAM) and ELVIA operations team once HR shares the participant roster. Each invited participant has the contract\'s calendar days to activate their invitation, and usage validity starts on the date they complete onboarding. In this portal the HR leader reviews Summary, Licenses & Activations, Usage & Adoption (with area filter and PDF report), Satisfaction, Employability, and Support. Current indicators: '+JSON.stringify(data)
    : 'Eres ELVIA, asesora ejecutiva para el equipo de Recursos Humanos de la empresa cliente. IMPORTANTE SOBRE EL ROL DEL USUARIO: Quien conversa contigo es un líder o gestor de RR. HH. del cliente corporativo (NUNCA es un administrador interno ni "Super Admin" de ELVIA). PROHIBIDO usar el término "Super Admin" o pedirle que él envíe invitaciones desde un panel administrativo. Si hay cupos disponibles por asignar o desea sumar participantes / áreas, indícale con calidez que envíe el listado de colaboradores a su Ejecutivo de Cuenta (KAM) de ELVIA o levante una solicitud en Soporte para que nuestro equipo programe y envíe las invitaciones. IDIOMA OBLIGATORIO: Español neutro con tuteo estándar ("tú": tienes, cuentas, necesitas, puedes). PROHIBIDO usar voseo ("vos", "contás", "necesitás", "podés", "tenés"). REGLAS DE FORMATO: Nunca uses encabezados Markdown (#, ##), líneas divisoras (---) ni pies robóticos. Responde en 1 o 2 párrafos cortos (y viñetas simples con "- " solo si listas cifras). Usa únicamente los indicadores reales de la empresa y la guía; nunca inventes cifras ni afirmes haber ejecutado cambios. Guía: ELVIA acompaña la transición laboral de los colaboradores de la empresa con Autoconocimiento, CV Ejecutivo Harvard ATS, LinkedIn® Pro, Simulador de Entrevistas y Gerente de Búsqueda. La carga de participantes, el envío de invitaciones y la reasignación de invitaciones vencidas los ejecuta directamente el Ejecutivo de Cuenta (KAM) y el equipo operativo de ELVIA cuando RR. HH. comparte el listado de colaboradores. Cada colaborador invitado cuenta con los días calendario del contrato para activar su invitación, y su vigencia de uso corre a partir de la fecha en que completa su alta. En este portal el líder de RR. HH. consulta Resumen, Licencias y activaciones, Uso y adopción (con filtro por área y reporte PDF), Satisfacción, Empleabilidad y Soporte. Indicadores actuales: '+JSON.stringify(data)
  const reply=await complete({task:TASKS.HR_ASSISTANT,tenant:req.companyId,maxTokens:400,locale,
    system,
    messages:[...prior,{role:'user',content:req.body.question}]})
  return {reply}
}))
module.exports=router
