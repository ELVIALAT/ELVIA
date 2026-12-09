// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor, fireEvent, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import i18n from '../../../i18n'
import B2BSupportTab from './B2BSupportTab'
import { SupportBox, Tickets } from '../../../features/contracts/ProgramTools'
import { toast } from 'react-hot-toast'

const makeDb = () => ({
  auth: {
    getSession: vi.fn().mockResolvedValue({
      data: { session: { access_token: 'test-token-phase4' } },
    }),
  },
})

const SAMPLE_AGENTS = [
  { id: 'adm-1', nombre: 'Ana Soporte', email: 'ana@elvia.lat' },
]

const SAMPLE_TICKETS = [
  {
    id: '11111111-2222-3333-4444-555555555555',
    company_id: 'co-acme',
    companies: { name: 'Acme LATAM', slug: 'acme-latam' },
    status: 'open',
    category: 'technical_issue',
    priority: 'urgent',
    sla_state: 'breached',
    assigned_to: null,
    assigned_admin: null,
    requester_name: 'Laura Gómez',
    requester_email: 'laura@acme.com',
    subject: 'Error al descargar reporte mensual PDF',
    description: 'Al hacer clic en Descargar PDF en Chrome no inicia la descarga.',
    created_at: '2026-12-05T10:00:00.000Z',
    notified_at: '2026-12-05T10:01:00.000Z',
  },
  {
    id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    company_id: 'co-beta',
    companies: { name: 'Beta Corp', slug: 'beta-corp' },
    status: 'working',
    category: 'operational_doubt',
    priority: 'normal',
    sla_state: 'on_track',
    assigned_to: 'adm-1',
    assigned_admin: { id: 'adm-1', nombre: 'Ana Soporte' },
    subject: 'Duda sobre vigencia de licencias',
    created_at: '2026-12-05T11:00:00.000Z',
    attended_at: '2026-12-05T11:15:00.000Z',
    notified_at: '2026-12-05T11:01:00.000Z',
  },
]

const SAMPLE_MESSAGES = [
  {
    id: 'msg-1',
    author_type: 'hr_requester',
    author_label: 'Laura Gómez',
    is_internal: false,
    body: 'Adjunto detalle: ocurre en Chrome 130.',
    created_at: '2026-12-05T10:05:00.000Z',
  },
  {
    id: 'msg-2',
    author_type: 'elvia_staff',
    author_label: 'Ana Soporte',
    is_internal: true,
    body: 'Revisando logs de pdf.js con ingeniería.',
    created_at: '2026-12-05T10:15:00.000Z',
  },
  {
    id: 'msg-3',
    author_type: 'elvia_staff',
    author_label: 'Ana Soporte',
    is_internal: false,
    email_sent_at: '2026-12-05T10:20:00.000Z',
    body: 'Hola Laura, ya estamos revisando el comportamiento en Chrome.',
    created_at: '2026-12-05T10:20:00.000Z',
  },
]

describe('Phase 4 — Smart Support L1 (HR) & Helpdesk L2 (Admin)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('es')
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('B2BSupportTab renderiza KPIs, badges SLA/prioridad/categoría, abre drawer L2, distingue notas internas, usa Copilot IA y envía respuesta', async () => {
    let msgCounter = 0
    const fetchMock = vi.fn(async (url, init = {}) => {
      const u = String(url)
      if (u.includes('/api/program/admin/support-agents')) {
        return { ok: true, json: async () => ({ agents: SAMPLE_AGENTS }) }
      }
      if (u.includes('/api/program/admin/tickets-summary')) {
        return {
          ok: true,
          json: async () => ({
            openCount: 4,
            workingCount: 2,
            slaRiskCount: 3,
            slaBreachedCount: 1,
            unassignedCount: 2,
          }),
        }
      }
      if (u.includes('/api/program/admin/tickets?') && (!init.method || init.method === 'GET')) {
        return { ok: true, json: async () => ({ tickets: SAMPLE_TICKETS }) }
      }
      if (u.endsWith('/messages') && (!init.method || init.method === 'GET')) {
        return { ok: true, json: async () => ({ messages: SAMPLE_MESSAGES }) }
      }
      if (u.endsWith('/copilot') && init.method === 'POST') {
        return {
          ok: true,
          json: async () => ({ draft: 'Hola Laura, hemos aplicado la corrección en la exportación PDF. ¿Podrías probar nuevamente?' }),
        }
      }
      if (u.endsWith('/messages') && init.method === 'POST') {
        const body = JSON.parse(init.body)
        msgCounter += 1
        return {
          ok: true,
          json: async () => ({
            message: {
              id: `msg-new-${msgCounter}`,
              author_type: 'elvia_staff',
              author_label: 'Equipo ELVIA',
              is_internal: Boolean(body.is_internal),
              email_sent_at: body.is_internal ? null : '2026-12-05T12:00:00.000Z',
              body: body.body,
              created_at: '2026-12-05T12:00:00.000Z',
            },
            ticket: body.next_status ? { ...SAMPLE_TICKETS[0], status: body.next_status } : undefined,
          }),
        }
      }
      return { ok: true, json: async () => ({}) }
    })
    global.fetch = fetchMock

    render(
      <B2BSupportTab
        db={makeDb()}
        API_URL="https://api.example.test"
        theme="dark"
        role="super_admin"
      />
    )

    // Esperar tickets y validar KPIs y badges
    await waitFor(() => expect(screen.getByText('Acme LATAM')).toBeTruthy())
    expect(screen.getByText('SLA vencido / en riesgo')).toBeTruthy()
    expect(screen.getByText('SLA vencido')).toBeTruthy()
    expect(screen.getAllByText('Urgente').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Incidencia técnica').length).toBeGreaterThanOrEqual(1)

    // Abrir Helpdesk Detail Drawer del primer ticket
    const openButtons = screen.getAllByRole('button', { name: /Abrir mesa de ayuda/i })
    fireEvent.click(openButtons[0])

    const dialog = await screen.findByRole('dialog', { name: /Detalle del ticket/i })
    await waitFor(() => {
      expect(within(dialog).getByText('Revisando logs de pdf.js con ingeniería.')).toBeTruthy()
    })

    // Distingue nota interna vs respuesta enviada al cliente
    expect(within(dialog).getByText(/Nota interna · Invisible para RR\. HH\./i)).toBeTruthy()
    expect(within(dialog).getByText('Enviado al cliente')).toBeTruthy()

    // Llamar Copilot L2 IA
    fireEvent.click(within(dialog).getByRole('button', { name: /Sugerir respuesta con IA/i }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.example.test/api/program/admin/tickets/11111111-2222-3333-4444-555555555555/copilot',
        expect.objectContaining({ method: 'POST' })
      )
    })

    const textarea = within(dialog).getByLabelText(/Mensaje del ticket/i)
    await waitFor(() => {
      expect(textarea.value).toContain('hemos aplicado la corrección en la exportación PDF')
    })

    // Enviar respuesta externa
    fireEvent.click(within(dialog).getByRole('button', { name: /^Enviar respuesta$/i }))
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.example.test/api/program/admin/tickets/11111111-2222-3333-4444-555555555555/messages',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            body: 'Hola Laura, hemos aplicado la corrección en la exportación PDF. ¿Podrías probar nuevamente?',
            is_internal: false,
            next_status: 'working',
          }),
        })
      )
    })

    // Cambiar a nota interna y guardar
    fireEvent.click(within(dialog).getByRole('button', { name: /Nota interna privada/i }))
    fireEvent.change(textarea, { target: { value: 'Seguimiento interno para QA.' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /Guardar nota interna/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.example.test/api/program/admin/tickets/11111111-2222-3333-4444-555555555555/messages',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            body: 'Seguimiento interno para QA.',
            is_internal: true,
          }),
        })
      )
    })
  })

  it('B2BSupportTab con role="kam" oculta respuesta externa y Copilot IA, restringiendo a nota interna privada', async () => {
    const fetchMock = vi.fn(async (url, init = {}) => {
      const u = String(url)
      if (u.includes('/api/program/admin/support-agents')) {
        return { ok: true, json: async () => ({ agents: SAMPLE_AGENTS }) }
      }
      if (u.includes('/api/program/admin/tickets-summary')) {
        return {
          ok: true,
          json: async () => ({
            openCount: 4,
            workingCount: 2,
            slaRiskCount: 3,
            slaBreachedCount: 1,
            unassignedCount: 2,
          }),
        }
      }
      if (u.includes('/api/program/admin/tickets?') && (!init.method || init.method === 'GET')) {
        return { ok: true, json: async () => ({ tickets: [SAMPLE_TICKETS[0]] }) }
      }
      if (u.endsWith('/messages') && (!init.method || init.method === 'GET')) {
        return { ok: true, json: async () => ({ messages: SAMPLE_MESSAGES }) }
      }
      if (u.endsWith('/messages') && init.method === 'POST') {
        const body = JSON.parse(init.body)
        return {
          ok: true,
          json: async () => ({
            message: {
              id: 'msg-kam',
              author_type: 'elvia_staff',
              author_label: 'KAM ELVIA',
              is_internal: true,
              body: body.body,
              created_at: '2026-12-05T12:10:00.000Z',
            },
          }),
        }
      }
      return { ok: true, json: async () => ({}) }
    })
    global.fetch = fetchMock

    render(
      <B2BSupportTab
        db={makeDb()}
        API_URL="https://api.example.test"
        theme="light"
        role="kam"
      />
    )

    await waitFor(() => expect(screen.getByText('Acme LATAM')).toBeTruthy())

    // Botones de gestión rápida ocultos para KAM
    expect(screen.queryByRole('button', { name: /Marcar en atención/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Resolver$/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Abrir mesa de ayuda/i }))
    const dialog = await screen.findByRole('dialog', { name: /Detalle del ticket/i })

    await waitFor(() => {
      expect(within(dialog).getByText('Nota interna privada')).toBeTruthy()
    })

    // Sin controles de respuesta al cliente ni Copilot IA ni selects de prioridad/asignación
    expect(within(dialog).queryByRole('button', { name: /Respuesta al cliente/i })).toBeNull()
    expect(within(dialog).queryByRole('button', { name: /Sugerir respuesta con IA/i })).toBeNull()
    expect(within(dialog).queryByLabelText(/Prioridad del ticket/i)).toBeNull()
    expect(within(dialog).queryByLabelText(/Analista asignado/i)).toBeNull()

    fireEvent.change(within(dialog).getByLabelText(/Mensaje del ticket/i), {
      target: { value: 'Contexto comercial del cliente.' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /Guardar nota interna/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.example.test/api/program/admin/tickets/11111111-2222-3333-4444-555555555555/messages',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            body: 'Contexto comercial del cliente.',
            is_internal: true,
          }),
        })
      )
    })
  })

  it('SupportBox ejecuta triage IA L1, permite autoresolverse y también escalar creando ticket con category y ai_triage_attempted', async () => {
    const onChange = vi.fn()
    const fetchMock = vi.fn(async (url, init = {}) => {
      const u = String(url)
      if (u.includes('/api/program/hr/support/triage')) {
        return {
          ok: true,
          json: async () => ({
            answer: 'Puedes consultar los cupos disponibles en la pestaña Resumen durante **10 días**.',
            canSelfResolve: true,
            recommendedPriority: 'low',
          }),
        }
      }
      if (u.includes('/api/program/hr/tickets') && init.method === 'POST') {
        const body = JSON.parse(init.body)
        return {
          ok: true,
          json: async () => ({
            id: '99999999-1111-2222-3333-444444444444',
            subject: body.subject,
            category: body.category,
            priority: body.priority,
            notified_at: '2026-12-05T13:00:00.000Z',
          }),
        }
      }
      return { ok: true, json: async () => ({}) }
    })
    global.fetch = fetchMock

    render(
      <I18nextProvider i18n={i18n}>
        <SupportBox token="hr-tok-1" onChange={onChange} />
      </I18nextProvider>
    )

    const categorySelect = screen.getByLabelText(/Categoría de la solicitud/i)
    expect(categorySelect.value).toBe('operational_doubt')

    const subjectInput = screen.getByLabelText(/Consulta para ELVIA/i)
    fireEvent.change(subjectInput, { target: { value: '¿Dónde veo los cupos disponibles?' } })

    fireEvent.click(screen.getByRole('button', { name: /Consultar orientación inmediata con ELVIA/i }))

    await waitFor(() => {
      expect(screen.getByText(/Puedes consultar los cupos disponibles en la pestaña Resumen/i)).toBeTruthy()
      const boldEl = screen.getByText('10 días')
      expect(boldEl.tagName).toBe('STRONG')
      expect(screen.queryByText(/\*\*/)).toBeNull()
    })
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/program/hr/support/triage'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          category: 'operational_doubt',
          subject: '¿Dónde veo los cupos disponibles?',
        }),
      })
    )

    // Flujo 1: Autoresolución con IA
    fireEvent.click(screen.getByRole('button', { name: /¡Resuelto, gracias!/i }))
    expect(screen.getByRole('status').textContent).toBe('¡Excelente! Nos alegra haber resuelto tu duda al instante.')
    expect(subjectInput.value).toBe('')

    // Flujo 2: Cambiar categoría, consultar IA y escalar a ticket
    fireEvent.change(categorySelect, { target: { value: 'billing_contract' } })
    fireEvent.change(subjectInput, { target: { value: 'Necesitamos ampliar 10 cupos del contrato.' } })
    fireEvent.click(screen.getByRole('button', { name: /Consultar orientación inmediata con ELVIA/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Aún necesito abrir ticket con el equipo ELVIA/i })).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Aún necesito abrir ticket con el equipo ELVIA/i }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/program/hr/tickets'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"category":"billing_contract"'),
        })
      )
    })

    const ticketCall = fetchMock.mock.calls.find(([u]) => String(u).includes('/api/program/hr/tickets'))
    const sentPayload = JSON.parse(ticketCall[1].body)
    expect(sentPayload.category).toBe('billing_contract')
    expect(sentPayload.ai_triage_attempted).toBe(true)
    expect(sentPayload.priority).toBeUndefined()
    expect(onChange).toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toContain('99999999')
  })

  it('muestra alertas de mensaje nuevo + Hilo (N) + toast con correo en Admin y tabs/no leídos en Portal RR. HH.', async () => {
    const adminTickets = [
      {
        ...SAMPLE_TICKETS[0],
        has_unread_from_client: true,
        message_count: 2,
        last_message_author_type: 'hr_requester',
        last_message_author_label: 'Laura Gómez · RR. HH.',
      },
    ]

    global.fetch = vi.fn(async (url, init = {}) => {
      const u = String(url)
      if (u.includes('/api/program/admin/support-agents')) return { ok: true, json: async () => ({ agents: SAMPLE_AGENTS }) }
      if (u.includes('/api/program/admin/tickets-summary')) {
        return { ok: true, json: async () => ({ openCount: 1, workingCount: 0, slaRiskCount: 1, slaBreachedCount: 1, unassignedCount: 1 }) }
      }
      if (u.includes('/api/program/admin/tickets?')) return { ok: true, json: async () => adminTickets }
      if (u.endsWith('/messages') && (!init.method || init.method === 'GET')) return { ok: true, json: async () => ({ messages: SAMPLE_MESSAGES }) }
      if (u.endsWith('/messages') && init.method === 'POST') {
        const body = JSON.parse(init.body)
        return {
          ok: true,
          json: async () => ({
            message: { id: 'msg-email-1', author_type: 'elvia_staff', author_label: 'Soporte ELVIA', is_internal: false, email_sent_at: '2026-12-06T22:00:00Z', body: body.body, created_at: '2026-12-06T22:00:00Z' },
            ticket: { ...adminTickets[0], status: 'working', has_unread_from_client: false },
            emailSent: true,
            emailRecipient: 'laura@acme.com',
          }),
        }
      }
      return { ok: true, json: async () => ({}) }
    })

    const { unmount } = render(
      <B2BSupportTab db={makeDb()} API_URL="https://api.example.test" theme="light" role="super_admin" />
    )

    await waitFor(() => expect(screen.getByText('Nuevo mensaje de RR. HH.')).toBeTruthy())
    expect(screen.getByText('Hilo (2)')).toBeTruthy()
    expect(screen.getByText(/Laura Gómez · laura@acme\.com/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Abrir mesa de ayuda/i }))
    const dialog = await screen.findByRole('dialog', { name: /Detalle del ticket/i })
    fireEvent.change(within(dialog).getByLabelText(/Mensaje del ticket/i), { target: { value: 'Listo, revisado.' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /^Enviar respuesta$/i }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('laura@acme.com'))
    })
    unmount()

    // Portal RR. HH. (Tickets con 4 tabs + aviso de nueva respuesta de ELVIA)
    localStorage.clear()
    global.fetch = vi.fn(async (url) => {
      const u = String(url)
      if (u.includes('hr/tickets/') && u.endsWith('/messages')) {
        return { ok: true, json: async () => ({ messages: [SAMPLE_MESSAGES[2]] }) }
      }
      if (u.includes('hr/tickets?')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 't-hr-1',
              status: 'working',
              category: 'operational_doubt',
              priority: 'normal',
              subject: 'Ticket con respuesta nueva',
              created_at: '2026-12-05T10:00:00Z',
              message_count: 1,
              has_unread_from_staff: true,
              last_message_at: '2026-12-06T15:00:00Z',
            },
            {
              id: 't-hr-2',
              status: 'resolved',
              category: 'general',
              priority: 'low',
              subject: 'Ticket cerrado previo',
              created_at: '2026-12-04T10:00:00Z',
              resolved_at: '2026-12-04T12:00:00Z',
              message_count: 0,
              has_unread_from_staff: false,
            },
          ],
        }
      }
      return { ok: true, json: async () => ({}) }
    })

    render(
      <I18nextProvider i18n={i18n}>
        <Tickets token="tok-hr" scope="hr" />
      </I18nextProvider>
    )

    await waitFor(() => expect(screen.getByText('Ticket con respuesta nueva')).toBeTruthy())
    expect(screen.getByRole('tab', { name: /Todos/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Abiertos/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Con respuesta/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Cerrados/i })).toBeTruthy()
    expect(screen.getByText('Nueva respuesta de ELVIA')).toBeTruthy()
    expect(screen.getByText(/Tienes 1 consulta\(s\) con respuesta nueva/i)).toBeTruthy()

    // Cambiar a Cerrados muestra solo el cerrado
    fireEvent.click(screen.getByRole('tab', { name: /Cerrados/i }))
    expect(screen.queryByText('Ticket con respuesta nueva')).toBeNull()
    expect(screen.getByText('Ticket cerrado previo')).toBeTruthy()

    // Volver a Todos y abrir hilo marca como leído
    fireEvent.click(screen.getByRole('tab', { name: /Todos/i }))
    fireEvent.click(screen.getAllByRole('button', { name: /Ver conversación/i })[0])
    await waitFor(() => expect(screen.queryByText('Nueva respuesta de ELVIA')).toBeNull())
  })
})
