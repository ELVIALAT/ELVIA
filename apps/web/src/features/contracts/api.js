import { API } from '../company-admin/constants'

export async function contractRequest(path, token, { signal, body, base = API } = {}) {
  if (!token) throw new Error('Inicia sesión para consultar el programa.')
  const response = await fetch(`${base}/api/contracts/${path}`, {
    method: body ? 'PUT' : 'GET',
    signal,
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
