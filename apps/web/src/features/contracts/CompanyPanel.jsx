import { useState, useEffect, useCallback, useRef } from 'react'
import { ArrowClockwise, CheckCircle, Circle } from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import ContractEditor from './ContractEditor'
import ParticipantOperations from './ParticipantOperations'

export default function CompanyPanel({ company, db, base, onChange, onClose, externalRefreshSignal = 0 }) {
  const { t } = useTranslation('admin')
  const [hrAdmins, setHrAdmins] = useState([])
  const [loadingAdmins, setLoadingAdmins] = useState(true)
  const [addingHr, setAddingHr] = useState(false)
  const [savingHr, setSavingHr] = useState(false)
  const [togglingMfa, setTogglingMfa] = useState(false)
  const [defaultLocale, setDefaultLocale] = useState(company.default_locale || 'es')
  const [allowUserOverride, setAllowUserOverride] = useState(company.allow_user_locale_override !== false)
  const [savingLocale, setSavingLocale] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [childSeed, setChildSeed] = useState(0)
  const prevExternalSignal = useRef(externalRefreshSignal)
  const [busyAdminId, setBusyAdminId] = useState(null)
  const [confirmDeleteAdmin, setConfirmDeleteAdmin] = useState(null)
  const [deletingAdmin, setDeletingAdmin] = useState(false)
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
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        setHrAdmins(json.admins || [])
        return true
      }
      return false
    } catch {
      return false
    } finally {
      setLoadingAdmins(false)
    }
  }, [db, base, company.id])

  useEffect(() => { fetchHrAdmins() }, [fetchHrAdmins])

  useEffect(() => {
    if (externalRefreshSignal === prevExternalSignal.current) return
    prevExternalSignal.current = externalRefreshSignal
    setChildSeed(s => s + 1)
    fetchHrAdmins()
  }, [externalRefreshSignal, fetchHrAdmins])

  useEffect(() => {
    setDefaultLocale(company.default_locale || 'es')
    setAllowUserOverride(company.allow_user_locale_override !== false)
  }, [company.id, company.default_locale, company.allow_user_locale_override])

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

  async function handleSaveLocale(e) {
    e.preventDefault()
    setSavingLocale(true)
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${base}/api/admin/companies/${company.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          default_locale: defaultLocale,
          allow_user_locale_override: Boolean(allowUserOverride),
        }),
      })
      if (!res.ok) throw new Error()
      toast.success(t('tenantLocale.saved'))
      await onChange()
    } catch {
      toast.error(t('tenantLocale.saveError'))
    } finally {
      setSavingLocale(false)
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

  async function handleRefresh() {
    setRefreshing(true)
    try {
      setChildSeed(s => s + 1)
      const [companyOk, adminsOk] = await Promise.all([onChange(), fetchHrAdmins()])
      if (companyOk !== false && adminsOk) {
        toast.success('Ficha de empresa actualizada')
      } else {
        toast.error('No se pudo actualizar toda la ficha')
      }
    } finally {
      setRefreshing(false)
    }
  }

  async function handleToggleSuspendAdmin(admin) {
    setBusyAdminId(admin.id)
    try {
      const { data: { session } } = await db.auth.getSession()
      const nextSuspended = !admin.suspended
      const res = await fetch(`${base}/api/admin/companies/${company.id}/hr-admins/${admin.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ suspended: nextSuspended }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'No se pudo actualizar el estado del responsable HR')
      toast.success(nextSuspended ? 'Responsable HR suspendido' : 'Responsable HR reactivado')
      await fetchHrAdmins()
    } catch (err) {
      toast.error(err.message || 'Error al cambiar el estado del responsable HR')
    } finally {
      setBusyAdminId(null)
    }
  }

  async function handleDeleteAdmin() {
    if (!confirmDeleteAdmin) return
    setDeletingAdmin(true)
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${base}/api/admin/companies/${company.id}/hr-admins/${confirmDeleteAdmin.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'No se pudo eliminar el responsable HR')
      toast.success('Responsable HR eliminado')
      setConfirmDeleteAdmin(null)
      await fetchHrAdmins()
    } catch (err) {
      toast.error(err.message || 'Error al eliminar responsable HR')
    } finally {
      setDeletingAdmin(false)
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
            disabled={refreshing}
            onClick={handleRefresh}
            className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            <ArrowClockwise size={15} className={refreshing ? 'animate-spin' : ''} />
            Actualizar
          </button>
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

      {(() => {
        const health = company.health || {}
        const status = health.status || 'unconfigured'
        const score = Number(health.score ?? 0)
        const breakdown = health.breakdown || {}
        const activationPts = Number(breakdown.activationPts ?? 0)
        const adoptionPts = Number(breakdown.adoptionPts ?? 0)
        const supportPts = Number(breakdown.supportPts ?? 0)
        const statusMeta =
          status === 'healthy'
            ? { label: 'Saludable', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' }
            : status === 'attention'
              ? { label: 'Atención', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300' }
              : status === 'risk'
                ? { label: 'Riesgo', cls: 'border-rose-500/40 bg-rose-500/10 text-rose-300' }
                : { label: 'Sin contrato', cls: 'border-slate-600 bg-slate-800 text-slate-300' }

        const pillars = [
          {
            key: 'activation',
            label: 'Activación de licencias',
            pts: activationPts,
            max: 50,
            barCls: 'bg-indigo-500',
            hint: `${company.activated ?? 0} de ${company.seat_count ?? 0} cupos activos en la cuenta.`,
          },
          {
            key: 'adoption',
            label: 'Adopción en módulos',
            pts: adoptionPts,
            max: 30,
            barCls: 'bg-teal-400',
            hint: 'Avance promedio en autoconocimiento, CV y LinkedIn® Pro.',
          },
          {
            key: 'support',
            label: 'Satisfacción y soporte',
            pts: supportPts,
            max: 20,
            barCls: 'bg-emerald-400',
            hint: 'CSAT promedio del programa y tickets SLA al día (-8 pts por ticket vencido).',
          },
        ]

        return (
          <section
            aria-label="Detalle de Score de Uso"
            className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Detalle de Score de Uso</h3>
                <p className="text-xs text-slate-400">
                  Evaluación sobre 100 puntos ponderada por activación (50), adopción (30) y soporte (20).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-black text-white tabular-nums">
                  {status === 'unconfigured' ? '—' : `${score}/100`}
                </span>
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.cls}`}>
                  {statusMeta.label}
                </span>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {pillars.map((pillar) => {
                const pct = Math.min(100, Math.round((pillar.pts / pillar.max) * 100))
                return (
                  <div key={pillar.key} className="rounded-lg border border-slate-800 bg-slate-950 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">{pillar.label}</span>
                      <span className="text-xs font-black text-white tabular-nums">
                        {pillar.pts}/{pillar.max} pts
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${pillar.barCls} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{pillar.hint}</p>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })()}

      {Array.isArray(company.onboarding?.steps) && company.onboarding.steps.length > 0 && (() => {
        const steps = company.onboarding.steps
        const total = company.onboarding.total ?? steps.length
        const completed = company.onboarding.completed ?? steps.filter((s) => s.done).length
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0
        return (
          <section
            aria-label="Checklist de Onboarding B2B"
            className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Checklist de Onboarding B2B</h3>
                <p className="text-xs text-slate-400">Hitos de puesta en marcha de la cuenta corporativa.</p>
              </div>
              <span className="rounded-full border border-indigo-500/40 bg-indigo-500/10 px-3 py-1 text-xs font-bold text-indigo-300 tabular-nums">
                {completed}/{total}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {steps.map((step) => (
                <li
                  key={step.key || step.label}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    step.done
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-slate-800 bg-slate-950 text-slate-400'
                  }`}
                >
                  {step.done ? (
                    <CheckCircle size={16} weight="duotone" className="text-emerald-400 shrink-0" />
                  ) : (
                    <Circle size={16} className="text-slate-600 shrink-0" />
                  )}
                  <span className="font-medium leading-tight">{step.label}</span>
                </li>
              ))}
            </ul>
          </section>
        )
      })()}

      {/* Configuración de idioma del tenant */}
      <form
        onSubmit={handleSaveLocale}
        aria-label={t('tenantLocale.title')}
        className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-700 bg-slate-900 p-4"
      >
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-xs text-slate-300">
            <span className="block font-semibold text-white mb-1">{t('tenantLocale.defaultLabel')}</span>
            <select
              value={defaultLocale}
              onChange={(e) => setDefaultLocale(e.target.value)}
              className="rounded-lg border border-slate-600 bg-slate-950 px-3 py-1.5 text-sm text-white"
            >
              <option value="es">{t('tenantLocale.esOption')}</option>
              <option value="en">{t('tenantLocale.enOption')}</option>
            </select>
          </label>
          <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer select-none pt-3 sm:pt-0">
            <input
              type="checkbox"
              checked={allowUserOverride}
              onChange={(e) => setAllowUserOverride(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-indigo-500 cursor-pointer"
            />
            <span>
              <span className="block font-semibold text-white">{t('tenantLocale.allowOverrideLabel')}</span>
              <span className="block text-[11px] text-slate-400">{t('tenantLocale.allowOverrideHint')}</span>
            </span>
          </label>
        </div>
        <button
          type="submit"
          disabled={savingLocale}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {savingLocale ? t('tenantLocale.saving') : t('tenantLocale.save')}
        </button>
      </form>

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
          <div className="grid gap-3 sm:grid-cols-2">
            {hrAdmins.map(admin => {
              const status = admin.activation_status || (admin.suspended ? 'suspended' : 'pending_activation')
              const statusBadge =
                status === 'suspended'
                  ? { label: 'Suspendido', cls: 'bg-rose-950 text-rose-300 border border-rose-700/40' }
                  : status === 'active'
                    ? { label: 'Activo', cls: 'bg-emerald-950 text-emerald-300 border border-emerald-700/40' }
                    : { label: 'Pendiente de activación', cls: 'bg-amber-950 text-amber-300 border border-amber-700/40' }
              const isBusy = busyAdminId === admin.id

              return (
                <div key={admin.id} className="flex flex-col justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {[admin.nombre1, admin.apellido1].filter(Boolean).join(' ') || 'Responsable HR'}
                      </p>
                      <p className="truncate text-xs text-slate-400">{admin.email_principal}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusBadge.cls}`}>
                      {statusBadge.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-slate-800/80 pt-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleSuspendAdmin(admin)}
                      className="rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                    >
                      {admin.suspended ? 'Reactivar' : 'Suspender'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteAdmin(admin)}
                      className="rounded-md border border-rose-800/60 bg-rose-950/30 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-900/50 disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {confirmDeleteAdmin && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-hr-title"
            className="rounded-xl border border-rose-700/60 bg-rose-950/40 p-4 space-y-3"
          >
            <h4 id="confirm-delete-hr-title" className="text-sm font-semibold text-white">
              Confirmar eliminación de responsable HR
            </h4>
            <p className="text-xs text-rose-100 leading-relaxed">
              ¿Confirmas eliminar a{' '}
              <strong className="text-white">
                {[confirmDeleteAdmin.nombre1, confirmDeleteAdmin.apellido1].filter(Boolean).join(' ') || 'Responsable HR'}
              </strong>{' '}
              ({confirmDeleteAdmin.email_principal}) como responsable del programa? Perderá inmediatamente el acceso al portal de{' '}
              <strong className="text-white">{company.name}</strong>. Esta acción quedará registrada en el Audit Log.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingAdmin}
                onClick={() => setConfirmDeleteAdmin(null)}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingAdmin}
                onClick={handleDeleteAdmin}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {deletingAdmin ? 'Eliminando…' : 'Sí, eliminar responsable'}
              </button>
            </div>
          </div>
        )}
      </section>

      <ContractEditor company={company} db={db} base={base} onSaved={onChange} refreshSignal={childSeed} />

      {company.has_contract ? (
        <ParticipantOperations company={company} db={db} base={base} onChange={onChange} refreshSignal={childSeed} />
      ) : (
        <p className="rounded-xl border border-amber-700/60 bg-amber-950/40 p-4 text-sm text-amber-200">
          Guarda primero el contrato de {company.name} para habilitar la carga de participantes y el envío de invitaciones.
        </p>
      )}
    </section>
  )
}
