import React, { useMemo } from 'react'
import {
  Buildings,
  ChartLineUp,
  CheckCircle,
  Crown,
  Kanban,
  Lifebuoy,
  ShieldCheck,
  TrendUp,
  UsersThree,
} from '@phosphor-icons/react'
import {
  AreaChart,
  Area,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import KpiCard from '../shared/KpiCard'
import SectionHeading from '../shared/SectionHeading'
import { getVisibleNavGroups, STAFF_ROLE_LABELS } from '../../../features/staff/permissions'

const OverviewTab = ({
  summary = {},
  stats = {},
  theme = 'dark',
  role = 'super_admin',
  users = [],
}) => {
  const isLight = theme === 'light'
  const roleLabel = STAFF_ROLE_LABELS[role] || 'Operaciones'
  const visibleGroups = useMemo(() => getVisibleNavGroups(role), [role])

  const totalUsers = summary?.totalUsers ?? stats?.totalUsers ?? 0
  const b2bParticipants = summary?.b2bParticipants ?? stats?.conOnboarding ?? 0
  const activeCompanies = summary?.activeCompanies ?? stats?.admins ?? 0
  const openTickets = summary?.openTickets ?? stats?.totalUsage ?? 0

  const planData = useMemo(
    () =>
      Object.entries(stats?.planes || {}).map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        usuarios: value,
        color:
          name === 'trimestral'
            ? '#f59e0b'
            : name === 'mensual'
              ? '#4f46e5'
              : name === 'semanal'
                ? '#10b981'
                : '#64748b',
      })),
    [stats?.planes]
  )

  const growthData = useMemo(() => {
    if (!users.length) return []
    const months = {}
    users.forEach((u) => {
      if (!u.created_at) return
      const date = new Date(u.created_at)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      months[key] = (months[key] || 0) + 1
    })
    const sortedKeys = Object.keys(months).sort()
    let cumulative = 0
    const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
    return sortedKeys.slice(-6).map((key) => {
      cumulative += months[key]
      const [, month] = key.split('-')
      return {
        name: monthNames[parseInt(month, 10) - 1],
        nuevos: months[key],
        total: cumulative,
      }
    })
  }, [users])

  const cardBg = isLight ? 'bg-white' : 'bg-[#111827]'
  const cardBorder = isLight ? 'border-slate-200' : 'border-slate-800'
  const textTitle = isLight ? 'text-slate-800' : 'text-white'
  const textSub = isLight ? 'text-slate-500' : 'text-slate-400'
  const itemBg = isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
  const gridLine = isLight ? '#e2e8f0' : '#1e293b'
  const tooltipBg = isLight ? '#ffffff' : '#0B0F1A'
  const tooltipBorder = isLight ? '#e2e8f0' : '#334155'
  const tooltipText = isLight ? '#1e293b' : '#ffffff'

  return (
    <div className="space-y-10 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Pulso Ejecutivo ELVIA"
        subtitle={`Vista operativa · Perfil activo: ${roleLabel}`}
        icon={Kanban}
      />

      {/* KPIs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard
          label="Usuarios Registrados"
          value={totalUsers}
          sub="Total en plataforma"
          icon={UsersThree}
          color="blue"
        />
        <KpiCard
          label="Participantes B2B"
          value={b2bParticipants}
          sub="Cuentas corporativas activas"
          icon={CheckCircle}
          color="green"
        />
        <KpiCard
          label="Empresas Activas"
          value={activeCompanies}
          sub={role === 'kam' ? 'Tu cartera asignada' : 'Tenants operativos'}
          icon={Buildings}
          color="purple"
        />
        <KpiCard
          label="Consultas B2B Abiertas"
          value={openTickets}
          sub="Pendientes de resolución"
          icon={Lifebuoy}
          color="amber"
        />
      </div>

      {users.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className={`lg:col-span-2 ${cardBg} rounded-3xl p-8 border ${cardBorder} shadow-xl space-y-6`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className={`font-black ${textTitle} text-lg uppercase tracking-tight`}>
                  Módulos Habilitados para {roleLabel}
                </h3>
                <p className={`text-xs ${textSub} mt-1`}>
                  Accesos operativos disponibles según la matriz RBAC de ELVIA.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <ShieldCheck size={22} weight="duotone" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleGroups.map((group) => (
                <div key={group.id} className={`rounded-2xl border p-5 space-y-3 ${itemBg}`}>
                  <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                    {group.title}
                  </p>
                  <ul className="space-y-1.5">
                    {group.items.map((item) => (
                      <li key={item.id} className={`text-xs font-semibold flex items-center gap-2 ${textTitle}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                        <span>{item.title || item.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className={`${cardBg} rounded-3xl p-8 border ${cardBorder} shadow-xl flex flex-col justify-between space-y-6`}>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <TrendUp size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className={`font-black ${textTitle} text-base uppercase tracking-tight`}>
                    Estado Operativo
                  </h3>
                  <p className={`text-xs ${textSub}`}>Sincronización server-side</p>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${textSub}`}>
                Los indicadores ejecutivos se calculan directamente en el backend con aislamiento por rol y sin exposición de tablas completas en memoria del navegador.
              </p>
            </div>

            <div className={`rounded-2xl border p-4 space-y-2 text-xs ${itemBg}`}>
              <div className="flex items-center justify-between">
                <span className={textSub}>Modo de lectura</span>
                <span className="font-black text-emerald-400">Server-Side RBAC</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={textSub}>Caché HTTP</span>
                <span className="font-mono font-bold text-indigo-400">no-store</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={textSub}>Directorio de usuarios</span>
                <span className={`font-semibold ${textTitle}`}>Bajo demanda</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className={`lg:col-span-2 ${cardBg} rounded-3xl p-8 border ${cardBorder} shadow-xl relative overflow-hidden group`}>
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className={`font-black ${textTitle} text-lg uppercase tracking-tight`}>
                  Crecimiento de Usuarios
                </h3>
                <p className={`text-[10px] ${textSub} mt-1 font-bold uppercase tracking-widest`}>
                  Adquisición últimos 6 meses
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                <ChartLineUp size={24} weight="duotone" />
              </div>
            </div>

            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growthData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridLine} vertical={false} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isLight ? '#64748b' : '#94a3b8', fontSize: 10, fontWeight: 900 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isLight ? '#64748b' : '#94a3b8', fontSize: 10, fontWeight: 900 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      border: `1px solid ${tooltipBorder}`,
                      borderRadius: '16px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      color: tooltipText,
                    }}
                    itemStyle={{ color: '#4f46e5' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorTotal)"
                    name="Usuarios Totales"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`${cardBg} rounded-3xl p-8 border ${cardBorder} shadow-xl flex flex-col`}>
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <Crown size={24} weight="duotone" />
              </div>
              <div>
                <h3 className={`font-black ${textTitle} text-lg uppercase tracking-tight`}>Suscripciones</h3>
                <p className={`text-[10px] ${textSub} font-bold uppercase tracking-widest`}>Distribución actual</p>
              </div>
            </div>

            {planData.length > 0 ? (
              <>
                <div className="h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={planData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={75}
                        paddingAngle={5}
                        dataKey="usuarios"
                      >
                        {planData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: tooltipBg,
                          border: `1px solid ${tooltipBorder}`,
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          color: tooltipText,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-3 mt-4">
                  {planData.map((item) => (
                    <div key={item.name} className="flex items-center justify-between text-sm">
                      <span className={textSub}>{item.name}</span>
                      <span className={`font-black ${textTitle}`}>{item.usuarios}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className={`text-xs ${textSub} my-auto text-center`}>
                Directorio cargado ({users.length} perfiles). Consulta el detalle de planes en el Directorio de Usuarios.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default OverviewTab
