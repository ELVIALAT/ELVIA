import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTenant } from '../context/TenantContext'
import { useContractQuery } from '../features/contracts/useContractQuery'

export default function CompanyAdmin() {
  const { session, logout } = useAuth()
  const { tenant } = useTenant()
  const { data, loading, error } = useContractQuery('hr', session?.access_token)
  const sector = tenant?.sector === 'university' ? 'universidades' : 'empresas'
  const login = tenant?.slug ? `/${sector}/${tenant.slug}/hr` : '/auth'
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-600">{tenant?.name || 'ELVIA'}</p>
            <h1 className="text-3xl font-bold">Seguimiento del programa</h1>
          </div>
          <button onClick={logout} className="rounded-lg border bg-white px-4 py-2">Cerrar sesión</button>
        </header>
        {loading ? <p role="status">Cargando el programa…</p> : error ? (
          <div role="alert">
            <p>{error.message}</p>
            {error.code === 'MFA_REQUIRED' && <Link className="underline" to={login}>Completar verificación</Link>}
          </div>
        ) : data ? (
          <>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Cupos contratados', data.seat_count], ['Licencias activadas', data.activated],
                ['Pendientes de activación', data.pending], ['Cupos disponibles', data.available],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border bg-white p-5">
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd className="mt-2 text-3xl font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6">El contrato contempla {data.activation_calendar_days} días calendario para activar la invitación y {data.license_days} días de uso desde el alta.</p>
          </>
        ) : <p>Tu ejecutivo de cuenta de ELVIA está pendiente de configurar el contrato.</p>}
      </div>
    </main>
  )
}
