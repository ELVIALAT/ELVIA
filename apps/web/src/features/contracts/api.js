import { API } from '../company-admin/constants'

export async function contractRequest(path, token, { signal, body, base = API, method = body ? 'PUT' : 'GET' } = {}) {
  if (!token) throw new Error('Inicia sesión para consultar el programa.')
  const response = await fetch(`${base}/api/contracts/${path}`, {
    method,
    signal,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) {
    const error = new Error(typeof data.error === 'string' ? data.error : 'No se pudo consultar el programa.')
    error.code = data.code
    throw error
  }
  return data
}

export async function confirmProgramActivation(token) {
  if (!token) throw new Error('Abre de nuevo tu enlace de activación.')
  const response = await fetch(`${API}/api/company/confirm-activation`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.ok) {
    throw new Error(response.status < 500 && typeof data?.error === 'string'
      ? data.error : 'No se pudo confirmar la activación. Vuelve a intentarlo.')
  }
}
