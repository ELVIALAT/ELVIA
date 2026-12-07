// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../../i18n'

const mockState = {
  placement: null,
}

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'ana@empresa.com' },
    session: { access_token: 'tok-123' },
  }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({
    perfil: { nombre1: 'Ana', apellido1: 'Torres' },
  }),
}))

vi.mock('../../utils/pdf', () => ({
  generarPdf: vi.fn(async () => {}),
}))

vi.mock('react-hot-toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('./api', () => ({
  placementsApi: {
    getMyPlacement: vi.fn(async () => ({
      placement: mockState.placement,
      profileSummary: {
        fullName: 'Ana Torres',
        companyName: 'Grupo Norte',
        activatedAt: '2026-11-10T10:00:00Z',
        daysInProgram: 26,
        hasCompany: true,
      },
    })),
    saveMyPlacement: vi.fn(async (_token, payload) => {
      const saved = {
        id: 'pl-1',
        ...payload,
        days_in_program: 26,
        interested_in_90days: false,
        ninety_days_promo_code: null,
        diploma_sent_at: '2026-12-06T18:00:00Z',
        hr_notified_at: '2026-12-06T18:00:00Z',
        created_at: '2026-12-06T18:00:00Z',
      }
      mockState.placement = saved
      return {
        placement: saved,
        notifications: { diplomaSent: true, hrNotified: true, internalNotified: true },
      }
    }),
    savePlacementFeedback: vi.fn(async (_token, fb) => {
      const updated = { ...mockState.placement, ...fb }
      mockState.placement = updated
      return { placement: updated }
    }),
    request90DaysBenefit: vi.fn(async () => {
      const updated = {
        ...mockState.placement,
        interested_in_90days: true,
        ninety_days_promo_code: 'ELVIA90-AB12CD',
      }
      mockState.placement = updated
      return { placement: updated }
    }),
  },
}))

import { placementsApi } from './api'
import { generarPdf } from '../../utils/pdf'
import MiNuevoEmpleo from '../../pages/MiNuevoEmpleo'
import PlacementsTab from '../../components/admin/tabs/PlacementsTab'

beforeEach(() => {
  mockState.placement = null
  vi.clearAllMocks()
  i18n.changeLanguage('es')
})

afterEach(() => {
  cleanup()
  global.fetch = undefined
})

describe('Flujo ¡Ya conseguí empleo!, Diploma PDF, ELVIA 90Days y Menú Recolocados', () => {
  test('registra colocación confidencial, abre modal 90Days, reserva código Alumni, guarda encuesta y descarga Diploma PDF', async () => {
    render(
      <MemoryRouter>
        <MiNuevoEmpleo />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText(/Detalles de tu nueva oportunidad/i)).toBeTruthy()
    })

    fireEvent.change(screen.getByLabelText(/Nueva empresa u organización/i), { target: { value: 'Tech Latam' } })
    fireEvent.change(screen.getByLabelText(/Cargo o rol al que ingresas/i), { target: { value: 'Directora de Producto' } })
    fireEvent.change(screen.getByLabelText(/Ciudad/i), { target: { value: 'CDMX' } })

    fireEvent.click(screen.getByRole('button', { name: /¡Ya conseguí empleo! Guardar y celebrar/i }))

    await waitFor(() => {
      expect(placementsApi.saveMyPlacement).toHaveBeenCalledTimes(1)
    })

    // Se abre ventana mockup de 90Days con el mensaje esperado y CTA para reservar descuento
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/Te acompañamos hasta aquí/i)).toBeTruthy()
    expect(within(dialog).getByText(/Directora de Producto/i)).toBeTruthy()
    expect(within(dialog).getByText(/Tech Latam/i)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: /Quiero activar mi beneficio 90Days/i }))
    await waitFor(() => {
      expect(placementsApi.request90DaysBenefit).toHaveBeenCalledTimes(1)
    })
    expect(within(dialog).getByText('ELVIA90-AB12CD')).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: /Ver mi Diploma/i }))

    // Completa encuesta final de satisfacción + NPS
    const satGroup = screen.getByRole('group', { name: /Qué tan satisfecho/i })
    const npsGroup = screen.getByRole('group', { name: /De 0 a 10/i })
    fireEvent.click(within(satGroup).getByRole('button', { name: '5' }))
    fireEvent.click(within(npsGroup).getByRole('button', { name: '10' }))
    fireEvent.click(screen.getByRole('button', { name: /Enviar evaluación final/i }))
    await waitFor(() => {
      expect(placementsApi.savePlacementFeedback).toHaveBeenCalledWith('tok-123', {
        satisfaction_score: 5,
        nps_score: 10,
        satisfaction_comment: null,
      })
    })

    // Descarga Diploma PDF sin menciones "outplacement" ni "ELVIA®"
    expect(screen.getByText(/Programa Ejecutivo de Estrategia y Transición de Carrera — ELVIA/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Descargar Diploma PDF/i }))
    expect(generarPdf).toHaveBeenCalledTimes(1)
  })

  test('PlacementsTab renderiza Recolocados y genera Reporte para Cliente sin salario ni datos privados del nuevo rol', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('/api/admin/placements/client-report/')) {
        return {
          ok: true,
          json: async () => ({
            company: { id: 'c-1', name: 'Grupo Norte', slug: 'grupo-norte' },
            generatedAt: '2026-12-06T18:00:00Z',
            metrics: {
              seatCount: 40,
              activatedSeats: 38,
              totalPlaced: 12,
              placementRatePct: 32,
              avgDaysInProgram: 28,
              avgSatisfaction: 4.9,
              anonymousCount: 2,
            },
            authorizedParticipants: [
              { displayName: 'Ana Torres', outcomeType: 'employment', daysInProgram: 26, placedMonth: '2026-12' },
            ],
            privacyNotice: 'Reporte ejecutivo libre de salario, nueva empresa, cargo y datos de contacto del participante.',
          }),
        }
      }
      return {
        ok: true,
        json: async () => ({
          summary: { total: 1, avgDaysInProgram: 26, interested90DaysCount: 1, avgSatisfaction: 5, avgNps: 10 },
          companies: [{ id: 'c-1', name: 'Grupo Norte', slug: 'grupo-norte' }],
          placements: [
            {
              id: 'pl-1',
              participant_name: 'Ana Torres',
              participant_email: 'a***@empresa.com',
              company_name: 'Grupo Norte',
              outcome_type: 'employment',
              new_company: 'Tech Latam',
              new_role: 'Directora de Producto',
              city: 'CDMX',
              start_date: '2027-01-10',
              days_in_program: 26,
              share_name_with_hr: true,
              interested_in_90days: true,
              ninety_days_promo_code: 'ELVIA90-AB12CD',
              satisfaction_score: 5,
              nps_score: 10,
              diploma_sent_at: '2026-12-06T18:00:00Z',
            },
          ],
        }),
      }
    })
    global.fetch = fetchMock

    const fakeDb = {
      auth: {
        getSession: async () => ({ data: { session: { access_token: 'admin-tok' } } }),
      },
    }

    render(<PlacementsTab db={fakeDb} API_URL="http://localhost:3001" />)

    await waitFor(() => {
      expect(screen.getByText('Ana Torres')).toBeTruthy()
    })
    expect(screen.getByText('ELVIA90-AB12CD')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Generar Reporte para Cliente/i }))
    const reportDialog = await screen.findByRole('dialog', { name: /Reporte Ejecutivo para Cliente/i })
    expect(within(reportDialog).getByText('Grupo Norte')).toBeTruthy()
    expect(within(reportDialog).getByText('32%')).toBeTruthy()
    expect(within(reportDialog).getByText('Ana Torres')).toBeTruthy()
    // Verifica que el reporte para cliente no filtra nueva empresa ni salario
    expect(reportDialog.textContent).not.toContain('Tech Latam')
    expect(reportDialog.textContent).not.toContain('Directora de Producto')
  })
})
