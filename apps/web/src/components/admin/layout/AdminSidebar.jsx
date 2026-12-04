import React from 'react'
import { Binoculars, Brain, CaretRight, ChartLineUp, ClockCounterClockwise, Coins, Gear, Kanban, Lifebuoy, ListStar, ShieldCheck, SignOut, Storefront, Tag, TrendUp, UsersThree } from '@phosphor-icons/react'

export const ADMIN_TAB_TITLES = {
  overview: 'Escritorio General',
  users: 'Usuarios (B2C)',
  team: 'Equipo ELVIA',
  b2b: 'Empresas y Licencias (B2B)',
  'soporte-b2b': 'Soporte Corporativo (B2B)',
  franquicias: 'Franquicias',
  suscripciones: 'Suscripciones (B2C)',
  codigos: 'Códigos Promocionales',
  waitlist: 'Lista de Espera',
  marketing: 'Marketing Hub',
  knowledge: 'Base de Conocimiento',
  cohort: 'Cohort Telefónica',
  'ai-cost': 'Costo y Consumo IA',
  audit: 'Registro de Auditoría (Audit Log)',
  sistema: 'Configuración del Sistema',
}

const TABS_B2C = [
  { id: 'overview',      label: 'Escritorio',     icon: Kanban },
  { id: 'users',         label: 'Usuarios',       icon: UsersThree },
  { id: 'team',          label: 'Equipo ELVIA',   icon: ShieldCheck },
  { id: 'b2b',           label: 'Empresas (B2B)', icon: Storefront },
  { id: 'soporte-b2b',   label: 'Soporte B2B',    icon: Lifebuoy },
  { id: 'franquicias',   label: 'Franquicias',    icon: Storefront },
  { id: 'suscripciones', label: 'Suscripciones',  icon: Coins },
  { id: 'codigos',       label: 'Códigos',        icon: Tag },
  { id: 'waitlist',      label: 'Lista de Espera', icon: ListStar },
  { id: 'marketing',     label: 'Marketing Hub',  icon: TrendUp },
  { id: 'knowledge',     label: 'Conocimiento',   icon: Brain },
  { id: 'cohort',        label: 'Cohort Telefónica', icon: Binoculars },
  { id: 'ai-cost',       label: 'Costo IA',       icon: ChartLineUp },
  { id: 'audit',         label: 'Audit Log',      icon: ClockCounterClockwise },
  { id: 'sistema',       label: 'Configuración',  icon: Gear },
]

const SidebarItem = ({ id, label, icon: Icon, active, onClick, isLight }) => (
  <button
    onClick={() => onClick(id)}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 group ${
      active 
        ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/40 translate-x-1' 
        : isLight
            ? 'text-slate-500 hover:bg-slate-200 hover:text-indigo-600'
            : 'text-slate-500 hover:bg-slate-800/50 hover:text-white'
    }`}
  >
    <div className={`p-2 rounded-xl scale-90 ${active ? 'bg-white/10' : (isLight ? 'bg-slate-100 border border-slate-200' : 'bg-slate-900 border border-slate-800')}`}>
      <Icon size={18} weight={active ? 'fill' : 'duotone'} className={active ? 'text-white' : 'text-slate-500 group-hover:text-indigo-500 transition-colors'} />
    </div>
    <span className="flex-1 text-left">{label}</span>
    {active && <CaretRight size={12} weight="bold" className="text-white/40" />}
  </button>
)

const AdminSidebar = ({ currentTab, onTabChange, onLogout, theme }) => {
  const isLight = theme === 'light';

  return (
    <aside className={`w-72 h-screen flex flex-col fixed left-0 top-0 z-50 transition-colors duration-300 ${isLight ? 'bg-white border-r border-slate-200' : 'bg-[#0B0F1A] border-r border-slate-800'}`}>
      {/* Branding */}
      <div className="p-8 pb-10 flex flex-col items-center">
        <div className="mb-4 group flex items-center justify-center p-2 rounded-xl bg-indigo-500/10">
          <ShieldCheck size={32} weight="duotone" className="text-indigo-500" />
        </div>
        <h1 className={`text-xl font-black tracking-tighter italic uppercase ${isLight ? 'text-slate-800' : 'text-white'}`}>
            ELVIA <span className="text-indigo-500">ADMIN</span>
        </h1>
        <p className="text-indigo-500/60 text-[9px] font-black tracking-[0.4em] mt-1 uppercase">Centro de Operaciones</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-5 space-y-2 overflow-y-auto custom-scrollbar">
        {TABS_B2C.map((tab) => (
          <SidebarItem
            key={tab.id}
            {...tab}
            active={currentTab === tab.id}
            onClick={onTabChange}
            isLight={isLight}
          />
        ))}
      </nav>

      {/* Footer / Logout */}
      <div className={`p-6 border-t ${isLight ? 'border-slate-200' : 'border-slate-800/50'}`}>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-5 py-4 rounded-2xl bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/10 transition-all group"
        >
          <SignOut size={20} weight="duotone" className="group-hover:rotate-12 transition-transform" />
          <span className="text-[10px] font-black uppercase tracking-widest italic font-bold">Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  )
}

export default AdminSidebar
