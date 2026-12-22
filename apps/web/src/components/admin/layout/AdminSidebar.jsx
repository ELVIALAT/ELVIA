import React from 'react'
import {
  Buildings,
  CaretRight,
  ChartLineUp,
  ClockCounterClockwise,
  CurrencyDollar,
  EnvelopeSimple,
  Gear,
  Kanban,
  Lifebuoy,
  Pulse,
  ShieldCheck,
  SignOut,
  Storefront,
  Tag,
  TrendUp,
  Trophy,
  UsersThree,
  X,
} from '@phosphor-icons/react'
import {
  ADMIN_NAV_GROUPS,
  STAFF_ROLE_LABELS,
  getVisibleNavGroups,
} from '../../../features/staff/permissions'

const ICON_MAP = {
  Kanban,
  Buildings,
  Storefront,
  Trophy,
  UsersThree,
  Lifebuoy,
  TrendUp,
  Tag,
  CurrencyDollar,
  ChartLineUp,
  ShieldCheck,
  ClockCounterClockwise,
  EnvelopeSimple,
  Pulse,
  Gear,
}

export const ADMIN_TAB_TITLES = ADMIN_NAV_GROUPS.reduce((acc, group) => {
  for (const item of group.items) {
    acc[item.id] = item.title
  }
  return acc
}, {})

const SidebarItem = ({ id, label, iconName, active, onClick, isLight }) => {
  const Icon = ICON_MAP[iconName] || Kanban
  return (
    <button
      type="button"
      onClick={() => onClick(id)}
      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 group cursor-pointer ${
        active
          ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/40 translate-x-1'
          : isLight
            ? 'text-slate-500 hover:bg-slate-200 hover:text-indigo-600'
            : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
      }`}
    >
      <div
        className={`p-2 rounded-xl scale-90 ${
          active
            ? 'bg-white/10'
            : isLight
              ? 'bg-slate-100 border border-slate-200'
              : 'bg-slate-900 border border-slate-800'
        }`}
      >
        <Icon
          size={17}
          weight={active ? 'fill' : 'duotone'}
          className={active ? 'text-white' : 'text-slate-500 group-hover:text-indigo-500 transition-colors'}
        />
      </div>
      <span className="flex-1 text-left">{label}</span>
      {active && <CaretRight size={12} weight="bold" className="text-white/40" />}
    </button>
  )
}

const AdminSidebar = ({
  currentTab,
  onTabChange,
  onLogout,
  theme,
  role = 'super_admin',
  mobileOpen = false,
  onCloseMobile,
}) => {
  const isLight = theme === 'light'
  const visibleGroups = getVisibleNavGroups(role)
  const roleLabel = STAFF_ROLE_LABELS[role] || 'Equipo Interno'

  const handleSelectTab = (tabId) => {
    onTabChange(tabId)
    onCloseMobile?.()
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => onCloseMobile?.()}
          aria-hidden="true"
        />
      )}
      <aside
        className={`w-72 h-screen flex flex-col fixed left-0 top-0 z-50 transition-all duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${
          isLight ? 'bg-white border-r border-slate-200' : 'bg-[#0B0F1A] border-r border-slate-800'
        }`}
      >
        {/* Branding */}
        <div className="p-7 pb-6 flex flex-col items-center relative">
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú"
              className={`lg:hidden absolute top-4 right-4 p-2 rounded-xl transition-colors cursor-pointer ${
                isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              <X size={18} weight="bold" />
            </button>
          )}
          <div className="mb-3 group flex items-center justify-center p-2 rounded-xl bg-indigo-500/10">
            <ShieldCheck size={30} weight="duotone" className="text-indigo-500" />
          </div>
          <h1 className={`text-xl font-black tracking-tighter italic uppercase ${isLight ? 'text-slate-800' : 'text-white'}`}>
            ELVIA <span className="text-indigo-500">ADMIN</span>
          </h1>
          <p className="text-indigo-500/60 text-[9px] font-black tracking-[0.35em] mt-1 uppercase">
            Centro de Control
          </p>
          <span
            className={`mt-3 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
              isLight
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
            }`}
          >
            {roleLabel}
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-5 space-y-5 overflow-y-auto custom-scrollbar pb-4">
          {visibleGroups.map((group) => (
            <div key={group.id} className="space-y-1.5">
              <p
                className={`px-3 text-[9px] font-black uppercase tracking-[0.25em] ${
                  isLight ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <SidebarItem
                    key={item.id}
                    id={item.id}
                    label={item.label}
                    iconName={item.iconName}
                    active={currentTab === item.id}
                    onClick={handleSelectTab}
                    isLight={isLight}
                  />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer / Logout */}
        <div className={`p-5 border-t ${isLight ? 'border-slate-200' : 'border-slate-800/50'}`}>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/10 transition-all group cursor-pointer"
          >
            <SignOut size={20} weight="duotone" className="group-hover:rotate-12 transition-transform" />
            <span className="text-[10px] font-black uppercase tracking-widest italic font-bold">Cerrar Sesión</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default AdminSidebar
