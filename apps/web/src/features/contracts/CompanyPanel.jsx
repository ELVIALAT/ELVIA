import ContractEditor from './ContractEditor'
import ParticipantOperations from './ParticipantOperations'

export default function CompanyPanel({ company, db, base, onChange, onClose }) {
  const stats = [
    ['Activas', company.activated ?? 0],
    ['No activas', company.pending ?? 0],
    ['Disponibles', company.available ?? '—'],
    ['Vencidas', company.expired ?? 0],
  ]

  return (
    <section
      aria-label={`Detalle de ${company.name}`}
      className="space-y-6 rounded-2xl border border-slate-700 bg-slate-950 p-6 text-slate-100"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-3">
            {company.logo_url && (
              <img alt="" src={company.logo_url} className="h-9 w-9 rounded bg-white object-contain p-0.5" />
            )}
            <h2 className="text-xl font-semibold text-white">{company.name}</h2>
          </div>
          <p className="mt-1 text-sm text-slate-300">
            {company.slug} · {company.is_active ? 'Cuenta operativa' : 'Cuenta suspendida'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
        >
          Cerrar panel
        </button>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
            <span className="block text-xs text-slate-300">{label}</span>
            <strong className="mt-1 block text-2xl tabular-nums text-white">{value}</strong>
          </div>
        ))}
      </div>

      <ContractEditor company={company} db={db} base={base} onSaved={onChange} />

      {company.has_contract ? (
        <ParticipantOperations company={company} db={db} base={base} onChange={onChange} />
      ) : (
        <p className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-4 text-sm text-amber-200">
          Guarda primero el contrato de {company.name} para habilitar la carga de participantes y el envío de invitaciones.
        </p>
      )}
    </section>
  )
}
