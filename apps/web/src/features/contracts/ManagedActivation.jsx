import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTenant } from '../../context/TenantContext'
import { redeemInvitation } from './invitationApi'

export default function ManagedActivation({ token }) {
  const {slug} = useParams()
  const {tenant,isUniversity} = useTenant()
  const [password,setPassword] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [activated,setActivated] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await redeemInvitation(token,password)
      setPassword('')
      setActivated(true)
    } catch (err) {
      setError(err.message || 'No se pudo activar tu licencia.')
    } finally {
      setBusy(false)
    }
  }
  return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 text-slate-900">
    <section className="w-full max-w-md space-y-5 rounded-2xl border bg-white p-8">
      <p className="text-sm text-teal-700">{tenant?.name || 'ELVIA'}</p>
      <h1 className="text-2xl font-semibold">{activated ? 'Licencia activada' : 'Activa tu licencia'}</h1>
      {activated ? <Link className="inline-block rounded-lg bg-teal-800 px-5 py-3 text-white"
        to={`/${isUniversity ? 'universidades' : 'empresas'}/${slug}/login`}>Iniciar sesión</Link> :
        <form onSubmit={submit} className="space-y-4">
          <p>Elige una contraseña de al menos ocho caracteres. Si ya tienes cuenta en ELVIA, usa tu contraseña actual.</p>
          <label className="block">Contraseña
            <input type="password" required minLength={8} maxLength={128} value={password}
              onChange={event=>setPassword(event.target.value)} className="mt-1 block w-full rounded-lg border p-3" />
          </label>
          <label className="flex gap-2 text-sm"><input type="checkbox" required />
            <span>Acepto el <a href="/privacidad" target="_blank" rel="noreferrer" className="underline">aviso de privacidad</a>.</span>
          </label>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button disabled={busy} className="rounded-lg bg-teal-800 px-5 py-3 text-white">{busy ? 'Activando…' : 'Completar alta'}</button>
        </form>}
    </section>
  </main>
}
