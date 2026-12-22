export const STAFF_ROLES = [
  'super_admin',
  'kam',
  'customer_success',
  'support',
  'marketing',
  'finance',
]

export const MANAGEABLE_STAFF_ROLES = [
  'kam',
  'customer_success',
  'support',
  'marketing',
  'finance',
]

export const ALL_CAPABILITIES = [
  'dashboard:view',
  'companies:view_all',
  'companies:view_assigned',
  'companies:manage_assigned',
  'companies:manage_all',
  'cohorts:view',
  'franchises:manage',
  'users:view',
  'users:manage',
  'support:view',
  'support:manage',
  'marketing:view_assigned',
  'marketing:manage',
  'codes:view',
  'codes:manage',
  'revenue:view',
  'revenue:manage',
  'ai_cost:view',
  'ai_cost:manage',
  'team:manage',
  'audit:view',
  'platform:health_view',
  'platform:knowledge_view',
  'platform:knowledge_manage',
  'platform:config_manage',
]

export const STAFF_PERMISSIONS = {
  super_admin: ALL_CAPABILITIES,
  kam: [
    'dashboard:view',
    'companies:view_assigned',
    'companies:manage_assigned',
    'cohorts:view',
    'support:view',
    'marketing:view_assigned',
    'codes:view',
    'codes:manage',
  ],
  customer_success: [
    'dashboard:view',
    'companies:view_all',
    'companies:view_assigned',
    'companies:manage_assigned',
    'cohorts:view',
    'users:view',
    'support:view',
    'marketing:view_assigned',
    'platform:knowledge_view',
  ],
  support: [
    'dashboard:view',
    'companies:view_all',
    'companies:view_assigned',
    'users:view',
    'users:manage',
    'support:view',
    'support:manage',
    'platform:health_view',
    'platform:knowledge_view',
  ],
  marketing: [
    'dashboard:view',
    'marketing:view_assigned',
    'marketing:manage',
    'codes:view',
    'codes:manage',
  ],
  finance: [
    'dashboard:view',
    'companies:view_all',
    'companies:view_assigned',
    'codes:view',
    'revenue:view',
    'revenue:manage',
    'ai_cost:view',
  ],
}

export const STAFF_ROLE_LABELS = {
  super_admin: 'Super Admin',
  kam: 'Key Account Manager (KAM)',
  customer_success: 'Customer Success',
  support: 'Analista de Soporte',
  marketing: 'Marketing & Growth',
  finance: 'Finanzas & RevOps',
}

export const STAFF_ROLE_DESCRIPTIONS = {
  kam: 'Gestiona sus cuentas B2B asignadas, seguimiento de cohortes, soporte, campañas de clientes y códigos promocionales.',
  customer_success: 'Supervisa la cartera B2B completa, adopción de cohortes, soporte, campañas y base de conocimiento IA.',
  support: 'Atiende tickets corporativos, administra usuarios, consulta salud de plataforma y base de conocimiento IA.',
  marketing: 'Administra campañas de crecimiento, posicionamiento SEO global y códigos promocionales.',
  finance: 'Consulta cartera B2B, códigos, ingresos, rentabilidad P&L y métricas de consumo FinOps IA.',
}

export const ADMIN_NAV_GROUPS = [
  {
    id: 'executive',
    title: 'Pulso Ejecutivo',
    items: [
      {
        id: 'overview',
        label: 'Dashboard',
        title: 'Pulso Ejecutivo',
        permission: 'dashboard:view',
        iconName: 'Kanban',
      },
    ],
  },
  {
    id: 'clients',
    title: 'Clientes y Talento',
    items: [
      {
        id: 'b2b',
        label: 'Empresas',
        title: 'Empresas y Cohortes (B2B)',
        permission: 'companies:view_assigned',
        iconName: 'Buildings',
      },
      {
        id: 'recolocados',
        label: 'Recolocados',
        title: 'Seguimiento de Recolocados y 90Days',
        permission: 'cohorts:view',
        iconName: 'Trophy',
      },
      {
        id: 'franquicias',
        label: 'Franquicias',
        title: 'Catálogo de Franquicias',
        permission: 'franchises:manage',
        iconName: 'Storefront',
      },
      {
        id: 'guia-salarial',
        label: 'Guía Salarial',
        title: 'Compendio Salarial ELVIA',
        permission: 'platform:knowledge_manage',
        iconName: 'ChartLineUp',
      },
      {
        id: 'users',
        label: 'Usuarios',
        title: 'Directorio de Usuarios',
        permission: 'users:view',
        iconName: 'UsersThree',
      },
      {
        id: 'soporte-b2b',
        label: 'Soporte',
        title: 'Soporte Corporativo (B2B)',
        permission: 'support:view',
        iconName: 'Lifebuoy',
      },
    ],
  },
  {
    id: 'growth',
    title: 'Crecimiento y Marca',
    items: [
      {
        id: 'marketing',
        label: 'Marketing Hub',
        title: 'Marketing Hub & Campañas',
        permission: 'marketing:view_assigned',
        iconName: 'TrendUp',
      },
      {
        id: 'codigos',
        label: 'Códigos',
        title: 'Códigos y Referidos',
        permission: 'codes:view',
        iconName: 'Tag',
      },
    ],
  },
  {
    id: 'finops',
    title: 'FinOps y Rentabilidad',
    items: [
      {
        id: 'revenue',
        label: 'Revenue y P&L',
        title: 'Revenue, Contratos y Rentabilidad',
        permission: 'revenue:view',
        iconName: 'CurrencyDollar',
      },
      {
        id: 'ai-cost',
        label: 'Costo IA',
        title: 'Consumo y FinOps IA',
        permission: 'ai_cost:view',
        iconName: 'ChartLineUp',
      },
    ],
  },
  {
    id: 'governance',
    title: 'Gobernanza y Plataforma',
    items: [
      {
        id: 'team',
        label: 'Equipo ELVIA',
        title: 'Equipo Interno y Permisos',
        permission: 'team:manage',
        iconName: 'ShieldCheck',
      },
      {
        id: 'audit',
        label: 'Audit Log',
        title: 'Registro Inmutable de Auditoría (SOC 2)',
        permission: 'audit:view',
        iconName: 'ClockCounterClockwise',
      },
      {
        id: 'mailings',
        label: 'Mailings',
        title: 'Centro de Control de Mailings y Automatizaciones',
        permission: 'platform:config_manage',
        iconName: 'EnvelopeSimple',
      },
      {
        id: 'monitoreo',
        label: 'Monitoreo',
        title: 'Monitoreo en Vivo, Telegram y Guardián L1',
        permission: 'platform:health_view',
        iconName: 'Pulse',
      },
      {
        id: 'sistema',
        label: 'Plataforma',
        title: 'Salud de Plataforma, Seguridad y Conocimiento IA',
        permission: ['platform:health_view', 'platform:knowledge_view', 'platform:knowledge_manage', 'platform:config_manage'],
        iconName: 'Gear',
      },
    ],
  },
]

export function getRolePermissions(role) {
  return STAFF_PERMISSIONS[role] || []
}

export function hasStaffPermission(role, permissionOrArray) {
  const perms = STAFF_PERMISSIONS[role]
  if (!perms) return false
  if (Array.isArray(permissionOrArray)) {
    return permissionOrArray.some((perm) => perms.includes(perm))
  }
  return perms.includes(permissionOrArray)
}

export function getVisibleNavGroups(role) {
  return ADMIN_NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => hasStaffPermission(role, item.permission)),
    }))
    .filter((group) => group.items.length > 0)
}

export function canAccessTab(role, tabId) {
  return getVisibleNavGroups(role).some((group) =>
    group.items.some((item) => item.id === tabId)
  )
}

export function getDefaultTabForRole(role) {
  const firstGroup = getVisibleNavGroups(role)[0]
  return firstGroup?.items[0]?.id || 'overview'
}
