import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowClockwise,
  ChartBar,
  CheckCircle,
  CircleNotch,
  EnvelopeSimple,
  Globe,
  Megaphone,
  RocketLaunch,
  Sparkle,
  Ticket,
  TrendUp,
  Warning,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import SectionHeading from '../shared/SectionHeading'
import KpiCard from '../shared/KpiCard'
import { hasStaffPermission } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const MarketingTab = ({
  config = [],
  onRefresh,
  db,
  API_URL = DEFAULT_API_URL,
  theme = 'dark',
  role = 'super_admin',
  refreshSignal = 0,
}) => {
  const isLight = theme === 'light'
  const canManageMarketing = hasStaffPermission(role, 'marketing:manage')
  const canViewAssigned = hasStaffPermission(role, 'marketing:view_assigned')

  const [campaigns, setCampaigns] = useState([])
  const [loadingCampaigns, setLoadingCampaigns] = useState(true)
  const [campaignsError, setCampaignsError] = useState('')

  const [seoForm, setSeoForm] = useState(() => ({
    seo_title: config?.find((c) => c.config_key === 'seo_title')?.config_value || '',
    seo_meta_description: config?.find((c) => c.config_key === 'seo_meta_description')?.config_value || '',
  }))
  const [savingSeo, setSavingSeo] = useState(false)

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const loadData = useCallback(async () => {
    if (!canViewAssigned) return
    setLoadingCampaigns(true)
    setCampaignsError('')
    try {
      const token = await getToken()
      const requests = [
        fetch(`${API_URL}/api/admin/marketing/campaigns-summary`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]
      if (canManageMarketing) {
        requests.push(
          fetch(`${API_URL}/api/admin/marketing/seo`, {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      }

      const [campRes, seoRes] = await Promise.all(requests)
      const campJson = await campRes.json().catch(() => null)
      if (!campRes.ok) {
        throw new Error(campJson?.error || 'No se pudo consultar el resumen de campañas por cliente.')
      }
      setCampaigns(Array.isArray(campJson?.campaigns) ? campJson.campaigns : [])

      if (seoRes && seoRes.ok) {
        const seoRows = await seoRes.json().catch(() => [])
        if (Array.isArray(seoRows)) {
          setSeoForm({
            seo_title: seoRows.find((c) => c.config_key === 'seo_title')?.config_value || '',
            seo_meta_description: seoRows.find((c) => c.config_key === 'seo_meta_description')?.config_value || '',
          })
        }
      }
    } catch (err) {
      setCampaignsError(err?.message || 'Error consultando campañas de activación')
    } finally {
      setLoadingCampaigns(false)
    }
  }, [API_URL, canManageMarketing, canViewAssigned, getToken])

  useEffect(() => {
    loadData()
  }, [loadData, refreshSignal])

  const stats = useMemo(() => {
    const totalSeats = campaigns.reduce((acc, c) => acc + (Number(c.seat_count) || 0), 0)
    const activated = campaigns.reduce((acc, c) => acc + (Number(c.activated) || 0), 0)
    const pending = campaigns.reduce((acc, c) => acc + (Number(c.pending) || 0), 0)
    const conversionPct = totalSeats > 0 ? Math.round((activated / totalSeats) * 100) : 0
    return { totalSeats, activated, pending, conversionPct }
  }, [campaigns])

  const handleSaveSeo = async (e) => {
    e.preventDefault()
    if (!canManageMarketing) return
    setSavingSeo(true)
    try {
      const token = await getToken()
      const entries = [
        { config_key: 'seo_title', config_value: seoForm.seo_title },
        { config_key: 'seo_meta_description', config_value: seoForm.seo_meta_description },
      ]
      for (const payload of entries) {
        const res = await fetch(`${API_URL}/api/admin/marketing/seo`, {
          method: 'PUT',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json?.error || 'No se pudo guardar la configuración SEO.')
      }
      toast.success('Configuración SEO guardada')
      onRefresh?.()
    } catch (err) {
      toast.error(err?.message || 'Error guardando SEO')
    } finally {
      setSavingSeo(false)
    }
  }

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900 shadow-sm'
    : 'bg-[#111827] border-slate-800 text-slate-100 shadow-2xl'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'
  const borderLine = isLight ? 'divide-slate-200' : 'divide-slate-800/60'
  const inputCls = isLight
    ? 'w-full bg-white border border-slate-300 rounded-2xl px-5 py-3.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 font-semibold'
    : 'w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-3.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 font-semibold'

  return (
    <div className="space-y-10 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Marketing Hub y Campañas"
        subtitle="Adopción de licencias por cliente B2B y posicionamiento orgánico de ELVIA"
        icon={TrendUp}
      >
        <button
          type="button"
          onClick={loadData}
          disabled={loadingCampaigns}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-50 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <ArrowClockwise size={16} weight="bold" className={loadingCampaigns ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </SectionHeading>

      {/* Sección 1: Campañas de Activación y Adopción por Cliente */}
      <section className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Megaphone size={20} weight="duotone" />
          </div>
          <div>
            <h3 className={`text-base font-black uppercase tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
              Campañas de Activación y Adopción por Cliente
            </h3>
            <p className={`text-xs ${mutedText}`}>
              Seguimiento operativo de cupos contratados, invitaciones enviadas y conversión de participantes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard
            label="Cupos en Campaña"
            value={loadingCampaigns ? '—' : stats.totalSeats.toLocaleString()}
            sub="Licencias totales asignadas"
            icon={Ticket}
            color="blue"
          />
          <KpiCard
            label="Activados"
            value={loadingCampaigns ? '—' : stats.activated.toLocaleString()}
            sub="Participantes con cuenta activa"
            icon={CheckCircle}
            color="green"
          />
          <KpiCard
            label="Invitaciones Pendientes"
            value={loadingCampaigns ? '—' : stats.pending.toLocaleString()}
            sub="Por completar activación"
            icon={EnvelopeSimple}
            color="amber"
          />
          <KpiCard
            label="Conversión de Activación"
            value={loadingCampaigns ? '—' : `${stats.conversionPct}%`}
            sub="Tasa promedio sobre cupos"
            icon={ChartBar}
            color="purple"
          />
        </div>

        {campaignsError && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center gap-3 text-rose-400 text-xs font-semibold">
            <Warning size={18} weight="bold" className="shrink-0" />
            <span>{campaignsError}</span>
          </div>
        )}

        <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className={isLight ? 'bg-slate-50 border-b border-slate-200' : 'bg-slate-900/60 border-b border-slate-800'}>
                <tr className={`text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                  <th className="px-6 py-4">Empresa</th>
                  <th className="px-6 py-4">Cupos</th>
                  <th className="px-6 py-4">Activados</th>
                  <th className="px-6 py-4">Pendientes</th>
                  <th className="px-6 py-4">% Conversión</th>
                  <th className="px-6 py-4">Idioma</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${borderLine}`}>
                {loadingCampaigns && campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                      Cargando campañas por cliente...
                    </td>
                  </tr>
                ) : campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={`px-6 py-12 text-center text-xs ${mutedText}`}>
                      No hay campañas activas asignadas a tu cartera.
                    </td>
                  </tr>
                ) : (
                  campaigns.map((c) => {
                    const seatCount = Number(c.seat_count) || 0
                    const activated = Number(c.activated) || 0
                    const pending = Number(c.pending) || 0
                    const pct = seatCount > 0 ? Math.round((activated / seatCount) * 100) : 0
                    return (
                      <tr key={c.company_id} className={isLight ? 'hover:bg-slate-50' : 'hover:bg-slate-800/30'}>
                        <td className="px-6 py-4">
                          <p className="font-bold">{c.name}</p>
                          {c.slug && <p className={`text-xs ${mutedText}`}>{c.slug}</p>}
                        </td>
                        <td className="px-6 py-4 tabular-nums font-bold">{seatCount}</td>
                        <td className="px-6 py-4 tabular-nums font-bold text-emerald-400">{activated}</td>
                        <td className="px-6 py-4 tabular-nums font-bold text-amber-400">{pending}</td>
                        <td className="px-6 py-4 tabular-nums font-black">{pct}%</td>
                        <td className="px-6 py-4">
                          <span className="px-2.5 py-1 rounded-lg border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 text-[10px] font-black uppercase">
                            {c.default_locale || 'es'}
                          </span>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Sección 2: Posicionamiento y SEO Global (solo roles con marketing:manage) */}
      {canManageMarketing && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <form
            onSubmit={handleSaveSeo}
            className={`lg:col-span-2 rounded-3xl p-6 md:p-8 border space-y-6 ${cardSurface}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                  <Globe size={24} weight="duotone" />
                </div>
                <div>
                  <h3 className="font-black text-base uppercase tracking-tight">
                    Posicionamiento y SEO Global (elvia.lat)
                  </h3>
                  <p className={`text-xs ${mutedText}`}>
                    Metadatos públicos indexados por buscadores y redes corporativas.
                  </p>
                </div>
              </div>
              {savingSeo && <CircleNotch size={20} className="animate-spin text-teal-500" />}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className={`block text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                    Título de Página (SEO)
                  </span>
                  <input
                    type="text"
                    value={seoForm.seo_title}
                    onChange={(e) => setSeoForm((f) => ({ ...f, seo_title: e.target.value }))}
                    placeholder="ELVIA | Plataforma de Transición Laboral B2B"
                    className={inputCls}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className={`block text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                    Meta Descripción Global
                  </span>
                  <textarea
                    rows={4}
                    value={seoForm.seo_meta_description}
                    onChange={(e) => setSeoForm((f) => ({ ...f, seo_meta_description: e.target.value }))}
                    placeholder="Acompañamiento estratégico de outplacement y empleabilidad para empresas en Hispanoamérica."
                    className={`${inputCls} resize-none`}
                  />
                </label>

                <button
                  type="submit"
                  disabled={savingSeo}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                >
                  {savingSeo && <CircleNotch size={16} className="animate-spin" />}
                  Guardar SEO
                </button>
              </div>

              <div
                className={`rounded-2xl p-6 border flex flex-col justify-center ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/80 border-slate-800'
                }`}
              >
                <p className={`text-[10px] font-black uppercase tracking-widest mb-4 ${mutedText}`}>
                  Vista previa en buscadores
                </p>
                <p className="text-indigo-400 text-base font-bold truncate">
                  {seoForm.seo_title || 'ELVIA | Transición Laboral B2B'}
                </p>
                <p className="text-emerald-500 text-xs font-semibold truncate mt-1">
                  https://elvia.lat
                </p>
                <p className={`text-xs line-clamp-3 leading-relaxed mt-2 ${mutedText}`}>
                  {seoForm.seo_meta_description ||
                    'Plataforma B2B de outplacement y mentoría estratégica asistida por IA para Hispanoamérica.'}
                </p>
              </div>
            </div>
          </form>

          {/* Preview Fase 5: ELVIA Marketing & GTM Studio */}
          <div className={`rounded-3xl p-6 md:p-8 border flex flex-col justify-between space-y-6 ${cardSurface}`}>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <RocketLaunch size={24} weight="duotone" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase tracking-wider">
                    <Sparkle size={12} weight="fill" /> Fase 5
                  </span>
                  <h3 className="font-black text-base uppercase tracking-tight mt-1">
                    ELVIA Marketing &amp; GTM Studio
                  </h3>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Próxima integración nativa de atribución UTM por campaña corporativa, secuencias de activación vía Resend y reportes ejecutivos de conversión para clientes B2B.
              </p>
            </div>

            <div className={`rounded-2xl border p-4 text-xs space-y-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'}`}>
              <p className="font-bold text-indigo-400 uppercase tracking-wider text-[10px]">
                Alcance planificado
              </p>
              <ul className={`space-y-1.5 ${mutedText}`}>
                <li>• Segmentación por cohorte y tasa de activación</li>
                <li>• Secuencias automáticas de recordatorio (día 3 y día 7)</li>
                <li>• Analítica web sin cookies ni PII</li>
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

export default MarketingTab
