jest.mock('../../src/platform/email/client', () => ({
  resend: {emails:{send:jest.fn()}}, FROM_EMAIL:'test@example.org', escapeHtml: s => String(s ?? ''),
}))
const {send} = require('../../src/platform/email/client').resend.emails
const { signedToken, parseToken, invite, remainingDays, activate, remind } = require('../../src/modules/tenancy/managedLicenses.service')
const companyId='00000000-0000-4000-8000-000000000001'
const id='00000000-0000-4000-8000-000000000002'
const generation='00000000-0000-4000-8000-000000000003'
const key='only-for-tests'
const row={company_id:companyId,id,invitation_generation:generation,email:'sample@example.org',activation_days:10}
function chain(response) {
  const query={then:(yes,no)=>Promise.resolve(response).then(yes,no)}
  for (const name of ['select','eq','maybeSingle','single','update','is']) query[name]=jest.fn(()=>query)
  return query
}
const company=()=>chain({data:{name:'Prueba',slug:'prueba',sector:'corporate'}})
beforeEach(()=>{jest.resetAllMocks(); process.env.SUPABASE_SERVICE_ROLE_KEY=key})

test('el enlace solo permite canjear la asignación de la empresa que lo emitió',async()=>{
  const token=signedToken(companyId,id,generation,key)
  expect(parseToken(token,key)).toEqual({companyId,id,generation})
  expect(()=>parseToken(token.replace(companyId,id),key)).toThrow('válida')
  const db={rpc:jest.fn()}
  await expect(activate(db,token.replace(generation,id),'actor')).rejects.toThrow('válida')
  expect(db.rpc).not.toHaveBeenCalled()
})
test('una fila ya enviada no dispara correos; otra genera su enlace con clave de idempotencia',async()=>{
  const rpc=jest.fn()
    .mockReturnValueOnce(chain({data:{...row,invitation_sent_at:'2026-12-01'}}))
    .mockReturnValueOnce(chain({data:row}))
    .mockReturnValueOnce(chain({data:null}))
  send.mockResolvedValue({data:{id:'accepted'}})
  const data=await invite({from:company,rpc},companyId,'admin',[{email:'old@example.org'},{email:row.email}])
  expect(data.results.map(result=>result.status)).toEqual(['already_sent','sent'])
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0][0].text).toContain('#licencia='+signedToken(companyId,id,generation,key))
  expect(send.mock.calls[0][1].idempotencyKey).toContain(generation)
  expect(rpc.mock.calls[2][0]).toBe('record_company_invitation_sent')
})
test('un error del proveedor no cuenta como invitación enviada',async()=>{
  const failed=chain({data:null})
  const db={from:jest.fn().mockImplementationOnce(company).mockReturnValueOnce(failed),
    rpc:jest.fn().mockReturnValue(chain({data:row}))}
  send.mockResolvedValue({error:{message:'invalid'}})
  expect((await invite(db,companyId,'admin',[{email:row.email}])).results[0].status).toBe('error')
  expect(failed.update).toHaveBeenCalledWith({delivery_status:'failed'})
  expect(db.rpc).toHaveBeenCalledTimes(1)
})
test('el contador usa la fecha de la zona del contrato, incluyendo fines de semana',()=>{
  expect(remainingDays('2026-12-07T05:50:00Z','America/Mexico_City',new Date('2026-12-05T06:01:00Z'))).toBe(1)
})

test('la validación de /invitations/prepare exige token y contraseña >= 8 caracteres en español (Zod v4)', () => {
  const { validate } = require('../../src/middleware/validate')
  const { prepareSchema } = require('../../src/modules/tenancy/managedLicenses.schemas')

  const runPrepare = (body) => {
    let nextCalled = false
    let statusCode = null
    let jsonBody = null
    const res = {
      status(c) { statusCode = c; return this },
      json(b) { jsonBody = b; return this },
    }
    validate(prepareSchema)({ body }, res, () => { nextCalled = true })
    return { nextCalled, statusCode, jsonBody }
  }

  const empty = runPrepare({})
  expect(empty.nextCalled).toBe(false)
  expect(empty.statusCode).toBe(400)
  expect(empty.jsonBody.mensaje).toContain('Falta el enlace de activación.')
  expect(empty.jsonBody.mensaje).not.toMatch(/Invalid input|expected string/i)

  const shortPwd = runPrepare({ token: 'abc', password: '1234567' })
  expect(shortPwd.nextCalled).toBe(false)
  expect(shortPwd.statusCode).toBe(400)
  expect(shortPwd.jsonBody.mensaje).toContain('La contraseña debe tener al menos 8 caracteres.')
})

test('activate guarda preferredLocale en profiles cuando el tenant permite override', async () => {
  const token = signedToken(companyId, id, generation, key)
  const profileUpdate = chain({ data: null, error: null })
  const db = {
    rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    from: jest.fn((table) => {
      if (table === 'companies') return chain({ data: { allow_user_locale_override: true }, error: null })
      return profileUpdate
    }),
  }
  await activate(db, token, 'user-1', 'en')
  expect(profileUpdate.update).toHaveBeenCalledWith({ preferred_locale: 'en' })
})

test('activate NO sobreescribe preferred_locale si el tenant bloquea override', async () => {
  const token = signedToken(companyId, id, generation, key)
  const profileUpdate = chain({ data: null, error: null })
  const db = {
    rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    from: jest.fn((table) => {
      if (table === 'companies') return chain({ data: { allow_user_locale_override: false }, error: null })
      return profileUpdate
    }),
  }
  await activate(db, token, 'user-1', 'en')
  expect(profileUpdate.update).not.toHaveBeenCalled()
})

test('activate falla cerrado si falla la lectura del tenant o no se envía preferredLocale', async () => {
  const token = signedToken(companyId, id, generation, key)
  const profileUpdate = chain({ data: null, error: null })
  const dbFailRead = {
    rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    from: jest.fn((table) => {
      if (table === 'companies') return chain({ data: null, error: { code: '500', message: 'db error' } })
      return profileUpdate
    }),
  }
  await expect(activate(dbFailRead, token, 'user-1', 'en')).resolves.toEqual({ ok: true })
  expect(profileUpdate.update).not.toHaveBeenCalled()

  const dbNoLocale = {
    rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    from: jest.fn(),
  }
  await expect(activate(dbNoLocale, token, 'user-1')).resolves.toEqual({ ok: true })
  expect(dbNoLocale.from).not.toHaveBeenCalled()
})

test('activate continúa ok si falla el update opcional de preferred_locale', async () => {
  const token = signedToken(companyId, id, generation, key)
  const profileUpdate = chain({ data: null, error: { code: '42501', message: 'rls' } })
  const db = {
    rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
    from: jest.fn((table) => {
      if (table === 'companies') return chain({ data: { allow_user_locale_override: true }, error: null })
      return profileUpdate
    }),
  }
  await expect(activate(db, token, 'user-1', 'en')).resolves.toEqual({ ok: true })
  expect(profileUpdate.update).toHaveBeenCalledWith({ preferred_locale: 'en' })
})

test('invite envía email en inglés cuando la empresa tiene default_locale "en" y en español por defecto', async () => {
  const companyEn = () => chain({ data: { name: 'Acme Corp', slug: 'acme', sector: 'corporate', default_locale: 'en' } })
  const rpcEn = jest.fn()
    .mockReturnValueOnce(chain({ data: row }))
    .mockReturnValueOnce(chain({ data: null }))
  send.mockResolvedValue({ data: { id: 'ok-en' } })

  const resEn = await invite({ from: companyEn, rpc: rpcEn }, companyId, 'admin', [{ email: row.email, nombre: 'Jane' }])
  expect(resEn.results[0].status).toBe('sent')
  expect(send.mock.calls[0][0].subject).toContain('Activate your career transition program')
  expect(send.mock.calls[0][0].html).toContain('10 calendar days')
  expect(send.mock.calls[0][0].html).toContain('Activate my ELVIA account')

  jest.clearAllMocks()
  const companyEs = () => chain({ data: { name: 'Acme Corp', slug: 'acme', sector: 'corporate' } })
  const rpcEs = jest.fn()
    .mockReturnValueOnce(chain({ data: row }))
    .mockReturnValueOnce(chain({ data: null }))
  send.mockResolvedValue({ data: { id: 'ok-es' } })

  const resEs = await invite({ from: companyEs, rpc: rpcEs }, companyId, 'admin', [{ email: row.email, nombre: 'Ana' }])
  expect(resEs.results[0].status).toBe('sent')
  expect(send.mock.calls[0][0].subject).toContain('Activa tu programa de transición profesional')
  expect(send.mock.calls[0][0].html).toContain('10 días calendario')
})

test('remind respeta default_locale "en" en los recordatorios de vencimiento', async () => {
  const deadlineSoon = new Date(Date.now() + 2 * 86400000).toISOString()
  const contractsPage = [{
    company_id: companyId,
    companies: { name: 'Global Co', slug: 'global', sector: 'corporate', default_locale: 'en', is_active: true },
  }]
  const allowlistRows = [{
    id,
    company_id: companyId,
    email: 'remind@example.org',
    invitation_generation: generation,
    invitation_timezone: 'America/Mexico_City',
    activation_deadline: deadlineSoon,
    reminder_days: null,
    activation_days: 10,
  }]
  const updateChain = chain({ data: null, error: null })
  const db = {
    from: jest.fn((table) => {
      if (table === 'company_contracts') {
        const q = chain({ data: contractsPage, error: null })
        q.gt = jest.fn(() => q)
        q.order = jest.fn(() => q)
        q.range = jest.fn(() => q)
        return q
      }
      if (table === 'company_allowlist') {
        const q = chain({ data: allowlistRows, error: null })
        for (const m of ['gt', 'lt', 'order', 'range']) q[m] = jest.fn(() => q)
        q.update = jest.fn(() => updateChain)
        return q
      }
      return chain({ data: null, error: null })
    }),
  }
  send.mockResolvedValue({ data: { id: 'rem-en' } })

  const result = await remind(db)
  expect(result).toEqual({ sent: 1, errors: 0 })
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0][0].subject).toContain('Reminder: activate your ELVIA career support license')
  expect(send.mock.calls[0][0].html).toContain('calendar days')
})
