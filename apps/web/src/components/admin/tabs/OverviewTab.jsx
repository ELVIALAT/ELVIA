import React, { useMemo } from 'react'
import {
  ArrowRight,
  BellRinging,
  Buildings,
  CheckCircle,
  CurrencyDollar,
  FileText,
  Kanban,
  Key,
  Lifebuoy,
  LinkedinLogo,
  Pulse,
  ShieldCheck,
  Smiley,
  Timer,
  TrendUp,
  Warning,
} from '@phosphor-icons/react'
import SectionHeading from '../shared/SectionHeading'
import {
  getVisibleNavGroups,
  hasStaffPermission,
  STAFF_ROLE_LABELS,
} from '../../../features/staff/permissions'

const KPI_COLOR_THEMES = {
  purple: {
    icon: 'text-violet-400',
    box: 'bg-violet-500/10 border-violet-500/20',
    dot: 'bg-violet-400',
  },
  blue: {
    icon: 'text-indigo-400',
    box: 'bg-indigo-500/10 border-indigo-500/20',
    dot: 'bg-indigo-400',
  },
  green: {
    icon: 'text-emerald-400',
    box: 'bg-emerald-500/10 border-emerald-500/20',
    dot: 'bg-emerald-400',
  },
  amber: {
    icon: 'text-amber-400',
    box: 'bg-amber-500/10 border-amber-500/20',
    dot: 'bg-amber-400',
  },
  cyan: {
    icon: 'text-cyan-400',
    box: 'bg-cyan-500/10 border-cyan-500/20',
    dot: 'bg-cyan-400',
  },
}

const ExecutiveKpi = ({ label, value, sub, icon: Icon, color = 'blue', isLight = false, onClick }) => {
  const palette = KPI_COLOR_THEMES[color] || KPI_COLOR_THEMES.blue
  const baseCls = `rounded-3xl p-4 sm:p-5 border shadow-xl transition-all duration-300 group hover:-translate-y-0.5 text-left w-full min-w-0 ${
    isLight
      ? 'bg-white border-slate-200 hover:border-slate-300'
      : 'bg-[#111827] border-slate-800 hover:border-slate-700'
  } ${onClick ? 'cursor-pointer' : ''}`

  const inner = (
    <>
      <div className="flex items-start justify-between mb-3.5 gap-2">
        <p className={`text-[10px] font-black uppercase tracking-[0.06em] leading-snug min-w-0 flex-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          {label}
        </p>
        {Icon && (
          <div className={`p-2 rounded-2xl border shrink-0 ${palette.box} group-hover:scale-105 transition-transform`}>
            <Icon size={17} weight="duotone" className={palette.icon} />
          </div>
        )}
      </div>
      <p className={`text-xl xl:text-2xl font-black tracking-tighter italic leading-tight break-words ${isLight ? 'text-slate-900' : 'text-white'}`}>
        {value}
      </p>
      {sub && (
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <div className={`h-1.5 w-1.5 rounded-full shrink-0 mt-1 ${palette.dot}`} />
            <p className={`text-[10px] font-bold uppercase tracking-wide leading-snug break-words ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {sub}
            </p>
          </div>
          {onClick && <ArrowRight size={13} weight="bold" className="text-indigo-400 shrink-0 opacity-75 group-hover:opacity-100" />}
        </div>
      )}
    </>
  )

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={baseCls}>
        {inner}
      </button>
    )
  }
  return <div className={baseCls}>{inner}</div>
}

function formatAvgMinutes(mins) {
  const total = Math.max(0, Number(mins) || 0)
  if (total === 0) return '0 min'
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

const OverviewTab = ({
  summary = {},
  stats = {},
  theme = 'dark',
  role = 'super_admin',
  onNavigateTab,
}) => {
  const isLight = theme === 'light'
  const roleLabel = STAFF_ROLE_LABELS[role] || 'Operaciones'
  const visibleGroups = useMemo(() => getVisibleNavGroups(role), [role])

  const totalUsers = summary?.totalUsers ?? stats?.totalUsers ?? 0
  const b2bParticipants = summary?.b2bParticipants ?? stats?.conOnboarding ?? 0
  const activeCompanies = summary?.activeCompanies ?? stats?.admins ?? 0

  const licenses = summary?.licenses || {}
  const contractedSeats = Number(licenses.contractedSeats ?? 0)
  const activatedSeats = Number(licenses.activatedSeats ?? 0)
  const pendingInvites = Number(licenses.pendingInvites ?? 0)
  const utilizationPct = Number(licenses.utilizationPct ?? 0)
  const expiringContracts30d = Number(licenses.expiringContracts30d ?? 0)

  const activity30d = summary?.activity30d || {}
  const cvsGenerated = Number(activity30d.cvsGenerated ?? 0)
  const linkedinAnalyses = Number(activity30d.linkedinAnalyses ?? 0)
  const platformEvents = Number(activity30d.platformEvents ?? 0)

  const support = summary?.support || {}
  const openCount = Number(support.openCount ?? summary?.openTickets ?? 0)
  const workingCount = Number(support.workingCount ?? 0)
  const staleOver24hCount = Number(support.staleOver24hCount ?? 0)
  const avgFirstResponseHours = support.avgFirstResponseHours

  const satisfaction = summary?.satisfaction || {}
  const avgCsat = satisfaction.avgCsat
  const totalResponses = Number(satisfaction.totalResponses ?? 0)
  const placementRatePct = satisfaction.placementRatePct

  const usageScore = summary?.usageScore || {}
  const avgUsageScore = usageScore.avgScore
  const healthyCount = Number(usageScore.healthyCount ?? 0)
  const attentionCount = Number(usageScore.attentionCount ?? 0)
  const riskCount = Number(usageScore.riskCount ?? 0)
  const evaluatedCount = Number(usageScore.evaluatedCount ?? 0)

  const engagement = summary?.engagement || {}
  const avgActiveMinutes = Number(engagement.avgActiveMinutes ?? 0)
  const trackedUsers = Number(engagement.trackedUsers ?? 0)
  const placedParticipantsCount = Number(engagement.placedParticipantsCount ?? 0)

  const stackHealth = summary?.stackHealth || null
  const stackAvailability = stackHealth?.availabilityPct ?? 100
  const stackActive = stackHealth?.activeServices ?? 0
  const stackTotal = stackHealth?.totalServices ?? 0
  const stackDegraded = Array.isArray(stackHealth?.degradedServices) ? stackHealth.degradedServices : []
  const stackServices = Array.isArray(stackHealth?.services) ? stackHealth.services : []

  const showAiCostCard =
    hasStaffPermission(role, 'ai_cost:view') && typeof summary?.aiCost30dUsd === 'number'
  const alerts = Array.isArray(summary?.alerts) ? summary.alerts : []

  const cardBg = isLight ? 'bg-white' : 'bg-[#111827]'
  const cardBorder = isLight ? 'border-slate-200' : 'border-slate-800'
  const textTitle = isLight ? 'text-slate-900' : 'text-white'
  const textSub = isLight ? 'text-slate-500' : 'text-slate-400'
  const itemBg = isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl">
      <SectionHeading
        title="Pulso Ejecutivo ELVIA"
        subtitle={`Vista operativa · Perfil activo: ${roleLabel}`}
        icon={Kanban}
      />

      {/* Row 1: Primary Executive KPIs */}
      <div
        className={`grid grid-cols-1 md:grid-cols-2 ${
          showAiCostCard ? 'xl:grid-cols-5' : 'lg:grid-cols-4'
        } gap-4`}
      >
        <ExecutiveKpi
          label="Empresas Activas"
          value={activeCompanies}
          sub={
            expiringContracts30d > 0
              ? `${expiringContracts30d} por vencer ≤30d`
              : role === 'kam'
                ? 'Tu cartera asignada'
                : `${b2bParticipants} participantes B2B`
          }
          icon={Buildings}
          color="purple"
          isLight={isLight}
          onClick={onNavigateTab ? () => onNavigateTab('b2b') : undefined}
        />
        <ExecutiveKpi
          label="Licencias Activadas"
          value={`${activatedSeats} / ${contractedSeats}`}
          sub={`${utilizationPct}% uso · ${pendingInvites} pendientes`}
          icon={Key}
          color="blue"
          isLight={isLight}
          onClick={onNavigateTab ? () => onNavigateTab('b2b') : undefined}
        />
        <ExecutiveKpi
          label="Satisfacción CSAT"
          value={avgCsat !== null && avgCsat !== undefined ? `${avgCsat}/5` : 'Sin encuestas'}
          sub={
            placementRatePct !== null && placementRatePct !== undefined
              ? `${placementRatePct}% recolocados · ${totalResponses} resp.`
              : `${totalResponses} respuestas`
          }
          icon={Smiley}
          color="green"
          isLight={isLight}
          onClick={onNavigateTab ? () => onNavigateTab('recolocados') : undefined}
        />
        <ExecutiveKpi
          label="Soporte Activo"
          value={openCount}
          sub={
            avgFirstResponseHours !== null && avgFirstResponseHours !== undefined
              ? `${avgFirstResponseHours}h SLA · ${workingCount} en curso`
              : `${workingCount} en curso · ${staleOver24hCount} >24h`
          }
          icon={Lifebuoy}
          color="amber"
          isLight={isLight}
          onClick={onNavigateTab ? () => onNavigateTab('soporte-b2b') : undefined}
        />
        {showAiCostCard && (
          <ExecutiveKpi
            label="Costo IA (30d)"
            value={`$${summary.aiCost30dUsd.toFixed(2)} USD`}
            sub="Consumo últimos 30 días"
            icon={CurrencyDollar}
            color="cyan"
            isLight={isLight}
            onClick={onNavigateTab ? () => onNavigateTab('ai-cost') : undefined}
          />
        )}
      </div>

      {/* Row 1.5: Score General de Cuentas, Tiempo Promedio y Sistemas Activos del Stack */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <ExecutiveKpi
          label="Score de Uso General"
          value={avgUsageScore !== null && avgUsageScore !== undefined ? `${avgUsageScore}/100` : 'Sin contratos'}
          sub={
            evaluatedCount > 0
              ? `${healthyCount} saludables · ${attentionCount} atención · ${riskCount} riesgo`
              : 'Pendiente de contratos activos'
          }
          icon={TrendUp}
          color={avgUsageScore >= 75 ? 'green' : avgUsageScore >= 45 ? 'amber' : 'blue'}
          isLight={isLight}
          onClick={onNavigateTab ? () => onNavigateTab('b2b') : undefined}
        />
        <ExecutiveKpi
          label="Tiempo Promedio"
          value={trackedUsers > 0 ? formatAvgMinutes(avgActiveMinutes) : 'Sin registros'}
          sub={
            trackedUsers > 0
              ? `${trackedUsers} participantes medidos · ${placedParticipantsCount} recolocados`
              : `${placedParticipantsCount} recolocados en programa`
          }
          icon={Timer}
          color="purple"
          isLight={isLight}
          onClick={onNavigateTab ? () => onNavigateTab('users') : undefined}
        />
        <div
          className={`md:col-span-2 ${cardBg} rounded-3xl p-6 border ${cardBorder} shadow-xl flex flex-col justify-between gap-4`}
          aria-label="Sistemas Activos y Salud del Stack"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={`text-[10px] font-black uppercase tracking-[0.25em] ${textSub}`}>
                Sistemas Activos & Salud del Stack
              </p>
              <div className="flex items-baseline gap-3 mt-1.5">
                <p className={`text-2xl sm:text-3xl font-black tracking-tighter italic ${textTitle}`}>
                  {stackHealth ? `${stackAvailability}%` : 'Monitoreo activo'}
                </p>
                {stackHealth && (
                  <span className={`text-xs font-bold ${stackDegraded.length > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {stackActive}/{stackTotal} operativos
                    {stackDegraded.length > 0 ? ` · ${stackDegraded.length} alerta(s)` : ' · Sin fallas'}
                  </span>
                )}
              </div>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('sistema')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-indigo-400 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
              >
                Ver stack
                <ArrowRight size={13} weight="bold" />
              </button>
            )}
          </div>

          {stackServices.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {stackServices.map((srv) => {
                const isOk = srv.status === 'active'
                return (
                  <span
                    key={srv.key}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold ${
                      isOk
                        ? isLight
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                        : isLight
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                    }`}
                    title={srv.detail || ''}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isOk ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                    {srv.name}
                  </span>
                )
              })}
            </div>
          ) : (
            <p className={`text-xs ${textSub}`}>
              Conecta y audita DB, Auth, LLM y Resend desde la pestaña Plataforma.
            </p>
          )}
        </div>
      </div>

      {/* Row 2: Actionable Alerts (Left 2 cols) + 30d Tool Activity & RBAC Modules (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Alertas de Acción Inmediata */}
        <section
          aria-label="Alertas de Acción Inmediata"
          className={`lg:col-span-2 ${cardBg} rounded-3xl p-8 border ${cardBorder} shadow-xl space-y-6`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className={`font-black ${textTitle} text-lg uppercase tracking-tight`}>
                Alertas de Acción Inmediata
              </h3>
              <p className={`text-xs ${textSub} mt-1`}>
                Señales prioritarias de renovación, activación y SLA de soporte en tu alcance.
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
              <BellRinging size={22} weight="duotone" />
            </div>
          </div>

          {alerts.length === 0 ? (
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-6 flex items-center gap-4">
              <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
                <CheckCircle size={22} weight="duotone" />
              </div>
              <div>
                <p className="text-sm font-black text-emerald-400">
                  Operación al día: sin alertas críticas activas
                </p>
                <p className={`text-xs mt-0.5 ${textSub}`}>
                  Todos los contratos, activaciones y tickets B2B se encuentran dentro de los umbrales esperados.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => {
                const isCritical = alert.severity === 'critical'
                return (
                  <div
                    key={alert.id}
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${itemBg}`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-xl border shrink-0 mt-0.5 ${
                          isCritical
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        }`}
                      >
                        <Warning size={18} weight="duotone" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest border ${
                              isCritical
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                          >
                            {isCritical ? 'Crítica' : 'Atención'}
                          </span>
                          <p className={`text-sm font-bold ${textTitle}`}>{alert.title}</p>
                        </div>
                        {alert.detail && <p className={`text-xs ${textSub}`}>{alert.detail}</p>}
                      </div>
                    </div>
                    {alert.targetTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab?.(alert.targetTab)}
                        className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-black uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Gestionar
                        <ArrowRight size={14} weight="bold" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Right Col: Actividad de Herramientas (30d) + Módulos del Rol */}
        <div className="space-y-6">
          <section
            aria-label="Actividad de Herramientas (Últimos 30 días)"
            className={`${cardBg} rounded-3xl p-7 border ${cardBorder} shadow-xl space-y-5`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className={`font-black ${textTitle} text-base uppercase tracking-tight`}>
                  Actividad de Herramientas
                </h3>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${textSub}`}>
                  Últimos 30 días
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Pulse size={20} weight="duotone" />
              </div>
            </div>

            <div className="space-y-3">
              <div className={`rounded-2xl border p-4 flex items-center justify-between ${itemBg}`}>
                <div className="flex items-center gap-3">
                  <FileText size={18} weight="duotone" className="text-indigo-400 shrink-0" />
                  <span className={`text-xs font-bold ${textTitle}`}>CVs Generados</span>
                </div>
                <span className={`text-lg font-black tabular-nums ${textTitle}`}>{cvsGenerated}</span>
              </div>

              <div className={`rounded-2xl border p-4 flex items-center justify-between ${itemBg}`}>
                <div className="flex items-center gap-3">
                  <LinkedinLogo size={18} weight="duotone" className="text-cyan-400 shrink-0" />
                  <span className={`text-xs font-bold ${textTitle}`}>Análisis LinkedIn® Pro</span>
                </div>
                <span className={`text-lg font-black tabular-nums ${textTitle}`}>{linkedinAnalyses}</span>
              </div>

              <div className={`rounded-2xl border p-4 flex items-center justify-between ${itemBg}`}>
                <div className="flex items-center gap-3">
                  <Pulse size={18} weight="duotone" className="text-emerald-400 shrink-0" />
                  <span className={`text-xs font-bold ${textTitle}`}>Interacciones en Plataforma</span>
                </div>
                <span className={`text-lg font-black tabular-nums ${textTitle}`}>{platformEvents}</span>
              </div>
            </div>

            <div className={`pt-3 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'} flex items-center justify-between text-xs ${textSub}`}>
              <span>Participantes registrados (sin RR. HH. / staff)</span>
              <span className={`font-black ${textTitle}`}>{totalUsers}</span>
            </div>
          </section>

          <section
            aria-label={`Módulos habilitados para ${roleLabel}`}
            className={`${cardBg} rounded-3xl p-7 border ${cardBorder} shadow-xl space-y-4`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className={`font-black ${textTitle} text-sm uppercase tracking-tight`}>
                  Módulos habilitados ({roleLabel})
                </h3>
                <p className={`text-[11px] ${textSub}`}>Matriz RBAC · Lectura no-store</p>
              </div>
              <ShieldCheck size={20} weight="duotone" className="text-indigo-400 shrink-0" />
            </div>

            <div className="space-y-3">
              {visibleGroups.map((group) => (
                <div key={group.id} className={`rounded-2xl border p-3.5 space-y-1.5 ${itemBg}`}>
                  <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">
                    {group.title}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((item) => (
                      <span
                        key={item.id}
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${
                          isLight
                            ? 'bg-white border-slate-200 text-slate-700'
                            : 'bg-slate-950/60 border-slate-800 text-slate-200'
                        }`}
                      >
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default OverviewTab
