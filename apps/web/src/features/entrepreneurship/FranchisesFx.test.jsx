// @vitest-environment jsdom
import { describe, test, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../i18n'
import FranchisesTabCandidate from './components/FranchisesTabCandidate'

describe('FranchisesTabCandidate — Moneda local y conversión FX (PR #71)', () => {
  afterEach(() => {
    cleanup()
  })

  test('muestra inversión en moneda local de la franquicia y campo convertido adyacente en MXN cuando el usuario está en México', async () => {
    await i18n.changeLanguage('es')

    const franchises = [
      {
        id: 'fr-co-1',
        name: 'Café Andino Express',
        sector: 'Alimentos y Bebidas',
        country: 'CO',
        city: 'Bogotá',
        currency_code: 'COP',
        investment_min_local: 100000000,
        investment_max_local: 150000000,
        investment_min_usd: 25000,
        investment_max_usd: 37500,
        estimated_roi_months: 18,
        summary: 'Modelo llave en mano con operación estandarizada.',
        highlights: ['Soporte comercial'],
        partner_verified: true,
        partner_name: 'Alianza Latam',
      },
    ]

    const fx = {
      base: 'USD',
      rates: { USD: 1, COP: 4000, MXN: 20 },
      updatedAt: '2026-12-06T00:00:00.000Z',
      source: 'open.er-api.com',
    }

    render(
      <I18nextProvider i18n={i18n}>
        <FranchisesTabCandidate
          franchises={franchises}
          loading={false}
          onFilter={() => {}}
          fx={fx}
          userCountry="México"
        />
      </I18nextProvider>
    )

    expect(screen.getByText(/Café Andino Express/i)).toBeTruthy()
    expect(screen.getByText(/Bogotá/i)).toBeTruthy()
    expect(screen.getByText(/COP \$100,000,000/i)).toBeTruthy()

    const convertedPill = screen.getByTestId('franchise-converted-amount')
    // 100,000,000 COP / 4000 * 20 = 500,000 MXN; 150,000,000 -> 750,000 MXN
    expect(convertedPill.textContent).toContain('MXN $500,000')
    expect(convertedPill.textContent).toContain('MXN $750,000')
    expect(screen.getByText(/open\.er-api\.com/i)).toBeTruthy()
  })
})
