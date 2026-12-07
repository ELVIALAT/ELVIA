const express = require('express')
const request = require('supertest')
const {
  buildPlacementHrEmail,
  buildPlacementInternalEmail,
  buildPlacementDiplomaEmail,
} = require('../src/platform/email/tenancy')

const mockSendEmail = jest.fn(async () => ({ data: { id: 'em-1' }, error: null }))
let mockCurrentUser = { id: 'u-1', email: 'ana@empresa.com' }
let mockStaffRole = 'super_admin'

const mockState = {
  placementRow: null,
  profiles: [
    {
      id: 'u-1',
      nombre1: 'Ana',
      apellido1: 'Torres',
      email_principal: 'ana@empresa.com',
      company_id: '11111111-1111-4111-8111-111111111111',
      created_at: '2026-11-10T10:00:00Z',
      preferred_locale: 'es',
      role: 'user',
      suspended: false,
      companies: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Grupo Norte',
        logo_url: 'https://cdn.example.com/logo.png',
        primary_color: '#007A7D',
        default_locale: 'es',
        is_active: true,
      },
    },
    {
      id: 'hr-1',
      nombre1: 'Elena',
      apellido1: 'HR',
      email_principal: 'elena.hr@gruponorte.com',
      company_id: '11111111-1111-4111-8111-111111111111',
      role: 'company_admin',
      suspended: false,
    },
  ],
  allowlist: { id: 'al-1', activated_at: '2026-11-10T10:00:00Z', activated_user_id: 'u-1', status: 'activated' },
  contract: { company_id: '11111111-1111-4111-8111-111111111111', kam_id: 'kam-1', seat_count: 40, activated: 38 },
  kamAdmin: { id: 'kam-1', email: 'kam@elvia.lat', is_active: true },
  auditLogs: [],
}

function mockMakeQuery(table) {
  const filters = {}
  let action = 'select'
  let payload = null

  const execute = async () => {
    if (table === 'platform_audit_logs' && action === 'insert') {
      mockState.auditLogs.push(payload)
      return { data: null, error: null }
    }
    if (table === 'profiles') {
      if (action === 'select') {
        let rows = [...mockState.profiles]
        if (filters.id) rows = rows.filter((r) => r.id === filters.id)
        if (filters.id_in) rows = rows.filter((r) => filters.id_in.includes(r.id))
        if (filters.company_id) rows = rows.filter((r) => r.company_id === filters.company_id)
        if (filters.role) rows = rows.filter((r) => r.role === filters.role)
        if (filters.suspended !== undefined) rows = rows.filter((r) => r.suspended === filters.suspended)
        return { data: rows, error: null }
      }
    }
    if (table === 'company_allowlist') {
      return { data: [mockState.allowlist], error: null }
    }
    if (table === 'company_contracts') {
      if (filters.kam_id) {
        return {
          data: filters.kam_id === mockState.contract.kam_id
            ? [{
                company_id: '11111111-1111-4111-8111-111111111111',
                kam_id: 'kam-1',
                companies: { id: '11111111-1111-4111-8111-111111111111', name: 'Grupo Norte', slug: 'grupo-norte', sector: 'corporate', default_locale: 'es', is_active: true },
              }]
            : [],
          error: null,
        }
      }
      return { data: [mockState.contract], error: null }
    }
    if (table === 'company_portfolio') {
      return { data: [{ company_id: '11111111-1111-4111-8111-111111111111', seat_count: 40, activated: 38, has_contract: true }], error: null }
    }
    if (table === 'companies') {
      return {
        data: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Grupo Norte', slug: 'grupo-norte', sector: 'corporate', default_locale: 'es', is_active: true }],
        error: null,
      }
    }
    if (table === 'administrators') {
      return { data: [mockState.kamAdmin], error: null }
    }
    if (table === 'company_feedback') {
      if (action === 'select') return { data: [], error: null }
      return { data: [{ id: 'fb-1' }], error: null }
    }
    if (table === 'participant_placements') {
      if (action === 'select') {
        const list = mockState.placementRow ? [mockState.placementRow] : []
        return { data: list, error: null }
      }
      if (action === 'upsert') {
        mockState.placementRow = {
          id: 'pl-1',
          created_at: '2026-12-06T18:00:00Z',
          interested_in_90days: false,
          ninety_days_promo_code: null,
          ...mockState.placementRow,
          ...payload,
        }
        return { data: [mockState.placementRow], error: null }
      }
      if (action === 'update') {
        mockState.placementRow = { ...mockState.placementRow, ...payload }
        return { data: [mockState.placementRow], error: null }
      }
    }
    return { data: [], error: null }
  }

  const builder = {
    select: () => builder,
    insert: (p) => { action = 'insert'; payload = p; return builder },
    upsert: (p) => { action = 'upsert'; payload = p; return builder },
    update: (p) => { action = 'update'; payload = p; return builder },
    eq: (k, v) => { filters[k] = v; return builder },
    in: (k, v) => { filters[`${k}_in`] = v; return builder },
    limit: () => builder,
    order: () => builder,
    range: () => execute(),
    maybeSingle: async () => {
      const res = await execute()
      return { data: Array.isArray(res.data) ? (res.data[0] || null) : res.data, error: res.error }
    },
    single: async () => {
      const res = await execute()
      return { data: Array.isArray(res.data) ? res.data[0] : res.data, error: res.error }
    },
    then: (resolve, reject) => execute().then(resolve, reject),
  }
  return builder
}

jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = mockCurrentUser
  next()
})

jest.mock('../src/middleware/requireStaffPermission', () => () => (req, _res, next) => {
  req.staffRole = mockStaffRole
  next()
})

jest.mock('../src/modules/tenancy/tenancy.client', () => ({
  getClient: () => ({ from: (...args) => mockMakeQuery(...args) }),
}))

jest.mock('../src/lib/supabase', () => ({
  supabaseAdmin: { from: (...args) => mockMakeQuery(...args) },
  supabase: { from: (...args) => mockMakeQuery(...args) },
}))

jest.mock('../src/platform/email/client', () => {
  const actual = jest.requireActual('../src/platform/email/client')
  return {
    ...actual,
    resend: { emails: { send: (...args) => mockSendEmail(...args) } },
    SUCCESS_FROM_EMAIL: 'Éxito ELVIA <exito@elvia.lat>',
  }
})

const placementsRouter = require('../src/modules/tenancy/placements.routes')
const adminPlacementsRouter = require('../src/modules/admin/admin.placements')

describe('Emails de recolocación, privacidad HR y Diploma ELVIA', () => {
  test('buildPlacementHrEmail comparte nombre solo si shareNameWithHr=true y JAMÁS expone nueva empresa, cargo o salario', () => {
    const named = buildPlacementHrEmail({
      participantName: 'Lucía Mendoza',
      shareNameWithHr: true,
      companyName: 'Grupo Industrial Norte',
      primaryColor: '#007A7D',
      locale: 'es',
    })
    expect(named.subject).toContain('Grupo Industrial Norte')
    expect(named.html).toContain('Lucía Mendoza')
    expect(named.html).toContain('estricta confidencialidad')
    expect(named.html).not.toContain('ELVIA\u00AE')

    const anon = buildPlacementHrEmail({
      participantName: 'Lucía Mendoza',
      shareNameWithHr: false,
      companyName: 'Grupo Industrial Norte',
      locale: 'es',
    })
    expect(anon.html).toContain('Un participante de tu cohorte')
    expect(anon.html).not.toContain('Lucía Mendoza')
    expect(anon.text).not.toContain('Lucía Mendoza')
  })

  test('buildPlacementDiplomaEmail celebra en español neutro / inglés sin mencionar outplacement ni ELVIA®', () => {
    const esMail = buildPlacementDiplomaEmail({
      participantName: 'Carlos Ortega',
      companyName: 'ACME LATAM',
      completedDate: '2026-12-06',
      locale: 'es',
    })
    expect(esMail.subject).toContain('Carlos Ortega')
    expect(esMail.html).toContain('CERTIFICADO DE CULMINACIÓN')
    expect(esMail.html).toContain('Carlos Ortega')
    expect(esMail.html).not.toMatch(/outplacement/i)
    expect(esMail.html).not.toContain('ELVIA\u00AE')

    const enMail = buildPlacementDiplomaEmail({
      participantName: 'Carlos Ortega',
      companyName: 'ACME LATAM',
      completedDate: '2026-12-06',
      locale: 'en',
    })
    expect(enMail.html).toContain('CERTIFICATE OF COMPLETION')
    expect(enMail.html).toContain('CONNECT YOUR PRESENT WITH THE FUTURE YOU WANT')
    expect(enMail.html).not.toMatch(/outplacement/i)
  })

  test('buildPlacementInternalEmail distingue nueva colocación vs solicitud 90Days y escapa HTML', () => {
    const placed = buildPlacementInternalEmail({
      participantName: 'Ana <script>x</script>',
      participantEmail: 'ana@correo.com',
      companyName: 'Banco Sur',
      outcomeType: 'employment',
      newCompany: 'Fintech Nova',
      newRole: 'VP Producto',
      city: 'CDMX',
      startDate: '2027-01-15',
      daysInProgram: 24,
      eventKind: 'placed',
    })
    expect(placed.subject).toContain('Nueva colocación registrada')
    expect(placed.html).not.toContain('<script>')
    expect(placed.html).toContain('Fintech Nova')
    expect(placed.html).toContain('24 días')

    const ninety = buildPlacementInternalEmail({
      participantName: 'Ana',
      companyName: 'Banco Sur',
      interestedIn90Days: true,
      promoCode: 'ELVIA90-A1B2C3',
      eventKind: '90days_interest',
    })
    expect(ninety.subject).toContain('ELVIA 90Days')
    expect(ninety.html).toContain('ELVIA90-A1B2C3')
  })
})

describe('Rutas de recolocación, notificaciones y Recolocados Admin', () => {
  let app

  beforeEach(() => {
    jest.clearAllMocks()
    mockCurrentUser = { id: 'u-1', email: 'ana@empresa.com' }
    mockStaffRole = 'super_admin'
    mockState.placementRow = null
    mockState.auditLogs = []

    app = express()
    app.use(express.json())
    app.use('/api/program', placementsRouter)
    app.use('/api/admin', (req, _res, next) => {
      req.user = mockCurrentUser
      next()
    }, adminPlacementsRouter)
  })

  test('flujo completo: registra colocación + dispara 3 correos confidenciales + feedback + interés 90Days + reporte cliente sin salario', async () => {
    const saveRes = await request(app)
      .post('/api/program/participant/placement')
      .send({
        outcome_type: 'employment',
        new_company: 'Fintech Nova',
        new_role: 'Directora de Producto',
        city: 'Ciudad de México',
        country: 'México',
        work_modality: 'hybrid',
        start_date: '2027-01-15',
        currency: 'MXN',
        base_salary: 145000,
        salary_period: 'monthly',
        bonus_variable: 200000,
        benefits_summary: 'SGMM y acciones',
        discovery_channel: 'elvia',
        share_name_with_hr: true,
      })

    expect(saveRes.status).toBe(200)
    expect(saveRes.body.placement.new_company).toBe('Fintech Nova')
    expect(saveRes.body.notifications).toEqual({
      diplomaSent: true,
      hrNotified: true,
      internalNotified: true,
    })

    // Verifica que el correo enviado a RR. HH. jamás expone salario ni nueva empresa/cargo
    const hrCall = mockSendEmail.mock.calls.find((c) => c[0].to === 'elena.hr@gruponorte.com')
    expect(hrCall).toBeTruthy()
    expect(hrCall[0].html).toContain('Ana Torres')
    expect(hrCall[0].html).not.toContain('Fintech Nova')
    expect(hrCall[0].html).not.toContain('145000')
    expect(hrCall[0].html).not.toContain('Directora de Producto')

    // Verifica que el correo de Diploma usa alias SUCCESS_FROM_EMAIL
    const diplomaCall = mockSendEmail.mock.calls.find((c) => c[0].to === 'ana@empresa.com')
    expect(diplomaCall).toBeTruthy()
    expect(diplomaCall[0].from).toContain('exito@elvia.lat')

    // Encuesta final
    const fbRes = await request(app)
      .post('/api/program/participant/placement/feedback')
      .send({ satisfaction_score: 5, nps_score: 10, satisfaction_comment: 'Excelente guía' })
    expect(fbRes.status).toBe(200)
    expect(fbRes.body.placement.satisfaction_score).toBe(5)

    // Interés en 90Days
    const ninetyRes = await request(app)
      .post('/api/program/participant/placement/90days-interest')
      .send({})
    expect(ninetyRes.status).toBe(200)
    expect(ninetyRes.body.placement.interested_in_90days).toBe(true)
    expect(ninetyRes.body.placement.ninety_days_promo_code).toMatch(/^ELVIA90-/)

    // Admin Recolocados (KAM ve email enmascarado y sus cuentas asignadas)
    mockCurrentUser = { id: 'kam-1', email: 'kam@elvia.lat' }
    mockStaffRole = 'kam'
    const adminList = await request(app).get('/api/admin/placements')
    expect(adminList.status).toBe(200)
    expect(adminList.body.summary.total).toBe(1)
    expect(adminList.body.summary.interested90DaysCount).toBe(1)
    expect(adminList.body.placements[0].participant_email).toBe('a***@empresa.com')

    // Reporte para cliente jamás filtra nueva empresa, cargo, salario ni email
    const reportRes = await request(app)
      .get('/api/admin/placements/client-report/11111111-1111-4111-8111-111111111111')
    expect(reportRes.status).toBe(200)
    expect(reportRes.body.metrics.totalPlaced).toBe(1)
    expect(reportRes.body.authorizedParticipants).toHaveLength(1)
    expect(reportRes.body.authorizedParticipants[0].displayName).toBe('Ana Torres')
    const serialized = JSON.stringify(reportRes.body)
    expect(serialized).not.toContain('Fintech Nova')
    expect(serialized).not.toContain('Directora de Producto')
    expect(serialized).not.toContain('145000')
    expect(serialized).not.toContain('ana@empresa.com')
  })
})
