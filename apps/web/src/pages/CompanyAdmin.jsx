import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTenant } from '../context/TenantContext'
import { useContractQuery } from '../features/contracts/useContractQuery'
import { programSections, ProgramAssistant, Report } from '../features/contracts/ProgramTools'

const formatDate = value => value ? new Date(value).toLocaleDateString('es-MX') : '—'

function Licenses({ token }) {
  const [offset, setOffset] = useState(0)
  const { data, loading, error } = useContractQuery(`hr/licenses?offset=${offset}`, token)
  return <section>
    <h2 className="text-xl font-semibold">Licencias y activaciones</h2>
    <p className="mt-2 text-sm text-slate-600">Detalle de participantes invitados, estado de activación y progreso general por módulo.</p>
    {loading && <p role="status" className="mt-6">Cargando licencias…</p>}
    {error && <p role="alert" className="mt-6 text-red-700">{error.message}</p>}
    {data && <div className="mt-6 overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600"><tr>
          {['Participante', 'Área / Depto.', 'Código', 'Estado', 'Activación', 'Vigencia', 'Tiempo restante', 'Avance por módulo'].map(label => <th key={label} className="p-4 font-medium">{label}</th>)}
        </tr></thead>
        <tbody>{data.map(row => {
          const days = row.license_expires_at ? Math.max(0, Math.ceil((new Date(row.license_expires_at) - Date.now()) / 86400000)) : null
          const status = row.status === 'revoked' ? 'Revocada' : row.activated_at ? (days === 0 ? 'Concluida' : 'Activa') : 'Pendiente'
          return <tr key={row.code} className="border-t">
            <td className="p-4">
              <div className="font-medium text-slate-900">{[row.nombre, row.apellido].filter(Boolean).join(' ') || 'Participante'}</div>
              <div className="text-xs text-slate-500">{row.email || '—'}</div>
            </td>
            <td className="p-4">{row.area || '—'}</td>
            <td className="p-4 font-mono">{row.code}</td>
            <td className="p-4">{status}</td><td className="p-4">{formatDate(row.activated_at)}</td>
            <td className="p-4">{formatDate(row.license_expires_at)}</td><td className="p-4">{days === null ? '—' : `${days} días`}</td>
            <td className="p-4">{row.modules ? Object.entries(row.modules).map(([name,percent])=><div key={name}>{name} · {percent}%</div>) : 'Sin registro'}</td>
          </tr>
        })}</tbody>
      </table>
      {!data.length && <p className="p-6 text-slate-600">Aún no hay licencias asignadas.</p>}
    </div>}
    <nav aria-label="Páginas de licencias" className="mt-4 flex gap-6 text-sm text-teal-700">
      {offset > 0 && <button onClick={() => setOffset(offset - 50)}>Anterior</button>}
      {data?.length === 50 && <button onClick={() => setOffset(offset + 50)}>Siguiente</button>}
    </nav>
  </section>
}

export default function CompanyAdmin() {
  const { session, logout } = useAuth()
  const { tenant } = useTenant()
  const [section, setSection] = useState('resumen')
  const { data, loading, error } = useContractQuery('hr', session?.access_token)
  const sector = tenant?.sector === 'university' ? 'universidades' : 'empresas'
  const login = tenant?.slug ? `/${sector}/${tenant.slug}/hr` : '/auth'
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="bg-[#082c34] px-6 py-8 text-white lg:min-h-screen lg:w-64">
        <p className="text-xl font-bold tracking-wide">ELVIA</p>
        <p className="mt-1 text-sm text-teal-100">Portal de empresa</p>
        <nav aria-label="Menú del programa" className="mt-8 flex flex-wrap gap-2 lg:flex-col">
          {programSections.map(([id, label]) =>
            <button key={id} onClick={() => setSection(id)} aria-current={section === id ? 'page' : undefined}
              className={`rounded-lg px-4 py-3 text-left text-sm ${section === id ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`}>{label}</button>)}
        </nav>
      </aside>
    <main className="w-full px-6 py-12">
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
        ) : data && section === 'licencias' ? <Licenses token={session?.access_token} /> : data && section!=='resumen' ? <Report section={section} token={session?.access_token} companyName={tenant?.name || 'ELVIA'} /> : data ? (
          <>
            <h2 className="mb-5 text-xl font-semibold">Resumen</h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Cupos contratados', data.seat_count], ['Licencias activadas', data.activated],
                ['Pendientes de activación', data.pending], ['Cupos disponibles', data.available], ['Licencias vencidas', data.expired],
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
    {data && <ProgramAssistant key={session?.user?.id} token={session?.access_token}/>}
    </div>
  )
}
