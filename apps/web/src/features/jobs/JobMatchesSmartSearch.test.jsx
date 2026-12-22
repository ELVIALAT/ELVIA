// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../i18n'
import JobMatches from '../../pages/JobMatches'

const mockApiGet = vi.fn()
const mockTrack = vi.fn()
const mockUser = { id: 'u-smart-1', email: 'qa@elvia.lat' }
const mockPerfil = { pais: 'México', ciudad: 'CDMX' }
const mockRefreshUsage = vi.fn()

const mockGetJobSearchProfileJobs = vi.fn()
const mockGetCvsBase = vi.fn()

vi.mock('../../services/api', () => ({
  api: {
    get: (...args) => mockApiGet(...args),
  },
}))

vi.mock('../../features/jobs/api', () => ({
  jobsApi: {
    getCvsBase: (...args) => mockGetCvsBase(...args),
    getJobSearchProfileJobs: (...args) => mockGetJobSearchProfileJobs(...args),
    getSavedJobsLiked: vi.fn(async () => ({ data: [] })),
    likeJob: vi.fn(async () => ({ error: null })),
    unlikeJob: vi.fn(async () => ({ error: null })),
    autoSaveJob: vi.fn(async () => ({ error: null })),
  },
}))

vi.mock('../../context/CVContext', () => ({
  useCV: () => ({ resultadoMatch: null, resultadoOptimize: null }),
}))

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, loading: false }),
}))

vi.mock('../../context/ProfileContext', () => ({
  useProfile: () => ({
    refreshUsage: mockRefreshUsage,
    perfil: mockPerfil,
    featuresDesbloqueadas: true,
  }),
}))

vi.mock('../../hooks/useTrackEvent', () => ({
  useTrackEvent: () => mockTrack,
}))

describe('JobMatches — sugerencias de perfil/CV, modal de enfoque y tope diario', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockGetJobSearchProfileJobs.mockResolvedValue({
      data: {
        job_search_profile: {
          perfil: {
            cargo_objetivo: 'Gerente de Logística',
            niveles_cargo: ['Gerencia'],
            areas: ['Compras / Abastecimiento'],
          },
          autoconocimiento: {
            hard_skills: ['SAP', 'Supply Chain'],
            soft_skills: ['Liderazgo', 'Negociación'],
          },
        },
      },
    })
    mockGetCvsBase.mockResolvedValue({
      data: [
        {
          id: 'cv-1',
          tipo: 'original',
          contenido: JSON.stringify({
            titulo: 'Gerente de Compras',
            resumen: '10 años en cadena de suministro, almacenes y compras.',
            experiencia: [{ cargo: 'Jefe de Distribución', empresa: 'Acme' }],
          }),
        },
      ],
    })
  })

  afterEach(() => {
    cleanup()
  })

  test('muestra chips sugeridos y al tocar uno busca inmediatamente con la ciudad por defecto', async () => {
    mockApiGet.mockResolvedValueOnce({
      vacantes: [
        {
          id: 'v-1',
          title: 'Gerente de Logística',
          company: 'LogiMX',
          location: 'CDMX, México',
          link: 'https://example.com/logimx',
          fuente: 'Jooble',
        },
      ],
      total: 1,
    })

    render(
      <MemoryRouter>
        <JobMatches />
      </MemoryRouter>
    )

    const chip = await screen.findByRole('button', { name: 'Gerente de Logística' })
    expect(screen.getByText(/Sugeridos según tu perfil y CV/)).toBeTruthy()
    expect(screen.getByText(/Ubicación: CDMX, México/)).toBeTruthy()

    fireEvent.click(chip)

    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1))
    const url = mockApiGet.mock.calls[0][0]
    expect(url).toContain('keywords=Gerente+de+Log%C3%ADstica')
    expect(url).toContain('location=CDMX%2C+M%C3%A9xico')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('LogiMX')).toBeTruthy()
  })

  test('al escribir un rol lejano abre modal empático (sin mencionar costos) y permite buscar de todas formas', async () => {
    mockApiGet.mockResolvedValueOnce({ vacantes: [], total: 0 })

    render(
      <MemoryRouter>
        <JobMatches />
      </MemoryRouter>
    )

    await screen.findByRole('button', { name: 'Gerente de Logística' })

    const kwInput = screen.getByPlaceholderText(/Director Comercial/)
    fireEvent.change(kwInput, { target: { value: 'Chef Pastelero' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toMatch(/aleja de tu experiencia principal/i)
    expect(dialog.textContent).not.toMatch(/costo|crédito|credito/i)
    expect(mockApiGet).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Buscar de todas formas' }))
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1))
    expect(mockApiGet.mock.calls[0][0]).toContain('keywords=Chef+Pastelero')
  })

  test('muestra mensaje amigable cuando backend responde scope jobs_daily_search', async () => {
    mockApiGet.mockResolvedValueOnce({
      error: 'Limit reached',
      scope: 'jobs_daily_search',
      retryAfter: 3600,
    })

    render(
      <MemoryRouter>
        <JobMatches />
      </MemoryRouter>
    )

    const chip = await screen.findByRole('button', { name: 'Gerente de Logística' })
    fireEvent.click(chip)

    await screen.findByText(/Alcanzaste tu límite diario de búsquedas nuevas/)
  })
})
