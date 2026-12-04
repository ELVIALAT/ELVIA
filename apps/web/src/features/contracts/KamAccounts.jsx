import { useEffect, useState } from 'react'
import { useContractQuery } from './useContractQuery'
import { KamFollowup } from './ProgramTools'

export default function KamAccounts({ db, logout }) {
  const [session, setSession] = useState(null)
  useEffect(() => {
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => subscription.unsubscribe()
  }, [db])
  const [offset, setOffset] = useState(0)
  const [selected,setSelected] = useState(null)
  const { data, loading, error } = useContractQuery(`kam?offset=${offset}`, session?.access_token)
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-12">
      <header className="flex items-center justify-between print:hidden">
        <h1 className="text-2xl font-bold">Mis cuentas KAM</h1>
        <button onClick={logout}>Cerrar sesión</button>
      </header>
      {loading && <p role="status">Cargando cuentas…</p>}
      {error && <p role="alert">{error.message}</p>}
      {data?.length === 0 && <p>No hay cuentas asignadas en esta página.</p>}
      {data?.map(account => <section key={account.company_id} className={'rounded-xl border p-5 '+(selected===account.company_id?'':'print:hidden')}>
        <h2 className="text-lg font-semibold">{account.companies.name}</h2>
        <p>{account.seat_count} cupos · {account.activation_calendar_days} días calendario para activar · {account.license_days} días de uso</p>
        <button className="mt-3 text-teal-800 underline print:hidden" onClick={()=>setSelected(selected===account.company_id?null:account.company_id)}>{selected===account.company_id?'Cerrar seguimiento':'Ver seguimiento'}</button>
        {selected===account.company_id && <KamFollowup account={account} token={session?.access_token}/>}
      </section>)}
      <nav className="flex gap-6 print:hidden" aria-label="Páginas de cuentas">
        {offset > 0 && <button onClick={() => setOffset(offset - 50)}>Anterior</button>}
        {data?.length === 50 && <button onClick={() => setOffset(offset + 50)}>Siguiente</button>}
      </nav>
    </main>
  )
}
