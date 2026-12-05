const base = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export const internalRoles = {
  super_admin: 'Super Admin',
  kam: 'Key Account Manager (KAM)',
  customer_success: 'Customer Success',
  support: 'Analista de Soporte',
  marketing: 'Marketing & Growth',
  finance: 'Finanzas & RevOps',
  billing: 'Facturación',
  auditor: 'Auditoría',
}

export async function staffRequest(db, path, { method = 'GET', body, signal } = {}) {
  const { data: { session } } = await db.auth.getSession()
  if (!session?.access_token) throw new Error('Inicia sesión con tu cuenta de ELVIA.')
  const res = await fetch(`${base}/api/admin/${path}`, {
    signal,
    method,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${session.access_token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Operación no disponible.')
  return data
}

export async function ownInternalProfile(db, id) {
  const { data, error } = await db
    .from('administrators')
    .select('id,nombre,email,role,is_active')
    .eq('id', id)
    .maybeSingle()
  if (
    error ||
    !data?.is_active ||
    !['super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance'].includes(data.role)
  ) {
    return null
  }
  return data
}
