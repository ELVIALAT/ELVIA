// @vitest-environment jsdom
import { describe, test, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../i18n'

// Simula PostgrestFilterBuilder de @supabase/supabase-js: es un thenable SIN método .catch()
function makeSupabaseThenable(result) {
  return {
    then(onFulfilled, onRejected) {
      return Promise.resolve(result).then(onFulfilled, onRejected)
    },
  }
}

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-1', email: 'ale@empresa.com' } }),
}))

vi.mock('../context/ProfileContext', () => ({
  useProfile: () => ({ jpData: { semana: { horasPorDia: { lun: 2, mar: 2 } } } }),
}))

vi.mock('../features/dashboard/api', () => ({
  dashboardApi: {
    getMetricsJobs: () => makeSupabaseThenable({ data: [] }),
    getMetricsMatches: () => makeSupabaseThenable({ data: [] }),
    getProfileActivity: () => makeSupabaseThenable({
      data: { active_minutes_total: 145, last_active_at: '2026-12-21T12:00:00.000Z' },
    }),
  },
}))

vi.mock('../features/competencies/api', () => ({
  competenciesApi: {
    getWeeklyPlan: () => Promise.resolve({
      weekKey: '2026-W52',
      totalHoursConfigured: 10,
      completedCount: 3,
      totalCount: 10,
      slots: [{}],
    }),
  },
}))

import MisMetricas from './MisMetricas'

afterEach(() => cleanup())

describe('MisMetricas — Dedicación, tiempo activo y thenables de Supabase', () => {
  test('renderiza tiempo activo en ELVIA y horario semanal sin fallar cuando el query builder no tiene .catch()', async () => {
    render(
      <MemoryRouter>
        <MisMetricas />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Tiempo activo en ELVIA')).toBeTruthy()
    })

    expect(screen.getByText('2 h 25 min')).toBeTruthy()
    expect(screen.getByText('10 h/sem')).toBeTruthy()
    expect(screen.getByText('30%')).toBeTruthy()
    expect(screen.getByText('3/10 bloques')).toBeTruthy()
  })
})
