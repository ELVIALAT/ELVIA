const STAFF_ROLES = [
  'super_admin',
  'kam',
  'customer_success',
  'support',
  'marketing',
  'finance',
]

const MANAGEABLE_STAFF_ROLES = [
  'kam',
  'customer_success',
  'support',
  'marketing',
  'finance',
]

const ALL_CAPABILITIES = [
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

const STAFF_PERMISSIONS = {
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

function getRolePermissions(role) {
  return STAFF_PERMISSIONS[role] || []
}

function hasStaffPermission(role, permissionOrArray) {
  const perms = STAFF_PERMISSIONS[role]
  if (!perms) return false
  if (Array.isArray(permissionOrArray)) {
    return permissionOrArray.some((perm) => perms.includes(perm))
  }
  return perms.includes(permissionOrArray)
}

module.exports = {
  STAFF_ROLES,
  MANAGEABLE_STAFF_ROLES,
  ALL_CAPABILITIES,
  STAFF_PERMISSIONS,
  getRolePermissions,
  hasStaffPermission,
}
