import { useState, useEffect, useCallback } from 'react'
import { toast } from 'react-hot-toast'
import ContractEditor from './ContractEditor'
import ParticipantOperations from './ParticipantOperations'

export default function CompanyPanel({ company, db, base, onChange, onClose }) {
  const [hrAdmins, setHrAdmins] = useState([])
  const [loadingAdmins, setLoadingAdmins] = useState(true)
  const [addingHr, setAddingHr] = useState(false)
  const [savingHr, setSavingHr] = useState(false)
  const [togglingMfa, setTogglingMfa] = useState(false)
  const [newHr, setNewHr] = useState({ nombre: '', apellido: '', email: '' })

  const stats = [
    ['Activas', company.activated ?? 0],
    ['No activas', company.pending ?? 0],
    ['Disponibles', company.available ?? '—'],
    ['Vencidas', company.expired ?? 0],
  ]

  const fetchHrAdmins = useCallback(async () => {
    setLoadingAdmins(true)
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${base}/api/admin/companies/${company.id}/hr-admins`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok) setHrAdmins(json.admins || [])
    } catch {
      // silencioso, se muestra lista vacía
    } finally {
      setLoadingAdmins(false)
    }
  }, [db, base, company.id])

  useEffect(() => { fetchHrAdmins() }, [fetchHrAdmins])

  async function handleToggleMfa() {
    setTogglingMfa(true)
    try {
      const { data: { session } } = await db.auth.getSession()
      const nextVal = !company.require_mfa
      const res = await fetch(`${base}/api/admin/companies/${company.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ require_mfa: nextVal }),
      })
      if (!res.ok) throw new Error()
      toast.success(nextVal ? '2FA obligatorio activado para HR' : '2FA obligatorio desactivado (acceso con Turnstile)')
      await onChange()
    } catch {
      toast.error('No se pudo actualizar la configuración de 2FA')
    } finally {
      setTogglingMfa(false)
    }
  }

  async function handleAddHr(e) {
    e.preventDefault()
    if (!newHr.nombre.trim() || !newHr.email.trim()) return
    setSavingHr(true)
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${base}/api/admin/companies/${company.id}/hr-admins`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nombre: newHr.nombre.trim(),
          apellido: newHr.apellido.trim(),
          email: newHr.email.trim().toLowerCase(),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'No se pudo registrar el responsable HR')
      toast.success('Responsable HR registrado y correo enviado')
      setNewHr({ nombre: '', apellido: '', email: '' })
      setAddingHr(false)
      await fetchHrAdmins()
    } catch (err) {
      toast.error(err.message || 'Error al agregar responsable HR')
    } finally {
      setSavingHr(false)
    }
  }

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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={togglingMfa}
            onClick={handleToggleMfa}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              company.require_mfa
                ? 'border-amber-500/50 bg-amber-950/40 text-amber-200 hover:bg-amber-900/50'
                : 'border-emerald-600/50 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-900/50'
            }`}
          >
            {company.require_mfa ? '2FA HR: Obligatorio (clic para hacer opcional)' : '2FA HR: Opcional · Cloudflare activo'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
          >
            Cerrar panel
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
            <span className="block text-xs text-slate-300">{label}</span>
            <strong className="mt-1 block text-2xl tabular-nums text-white">{value}</strong>
          </div>
        ))}
      </div>

      {/* Responsables del programa por parte del cliente */}
      <section aria-label="Responsables del cliente" className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">Responsables del programa (Cliente / RR. HH.)</h3>
            <p className="text-xs text-slate-400">Contactos autorizados del cliente con acceso al portal de seguimiento.</p>
          </div>
          <button
            type="button"
            onClick={() => setAddingHr(v => !v)}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {addingHr ? 'Cancelar' : '+ Agregar responsable HR'}
          </button>
        </div>

        {addingHr && (
          <form onSubmit={handleAddHr} className="grid gap-3 rounded-lg border border-slate-700 bg-slate-950 p-4 md:grid-cols-4">
            <label className="text-xs text-slate-300">
              Nombre *
              <input
                type="text"
                required
                value={newHr.nombre}
                onChange={e => setNewHr({ ...newHr, nombre: e.target.value })}
                className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                placeholder="Ana"
              />
            </label>
            <label className="text-xs text-slate-300">
              Apellido
              <input
                type="text"
                value={newHr.apellido}
                onChange={e => setNewHr({ ...newHr, apellido: e.target.value })}
                className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                placeholder="García"
              />
            </label>
            <label className="text-xs text-slate-300">
              Correo corporativo *
              <input
                type="email"
                required
                value={newHr.email}
                onChange={e => setNewHr({ ...newHr, email: e.target.value })}
                className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                placeholder="ana.garcia@empresa.com"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingHr}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {savingHr ? 'Enviando…' : 'Registrar y enviar acceso'}
              </button>
            </div>
          </form>
        )}

        {loadingAdmins ? (
          <p className="text-sm text-slate-400">Cargando responsables…</p>
        ) : hrAdmins.length === 0 ? (
          <p className="text-sm text-slate-400">Aún no hay responsables registrados para esta cuenta.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {hrAdmins.map(admin => (
              <div key={admin.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-white">
                    {[admin.nombre1, admin.apellido1].filter(Boolean).join(' ') || 'Responsable HR'}
                  </p>
                  <p className="text-xs text-slate-400">{admin.email_principal}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  admin.suspended ? 'bg-rose-950 text-rose-300' : 'bg-emerald-950 text-emerald-300'
                }`}>
                  {admin.suspended ? 'Suspendido' : 'Activo'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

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
