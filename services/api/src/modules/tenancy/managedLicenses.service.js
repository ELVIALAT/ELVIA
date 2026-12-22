const crypto = require('node:crypto')
const tenantQuery = require('../../lib/tenantQuery')
const logAudit = require('../../lib/logAudit')
const { resend, FROM_EMAIL } = require('../../platform/email/client')
const { buildManagedLicenseEmail } = require('../../platform/email/tenancy')

const visibleFields = 'id,email,nombre,apellido,area,status,activated_at,license_expires_at,invitation_sent_at,activation_deadline,delivery_status,reassigned_count'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const messages = {
  cannot_reassign: 'Solo se puede reasignar una invitación vencida a un destinatario nuevo.',
  recipient_revoked: 'Esta asignación fue revocada.',
  recipient_ineligible: 'La cuenta no es elegible para este programa.',
  license_used: 'Esta persona ya utilizó la licencia.',
  company_inactive: 'La empresa no está activa.',
  invitation_expired: 'La invitación venció o fue reemplazada.',
}
function failure(status, message) { return Object.assign(new Error(message), { status, publicMessage: message }) }
async function checked(query) {
  const { data, error } = await query
  if (error) {
    if (messages[error.message]) throw failure(409, messages[error.message])
    if (error.code === '23514') throw failure(409, 'Comprueba los cupos disponibles del contrato.')
    if (error.code === 'P0002') throw failure(404, 'La asignación o el contrato no están disponibles.')
    console.error('[managedLicenses] DB error:', error.code || 'unknown')
    throw failure(503, 'No se pudo consultar el programa.')
  }
  return data
}

function signedToken(companyId, id, generation, key = process.env.SUPABASE_SERVICE_ROLE_KEY) {
  const payload = [companyId, id, generation].join('.')
  const signature = crypto.createHmac('sha256', key).update('managed-license-v1:' + payload).digest('hex')
  return payload + '.' + signature
}
function parseToken(token, key) {
  const [companyId, id, generation, signature, ...extra] = String(token).split('.')
  if (extra.length || ![companyId,id,generation].every(value => uuid.test(value)) || !/^[a-f0-9]{64}$/.test(signature)) {
    throw failure(403, 'La invitación no es válida.')
  }
  if (!crypto.timingSafeEqual(Buffer.from(token), Buffer.from(signedToken(companyId,id,generation,key)))) {
    throw failure(403, 'La invitación no es válida.')
  }
  return { companyId, id, generation }
}
async function companyForMail(db, companyId) {
  const company = await checked(db.from('companies').select('name,slug,sector,logo_url,primary_color,default_locale').eq('id', companyId).eq('is_active', true).maybeSingle())
  if (!company) throw failure(404, 'Empresa no disponible.')
  return company
}
function remainingDays(deadline, timezone, now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year:'numeric',month:'2-digit',day:'2-digit' })
  function ordinal(date) {
    const [m,d,y] = formatter.format(date).split('/').map(Number)
    return Date.UTC(y,m-1,d) / 86400000
  }
  return Math.max(0, ordinal(new Date(deadline)) - ordinal(now))
}
async function mail(company, row, reminder = null) {
  const sector = company.sector === 'university' ? 'universidades' : 'empresas'
  const url = new URL('/' + sector + '/' + encodeURIComponent(company.slug) + '/activar', process.env.FRONTEND_URL || 'https://www.elvia.lat')
  url.hash = 'licencia=' + signedToken(row.company_id, row.id, row.invitation_generation)
  if (!resend) throw failure(503, 'El servicio de correo no está configurado.')
  const rendered = buildManagedLicenseEmail({
    companyName: company.name,
    companyLogoUrl: company.logo_url || null,
    primaryColor: company.primary_color || null,
    nombre: row.nombre || '',
    activationDays: row.activation_days || 10,
    reminderDays: reminder,
    activateUrl: url.href,
    locale: company.default_locale || 'es',
  })
  const response = await resend.emails.send({
    from: FROM_EMAIL,
    to: row.email,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  }, { idempotencyKey: ['license',row.invitation_generation,reminder ?? 'invitation'].join('/') })
  if (response.error || !response.data?.id) throw failure(503, 'El proveedor no confirmó el envío.')
}

async function invite(db, companyId, actor, rows, replace = null) {
  const company = await companyForMail(db, companyId)
  const results = []
  for (const person of rows) {
    let row
    try {
      row = await checked(db.rpc('reserve_company_license', { p_company:companyId,p_admin:actor,
        p_email:person.email,p_nombre:person.nombre || null,p_apellido:person.apellido || null,p_replace:replace,
        p_area:person.area || null }).single())
      if (row.invitation_sent_at) {
        results.push({email:person.email,status:'already_sent'})
        continue
      }
      await mail(company, row)
      await checked(db.rpc('record_company_invitation_sent', { p_company:companyId,p_id:row.id,p_generation:row.invitation_generation }))
      results.push({email:person.email,status:'sent'})
    } catch (err) {
      if (row) await checked(tenantQuery(db, companyId)('company_allowlist').update({delivery_status:'failed'})
        .eq('id',row.id).eq('invitation_generation',row.invitation_generation).is('invitation_sent_at',null))
      results.push({email:person.email,status:'error',message:err.publicMessage || 'No se pudo enviar la invitación.'})
    }
  }
  const sentCount = results.filter(r => r.status === 'sent').length
  if (sentCount > 0) {
    await logAudit(db, {
      company_id: companyId,
      user_id: actor,
      action: replace ? 'license_reassigned' : 'licenses_invited',
      entity: 'company_allowlist',
      entity_id: replace || companyId,
      metadata: { sent_count: sentCount },
    }).catch(() => {})
  }
  return { results }
}
async function list(db, companyId, offset) {
  const rows = await checked(tenantQuery(db,companyId)('company_allowlist').select(visibleFields)
    .order('added_at',{ascending:false}).order('id').range(offset,offset+50))
  return { rows:rows.slice(0,50).map(row => ({...row,reassignable:row.status==='pending' && !!row.activation_deadline && Date.parse(row.activation_deadline)<=Date.now()})),
    nextOffset:rows.length > 50 ? offset+50 : null }
}
async function release(db,companyId,id,actor) {
  const now = new Date().toISOString()
  const actorProfile = await checked(db.from('profiles').select('id').eq('id',actor).maybeSingle())
  const row = await checked(tenantQuery(db,companyId)('company_allowlist')
    .update({status:'revoked',revoked_by:actorProfile?.id || null,revoked_at:now,invitation_generation:null})
    .eq('id',id).eq('status','pending').is('activated_at',null)
    .or('activation_deadline.lte.'+now+',delivery_status.eq.failed').select('id').maybeSingle())
  if (!row) throw failure(409,'Solo puedes liberar invitaciones vencidas o con error de envío.')
  await logAudit(db, {
    company_id: companyId,
    user_id: actor,
    action: 'license_released',
    entity: 'company_allowlist',
    entity_id: id,
  }).catch(() => {})
  return {ok:true}
}
async function prepare(db,token,password) {
  const {companyId,id,generation} = parseToken(token)
  await companyForMail(db,companyId)
  const row = await checked(tenantQuery(db,companyId)('company_allowlist').select('email,activation_deadline')
    .eq('id',id).eq('invitation_generation',generation).eq('delivery_status','sent').eq('status','pending').maybeSingle())
  if (!row || Date.parse(row.activation_deadline)<=Date.now()) throw failure(403,'La invitación venció o fue reemplazada.')
  // Solo se crea una cuenta nueva. Para una cuenta existente se exige su contraseña antes del canje.
  const {error} = await db.auth.admin.createUser({email:row.email,password,email_confirm:true})
  if (error && !['email_exists','user_already_exists'].includes(error.code)) throw failure(400,'No se pudo preparar la cuenta. Revisa la contraseña o contacta a ELVIA.')
  return {email:row.email}
}
async function activate(db,token,userId,preferredLocale) {
  const {companyId,id,generation} = parseToken(token)
  await checked(db.rpc('activate_company_license',{p_company:companyId,p_id:id,p_generation:generation,p_user:userId}))
  if ((preferredLocale === 'es' || preferredLocale === 'en') && typeof db.from === 'function') {
    try {
      const { data: company, error: companyErr } = await db.from('companies')
        .select('allow_user_locale_override')
        .eq('id', companyId)
        .maybeSingle()
      if (companyErr) {
        console.error('[managedLicenses] Locale company check error:', companyErr.code || companyErr.message)
      } else if (company?.allow_user_locale_override === true) {
        const { error: updateErr } = await db.from('profiles')
          .update({ preferred_locale: preferredLocale })
          .eq('id', userId)
        if (updateErr) {
          console.error('[managedLicenses] Locale profile update error:', updateErr.code || updateErr.message)
        }
      }
    } catch (err) {
      console.error('[managedLicenses] Locale update exception:', err.message)
    }
  }
  try {
    const { isTelegramConfigured, sendTelegramAlert } = require('../../platform/alerts/telegram.service')
    if (isTelegramConfigured()) {
      let companyName = 'Empresa B2B'
      let allowlistArea = null
      if (typeof db.from === 'function') {
        try {
          const { data: c } = await db.from('companies').select('name').eq('id', companyId).maybeSingle()
          if (c?.name) companyName = c.name
        } catch { /* no bloqueante */ }
        try {
          const { data: a } = await tenantQuery(db, companyId)('company_allowlist').select('area').eq('id', id).maybeSingle()
          if (a?.area) allowlistArea = a.area
        } catch { /* no bloqueante */ }
      }
      sendTelegramAlert({
        title: 'Nueva licencia activada',
        severity: 'success',
        lines: [
          `Empresa: ${companyName}`,
          allowlistArea ? `Área: ${allowlistArea}` : null,
        ],
      }).catch(() => {})
    }
  } catch {
    // no bloqueante
  }
  return {ok:true}
}

async function remind(db) {
  let sent=0, errors=0, companyCursor
  for (;;) {
    let contracts = db.from('company_contracts').select('company_id,companies!inner(name,slug,sector,logo_url,primary_color,default_locale,is_active)')
      .eq('companies.is_active',true).order('company_id').range(0,99)
    if (companyCursor) contracts=contracts.gt('company_id',companyCursor)
    const page = await checked(contracts)
    for (const contract of page) {
      let cursor
      for (;;) {
        let query=tenantQuery(db,contract.company_id)('company_allowlist')
          .select('id,company_id,email,invitation_generation,invitation_timezone,activation_deadline,reminder_days,activation_days')
          .eq('status','pending').eq('delivery_status','sent').gt('activation_deadline',new Date().toISOString())
          .lt('activation_deadline',new Date(Date.now()+4*86400000).toISOString()).order('id').range(0,99)
        if (cursor) query=query.gt('id',cursor)
        const rows=await checked(query)
        for (const row of rows) {
          const days=remainingDays(row.activation_deadline,row.invitation_timezone)
          if (days>3 || days===row.activation_days || (days===2 && row.reminder_days===3) || (row.reminder_days!==null && days>=row.reminder_days)) continue
          try {
            await mail(contract.companies,row,days)
            await checked(tenantQuery(db,row.company_id)('company_allowlist').update({reminder_days:days})
              .eq('id',row.id).eq('invitation_generation',row.invitation_generation).eq('status','pending'))
            sent++
          } catch { errors++ }
        }
        if (rows.length<100) break
        cursor=rows.at(-1).id
      }
    }
    if (page.length<100) break
    companyCursor=page.at(-1).company_id
  }
  return {sent,errors}
}
module.exports={ invite,list,release,prepare,activate,remind,parseToken,signedToken,remainingDays }
