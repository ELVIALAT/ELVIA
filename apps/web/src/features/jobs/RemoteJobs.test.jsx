// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../i18n'
import { PORTAL_CATEGORIES, buildPortalSearchUrl } from './remotePortals'
import CuratedPortalsPanel from './CuratedPortalsPanel'
import JobMatches from '../../pages/JobMatches'

const mockApiGet = vi.fn()
const mockTrack = vi.fn()
const mockUser = { id: 'u-1', email: 'qa@elvia.lat' }
const mockPerfil = { pais: 'México', ciudad: 'Ciudad de México' }
const mockRefreshUsage = vi.fn()

vi.mock('../../services/api', () => ({
  api: {
    get: (...args) => mockApiGet(...args),
  },
}))

vi.mock('../../features/jobs/api', () => ({
  jobsApi: {
    getCvsBase: vi.fn(async () => ({ data: [] })),
    getJobSearchProfileJobs: vi.fn(async () => ({ data: { job_search_profile: {} } })),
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

describe('Vacantes 100% Remoto y Directorio Curado de Portales', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  test('buildPortalSearchUrl pre-llena keywords de forma segura con URL https válida', () => {
    const himalayas = PORTAL_CATEGORIES[0].portals.find((p) => p.id === 'himalayas')
    const getonbrd = PORTAL_CATEGORIES[1].portals.find((p) => p.id === 'getonbrd')
    expect(buildPortalSearchUrl(himalayas, 'Product Manager')).toBe('https://himalayas.app/jobs?q=Product%20Manager')
    expect(buildPortalSearchUrl(getonbrd, '')).toBe('https://www.getonbrd.com/jobs')
  })

  test('CuratedPortalsPanel permite alternar categorías y muestra consejo práctico de enfoque', () => {
    render(<CuratedPortalsPanel keywords="Operations Director" remoteOnly />)

    expect(screen.getByText(/elige 5 a 6 portales afines a tu perfil/)).toBeTruthy()
    expect(screen.getByText('Himalayas')).toBeTruthy()
    expect(screen.getAllByText('En vivo en ELVIA').length).toBeGreaterThanOrEqual(5)

    fireEvent.click(screen.getByText('Tech, Startups y LATAM'))
    const gobLink = screen.getByText('Get on Board').closest('a')
    expect(gobLink.getAttribute('href')).toBe('https://www.getonbrd.com/jobs?q=Operations%20Director')
  })

  test('JobMatches envía remoteOnly=true al activar 100% Remoto y muestra badges de fuentes remotas', async () => {
    mockApiGet.mockResolvedValueOnce({
      vacantes: [
        {
          id: 'him-1',
          title: 'Director of Operations',
          company: 'CloudLatam',
          location: 'Worldwide',
          snippet: 'Remote leadership role',
          link: 'https://himalayas.app/jobs/ops',
          fuente: 'Himalayas',
        },
      ],
      total: 1,
      remoteMode: true,
    })

    render(
      <MemoryRouter>
        <JobMatches />
      </MemoryRouter>
    )

    const kwInput = screen.getByPlaceholderText(/Director Comercial/)
    fireEvent.change(kwInput, { target: { value: 'Director de Operaciones' } })

    const remoteBtn = screen.getByTestId('remote-only-toggle')
    expect(remoteBtn.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(remoteBtn)
    expect(remoteBtn.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/Modo 100% Remoto activo/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1))
    expect(mockApiGet.mock.calls[0][0]).toContain('remoteOnly=true')
    expect(screen.getByText('Director of Operations')).toBeTruthy()
    expect(screen.getAllByText('Himalayas').length).toBeGreaterThanOrEqual(1)
  })
})
