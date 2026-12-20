// Sidebar de navegación — Opción 1 (Acordeón por Fases de Carrera)
// Desktop fijo, móvil como drawer. Soporta modo normal, onboarding locked y featureLocked.
import { useState, useEffect, useMemo } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import '../../i18n'
import { useAuth } from '../../context/AuthContext'
import { useProfile } from '../../context/ProfileContext'
import {
  Folders, BookmarkSimple,
  X, Crown, CaretDown,
  Lock, SpinnerGap, Question, Trophy, CalendarCheck, ChatCircleDots, TrendUp,
} from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconBiblioteca,
  IconBienestar,
  IconCvHarvard,
  IconDashboard,
  IconEmprendimiento,
  IconEntrevista,
  IconFinanzas,
  IconLinkedinPro,
  IconMentores,
  IconMetricas,
  IconPipeline,
  IconVacantes,
} from '../icons/ElviaIcons'

const STORAGE_KEY = 'elvia_sidebar_groups_v2'

export const SIDEBAR_GROUPS = [
  {
    id: 'preparacion',
    label: 'Preparación y Búsqueda',
    labelKey: 'sidebar.groups.preparacion.label',
    items: [
      { to: '/linkedin-pro', label: 'LinkedIn® Pro', labelKey: 'sidebar.groups.preparacion.items.linkedinPro', Icon: IconLinkedinPro },
      { to: '/cv-vs-job', label: 'CV vs Vacante', labelKey: 'sidebar.groups.preparacion.items.cvVsJob', Icon: IconCvHarvard },
      { to: '/entrevista', label: 'Prepara tu Entrevista', labelKey: 'sidebar.groups.preparacion.items.interviewPrep', Icon: IconEntrevista },
      { to: '/jobs', label: 'Buscar Vacantes', labelKey: 'sidebar.groups.preparacion.items.searchJobs', Icon: IconVacantes },
    ],
  },
  {
    id: 'seguimiento',
    label: 'Seguimiento',
    labelKey: 'sidebar.groups.seguimiento.label',
    items: [
      { to: '/mis-cvs', label: 'Mis documentos', labelKey: 'sidebar.groups.seguimiento.items.myDocuments', Icon: Folders, requiresUser: true },
      { to: '/mis-vacantes', label: 'Mis Vacantes', labelKey: 'sidebar.groups.seguimiento.items.myJobs', Icon: BookmarkSimple, requiresUser: true },
      { to: '/pipeline', label: 'Pipeline', labelKey: 'sidebar.groups.seguimiento.items.pipeline', Icon: IconPipeline, requiresUser: true },
      { to: '/mis-metricas', label: 'Mis Métricas', labelKey: 'sidebar.groups.seguimiento.items.myMetrics', Icon: IconMetricas, requiresUser: true },
      { to: '/plan-semanal', label: 'Brechas y Horario', labelKey: 'sidebar.groups.seguimiento.items.gapsAndSchedule', Icon: CalendarCheck, requiresUser: true },
    ],
  },
  {
    id: 'acompanamiento',
    label: 'Acompañamiento',
    labelKey: 'sidebar.groups.acompanamiento.label',
    items: [
      { to: '/expertos', label: 'Mentor Experto', labelKey: 'sidebar.groups.acompanamiento.items.expertMentor', Icon: IconMentores, requiresUser: true },
      { action: 'open-elvia-bot', label: 'Pregúntale a ELVIA', labelKey: 'sidebar.groups.acompanamiento.items.askElvia', Icon: ChatCircleDots, requiresUser: true, alwaysUnlocked: true },
    ],
  },
  {
    id: 'aprendizaje',
    label: 'Aprendizaje',
    labelKey: 'sidebar.groups.aprendizaje.label',
    items: [
      { to: '/biblioteca', label: 'Biblioteca', labelKey: 'sidebar.groups.aprendizaje.items.library', Icon: IconBiblioteca },
      { to: '/ayuda', label: 'Manual de uso', labelKey: 'sidebar.groups.aprendizaje.items.userGuide', Icon: Question, alwaysUnlocked: true },
    ],
  },
]

function loadSavedGroups() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { preparacion: true, seguimiento: false, acompanamiento: false, aprendizaje: false }
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') return parsed
  } catch {
    // storage bloqueado o corrupto
  }
  return { preparacion: true, seguimiento: false, acompanamiento: false, aprendizaje: false }
}

function saveGroups(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // no bloqueante
  }
}

function findGroupForPath(pathname) {
  for (const group of SIDEBAR_GROUPS) {
    if (group.items.some((item) => item.to && (pathname === item.to || pathname.startsWith(`${item.to}/`)))) {
      return group.id
    }
  }
  return null
}

// Item normal activo
function NavItem({ to, label, Icon, onClick, badge }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all duration-150
         ${isActive
          ? 'bg-primary text-on-primary shadow-card'
          : 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={18} weight={isActive ? 'duotone' : 'regular'} className="shrink-0" />
          <span className="flex-1 truncate">{label}</span>
          {badge && (
            <span className={`text-[9px] font-bold uppercase tracking-widest rounded-full px-1.5 py-0.5 border shrink-0 ${isActive
              ? 'bg-white/20 text-white border-white/30'
              : 'bg-teal-50 text-teal-700 border-teal-200'
              }`}>
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

function notifyLocked(message) {
  toast(message, { id: 'sidebar-locked-notice', icon: '🔒', duration: 3500 })
}

// Item bloqueado (durante onboarding)
function LockedNavItem({ label, Icon, notice }) {
  const { t } = useTranslation('navigation')
  return (
    <button
      type="button"
      aria-disabled="true"
      onClick={() => notifyLocked(notice || t('sidebar.lockedClickNotice', 'Se habilitarán al terminar la sección de Autoconocimiento.'))}
      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium text-on-surface-variant/45 hover:bg-surface-container-low/50 cursor-not-allowed select-none relative text-left transition-colors"
    >
      <Icon size={18} weight="regular" className="opacity-45 shrink-0" />
      <span className="flex-1 truncate opacity-45">{label}</span>
      <Lock size={12} weight="bold" className="text-slate-400/70 shrink-0" />
    </button>
  )
}

// Item bloqueado por progreso insuficiente (post-onboarding, progreso < 100%)
function FeatureLockedNavItem({ label, Icon, notice }) {
  const { t } = useTranslation('navigation')
  return (
    <div className="relative group">
      <button
        type="button"
        aria-disabled="true"
        onClick={() => notifyLocked(notice || t('sidebar.lockedClickNotice', 'Se habilitarán al terminar la sección de Autoconocimiento.'))}
        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium text-on-surface-variant/45 hover:bg-surface-container-low/50 cursor-not-allowed select-none text-left transition-colors"
      >
        <Icon size={18} weight="regular" className="opacity-45 shrink-0" />
        <span className="flex-1 truncate opacity-45">{label}</span>
        <Lock size={12} weight="bold" className="text-slate-400/70 shrink-0" />
      </button>
      {/* Tooltip — desktop solamente */}
      <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 z-50 hidden md:group-hover:block pointer-events-none">
        <div className="bg-slate-800 text-white text-[11px] leading-snug font-medium rounded-lg px-3 py-2 w-52 shadow-lg">
          {t('sidebar.featureLockedTooltip')}
          <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-800" />
        </div>
      </div>
    </div>
  )
}

// CTA superior compacto para Autoconocimiento con barra de progreso, estado verde integrado y pop-up explicativo
function GerenciaItem({ onClick, locked, featureLocked, progreso, jpLoaded }) {
  const { t } = useTranslation('navigation')
  const pct = Math.min(100, Math.max(0, Math.round(progreso || 0)))
  const showGreen = Boolean(featureLocked)
  return (
    <div className="relative group">
      <NavLink
        to="/proyecto-laboral"
        onClick={onClick}
        className={({ isActive }) =>
          `block px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-150 border
           ${showGreen
             ? (isActive
                 ? 'bg-emerald-900 text-white border-emerald-600 shadow-md ring-2 ring-emerald-400/40'
                 : 'bg-emerald-900 text-white border-emerald-700 hover:bg-emerald-800 shadow-sm')
             : (isActive
                 ? 'bg-[#0B1F36] text-white border-[#0B1F36] shadow-md'
                 : 'bg-slate-800/6 text-slate-800 border-slate-200 hover:bg-slate-800/10 hover:text-slate-900')
           }`
        }
      >
        {({ isActive }) => {
          const darkBg = showGreen || isActive
          return (
            <>
              <div className="flex items-center gap-2.5">
                <IconAutoconocimiento
                  size={19}
                  accent={showGreen ? '#86efac' : (isActive ? '#5eead4' : '#00B4B8')}
                  className="shrink-0"
                />
                <span className="flex-1 leading-tight text-[13px]">{t('sidebar.selfDiscovery.title')}</span>
                {locked ? (
                  <span className="text-[9px] font-bold uppercase tracking-widest rounded-full px-1.5 py-0.5 border bg-amber-50 text-amber-600 border-amber-200 animate-pulse shrink-0">
                    {t('sidebar.selfDiscovery.startBadge')}
                  </span>
                ) : jpLoaded ? (
                  <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 border shrink-0 ${
                    showGreen
                      ? 'bg-emerald-700/60 text-emerald-100 border-emerald-400/40'
                      : isActive
                        ? 'bg-teal-400/20 text-teal-200 border-teal-400/40'
                        : pct >= 100
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-teal-50 text-teal-700 border-teal-200'
                  }`}>
                    {pct}%
                  </span>
                ) : null}
              </div>
              {pct < 100 && (
                <p className={`text-[10.5px] font-medium mt-1 pl-[26px] leading-snug ${
                  showGreen ? 'text-emerald-100' : (isActive ? 'text-teal-200/90' : 'text-slate-500')
                }`}>
                  {showGreen
                    ? t('sidebar.selfDiscovery.unlockSubtitle', 'Complétalo al 100% para habilitar toda la suite.')
                    : t('sidebar.selfDiscovery.stepSubtitle')}
                </p>
              )}
              {!locked && jpLoaded && (
                <div className={`mt-2 h-1 w-full rounded-full overflow-hidden ${darkBg ? 'bg-white/15' : 'bg-slate-200'}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      showGreen ? 'bg-emerald-300' : (isActive ? 'bg-teal-300' : pct >= 100 ? 'bg-emerald-500' : 'bg-teal-600')
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </>
          )
        }}
      </NavLink>

      {/* Pop-up explicativo al pasar el cursor en desktop */}
      <div
        role="tooltip"
        className="absolute left-full ml-2.5 top-1/2 -translate-y-1/2 z-50 hidden md:group-hover:block pointer-events-none"
      >
        <div className="bg-[#0B1F36] text-white rounded-xl px-3.5 py-3 w-64 shadow-xl border border-white/10">
          <p className="text-[11px] font-extrabold text-[#5eead4] uppercase tracking-wider mb-1">
            {t('sidebar.selfDiscovery.tooltipTitle')}
          </p>
          <p className="text-[11.5px] leading-relaxed text-slate-200 font-normal">
            {t('sidebar.selfDiscovery.tooltipDesc')}
          </p>
          <div className="absolute right-full top-1/2 -translate-y-1/2 border-[6px] border-transparent border-r-[#0B1F36]" />
        </div>
      </div>
    </div>
  )
}

// Box celebratorio destacado debajo de Autoconocimiento para "¡Ya conseguí empleo!"
function NewJobHighlightItem({ onClick, locked }) {
  const { t } = useTranslation('navigation')
  if (locked) {
    return (
      <button
        type="button"
        aria-disabled="true"
        onClick={() => notifyLocked(t('sidebar.lockedClickNotice', 'Se habilitarán al terminar la sección de Autoconocimiento.'))}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold cursor-not-allowed opacity-50 bg-slate-100 border border-slate-200 select-none text-left transition-colors"
      >
        <Trophy size={18} weight="duotone" className="text-slate-400 shrink-0" />
        <span className="flex-1 truncate text-slate-500">{t('sidebar.shortcuts.newJob')}</span>
        <Lock size={12} weight="bold" className="text-slate-400 shrink-0" />
      </button>
    )
  }
  return (
    <NavLink
      to="/mi-nuevo-empleo"
      onClick={onClick}
      className={({ isActive }) =>
        `block px-3 py-2.5 rounded-xl transition-all duration-150 group border ${
          isActive
            ? 'bg-gradient-to-r from-[#007A7D] to-[#0B1F36] text-white border-[#007A7D] shadow-md'
            : 'bg-gradient-to-r from-emerald-50 via-[#EBF8F8] to-teal-50 text-[#0B1F36] border-[#00B4B8]/40 hover:border-[#007A7D] hover:shadow-sm'
        }`
      }
    >
      {({ isActive }) => (
        <div className="flex items-center gap-2.5">
          <span
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              isActive ? 'bg-white/15 text-amber-300' : 'bg-[#FFFFFF] border border-[#00B4B8]/30 text-[#007A7D]'
            }`}
          >
            <Trophy size={16} weight="duotone" />
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[13px] font-bold truncate">{t('sidebar.shortcuts.newJob')}</span>
              <span
                className={`text-[9px] font-bold uppercase tracking-wider rounded-full px-1.5 py-0.5 shrink-0 ${
                  isActive
                    ? 'bg-amber-300/20 text-amber-200 border border-amber-300/30'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {t('sidebar.shortcuts.newJobBadge')}
              </span>
            </div>
            <p className={`text-[10.5px] leading-tight truncate mt-0.5 ${isActive ? 'text-white/80' : 'text-[#007A7D]'}`}>
              {t('sidebar.shortcuts.newJobSubtitle', 'Celebra tu logro y obtén tu Diploma')}
            </p>
          </div>
        </div>
      )}
    </NavLink>
  )
}

// Acceso directo compacto para Bienestar
function BienestarItem({ onClick, locked }) {
  const { t } = useTranslation('navigation')
  if (locked) {
    return (
      <button
        type="button"
        aria-disabled="true"
        onClick={() => notifyLocked(t('sidebar.lockedClickNotice', 'Se habilitarán al terminar la sección de Autoconocimiento.'))}
        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-semibold cursor-not-allowed opacity-45 bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 select-none text-left transition-colors"
      >
        <IconBienestar size={18} accent="#fda4af" className="text-rose-300 shrink-0" />
        <span className="flex-1 text-rose-400">{t('sidebar.shortcuts.wellbeing')}</span>
        <Lock size={12} weight="bold" className="text-slate-400 shrink-0" />
      </button>
    )
  }
  return (
    <NavLink
      to="/bienestar"
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-semibold transition-all duration-150 group
         ${isActive
          ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md'
          : 'bg-gradient-to-r from-rose-50 to-pink-50 text-rose-600 border border-rose-200/80 hover:from-rose-100 hover:to-pink-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <IconBienestar size={18} accent={isActive ? '#ffffff' : '#f43f5e'} className={`shrink-0 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-rose-500'}`} />
          <span className="flex-1">{t('sidebar.shortcuts.wellbeing')}</span>
        </>
      )}
    </NavLink>
  )
}

function AccordionGroup({ group, items, isOpen, hasActiveRoute, onToggle, locked, featureLocked, onClose }) {
  const { t } = useTranslation('navigation')
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={`sidebar-group-${group.id}`}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.07em] text-outline hover:text-on-surface hover:bg-surface-container-low/70 transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0 flex-1 text-left">
          <span className="truncate">{t(group.labelKey)}</span>
          {!isOpen && hasActiveRoute && (
            <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
          )}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-semibold text-outline/70">{items.length}</span>
          <CaretDown
            size={12}
            weight="bold"
            className={`transition-transform duration-150 ${isOpen ? 'rotate-0' : '-rotate-90'}`}
          />
        </span>
      </button>

      {isOpen && (
        <div id={`sidebar-group-${group.id}`} className="mt-1 space-y-0.5">
          {items.map((item) => {
            const label = t(item.labelKey)
            const key = item.to || item.action
            if (!item.alwaysUnlocked && locked) {
              return <LockedNavItem key={key} label={label} Icon={item.Icon} />
            }
            if (!item.alwaysUnlocked && featureLocked) {
              return <FeatureLockedNavItem key={key} label={label} Icon={item.Icon} />
            }
            if (item.action === 'open-elvia-bot') {
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('elvia:open-mentor', { detail: { mode: 'general' } }))
                    onClose?.()
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-all duration-150 text-left cursor-pointer"
                >
                  <item.Icon size={18} weight="regular" className="shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                </button>
              )
            }
            return <NavItem key={key} to={item.to} label={label} Icon={item.Icon} onClick={onClose} />
          })}
        </div>
      )}
    </div>
  )
}

export default function Sidebar({ open, onClose }) {
  const { t } = useTranslation('navigation')
  const { user } = useAuth()
  const { isAdmin, onboardingPendiente, featuresDesbloqueadas, finanzasDesbloqueadas, jpLoaded, progresoLaboral } = useProfile()
  const location = useLocation()

  const locked = !!onboardingPendiente
  // featureLocked: post-onboarding pero progreso < 100% (usar jpLoaded para evitar flash)
  const featureLocked = jpLoaded && !locked && !featuresDesbloqueadas

  const activeGroupId = useMemo(() => findGroupForPath(location.pathname), [location.pathname])

  const [openGroups, setOpenGroups] = useState(() => {
    const saved = loadSavedGroups()
    const current = findGroupForPath(location.pathname)
    return current ? { ...saved, [current]: true } : saved
  })

  // Auto-expandir el grupo correspondiente si el usuario navega a una ruta dentro de él
  useEffect(() => {
    if (!activeGroupId) return
    setOpenGroups((prev) => {
      if (prev[activeGroupId]) return prev
      const next = { ...prev, [activeGroupId]: true }
      saveGroups(next)
      return next
    })
  }, [activeGroupId])

  const toggleGroup = (groupId) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] }
      saveGroups(next)
      return next
    })
  }

  return (
    <>
      {/* Overlay móvil */}
      {open && (
        <div
          className="fixed inset-0 bg-on-surface/30 z-30 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <aside className={`
        fixed top-0 left-0 h-full w-64 z-40 flex flex-col
        bg-surface-container-lowest border-r border-outline-variant/20
        shadow-float transition-transform duration-250
        md:translate-x-0 md:shadow-none
        ${open ? 'translate-x-0' : '-translate-x-full'}
      `}>

        {/* Logo */}
        <div className="flex justify-center items-center relative w-full px-5 py-3.5 h-20 border-b border-outline-variant/20 shrink-0">
          <Link to={locked ? '/proyecto-laboral' : '/dashboard'} onClick={onClose} className="flex items-center">
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-[3.8rem] w-auto object-contain" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('sidebar.closeMenu')}
            className="absolute right-4 top-1/2 -translate-y-1/2 md:hidden text-on-surface-variant hover:bg-surface-container p-1 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Banner onboarding */}
        {locked && (
          <div className="px-3 pt-3 pb-0">
            <div className="bg-gradient-to-r from-violet-50 to-teal-50 border border-violet-200 rounded-xl px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <SpinnerGap size={12} weight="bold" className="text-violet-500 animate-spin" />
                <span className="text-[10px] font-black text-violet-700 uppercase tracking-widest">{t('sidebar.onboardingBanner.title')}</span>
              </div>
              <p className="text-[10px] text-violet-600/80 leading-snug">
                {t('sidebar.onboardingBanner.desc')}
              </p>
            </div>
          </div>
        )}

        {/* Nav scrollable */}
        <nav aria-label={t('sidebar.mainNavAria')} className="flex-1 overflow-y-auto px-3 py-3.5 space-y-3.5">

          {/* CTA principal: Autoconocimiento (en verde cuando falta completar) + Box celebratorio "¡Ya conseguí empleo!" */}
          {user && (
            <div className="space-y-2">
              <GerenciaItem
                onClick={onClose}
                locked={locked}
                featureLocked={featureLocked}
                progreso={progresoLaboral}
                jpLoaded={jpLoaded}
              />
              <NewJobHighlightItem onClick={onClose} locked={locked || featureLocked} />
            </div>
          )}

          {/* Accesos directos permanentes: Dashboard + Bienestar + Finanzas */}
          <div className="space-y-1">
            {locked
              ? <LockedNavItem label={t('sidebar.shortcuts.dashboard')} Icon={IconDashboard} />
              : featureLocked
                ? <FeatureLockedNavItem label={t('sidebar.shortcuts.dashboard')} Icon={IconDashboard} />
                : <NavItem to="/dashboard" label={t('sidebar.shortcuts.dashboard')} Icon={IconDashboard} onClick={onClose} />
            }
            <BienestarItem onClick={onClose} locked={locked || featureLocked} />
            {user && (
              locked
                ? <LockedNavItem label={t('sidebar.shortcuts.finances')} Icon={IconFinanzas} />
                : !finanzasDesbloqueadas
                  ? (
                    <div className="relative group">
                      <button
                        type="button"
                        aria-disabled="true"
                        onClick={() => notifyLocked(
                          featureLocked
                            ? t('sidebar.lockedClickNotice', 'Se habilitarán al terminar la sección de Autoconocimiento.')
                            : t('sidebar.shortcuts.financesTooltip')
                        )}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13.5px] font-medium text-on-surface-variant/45 hover:bg-surface-container-low/50 cursor-not-allowed select-none text-left transition-colors"
                      >
                        <IconFinanzas size={18} className="opacity-45 shrink-0" />
                        <span className="flex-1 truncate opacity-45">{t('sidebar.shortcuts.finances')}</span>
                        <Lock size={12} weight="bold" className="text-slate-400/70 shrink-0" />
                      </button>
                      <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 z-50 hidden md:group-hover:block pointer-events-none">
                        <div className="bg-slate-800 text-white text-[11px] leading-snug font-medium rounded-lg px-3 py-2 w-56 shadow-lg">
                          {t('sidebar.shortcuts.financesTooltip')}
                          <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-800" />
                        </div>
                      </div>
                    </div>
                  )
                  : <NavItem to="/finanzas" label={t('sidebar.shortcuts.finances')} Icon={IconFinanzas} onClick={onClose} />
            )}
            {user && (
              locked
                ? <LockedNavItem label={t('sidebar.shortcuts.salaryGuide')} Icon={TrendUp} />
                : <NavItem to="/guia-salarial" label={t('sidebar.shortcuts.salaryGuide')} Icon={TrendUp} onClick={onClose} badge={t('sidebar.shortcuts.newBadge')} />
            )}
          </div>

          <div className="border-t border-outline-variant/15 pt-2.5 space-y-2">
            {SIDEBAR_GROUPS.slice(0, 3).map((group) => {
              const visibleItems = group.items.filter((item) => !item.requiresUser || Boolean(user))
              if (visibleItems.length === 0) return null
              return (
                <AccordionGroup
                  key={group.id}
                  group={group}
                  items={visibleItems}
                  isOpen={Boolean(openGroups[group.id])}
                  hasActiveRoute={activeGroupId === group.id}
                  onToggle={() => toggleGroup(group.id)}
                  locked={locked}
                  featureLocked={featureLocked}
                  onClose={onClose}
                />
              )
            })}
          </div>

          {/* Emprendimiento solo (desbloqueado únicamente al 100%) */}
          {user && (
            <div className="border-t border-outline-variant/15 pt-2">
              {locked
                ? <LockedNavItem label={t('sidebar.shortcuts.entrepreneurship')} Icon={IconEmprendimiento} />
                : featureLocked
                  ? <FeatureLockedNavItem label={t('sidebar.shortcuts.entrepreneurship')} Icon={IconEmprendimiento} />
                  : <NavItem to="/emprendimiento" label={t('sidebar.shortcuts.entrepreneurship')} Icon={IconEmprendimiento} onClick={onClose} badge={t('sidebar.shortcuts.newBadge')} />
              }
            </div>
          )}

          {/* Aprendizaje */}
          <div className="border-t border-outline-variant/15 pt-2">
            {SIDEBAR_GROUPS.slice(3).map((group) => {
              const visibleItems = group.items.filter((item) => !item.requiresUser || Boolean(user))
              if (visibleItems.length === 0) return null
              return (
                <AccordionGroup
                  key={group.id}
                  group={group}
                  items={visibleItems}
                  isOpen={Boolean(openGroups[group.id])}
                  hasActiveRoute={activeGroupId === group.id}
                  onToggle={() => toggleGroup(group.id)}
                  locked={locked}
                  featureLocked={featureLocked}
                  onClose={onClose}
                />
              )
            })}
          </div>
        </nav>

        {/* Footer del sidebar */}
        {user && isAdmin && !locked && (
          <div className="px-3 py-3 border-t border-outline-variant/20 space-y-1 shrink-0">
            <NavItem to="/admin" label={t('sidebar.adminPanel')} Icon={Crown} onClick={onClose} />
          </div>
        )}

        {/* CTA para no logueados */}
        {!user && (
          <div className="px-4 py-4 border-t border-outline-variant/20 shrink-0">
            <Link
              to="/auth"
              onClick={onClose}
              className="btn-primary block text-center text-sm w-full"
            >
              {t('sidebar.signIn')}
            </Link>
          </div>
        )}
      </aside>
    </>
  )
}
