// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import AdminSidebar from './AdminSidebar'
import {
  STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  ALL_CAPABILITIES,
  STAFF_PERMISSIONS,
  getVisibleNavGroups,
} from '../../../features/staff/permissions'
import backendPerms from '../../../../../../services/api/src/modules/identity/staffPermissions'

afterEach(() => cleanup())

describe('AdminSidebar & RBAC Fase 1', () => {
  it('mantiene paridad 1:1 con services/api/src/modules/identity/staffPermissions.js', () => {
    expect(STAFF_ROLES).toEqual(backendPerms.STAFF_ROLES)
    expect(MANAGEABLE_STAFF_ROLES).toEqual(backendPerms.MANAGEABLE_STAFF_ROLES)
    expect(ALL_CAPABILITIES).toEqual(backendPerms.ALL_CAPABILITIES)
    expect(STAFF_PERMISSIONS).toEqual(backendPerms.STAFF_PERMISSIONS)
  })
  it('super_admin ve los 5 bloques ejecutivos incluyendo Franquicias, Revenue y Audit Log, y cero pestañas B2C archivadas', () => {
    render(<AdminSidebar currentTab="overview" onTabChange={vi.fn()} onLogout={vi.fn()} theme="dark" role="super_admin" />)
    expect(screen.getByText('Pulso Ejecutivo')).toBeTruthy()
    expect(screen.getByText('Clientes y Talento')).toBeTruthy()
    expect(screen.getByText('Crecimiento y Marca')).toBeTruthy()
    expect(screen.getByText('FinOps y Rentabilidad')).toBeTruthy()
    expect(screen.getByText('Gobernanza y Plataforma')).toBeTruthy()

    expect(screen.getByText('Empresas')).toBeTruthy()
    expect(screen.getByText('Recolocados')).toBeTruthy()
    expect(screen.getByText('Franquicias')).toBeTruthy()
    expect(screen.getByText('Revenue y P&L')).toBeTruthy()
    expect(screen.getByText('Audit Log')).toBeTruthy()
    expect(screen.queryByText(/Suscripciones/i)).toBeNull()
    expect(screen.queryByText(/Lista de Espera/i)).toBeNull()
  })

  it('kam y customer_success ven Empresas, Soporte y Marketing Hub (campañas de clientes), pero no Audit Log ni Equipo ELVIA', () => {
    for (const role of ['kam', 'customer_success']) {
      const groups = getVisibleNavGroups(role)
      const ids = groups.flatMap((g) => g.items.map((i) => i.id))
      expect(ids).toContain('overview')
      expect(ids).toContain('b2b')
      expect(ids).toContain('soporte-b2b')
      expect(ids).toContain('marketing')
      expect(ids).not.toContain('audit')
      expect(ids).not.toContain('team')
      expect(ids).not.toContain('revenue')
    }
  })

  it('finance ve Dashboard, Empresas, Códigos, Revenue y Costo IA únicamente', () => {
    const ids = getVisibleNavGroups('finance').flatMap((g) => g.items.map((i) => i.id))
    expect(ids).toEqual(['overview', 'b2b', 'codigos', 'revenue', 'ai-cost'])
  })

  it('support ve Dashboard, Empresas, Usuarios, Soporte y Plataforma, pero no FinOps ni Marketing', () => {
    const ids = getVisibleNavGroups('support').flatMap((g) => g.items.map((i) => i.id))
    expect(ids).toEqual(['overview', 'b2b', 'users', 'soporte-b2b', 'monitoreo', 'sistema'])
  })

  it('no contiene la marca legacy ELVIA® en AdminSidebar (solo ELVIA)', () => {
    const { container } = render(
      <AdminSidebar currentTab="overview" onTabChange={vi.fn()} onLogout={vi.fn()} theme="dark" role="super_admin" />
    )
    expect(container.textContent).toContain('ELVIA')
    expect(container.textContent).not.toContain('ELVIA®')
  })
})
