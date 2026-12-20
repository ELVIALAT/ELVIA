// @vitest-environment jsdom
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const mockAuthState = {
  user: null,
  session: null,
  loading: false,
}

const mockProfileState = {
  perfil: null,
  perfilCargado: false,
}

vi.mock('./AuthContext', () => ({
  useAuth: () => mockAuthState,
}))

vi.mock('./ProfileContext', () => ({
  useProfile: () => mockProfileState,
}))

import { TenantProvider, useTenant } from './TenantContext'

function TenantProbe() {
  const { tenant, isB2B, tenantResolved, showTenantLogo, elviaProminent } = useTenant()
  return (
    <div>
      <span data-testid="tenant-name">{tenant?.name}</span>
      <span data-testid="is-b2b">{String(isB2B)}</span>
      <span data-testid="resolved">{String(tenantResolved)}</span>
      <span data-testid="show-tenant-logo">{String(showTenantLogo)}</span>
      <span data-testid="elvia-prominent">{String(elviaProminent)}</span>
    </div>
  )
}

function writeCacheEntry(key, value) {
  sessionStorage.setItem(
    'tenant_v2_' + key,
    JSON.stringify({ __ttl: Date.now() + 60_000, __data: value }),
  )
}

beforeEach(() => {
  sessionStorage.clear()
  mockAuthState.user = null
  mockAuthState.session = null
  mockAuthState.loading = false
  mockProfileState.perfil = null
  mockProfileState.perfilCargado = false
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

describe('TenantContext — aislamiento de last_slug en sessionStorage', () => {
  test('no hereda last_slug cuando el usuario autenticado tiene company_id = null y limpia caché', async () => {
    writeCacheEntry('last_slug', 'telefonica')
    writeCacheEntry('slug_telefonica', {
      id: '7eac5c9d-76b6-448f-823f-d7f0d79ec8e9',
      slug: 'telefonica',
      name: 'Telefónica',
      sector: 'corporate',
      logo_url: '/LOGOS/LOGOTELEFONICAAZUL.webp',
    })

    mockAuthState.user = { id: 'admin-1', email: 'director@elvia.lat' }
    mockAuthState.session = { access_token: 'tok-1' }
    mockProfileState.perfil = { id: 'admin-1', company_id: null }
    mockProfileState.perfilCargado = true

    render(
      <MemoryRouter initialEntries={['/proyecto-laboral']}>
        <TenantProvider>
          <TenantProbe />
        </TenantProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('resolved').textContent).toBe('true')
      expect(screen.getByTestId('tenant-name').textContent).toBe('ELVIA')
      expect(screen.getByTestId('is-b2b').textContent).toBe('false')
      expect(screen.getByTestId('show-tenant-logo').textContent).toBe('false')
      expect(screen.getByTestId('elvia-prominent').textContent).toBe('true')
    })

    expect(sessionStorage.getItem('tenant_v2_last_slug')).toBeNull()
    expect(sessionStorage.getItem('tenant_v2_last_active_tenant')).toBeNull()
  })

  test('rescata last_slug durante flujos pre-login / pre-perfil (user = null)', async () => {
    writeCacheEntry('last_slug', 'telefonica')
    writeCacheEntry('slug_telefonica', {
      id: '7eac5c9d-76b6-448f-823f-d7f0d79ec8e9',
      slug: 'telefonica',
      name: 'Telefónica',
      sector: 'corporate',
      logo_url: '/LOGOS/LOGOTELEFONICAAZUL.webp',
    })

    render(
      <MemoryRouter initialEntries={['/auth']}>
        <TenantProvider>
          <TenantProbe />
        </TenantProvider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('resolved').textContent).toBe('true')
      expect(screen.getByTestId('tenant-name').textContent).toBe('Telefónica')
      expect(screen.getByTestId('is-b2b').textContent).toBe('true')
    })
  })
})
