import React, { useCallback, useEffect, useState } from 'react'
import {
  ArrowClockwise,
  Buildings,
  ChartBar,
  CheckCircle,
  Coins,
  CurrencyDollar,
  Receipt,
  Sparkle,
  Ticket,
  TrendUp,
  Warning,
} from '@phosphor-icons/react'
import KpiCard from '../shared/KpiCard'
import SectionHeading from '../shared/SectionHeading'
import { contractRequest } from '../../../features/contracts/api'

const PHASE_3_MODULES = [
  {
    title: 'Valorización Monetaria Multimoneda',
    description: 'Tarifario por contrato, facturación recurrente, cobros anuales/mensuales y conversión a USD.',
    icon: Coins,
  },
  {
    title: 'Registro OPEX y Costos Operativos',
    description: 'Control de nómina, infraestructura cloud, licencias SaaS y gastos comerciales por periodo.',
    icon: Receipt,
  },
  {
    title: 'Margen Bruto Cruzado con Costo IA',
    description: 'Cruza ingresos por cuenta B2B contra el consumo real de Anthropic Claude y Google Cloud TTS.',
    icon: Sparkle,
  },
  {
    title: 'EBITDA Mensual y Unit Economics',
    description: 'Estado de resultados ejecutivo con margen neto, CAC, LTV corporativo y proyecciones.',
    icon: TrendUp,
  },
]

const RevenuePlaceholderTab = ({ db, API_URL, theme = 'dark', refreshSignal = 0 }) => {
  const isLight = theme === 'light'
  const [portfolio, setPortfolio] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadPortfolio = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      if (!session?.access_token) throw new Error('Sesión no disponible')
      const rows = await contractRequest('admin/cartera', session.access_token, { base: API_URL })
      setPortfolio(Array.isArray(rows) ? rows : [])
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el resumen de cartera comercial.')
    } finally {
      setLoading(false)
    }
  }, [db, API_URL])

  useEffect(() => {
    loadPortfolio()
  }, [loadPortfolio, refreshSignal])

  const activeContracts = portfolio.filter((c) => c.has_contract && c.is_active)
  const totalSeats = activeContracts.reduce((sum, c) => sum + (Number(c.seat_count) || 0), 0)
  const activatedSeats = activeContracts.reduce((sum, c) => sum + (Number(c.activated) || 0), 0)
  const availableSeats = activeContracts.reduce((sum, c) => sum + (Number(c.available) || 0), 0)

  const cardSurface = isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#111827] border-slate-800 text-slate-100'
  const itemSurface = isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'

  return (
    <div className="space-y-10 animate-fade-in">
      <SectionHeading
        title="Revenue, Contratos y Rentabilidad"
        subtitle="Pulso comercial B2B actual y hoja de ruta FinOps Fase 3"
        icon={CurrencyDollar}
      >
        <button
          type="button"
          onClick={loadPortfolio}
          disabled={loading}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 ${
            isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
          }`}
        >
          <ArrowClockwise size={16} className={loading ? 'animate-spin' : ''} />
          <span>Actualizar cartera</span>
        </button>
      </SectionHeading>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 text-rose-400">
          <Warning size={18} weight="bold" className="shrink-0" />
          <p className="text-xs font-semibold">{error}</p>
        </div>
      )}

      {/* Portfolio KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard
          label="Contratos Activos"
          value={loading ? '—' : activeContracts.length}
          sub="Empresas con contrato vigente"
          icon={Buildings}
          color="blue"
        />
        <KpiCard
          label="Licencias Contratadas"
          value={loading ? '—' : totalSeats.toLocaleString()}
          sub="Cupos totales comprometidos"
          icon={Ticket}
          color="purple"
        />
        <KpiCard
          label="Licencias Activadas"
          value={loading ? '—' : activatedSeats.toLocaleString()}
          sub="Participantes en programa"
          icon={CheckCircle}
          color="green"
        />
        <KpiCard
          label="Disponibles"
          value={loading ? '—' : availableSeats.toLocaleString()}
          sub="Cupos libres para asignar"
          icon={ChartBar}
          color="amber"
        />
      </div>

      {/* Phase 3 Executive Roadmap */}
      <div className={`rounded-[2.5rem] p-8 md:p-10 border shadow-2xl space-y-6 ${cardSurface}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-black uppercase tracking-widest mb-3">
              Arquitectura FinOps · Fase 3
            </span>
            <h3 className="text-xl font-black uppercase tracking-tight italic">
              Motor de P&L Corporativo y Rentabilidad por Cliente
            </h3>
            <p className={`text-sm mt-1 ${mutedText}`}>
              Esta vista consolida los cupos B2B vigentes y prepara la capa financiera que entrará en operación en Fase 3.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PHASE_3_MODULES.map((mod) => {
            const Icon = mod.icon
            return (
              <div key={mod.title} className={`p-6 rounded-2xl border flex items-start gap-4 ${itemSurface}`}>
                <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
                  <Icon size={22} weight="duotone" />
                </div>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wide">{mod.title}</h4>
                  <p className={`text-xs leading-relaxed mt-1.5 ${mutedText}`}>{mod.description}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default RevenuePlaceholderTab
