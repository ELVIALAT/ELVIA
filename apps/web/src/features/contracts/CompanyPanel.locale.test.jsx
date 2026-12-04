// @vitest-environment jsdom
import { describe, expect, test, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('./ContractEditor', () => ({ default: () => null }))
vi.mock('./ParticipantOperations', () => ({ default: () => null }))

import '../../i18n'
import CompanyPanel from './CompanyPanel'

describe('CompanyPanel — configuración de idioma del tenant en Super Admin', () => {
  beforeEach(() => {
    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/hr-admins')) {
        return { ok: true, json: async () => ({ admins: [] }) }
      }
      if (String(url).includes('/managers')) {
        return { ok: true, json: async () => [] }
      }
      if (String(url).includes('/licenses')) {
        return { ok: true, json: async () => ({ rows: [], nextOffset: null }) }
      }
      return { ok: true, json: async () => null }
    })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  test('muestra idioma del tenant y guarda default_locale + allow_user_locale_override vía PATCH', async () => {
    const onChange = vi.fn(async () => true)
    const db = { auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } }

    render(
      <CompanyPanel
        company={{
          id: 'co-1',
          name: 'Acme Global',
          slug: 'acme-global',
          has_contract: false,
          default_locale: 'es',
          allow_user_locale_override: true,
        }}
        db={db}
        base="https://api.example.test"
        onChange={onChange}
        onClose={vi.fn()}
      />
    )

    const select = screen.getByLabelText(/Idioma predeterminado del portal/i)
    const checkbox = screen.getByLabelText(/Permitir que cada participante elija su idioma/i)
    expect(select.value).toBe('es')
    expect(checkbox.checked).toBe(true)

    fireEvent.change(select, { target: { value: 'en' } })
    fireEvent.click(checkbox)
    fireEvent.click(screen.getByRole('button', { name: /Guardar idioma/i }))

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.example.test/api/admin/companies/co-1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ default_locale: 'en', allow_user_locale_override: false }),
        })
      )
    })
    expect(onChange).toHaveBeenCalled()
  })
})
