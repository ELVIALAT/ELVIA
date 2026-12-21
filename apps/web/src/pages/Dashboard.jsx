// Dashboard — Centro de Control Accionable y Compacto (ELVIA)
import { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { dashboardApi } from '../features/dashboard/api'
import { competenciesApi } from '../features/competencies/api'
import { PeriodicFeedbackPrompt } from '../features/contracts/ProgramTools'
import ExitPulsePrompt from '../features/placements/ExitPulsePrompt'
import { calcularProgreso, calcularPorPilar } from '../utils/progresoLaboral'
import { useTrackEvent } from '../hooks/useTrackEvent'
import {
  FileText, FileMagnifyingGlass, MagnifyingGlass, MicrophoneStage,
  ChartBar, ArrowRight, Target, Kanban, Bell, CheckCircle,
  Smiley, SmileyMeh, SmileySad, SmileyAngry, SmileyBlank, SmileyNervous,
  Heart, ShieldCheck, CalendarCheck, CalendarBlank, TrendUp, LinkedinLogo,
} from '@phosphor-icons/react'
import HelpBadge from '../components/common/HelpBadge'
import { useTenant } from '../context/TenantContext'

const EMOCIONES = {
  confiado:  { labelKey: 'wellbeing.emotions.confiado',  bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', Icon: Smiley },
  motivado:  { labelKey: 'wellbeing.emotions.motivado',  bg: 'bg-[#EBF8F8] border-[#00B4B8]/35', text: 'text-[#007A7D]',  Icon: Smiley },
  tranquilo: { labelKey: 'wellbeing.emotions.tranquilo', bg: 'bg-teal-50 border-teal-200',       text: 'text-teal-700',   Icon: SmileyBlank },
  cansado:   { labelKey: 'wellbeing.emotions.cansado',   bg: 'bg-slate-50 border-slate-200',     text: 'text-slate-600',  Icon: SmileyMeh },
  ansioso:   { labelKey: 'wellbeing.emotions.ansioso',   bg: 'bg-amber-50 border-amber-200',     text: 'text-amber-700',  Icon: SmileyNervous },
  frustrado: { labelKey: 'wellbeing.emotions.frustrado', bg: 'bg-orange-50 border-orange-200',   text: 'text-orange-700', Icon: SmileyAngry },
  triste:    { labelKey: 'wellbeing.emotions.triste',    bg: 'bg-rose-50 border-rose-200',       text: 'text-rose-700',   Icon: SmileySad },
}

const RADAR_EJES = [
  { id: 'energia',     labelKey: 'wellbeing.radarAxes.energia',     bar: 'bg-amber-500' },
  { id: 'confianza',   labelKey: 'wellbeing.radarAxes.confianza',   bar: 'bg-emerald-500' },
  { id: 'enfoque',     labelKey: 'wellbeing.radarAxes.enfoque',     bar: 'bg-[#0B1F36]' },
  { id: 'ansiedad',    labelKey: 'wellbeing.radarAxes.ansiedad',    bar: 'bg-orange-500' },
  { id: 'resiliencia', labelKey: 'wellbeing.radarAxes.resiliencia', bar: 'bg-[#00B4B8]' },
]

function getWeekId() {
  const d = new Date()
  const jan1 = new Date(d.getFullYear(), 0, 1)
  return Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7) + '_' + d.getFullYear()
}

export default function Dashboard() {
  const { t, i18n } = useTranslation('dashboard')
  const { user, session } = useAuth()
  const { perfil, jpData } = useProfile()
  const { tenant, isB2B } = useTenant()

  const [metricas, setMetricas] = useState({
    cvsOptimizados: 0,
    cvsVsVacante: 0,
    matchPromedio: null,
    linkedinCount: 0,
    entrevistasCount: 0,
  })
  const [loadingMetricas, setLoadingMetricas] = useState(true)
  const [proyectoPct, setProyectoPct] = useState(null)
  const [pipelineStats, setPipelineStats] = useState({
    total: 0,
    entrevistas: 0,
    ofertas: 0,
    perdidas: 0,
  })
  const [weeklyPlan, setWeeklyPlan] = useState(null)
  const [showNotifications, setShowNotifications] = useState(false)
  const [bienestar, setBienestar] = useState({ checkins: {}, radar: {} })
  const notifRef = useRef(null)

  const track = useTrackEvent()
  useEffect(() => { track('page_view', 'dashboard') }, [])

  const nombre = perfil?.nombre1
    ? `${perfil.nombre1}${perfil.apellido1 ? ' ' + perfil.apellido1 : ''}`
    : user?.email?.split('@')[0] || t('header.defaultName')

  const iniciales = perfil?.nombre1
    ? `${perfil.nombre1.substring(0, 1)}${perfil.apellido1 ? perfil.apellido1.substring(0, 1) : ''}`.toUpperCase()
    : t('header.defaultInitials')

  const saludo = (() => {
    const h = new Date().getHours()
    if (h < 12) return t('header.greetingMorning')
    if (h < 19) return t('header.greetingAfternoon')
    return t('header.greetingEvening')
  })()

  const currentWeek = `semana_${getWeekId()}`
  const todayKey = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const onUpdated = (e) => {
      if (e?.detail) setBienestar(e.detail)
    }
    window.addEventListener('elvia:wellbeing-updated', onUpdated)
    return () => window.removeEventListener('elvia:wellbeing-updated', onUpdated)
  }, [])

  useEffect(() => {
    if (!user?.id) return
    let active = true
    const cargarMetricas = async () => {
      setLoadingMetricas(true)
      const [cvRes, jobsRes, profileRes, planRes] = await Promise.all([
        dashboardApi.getCvResults(user.id),
        dashboardApi.getSavedJobsEstados(),
        dashboardApi.getBienestarData(user.id),
        competenciesApi.getWeeklyPlan().catch(() => null),
      ])
      if (!active) return

      const SUBTIPOS_NO_CV = ['infografia_proyecto', 'linkedin_analysis', 'entrevista_simulada', 'reporte_compensacion', 'reporte_gastos', 'reporte_finanzas']
      const cvs = cvRes.data || []
      const optimizados = cvs.filter(
        c => (c.tipo === 'optimize' || c.tipo === 'generar' || c.tipo === 'original') && !SUBTIPOS_NO_CV.includes(c.metadata?.subtipo)
      ).length
      const matches = cvs.filter(c => c.tipo === 'match')
      const matchScores = matches
        .map(c => c.metadata?.matchScore)
        .filter(s => typeof s === 'number' && s > 0)
      const promedio = matchScores.length
        ? Math.round(matchScores.reduce((a, b) => a + b, 0) / matchScores.length)
        : null
      const linkedinCount = cvs.filter(c => c.metadata?.subtipo === 'linkedin_analysis').length
      const entrevistasCount = cvs.filter(c => c.metadata?.subtipo === 'entrevista_simulada').length

      const savedJobs = jobsRes.data || []
      const etapasCount = {}
      savedJobs.forEach(j => {
        const e = j.estado || 'Descubierto'
        etapasCount[e] = (etapasCount[e] || 0) + 1
      })
      setPipelineStats({
        total: savedJobs.filter(j => (j.estado || 'Descubierto') !== 'No avanzó').length,
        entrevistas: etapasCount['En entrevistas'] || 0,
        ofertas: etapasCount['Ofertado'] || 0,
        perdidas: etapasCount['No avanzó'] || 0,
      })

      if (profileRes.data?.bienestar_data) {
        setBienestar(profileRes.data.bienestar_data)
      }

      setWeeklyPlan(planRes && Array.isArray(planRes.slots) ? planRes : null)
      setProyectoPct(calcularProgreso(jpData || {}, perfil || {}))
      setMetricas({
        cvsOptimizados: optimizados,
        cvsVsVacante: matches.length,
        matchPromedio: promedio,
        linkedinCount,
        entrevistasCount,
      })
      setLoadingMetricas(false)
    }
    cargarMetricas()
    return () => { active = false }
  }, [user?.id, jpData, perfil, i18n.language])

  const jp = jpData || {}
  const porPilar = calcularPorPilar(jp, perfil)
  const pilares = [
    { key: 'perfil',     label: t('selfDiscovery.pillars.profile'),     pct: porPilar.perfil,           completed: porPilar.perfil >= 100 },
    { key: 'auto',       label: t('selfDiscovery.pillars.skills'),      pct: porPilar.autoconocimiento, completed: porPilar.autoconocimiento >= 100 },
    { key: 'oferta',     label: t('selfDiscovery.pillars.valueProp'),   pct: porPilar.oferta,           completed: porPilar.oferta >= 100 },
    { key: 'semana',     label: t('selfDiscovery.pillars.schedule'),    pct: porPilar.semana,           completed: porPilar.semana >= 100 },
    { key: 'recursos',   label: t('selfDiscovery.pillars.expenses'),    pct: porPilar.recursos,         completed: porPilar.recursos >= 100 },
    { key: 'documentos', label: t('selfDiscovery.pillars.cvOptimizer'), pct: porPilar.documentos,       completed: porPilar.documentos >= 100 },
  ]

  const hasCheckinToday = Boolean(bienestar.checkins?.[todayKey])

  // Módulos clave para activación rápida (muestra pendientes en 0 primero)
  const modulosActivacion = [
    {
      id: 'cv',
      active: metricas.cvsOptimizados > 0,
      title: t('nextSteps.items.cv.title'),
      emptyStatus: t('nextSteps.items.cv.emptyStatus'),
      emptyDesc: t('nextSteps.items.cv.emptyDesc'),
      cta: t('nextSteps.items.cv.cta'),
      activeLabel: t('nextSteps.items.cv.activeCount', { count: metricas.cvsOptimizados }),
      to: metricas.cvsOptimizados > 0 ? '/mis-cvs' : '/cv-desde-cero',
      Icon: FileText,
    },
    {
      id: 'match',
      active: metricas.cvsVsVacante > 0,
      title: t('nextSteps.items.match.title'),
      emptyStatus: t('nextSteps.items.match.emptyStatus'),
      emptyDesc: t('nextSteps.items.match.emptyDesc'),
      cta: t('nextSteps.items.match.cta'),
      activeLabel: t('nextSteps.items.match.activeCount', { count: metricas.cvsVsVacante }),
      to: '/cv-vs-job',
      Icon: FileMagnifyingGlass,
    },
    {
      id: 'linkedin',
      active: metricas.linkedinCount > 0,
      title: t('nextSteps.items.linkedin.title'),
      emptyStatus: t('nextSteps.items.linkedin.emptyStatus'),
      emptyDesc: t('nextSteps.items.linkedin.emptyDesc'),
      cta: t('nextSteps.items.linkedin.cta'),
      activeLabel: t('nextSteps.items.linkedin.activeCount', { count: metricas.linkedinCount }),
      to: '/linkedin-pro',
      Icon: LinkedinLogo,
    },
    {
      id: 'interview',
      active: metricas.entrevistasCount > 0,
      title: t('nextSteps.items.interview.title'),
      emptyStatus: t('nextSteps.items.interview.emptyStatus'),
      emptyDesc: t('nextSteps.items.interview.emptyDesc'),
      cta: t('nextSteps.items.interview.cta'),
      activeLabel: t('nextSteps.items.interview.activeCount', { count: metricas.entrevistasCount }),
      to: '/entrevista',
      Icon: MicrophoneStage,
    },
    {
      id: 'jobs',
      active: pipelineStats.total > 0,
      title: t('nextSteps.items.jobs.title'),
      emptyStatus: t('nextSteps.items.jobs.emptyStatus'),
      emptyDesc: t('nextSteps.items.jobs.emptyDesc'),
      cta: t('nextSteps.items.jobs.cta'),
      activeLabel: t('nextSteps.items.jobs.activeCount', { count: pipelineStats.total }),
      to: pipelineStats.total > 0 ? '/pipeline' : '/jobs',
      Icon: MagnifyingGlass,
    },
    {
      id: 'wellbeing',
      active: hasCheckinToday,
      title: t('nextSteps.items.wellbeing.title'),
      emptyStatus: t('nextSteps.items.wellbeing.emptyStatus'),
      emptyDesc: t('nextSteps.items.wellbeing.emptyDesc'),
      cta: t('nextSteps.items.wellbeing.cta'),
      activeLabel: t('nextSteps.items.wellbeing.activeCount'),
      to: '/bienestar',
      Icon: Heart,
    },
  ]

  const pendientes = modulosActivacion.filter(m => !m.active)
  const activos = modulosActivacion.filter(m => m.active)

  const notificaciones = []
  if (proyectoPct !== null && proyectoPct < 100) {
    notificaciones.push({
      id: 'proyecto',
      title: t('notifications.incompleteTitle'),
      desc: t('notifications.incompleteDesc'),
      to: '/proyecto-laboral',
      type: 'warning',
    })
  }
  pendientes.slice(0, 2).forEach(m => {
    notificaciones.push({
      id: `pending_${m.id}`,
      title: m.title,
      desc: m.emptyDesc,
      to: m.to,
      type: 'info',
    })
  })
  if (isB2B) {
    notificaciones.push({
      id: 'notif_welcome',
      title: t('notifications.b2bTitle'),
      desc: t('notifications.b2bDesc', { company: tenant.name }),
      to: '/perfil',
      type: 'success',
    })
  }

  // Últimos 7 días de bienestar (más limpio en 390px móvil)
  const dateLocale = i18n.language === 'en' ? 'en-US' : 'es'
  const ultimos7Dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const label = i === 0
      ? t('wellbeing.today')
      : d.toLocaleDateString(dateLocale, { weekday: 'short' }).replace('.', '')
    return { key, label, data: bienestar.checkins?.[key] || null }
  }).reverse()

  const radarSemanal = bienestar.radar?.[currentWeek] || {}
  const radarValores = RADAR_EJES.map(e => ({ ...e, valor: radarSemanal[e.id] || 0 }))
  const radarCompleto = radarValores.some(v => v.valor > 0)

  const weeklyDone = weeklyPlan?.completedCount ?? 0
  const weeklyTotal = weeklyPlan?.totalCount ?? 0
  const weeklyPct = weeklyTotal > 0 ? Math.round((weeklyDone / weeklyTotal) * 100) : 0
  const nextPendingSlot = weeklyPlan?.slots?.find(s => !s.completed) || null

  const val = (v, suffix = '') => loadingMetricas ? '—' : `${v ?? 0}${suffix}`

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 bg-[#FAF9F6] min-h-screen text-[#0B1F36]">
      {isB2B && session?.access_token && <PeriodicFeedbackPrompt token={session.access_token} />}
      {isB2B && session?.access_token && <ExitPulsePrompt token={session.access_token} userId={user?.id} />}

      {/* ── 1. HEADER EJECUTIVO ── */}
      <header className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 flex items-center justify-between gap-4">
        <div className="flex gap-3.5 items-center min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#0B1F36] text-white font-bold text-lg flex items-center justify-center shrink-0">
            {iniciales}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#007A7D] uppercase tracking-wider truncate">
              {saludo}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0B1F36] tracking-tight truncate flex items-center gap-1.5">
              <span className="truncate">{nombre}</span>
              <span className="no-print inline-flex shrink-0"><HelpBadge id="dashboard.main" /></span>
            </h1>
            <p className="text-[11px] text-[#64748B] font-medium mt-0.5 flex items-center gap-1.5 truncate">
              <ShieldCheck size={14} className="text-emerald-600 shrink-0" weight="fill" />
              <span className="truncate">
                {t('header.ecosystemPrefix', {
                  plan: isB2B ? t('header.corporatePlan', { name: tenant.name }) : t('header.proPlan'),
                })}
              </span>
            </p>
          </div>
        </div>

        <div className="relative shrink-0" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label={t('header.notificationsTitle')}
            className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              showNotifications
                ? 'bg-[#EBF8F8] border-[#00B4B8]/40 text-[#007A7D]'
                : 'bg-white border-[#0B1F36]/12 text-[#64748B] hover:text-[#0B1F36]'
            }`}
          >
            <Bell size={19} weight={showNotifications ? 'fill' : 'duotone'} />
            {pendientes.length > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-amber-500 rounded-full" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#0B1F36]/12 rounded-2xl shadow-xl p-4 z-30">
              <div className="flex justify-between items-center pb-2.5 border-b border-[#0B1F36]/10 mb-2.5">
                <h4 className="text-[11px] font-bold text-[#0B1F36] uppercase tracking-wider">{t('header.notificationsTitle')}</h4>
                <span className="text-[10px] font-bold text-[#007A7D] bg-[#EBF8F8] px-2 py-0.5 rounded-full">{t('header.notificationsBadge')}</span>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {notificaciones.map((n) => (
                  <Link
                    key={n.id}
                    to={n.to}
                    onClick={() => setShowNotifications(false)}
                    className="block p-2.5 rounded-xl hover:bg-[#F4F8FB] transition-colors"
                  >
                    <div className="flex gap-2.5">
                      <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        n.type === 'warning' ? 'bg-amber-500' : n.type === 'success' ? 'bg-emerald-500' : 'bg-[#00B4B8]'
                      }`} />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1F36]">{n.title}</p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">{n.desc}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ── 2. AVANCE GENERAL DEL PROGRAMA ── */}
      <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#007A7D] tracking-wider flex items-center gap-1.5">
              <Target size={14} weight="duotone" /> {t('selfDiscovery.eyebrow')}
            </p>
            <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
              <h2 className="text-lg sm:text-xl font-bold text-[#0B1F36]">{t('selfDiscovery.title')}</h2>
              <span className="text-sm font-bold text-[#007A7D] tabular-nums">{val(proyectoPct, '%')}</span>
              {!loadingMetricas && (
                <span className="text-xs font-medium text-[#64748B] bg-[#F4F8FB] border border-[#0B1F36]/10 px-2.5 py-0.5 rounded-full">
                  {t('overview.activeTools', { done: activos.length, total: modulosActivacion.length })}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to="/mis-metricas"
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#F4F8FB] text-[#0B1F36] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <ChartBar size={15} weight="duotone" className="text-[#007A7D]" />
              {t('overview.viewMetrics')}
            </Link>
            <Link
              to="/proyecto-laboral"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1F36] hover:bg-[#133252] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              {proyectoPct === 0 ? t('selfDiscovery.ctaStart') : t('selfDiscovery.ctaEdit')}
              <ArrowRight size={13} weight="bold" />
            </Link>
          </div>
        </div>

        <div className="w-full bg-[#0B1F36]/10 rounded-full h-2 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700 bg-[#00B4B8]"
            style={{ width: `${proyectoPct ?? 0}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {pilares.map((p) => (
            <Link
              key={p.key}
              to="/proyecto-laboral"
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs transition-colors min-h-[40px] ${
                p.completed
                  ? 'bg-[#EBF8F8]/60 border-[#00B4B8]/25 text-[#0B1F36] font-semibold'
                  : 'bg-[#FAF9F6] border-[#0B1F36]/10 text-[#64748B] font-medium hover:border-[#00B4B8]/40'
              }`}
            >
              {p.completed ? (
                <CheckCircle size={15} weight="fill" className="text-[#007A7D] shrink-0" />
              ) : (
                <span className="text-[10px] font-bold text-[#64748B] tabular-nums shrink-0">{p.pct}%</span>
              )}
              <span className="truncate">{p.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── 3. TUS SIGUIENTES PASOS (ALERTAS DE ACTIVACIÓN) ── */}
      <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <p className="text-[11px] font-bold uppercase text-[#007A7D] tracking-wider">
            {t('nextSteps.eyebrow')}
          </p>
          <h2 className="text-lg font-bold text-[#0B1F36] mt-0.5">{t('nextSteps.title')}</h2>
          <p className="text-xs text-[#64748B] mt-0.5">{t('nextSteps.subtitle')}</p>
        </div>

        {loadingMetricas ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-28 rounded-xl bg-[#F4F8FB] animate-pulse" />
            ))}
          </div>
        ) : pendientes.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <CheckCircle size={22} weight="fill" className="text-emerald-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-[#0B1F36]">{t('nextSteps.allActiveTitle')}</p>
                <p className="text-xs text-[#4A5B6D]">{t('nextSteps.allActiveDesc')}</p>
              </div>
            </div>
            <Link
              to="/mis-metricas"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1F36] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {t('overview.viewMetrics')} <ArrowRight size={13} weight="bold" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendientes.map(({ id, title, emptyStatus, emptyDesc, cta, to, Icon }) => (
              <Link
                key={id}
                to={to}
                className="group rounded-xl border border-amber-200/80 bg-[#FAF9F6] hover:bg-white hover:border-[#00B4B8] p-4 flex flex-col justify-between gap-3 transition-all min-h-[124px]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-8 h-8 rounded-lg bg-white border border-[#0B1F36]/10 flex items-center justify-center text-[#0B1F36] shrink-0">
                      <Icon size={17} weight="duotone" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      {emptyStatus}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0B1F36]">{title}</p>
                  <p className="text-xs text-[#4A5B6D] leading-snug">{emptyDesc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#007A7D] group-hover:translate-x-0.5 transition-transform">
                  {cta} <ArrowRight size={12} weight="bold" />
                </span>
              </Link>
            ))}
          </div>
        )}

        {!loadingMetricas && activos.length > 0 && (
          <div className="pt-3 border-t border-[#0B1F36]/10 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-[#64748B] mr-1">{t('nextSteps.activeRowLabel')}:</span>
            {activos.map(({ id, title, activeLabel, to }) => (
              <Link
                key={id}
                to={to}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors min-h-[34px]"
              >
                <CheckCircle size={13} weight="fill" className="text-emerald-600 shrink-0" />
                <span>{title}</span>
                <span className="text-emerald-700/80">· {activeLabel}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* ── 4. TARJETA COMPACTA "MI SEMANA" (SIN 17 BLOQUES) ── */}
      <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/25 flex items-center justify-center shrink-0">
            <CalendarCheck size={20} weight="duotone" className="text-[#007A7D]" />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            {weeklyPlan && weeklyTotal > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#007A7D] bg-[#EBF8F8] px-2 py-0.5 rounded-full">
                    {weeklyPlan.weekKey}
                  </span>
                  <h3 className="text-sm font-bold text-[#0B1F36]">{t('weeklyCompact.title')}</h3>
                  <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                    {t('weeklyCompact.progress', { done: weeklyDone, total: weeklyTotal })} ({weeklyPct}%)
                  </span>
                </div>
                <div className="w-full max-w-md h-1.5 bg-[#0B1F36]/10 rounded-full overflow-hidden">
                  <div className="h-full bg-[#00B4B8] transition-all duration-300" style={{ width: `${weeklyPct}%` }} />
                </div>
                <p className="text-xs text-[#4A5B6D] truncate">
                  {nextPendingSlot
                    ? `${t('weeklyCompact.nextPrefix')} ${nextPendingSlot.title}`
                    : t('weeklyCompact.allDone')}
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#007A7D]">{t('weeklyCompact.eyebrow')}</p>
                <h3 className="text-sm font-bold text-[#0B1F36]">{t('weeklyCompact.emptyTitle')}</h3>
                <p className="text-xs text-[#64748B]">{t('weeklyCompact.emptyDesc')}</p>
              </>
            )}
          </div>
        </div>

        <Link
          to="/plan-semanal"
          className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FAF9F6] hover:bg-[#EBF8F8] text-[#0B1F36] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
        >
          {t('weeklyCompact.cta')} <ArrowRight size={13} weight="bold" />
        </Link>
      </section>

      {/* ── 5. FILA INFERIOR COMPACTA: PIPELINE + BIENESTAR ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pulso de Pipeline */}
        <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 text-[#0B1F36] flex items-center justify-center shrink-0">
                <Kanban size={18} weight="duotone" />
              </div>
              <h3 className="text-base font-bold text-[#0B1F36]">{t('pipeline.title')}</h3>
            </div>
            <Link to="/pipeline" className="text-xs font-bold text-[#007A7D] hover:underline inline-flex items-center gap-1 shrink-0">
              {t('pipeline.openFull')} <ArrowRight size={12} weight="bold" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: t('pipeline.active'),     value: val(pipelineStats.total),       color: 'text-[#0B1F36]' },
              { label: t('pipeline.interviews'), value: val(pipelineStats.entrevistas), color: 'text-emerald-700' },
              { label: t('pipeline.offers'),     value: val(pipelineStats.ofertas),     color: 'text-[#007A7D]' },
              {
                label: t('overview.avgMatchLabel'),
                value: loadingMetricas ? '—' : (metricas.matchPromedio !== null ? `${metricas.matchPromedio}%` : '—'),
                color: 'text-[#0B1F36]',
              },
            ].map((s) => (
              <div key={s.label} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10">
                <p className={`text-2xl font-bold tabular-nums leading-none ${s.color}`}>{s.value}</p>
                <p className="text-[11px] font-medium text-[#64748B] mt-1.5 leading-tight">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#0B1F36]/10">
            <Link to="/cv-vs-job" className="text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36]">
              {t('performance.measureMatchArrow')}
            </Link>
            <Link to="/mis-metricas" className="text-xs font-bold text-[#007A7D] hover:underline inline-flex items-center gap-1">
              {t('overview.viewMetrics')} <ArrowRight size={12} weight="bold" />
            </Link>
          </div>
        </section>

        {/* Pulso de Bienestar */}
        <section className="bg-white border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/25 text-[#007A7D] flex items-center justify-center shrink-0">
                <Heart size={18} weight="duotone" />
              </div>
              <h3 className="text-base font-bold text-[#0B1F36]">{t('wellbeing.title')}</h3>
            </div>
            <Link to="/bienestar" className="text-xs font-bold text-[#007A7D] hover:underline inline-flex items-center gap-1 shrink-0">
              {t('wellbeing.viewAll')} <ArrowRight size={12} weight="bold" />
            </Link>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider flex items-center gap-1">
                <CalendarBlank size={13} /> {t('wellbeing.dailyMoodTitle')}
              </span>
              <Link to="/bienestar" className="text-[11px] font-bold text-[#007A7D] hover:underline">
                {t('wellbeing.dailyCheckIn')}
              </Link>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {ultimos7Dias.map((d) => {
                const em = d.data ? EMOCIONES[d.data.emocion] : null
                const Icon = em ? em.Icon : null
                return (
                  <div
                    key={d.key}
                    className="flex flex-col items-center gap-1"
                    title={em ? t('wellbeing.moodTitle', { mood: t(em.labelKey) }) : t('wellbeing.noEntry')}
                  >
                    <div className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                      em ? `${em.bg} ${em.text}` : 'bg-white border-dashed border-[#0B1F36]/20'
                    }`}>
                      {Icon ? <Icon size={15} weight="fill" /> : <span className="text-slate-300 text-xs">·</span>}
                    </div>
                    <span className="text-[10px] text-[#64748B] font-medium capitalize truncate max-w-full">{d.label}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#0B1F36]/10">
            <span className="text-xs text-[#64748B] flex items-center gap-1.5">
              <TrendUp size={14} className="text-[#007A7D]" />
              {radarCompleto
                ? t('wellbeing.weeklyRadarTitle')
                : t('wellbeing.noRadarThisWeek')}
            </span>
            <Link to="/bienestar" className="text-xs font-bold text-[#007A7D] hover:underline shrink-0">
              {radarCompleto ? t('wellbeing.viewAll') : t('wellbeing.rateWeek')}
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
