import React, { useState } from 'react'
import AdminSidebar, { ADMIN_TAB_TITLES } from './AdminSidebar'
import AdminMfaModal from '../security/AdminMfaModal'
import { ArrowClockwise, List, Moon, ShieldCheck, Sun } from '@phosphor-icons/react'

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  return (
    <div className={`group/admin min-h-screen flex transition-colors duration-300 ${isLight ? 'admin-light bg-slate-50 text-slate-800' : 'admin-dark bg-[#0B0F1A] text-slate-300'}`}>
      <AdminSidebar
        currentTab={currentTab}
        onTabChange={onTabChange}
        onLogout={onLogout}
        theme={theme}
        role={adminUser?.role}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <main className="flex-1 min-w-0 lg:ml-72 min-h-screen flex flex-col overflow-x-hidden relative">
        {/* Top bar */}
        <header className={`px-4 sm:px-6 lg:px-8 py-4 border-b flex justify-between items-center gap-3 z-10 sticky top-0 backdrop-blur-md ${isLight ? 'bg-white/85 border-slate-200' : 'bg-[#0B0F1A]/85 border-slate-800'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir menú"
              className={`lg:hidden p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <List size={20} weight="bold" />
            </button>
            <h2 className={`text-sm sm:text-base lg:text-lg font-black uppercase tracking-wide italic truncate ${isLight ? 'text-slate-800' : 'text-white'}`}>
              {ADMIN_TAB_TITLES[currentTab] || 'Centro de Control'}
            </h2>
          </div>
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {db && (
              <button
                type="button"
                onClick={() => setMfaOpen(true)}
                aria-label="Mi Seguridad (2FA)"
                className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                  isLight
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                    : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20 hover:bg-indigo-500/20'
                }`}
              >
                <ShieldCheck size={17} weight="duotone" />
                <span className="hidden sm:inline">Mi Seguridad (2FA)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Actualizar"
              className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <ArrowClockwise size={18} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Cambiar tema"
              className={`p-2.5 sm:p-3 rounded-xl transition-all cursor-pointer ${isLight ? 'bg-slate-200 text-slate-600 hover:bg-slate-300' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
            >
              {isLight ? <Moon size={20} weight="fill" /> : <Sun size={20} weight="fill" />}
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          <div className="max-w-7xl mx-auto min-w-0 animate-fade-in">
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
