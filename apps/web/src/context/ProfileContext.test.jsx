// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'

let authState = { user: null, loading: true }
let resolveProfile
let resolveJp

vi.mock('./AuthContext', () => ({
  useAuth: () => authState,
}))

vi.mock('../services/authService', () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
      getUser: vi.fn().mockResolvedValue({ data: { user: { user_metadata: {} } } }),
    },
  },
}))

vi.mock('../features/profile/api', () => ({
  profileApi: {
    getProfile: () => new Promise((r) => { resolveProfile = r }),
    getJobSearchProfile: () => new Promise((r) => { resolveJp = r }),
    updateProfile: vi.fn().mockResolvedValue({ error: null }),
  },
}))

import { ProfileProvider, useProfile } from './ProfileContext'

afterEach(() => {
  cleanup()
  authState = { user: null, loading: true }
})

describe('ProfileContext — Sin flash redirect en deep-links (/perfil, /reporte-visual/:id)', () => {
  test('mantiene perfilCargado=false y onboardingPendiente=false en el frame exacto en que aparece user antes de fetchPerfil', async () => {
    const snapshots = []
    function Probe() {
      const ctx = useProfile()
      snapshots.push({
        perfilCargado: ctx.perfilCargado,
        jpLoaded: ctx.jpLoaded,
        onboardingPendiente: ctx.onboardingPendiente,
      })
      return null
    }

    // 1. Estado inicial de carga (AuthContext cargando)
    const { rerender } = render(
      <ProfileProvider>
        <Probe />
      </ProfileProvider>,
    )
    expect(snapshots.at(-1)).toEqual({
      perfilCargado: false,
      jpLoaded: false,
      onboardingPendiente: false,
    })

    // 2. AuthContext resuelve con sesión activa (antes de que fetchPerfil termine)
    authState = { user: { id: 'user-123', email: 'qa@elvia.lat' }, loading: false }
    rerender(
      <ProfileProvider>
        <Probe />
      </ProfileProvider>,
    )

    // Invariante crítica: jamás debe reportar perfilCargado=true ni onboardingPendiente=true
    // antes de que getProfile('user-123') responda.
    expect(snapshots.every((s) => s.onboardingPendiente === false)).toBe(true)
    expect(snapshots.at(-1).perfilCargado).toBe(false)
    expect(snapshots.at(-1).jpLoaded).toBe(false)

    // 3. Al resolver Supabase, perfilCargado y jpLoaded pasan a true con perfil hidratado
    resolveProfile({ data: { id: 'user-123', nombre1: 'Alejandro', apellido1: 'QA', email_principal: 'qa@elvia.lat' } })
    resolveJp({ data: { job_search_profile: {} } })

    await waitFor(() => {
      expect(snapshots.at(-1)).toEqual({
        perfilCargado: true,
        jpLoaded: true,
        onboardingPendiente: false,
      })
    })
  })
})
