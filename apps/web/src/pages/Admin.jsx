import React, { useState, useEffect, useCallback } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Cpu } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'react-hot-toast'

// Layout & Components
import AdminLogin from '../components/admin/AdminLogin'
import AdminLayout from '../components/admin/layout/AdminLayout'
import SessionTimeoutModal from '../components/common/SessionTimeoutModal'
import {
  IDLE_TIMEOUT_MS,
  clearSessionActivity,
  isSessionIdleExpired,
  useIdleSessionTimeout,
} from '../hooks/useIdleSessionTimeout'

// Tabs (B2B Enterprise Control Center)
import OverviewTab from '../components/admin/tabs/OverviewTab'
import UsersTab from '../components/admin/tabs/UsersTab'
import CodesTab from '../components/admin/tabs/CodesTab'
import SystemTab from '../components/admin/tabs/SystemTab'
import MarketingTab from '../components/admin/tabs/MarketingTab'
import TeamTab from '../features/staff/TeamTab'
import { ownInternalProfile } from '../features/staff/api'
import { canAccessTab, getDefaultTabForRole } from '../features/staff/permissions'
import B2BTab from '../components/admin/tabs/B2BTab'
import B2BSupportTab from '../components/admin/tabs/B2BSupportTab'
import AuditTab from '../components/admin/tabs/AuditTab'
import AiCostTab from '../components/admin/tabs/AiCostTab'
import FranchisesTab from '../components/admin/tabs/FranchisesTab'
import SalaryGuidesTab from '../components/admin/tabs/SalaryGuidesTab'
import MailingsTab from '../components/admin/tabs/MailingsTab'
import MonitoringTab from '../components/admin/tabs/MonitoringTab'
import RevenueTab from '../components/admin/tabs/RevenueTab'
import PlacementsTab from '../components/admin/tabs/PlacementsTab'

// Client Supabase propio del admin
const db = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { storageKey: 'admin-auth', persistSession: true } }
)

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ─── DASHBOARD WRAPPER ───────────────────────────────────────────────────────

function Dashboard({ adminUser, onLogout }) {
  const role = adminUser?.role
  const [tab, setTab] = useState(() => getDefaultTabForRole(role))
  const [summary, setSummary] = useState({
    totalUsers: 0,
    b2bParticipants: 0,
    activeCompanies: 0,
    openTickets: 0,
  })
  const [loading, setLoading] = useState(true)
  const [tabRefreshing, setTabRefreshing] = useState(false)
  const [refreshSeed, setRefreshSeed] = useState(0)
  const [initialLoaded, setInitialLoaded] = useState(false)

  // Theme support
  const [theme, setTheme] = useState(() => localStorage.getItem('adminTheme') || 'dark')

  useEffect(() => {
    localStorage.setItem('adminTheme', theme)
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [theme])

  const toggleTheme = () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))

  const { isWarning, secondsLeft, continueSession, logoutNow } = useIdleSessionTimeout({
    enabled: Boolean(adminUser?.id),
    scope: 'admin',
    userId: adminUser?.id ?? null,
    timeoutMs: IDLE_TIMEOUT_MS.admin,
    onTimeout: (reason) => onLogout(reason),
  })

  const handleTabChange = useCallback((nextTab) => {
    if (canAccessTab(role, nextTab)) {
      setTab(nextTab)
      return
    }
    setTab(getDefaultTabForRole(role))
  }, [role])

  useEffect(() => {
    if (!canAccessTab(role, tab)) {
      setTab(getDefaultTabForRole(role))
    }
  }, [role, tab])

  const fetchOverviewSummary = useCallback(async () => {
    setLoading(true)
    let ok = true
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/admin/overview-summary`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      if (!res.ok) {
        ok = false
      } else {
        const json = await res.json().catch(() => null)
        if (json) {
          setSummary({
            totalUsers: 0,
            b2bParticipants: 0,
            activeCompanies: 0,
            openTickets: 0,
            ...json,
          })
        }
      }
    } catch (err) {
      ok = false
      console.error('[Dashboard] Overview Summary Fetch Error:', err)
    }
    setLoading(false)
    setInitialLoaded(true)
    return ok
  }, [])

  useEffect(() => {
    fetchOverviewSummary()
  }, [fetchOverviewSummary])

  const handleManualRefresh = async () => {
    if (tab === 'overview') {
      const ok = await fetchOverviewSummary()
      if (ok) toast.success('Panel actualizado')
      else toast.error('No se pudo actualizar el panel')
      return
    }
    setRefreshSeed(s => s + 1)
  }

  const activeTab = canAccessTab(role, tab) ? tab : getDefaultTabForRole(role)

  const overviewStats = {
    totalUsers: summary.totalUsers,
    conOnboarding: summary.b2bParticipants,
    admins: summary.activeCompanies,
    totalUsage: summary.openTickets,
    planes: {},
    paises: {},
  }

  const renderActiveTab = () => {
    if (loading && !initialLoaded && activeTab === 'overview') {
      return (
        <div className="h-full flex flex-col items-center justify-center py-32 opacity-50 transition-opacity">
          <Cpu size={48} className="text-indigo-500 animate-pulse mb-6" weight="duotone" />
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 animate-pulse">
            Sincronizando Módulos ELVIA...
          </p>
        </div>
      )
    }

    const commonProps = {
      db,
      API_URL,
      theme,
      role,
      adminUser,
      refreshSignal: refreshSeed,
    }

    switch (activeTab) {
      case 'overview':
        return (
          <OverviewTab
            {...commonProps}
            summary={summary}
            stats={overviewStats}
            onNavigateTab={handleTabChange}
          />
        )
      case 'users':
        return <UsersTab {...commonProps} onRefreshingChange={setTabRefreshing} fmtDate={fmtDate} />
      case 'b2b':
        return <B2BTab {...commonProps} onRefreshingChange={setTabRefreshing} />
      case 'recolocados':
        return <PlacementsTab {...commonProps} onRefreshingChange={setTabRefreshing} fmtDate={fmtDate} />
      case 'soporte-b2b':
        return <B2BSupportTab {...commonProps} onRefreshingChange={setTabRefreshing} />
      case 'franquicias':
        return <FranchisesTab {...commonProps} />
      case 'guia-salarial':
        return <SalaryGuidesTab {...commonProps} />
      case 'marketing':
        return <MarketingTab {...commonProps} />
      case 'codigos':
        return <CodesTab {...commonProps} fmtDate={fmtDate} />
      case 'revenue':
        return <RevenueTab {...commonProps} onRefreshingChange={setTabRefreshing} />
      case 'ai-cost':
        return <AiCostTab {...commonProps} />
      case 'team':
        return <TeamTab {...commonProps} onRefreshingChange={setTabRefreshing} />
      case 'audit':
        return <AuditTab {...commonProps} />
      case 'mailings':
        return <MailingsTab {...commonProps} />
      case 'monitoreo':
        return <MonitoringTab {...commonProps} onRefreshingChange={setTabRefreshing} />
      case 'sistema':
        return <SystemTab {...commonProps} />
      default:
        return (
          <OverviewTab
            {...commonProps}
            summary={summary}
            stats={overviewStats}
            onNavigateTab={handleTabChange}
          />
        )
    }
  }

  return (
    <>
      <AdminLayout
        adminUser={adminUser}
        db={db}
        currentTab={activeTab}
        onRefresh={handleManualRefresh}
        loading={loading || tabRefreshing}
        theme={theme}
        toggleTheme={toggleTheme}
        onTabChange={handleTabChange}
        onLogout={onLogout}
      >
        <div className="flex-1 overflow-x-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="h-full"
            >
              {renderActiveTab()}
            </motion.div>
          </AnimatePresence>
        </div>
      </AdminLayout>
      <SessionTimeoutModal
        open={isWarning}
        secondsLeft={secondsLeft}
        onContinue={continueSession}
        onLogout={logoutNow}
        dark={theme === 'dark'}
      />
    </>
  )
}

// ─── MAIN ENTRY POINT ────────────────────────────────────────────────────────

export default function Admin() {
  const [adminUser, setAdminUser] = useState(null)
  const [checking, setChecking]   = useState(true)

  useEffect(() => {
    const check = async () => {
      const { data: { session } } = await db.auth.getSession()
      if (session?.user) {
        if (isSessionIdleExpired('admin', session.user.id, IDLE_TIMEOUT_MS.admin)) {
          clearSessionActivity('admin')
          await db.auth.signOut()
          toast('Tu sesión se cerró automáticamente por inactividad.', { duration: 6000 })
          setChecking(false)
          return
        }
        const data = await ownInternalProfile(db, session.user.id)
        if (data) {
          setAdminUser({ ...session.user, ...data })
        } else {
          clearSessionActivity('admin')
          await db.auth.signOut()
        }
      }
      setChecking(false)
    }
    check()
  }, [])

  const handleLogout = async (reason = 'manual') => {
    clearSessionActivity('admin')
    await db.auth.signOut()
    setAdminUser(null)
    if (typeof reason === 'string' && reason !== 'manual') {
      toast('Tu sesión se cerró automáticamente por inactividad.', { duration: 6000 })
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0B0F1A] flex flex-col items-center justify-center gap-6">
        <div className="w-16 h-16 border-t-2 border-indigo-500 border-solid rounded-full animate-spin" />
        <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em] animate-pulse">Autenticando Acceso Maestro...</p>
      </div>
    )
  }

  if (!adminUser) return <AdminLogin db={db} apiUrl={API_URL} onLogin={setAdminUser} />

  return <Dashboard adminUser={adminUser} onLogout={handleLogout} />
}
