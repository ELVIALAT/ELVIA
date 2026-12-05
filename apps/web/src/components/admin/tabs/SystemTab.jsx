import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  Brain,
  CheckCircle,
  CircleNotch,
  ClockCountdown,
  Cpu,
  Database,
  EnvelopeOpen,
  Gear,
  LockKey,
  Microphone,
  Robot,
  ShieldCheck,
  ShieldWarning,
  SlidersHorizontal,
  Warning,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import KnowledgeTab from './KnowledgeTab'
import { hasStaffPermission, STAFF_ROLE_LABELS } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const SERVICE_ICONS = {
  database: Database,
  auth: LockKey,
  ai: Robot,
  tts: Microphone,
  email: EnvelopeOpen,
  sentry: ShieldWarning,
  retentionCron: ClockCountdown,
}

const SystemTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
}) => {
  const isLight = theme === 'light'

  const permittedTabs = useMemo(() => {
    const tabs = []
    if (hasStaffPermission(role, 'platform:health_view')) {
      tabs.push({ id: 'health', label: 'Salud y Tareas', icon: Cpu })
    }
    if (hasStaffPermission(role, 'platform:config_manage')) {
      tabs.push({ id: 'security', label: 'Parámetros y Seguridad MFA', icon: ShieldCheck })
    }
    if (hasStaffPermission(role, ['platform:knowledge_view', 'platform:knowledge_manage'])) {
      tabs.push({ id: 'knowledge', label: 'Conocimiento IA', icon: Brain })
    }
    return tabs
  }, [role])

  const [subTab, setSubTab] = useState(() => permittedTabs[0]?.id || 'health')
  const activeSubTab = permittedTabs.some((t) => t.id === subTab)
    ? subTab
    : (permittedTabs[0]?.id || 'health')

  // Health state
  const [status, setStatus] = useState(null)
  const [loadingHealth, setLoadingHealth] = useState(false)

  // Security / MFA readiness state
  const [mfaData, setMfaData] = useState(null)
  const [loadingMfa, setLoadingMfa] = useState(false)

  // Operational defaults state (90d license, 10d activation per architecture defaults)
  const [licenseDays, setLicenseDays] = useState('90')
  const [activationDays, setActivationDays] = useState('10')
  const [savingConfig, setSavingConfig] = useState(false)

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const fetchStatus = useCallback(async () => {
    if (!hasStaffPermission(role, 'platform:health_view')) return
    setLoadingHealth(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/system-status`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Error consultando salud del sistema')
      setStatus(data)
    } catch (err) {
      toast.error(err?.message || 'Fallo en la comunicación con el núcleo del sistema')
    } finally {
      setLoadingHealth(false)
    }
  }, [API_URL, getToken, role])

  const fetchMfaReadiness = useCallback(async () => {
    if (!hasStaffPermission(role, 'platform:config_manage')) return
    setLoadingMfa(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/mfa-readiness`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'No se pudo consultar el estado MFA')
      setMfaData(data)
    } catch (err) {
      toast.error(err?.message || 'Error consultando preparación MFA')
    } finally {
      setLoadingMfa(false)
    }
  }, [API_URL, getToken, role])

  useEffect(() => {
    if (activeSubTab === 'health') fetchStatus()
    if (activeSubTab === 'security') fetchMfaReadiness()
  }, [activeSubTab, fetchStatus, fetchMfaReadiness, refreshSignal])

  const handleSaveOperationalDefaults = async (e) => {
    e.preventDefault()
    setSavingConfig(true)
    try {
      const token = await getToken()
      const entries = [
        { config_key: 'default_contract_license_days', config_value: String(Number(licenseDays) || 90) },
        { config_key: 'default_contract_activation_days', config_value: String(Number(activationDays) || 10) },
      ]
      for (const payload of entries) {
        const res = await fetch(`${API_URL}/api/admin/config`, {
          method: 'POST',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json?.error || 'No se pudo guardar la configuración')
      }
      toast.success('Parámetros operativos actualizados')
    } catch (err) {
      toast.error(err?.message || 'Error guardando parámetros operativos')
    } finally {
      setSavingConfig(false)
    }
  }

  const getStatusBadge = (s) => {
    if (s === 'active' || s === 'configured') return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
    if (s === 'error') return 'text-rose-400 bg-rose-500/10 border-rose-500/20'
    return 'text-slate-400 bg-slate-500/10 border-slate-500/20'
  }

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
    : 'bg-[#111827] border-slate-800 text-slate-100 shadow-2xl'
  const subSurface = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-800'
    : 'bg-slate-950/60 border-slate-800 text-slate-100'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const inputCls = isLight
    ? 'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
    : 'w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm text-white font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/40'

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Plataforma ELVIA"
        subtitle="Salud de servicios, seguridad MFA del equipo interno y base de conocimiento IA"
        icon={Gear}
      >
        {activeSubTab !== 'knowledge' && (
          <button
            type="button"
            onClick={activeSubTab === 'health' ? fetchStatus : fetchMfaReadiness}
            disabled={loadingHealth || loadingMfa}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
              isLight
                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ArrowClockwise size={16} weight="bold" className={loadingHealth || loadingMfa ? 'animate-spin' : ''} />
            Actualizar
          </button>
        )}
      </SectionHeading>

      {/* Sub-tab navigation */}
      <div className={`inline-flex flex-wrap gap-2 p-1.5 rounded-2xl border ${subSurface}`}>
        {permittedTabs.map((t) => {
          const Icon = t.icon
          const isActive = activeSubTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
                  : isLight
                    ? 'text-slate-600 hover:bg-slate-200/70'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Icon size={16} weight={isActive ? 'duotone' : 'bold'} />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* Sub-tab 1: Salud y Tareas */}
      {activeSubTab === 'health' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {loadingHealth && !status ? (
            [...Array(7)].map((_, i) => (
              <div key={i} className={`h-40 rounded-3xl border animate-pulse ${cardSurface}`} />
            ))
          ) : (
            status &&
            Object.entries(status).map(([key, info]) => {
              const Icon = SERVICE_ICONS[key] || ShieldCheck
              return (
                <div
                  key={key}
                  className={`rounded-3xl p-6 border transition-all hover:border-indigo-500/40 ${cardSurface}`}
                >
                  <div className="flex items-center justify-between mb-5">
                    <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                      <Icon size={22} weight="duotone" />
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border ${getStatusBadge(info.status)}`}>
                      {info.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-black uppercase tracking-tight mb-1.5">{info.name}</h3>
                  <p className={`text-xs font-medium leading-relaxed ${mutedText}`}>
                    {info.details || 'Verificado'}
                  </p>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Sub-tab 2: Parámetros y Seguridad MFA */}
      {activeSubTab === 'security' && (
        <div className="space-y-8">
          {/* MFA Readiness Card */}
          <div className={`rounded-3xl p-6 md:p-8 border space-y-6 ${cardSurface}`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                  <ShieldCheck size={24} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight">Seguridad 2FA (TOTP) del Equipo Interno</h3>
                  <p className={`text-xs ${mutedText}`}>
                    Estado de verificación TOTP para habilitar el enforcement estricto en el servidor.
                  </p>
                </div>
              </div>

              {mfaData && (
                <span
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-black uppercase tracking-wider ${
                    mfaData.requireSuperAdminMfa
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}
                >
                  {mfaData.requireSuperAdminMfa ? (
                    <>
                      <CheckCircle size={16} weight="bold" />
                      REQUIRE_SUPER_ADMIN_MFA: Activo
                    </>
                  ) : (
                    <>
                      <Warning size={16} weight="bold" />
                      REQUIRE_SUPER_ADMIN_MFA: Desactivado
                    </>
                  )}
                </span>
              )}
            </div>

            {loadingMfa && !mfaData ? (
              <div className="py-10 text-center text-xs">
                <CircleNotch size={22} className="animate-spin text-indigo-400 mx-auto mb-2" />
                <span className={mutedText}>Consultando factores TOTP del equipo...</span>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800/40">
                <table className="w-full text-left text-sm">
                  <thead className={isLight ? 'bg-slate-50 border-b border-slate-200' : 'bg-slate-900/60 border-b border-slate-800'}>
                    <tr className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                      <th className="px-5 py-3.5">Integrante</th>
                      <th className="px-5 py-3.5">Perfil</th>
                      <th className="px-5 py-3.5">Estado 2FA</th>
                    </tr>
                  </thead>
                  <tbody className={isLight ? 'divide-y divide-slate-200' : 'divide-y divide-slate-800'}>
                    {(mfaData?.members || []).map((m) => (
                      <tr key={m.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-bold">{m.nombre}</p>
                          <p className={`text-xs ${mutedText}`}>{m.email}</p>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-bold">
                          {STAFF_ROLE_LABELS[m.role] || m.role}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold ${
                              m.totpVerified
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                          >
                            {m.totpVerified ? 'TOTP Verificado' : 'Pendiente 2FA'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!mfaData?.members || mfaData.members.length === 0) && (
                      <tr>
                        <td colSpan={3} className={`px-5 py-8 text-center text-xs ${mutedText}`}>
                          No hay integrantes internos registrados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Operational Defaults Form */}
          <form onSubmit={handleSaveOperationalDefaults} className={`rounded-3xl p-6 md:p-8 border space-y-6 ${cardSurface}`}>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                <SlidersHorizontal size={22} weight="duotone" />
              </div>
              <div>
                <h3 className="text-base font-black uppercase tracking-tight">Parámetros Operativos de Contratos</h3>
                <p className={`text-xs ${mutedText}`}>
                  Valores predeterminados para nuevas contrataciones B2B (en días calendario).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <label className="grid gap-1.5 text-xs font-bold">
                <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>
                  Vigencia predeterminada de licencia (días)
                </span>
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={licenseDays}
                  onChange={(e) => setLicenseDays(e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold">
                <span className={`text-[10px] uppercase tracking-widest ${mutedText}`}>
                  Plazo predeterminado de activación (días calendario)
                </span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={activationDays}
                  onChange={(e) => setActivationDays(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
              >
                {savingConfig && <CircleNotch size={16} className="animate-spin" />}
                Guardar parámetros
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sub-tab 3: Conocimiento IA */}
      {activeSubTab === 'knowledge' && (
        <KnowledgeTab API_URL={API_URL} db={db} theme={theme} role={role} />
      )}
    </div>
  )
}

export default SystemTab
