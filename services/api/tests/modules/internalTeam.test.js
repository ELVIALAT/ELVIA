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
function query(data) {
  const q = { then(resolve) { return resolve({ data, error: null }) } }
  for (const method of ['select','eq','in','upsert','update','maybeSingle','single']) q[method] = jest.fn(() => q)
  db.from.mockReturnValueOnce(q)
  return q
}

beforeEach(() => {
  jest.resetAllMocks()
  process.env.SUPABASE_URL = 'https://staging.example.org'
})

test('el formulario no puede otorgar super_admin ni permisos libres', async () => {
  await request(app).post('/team').send({ nombre: 'T', role: 'super_admin', email: member.email }).expect(400)
  await request(app).patch('/team/' + member.id).send({ permissions: { all: true } }).expect(400)
  expect(db.from).not.toHaveBeenCalled()
})

test('un reintento del alta no genera un correo ni sobreescribe un perfil existente', async () => {
  query(member)
  await request(app).post('/team').send({ nombre: 'T', role: 'marketing', email: member.email }).expect(409)
  expect(db.auth.admin.createUser).not.toHaveBeenCalled()
  expect(resend.emails.send).not.toHaveBeenCalled()
})

test('cambiar permisos sólo alcanza filas gestionables', async () => {
  const q = query(null)
  await request(app).patch('/team/' + member.id).send({ is_active: false }).expect(404)
  expect(q.in).toHaveBeenCalledWith('role', ['kam', 'marketing', 'support'])
})

test('no envía un enlace generado para una identidad distinta', async () => {
  query(member)
  db.auth.admin.generateLink.mockResolvedValueOnce({ data: { user: { id: 'other' }, properties: { action_link: 'https://staging.example.org/link' } } })
  await request(app).post('/team/' + member.id + '/invitation').expect(503)
  expect(resend.emails.send).not.toHaveBeenCalled()
})

test('Marketing consulta sólo claves SEO con rol habilitado y no escribe configuración fuera de ellas', async () => {
  const actor = query({ id: member.id })
  const config = query([])
  await request(app).get('/marketing/seo').expect(200)
  expect(actor.eq).toHaveBeenCalledWith('id', 'actor')
  expect(actor.eq).toHaveBeenCalledWith('is_active', true)
  expect(actor.in).toHaveBeenCalledWith('role', ['marketing', 'super_admin'])
  expect(config.in).toHaveBeenCalledWith('config_key', ['seo_title', 'seo_meta_description'])
  query({ id: member.id })
  await request(app).put('/marketing/seo').send({ config_key: 'franchises_enabled', config_value: 'true' }).expect(400)
  expect(db.from).toHaveBeenCalledTimes(3)
})

test('una cuenta excluida pierde acceso al endpoint incluso con sesión previa', async () => {
  query(null)
  await request(app).get('/marketing/seo').expect(403)
  expect(db.from).toHaveBeenCalledTimes(1)
})
