import React, { useState } from 'react'
import AdminSidebar, { ADMIN_TAB_TITLES } from './AdminSidebar'
import AdminMfaModal from '../security/AdminMfaModal'
import { ArrowClockwise, Moon, ShieldCheck, Sun } from '@phosphor-icons/react'

const AdminLayout = ({
  children,
  currentTab,
  onTabChange,
  onLogout,
  adminUser,
  db,
  theme,
  toggleTheme,
  onRefresh,
  loading,
}) => {
  const isLight = theme === 'light'
  const [mfaOpen, setMfaOpen] = useState(false)

  return (
    <div className={`group/admin min-h-screen flex transition-colors duration-300 ${isLight ? 'admin-light bg-slate-50 text-slate-800' : 'admin-dark bg-[#0B0F1A] text-slate-300'}`}>
      <AdminSidebar
        currentTab={currentTab}
        onTabChange={onTabChange}
        onLogout={onLogout}
        theme={theme}
        role={adminUser?.role}
      />

      <main className="flex-1 ml-72 min-h-screen flex flex-col overflow-y-auto relative">
        {/* Top bar */}
        <header className={`px-6 lg:px-10 py-5 border-b flex justify-between items-center gap-4 z-10 sticky top-0 backdrop-blur-md ${isLight ? 'bg-white/85 border-slate-200' : 'bg-[#0B0F1A]/85 border-slate-800'}`}>
          <div className="flex items-center gap-4 min-w-0">
            <h2 className={`text-lg xl:text-xl font-black uppercase tracking-wider italic truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
              {ADMIN_TAB_TITLES[currentTab] || 'Centro de Control'}
            </h2>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {db && (
              <button
                type="button"
                onClick={() => setMfaOpen(true)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                  isLight
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                    : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20 hover:bg-indigo-500/20'
                }`}
              >
                <ShieldCheck size={17} weight="duotone" />
                <span>Mi Seguridad (2FA)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <ArrowClockwise size={18} className={loading ? 'animate-spin' : ''} />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Cambiar tema"
              className={`p-3 rounded-xl transition-all cursor-pointer ${isLight ? 'bg-slate-200 text-slate-600 hover:bg-slate-300' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
            >
              {isLight ? <Moon size={20} weight="fill" /> : <Sun size={20} weight="fill" />}
            </button>
          </div>
        </header>

        <div className="flex-1 p-10">
          <div className="max-w-7xl mx-auto animate-fade-in">
            {children}
          </div>
        </div>
      </main>

      {db && (
        <AdminMfaModal
          db={db}
          open={mfaOpen}
          onClose={() => setMfaOpen(false)}
          theme={theme}
        />
      )}
    </div>
  )
}

export default AdminLayout
