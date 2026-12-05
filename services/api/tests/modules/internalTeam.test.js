const express = require('express')
const request = require('supertest')
jest.mock('../../src/lib/supabase', () => ({ supabaseAdmin: {
  from: jest.fn(), auth: { admin: { createUser: jest.fn(), generateLink: jest.fn() } },
} }))
jest.mock('../../src/platform/email/client', () => ({
  resend: { emails: { send: jest.fn() } }, FROM_EMAIL: 'ELVIA', escapeHtml: value => value,
}))
const { supabaseAdmin: db } = require('../../src/lib/supabase')
const { resend } = require('../../src/platform/email/client')
const team = require('../../src/modules/admin/admin.team')
const marketing = require('../../src/modules/admin/admin.marketing')

const app = express()
app.use(express.json())
app.use((req, res, next) => { req.user = { id: 'actor' }; next() })
app.use('/team', team)
app.use('/marketing', marketing)

const member = { id: 'b0ef0fb7-4a71-4ed0-808b-bfe4b87f5ed3', email: 'staff@example.org', nombre: 'Equipo', role: 'kam', is_active: true }
function makeQuery(data) {
  const q = { then(resolve) { return resolve({ data, error: null }) } }
  for (const method of ['select','eq','in','upsert','update','insert','order','range','maybeSingle','single']) q[method] = jest.fn(() => q)
  return q
}
function query(data) {
  const q = makeQuery(data)
  db.from.mockReturnValueOnce(q)
  return q
}

beforeEach(() => {
  jest.resetAllMocks()
  db.from.mockImplementation(() => makeQuery(null))
  process.env.SUPABASE_URL = 'https://staging.example.org'
})

test('el formulario no puede otorgar super_admin ni permisos libres e impide auto-modificación', async () => {
  await request(app).post('/team').send({ nombre: 'T', role: 'super_admin', email: member.email }).expect(400)
  await request(app).patch('/team/' + member.id).send({ permissions: { all: true } }).expect(400)
  const selfRes = await request(app).patch('/team/actor').send({ is_active: false }).expect(400)
  expect(selfRes.body.error).toMatch(/propia cuenta/i)
  expect(db.from).not.toHaveBeenCalled()
})

test.each(['customer_success', 'support', 'finance'])('POST /team acepta el rol interno %s y registra auditoría team.invited', async (newRole) => {
  query(null) // existing administrator lookup
  db.auth.admin.createUser.mockResolvedValueOnce({ data: { user: { id: member.id } }, error: null })
  query({ ...member, role: newRole }) // upsert administrator
  db.auth.admin.generateLink.mockResolvedValueOnce({
    data: { user: { id: member.id }, properties: { action_link: 'https://staging.example.org/verify' } },
    error: null,
  })
  resend.emails.send.mockResolvedValueOnce({ data: { id: 'mail-1' }, error: null })
  query(null) // update invitation_sent_at
  const auditQ = query(null) // platform_audit_logs insert

  const res = await request(app).post('/team').send({ nombre: 'Nuevo Staff', role: newRole, email: member.email }).expect(201)
  expect(res.body.sent).toBe(true)
  expect(auditQ.insert).toHaveBeenCalledWith(expect.objectContaining({
    category: 'team',
    action: 'team.invited',
    target_id: member.id,
  }))
})

test('un reintento del alta no genera un correo ni sobreescribe un perfil existente', async () => {
  query(member)
  await request(app).post('/team').send({ nombre: 'T', role: 'marketing', email: member.email }).expect(409)
  expect(db.auth.admin.createUser).not.toHaveBeenCalled()
  expect(resend.emails.send).not.toHaveBeenCalled()
})

test('cambiar permisos sólo alcanza los 5 roles gestionables', async () => {
  const q = query(null)
  await request(app).patch('/team/' + member.id).send({ is_active: false }).expect(404)
  expect(q.in).toHaveBeenCalledWith('role', ['kam', 'customer_success', 'support', 'marketing', 'finance'])
})

test('no envía un enlace generado para una identidad distinta', async () => {
  query(member)
  db.auth.admin.generateLink.mockResolvedValueOnce({ data: { user: { id: 'other' }, properties: { action_link: 'https://staging.example.org/link' } } })
  await request(app).post('/team/' + member.id + '/invitation').expect(503)
  expect(resend.emails.send).not.toHaveBeenCalled()
})

test('GET /marketing/seo permite super_admin, marketing, kam y customer_success; PUT /marketing/seo exige marketing:manage', async () => {
  for (const allowedRole of ['super_admin', 'marketing', 'kam', 'customer_success']) {
    const actor = query({ role: allowedRole, is_active: true })
    const config = query([])
    await request(app).get('/marketing/seo').expect(200)
    expect(actor.eq).toHaveBeenCalledWith('id', 'actor')
    expect(actor.eq).toHaveBeenCalledWith('is_active', true)
    expect(config.in).toHaveBeenCalledWith('config_key', ['seo_title', 'seo_meta_description'])
  }

  // KAM carece de marketing:manage -> 403 en PUT /marketing/seo
  query({ role: 'kam', is_active: true })
  query(null) // audit permission_denied
  await request(app).put('/marketing/seo').send({ config_key: 'seo_title', config_value: 'Nuevo' }).expect(403)

  // Marketing no puede escribir claves fuera de SEO -> 400
  query({ role: 'marketing', is_active: true })
  await request(app).put('/marketing/seo').send({ config_key: 'franchises_enabled', config_value: 'true' }).expect(400)
})

test('una cuenta excluida pierde acceso al endpoint incluso con sesión previa', async () => {
  query(null)
  await request(app).get('/marketing/seo').expect(403)
  expect(db.from).toHaveBeenCalledTimes(1)
})
