import { supabase } from '../../services/authService'
import { API } from '../company-admin/constants'

async function request(path, body, accessToken) {
  const response = await fetch(`${API}/api/contracts/invitations/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken && {Authorization:`Bearer ${accessToken}`}) },
    body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const rawMsg = (typeof result?.error === 'string' && result.error !== 'VALIDATION_ERROR')
      ? result.error
      : (typeof result?.mensaje === 'string' ? result.mensaje.replace(/^[a-zA-Z_]+:\s*/, '') : '')
    throw new Error(rawMsg || 'No se pudo completar el alta. Vuelve a intentarlo.')
  }
  return result
}

export async function redeemInvitation(token, password) {
  const {email} = await request('prepare', {token, password})
  const {data,error} = await supabase.auth.signInWithPassword({email,password})
  if (error || !data.session) throw new Error('Revisa la contraseña de tu cuenta ELVIA. Si ya tienes cuenta, utiliza tu contraseña actual.')
  await request('activate', {token}, data.session.access_token)
  await supabase.auth.signOut({ scope: 'local' })
}
