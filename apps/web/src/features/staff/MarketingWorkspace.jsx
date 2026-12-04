import { useEffect, useState } from 'react'
import MarketingTab from '../../components/admin/tabs/MarketingTab'
import { staffRequest } from './api'

export default function MarketingWorkspace({ db, logout }) {
  const [config, setConfig] = useState(null)
  const [error, setError] = useState('')
  const [revision, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    staffRequest(db, 'marketing/seo', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setConfig(data) })
      .catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [db, revision])
  return <main className="min-h-screen bg-slate-950 px-6 py-8 text-white">
    <div className="mx-auto max-w-6xl">
      <header className="mb-8 flex justify-between"><strong>ELVIA · Marketing Hub</strong><button onClick={logout}>Cerrar sesión</button></header>
      {error ? <p role="alert">{error} <button className="underline" onClick={() => refresh(v => v + 1)}>Reintentar</button></p> :
        config ? <MarketingTab config={config} db={db} onRefresh={() => refresh(v => v + 1)} /> : <p>Cargando Marketing Hub…</p>}
    </div>
  </main>
}
