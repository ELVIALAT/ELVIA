// features/landing-v2/MarketMetricsShowcase.jsx
// Métricas dinámicas de impacto en marca empleadora: 4 botones interactivos
// en fila + tarjeta protagonista con barra de progreso animada y fuente verificada.
import { useEffect, useState } from 'react'

export default function MarketMetricsShowcase({ kpis = [], ariaLabel }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [autoPlay, setAutoPlay] = useState(true)

  useEffect(() => {
    if (!autoPlay || kpis.length <= 1) return undefined
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % kpis.length)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [autoPlay, kpis.length])

  const active = kpis[activeIndex] || kpis[0]
  if (!active) return null

  const barColor = activeIndex % 2 === 0 ? 'bg-[#D96B43]' : 'bg-[#00A8AC]'

  return (
    <div data-testid="market-metrics-showcase" className="space-y-4">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      >
        {kpis.map((kpi, idx) => {
          const selected = idx === activeIndex
          return (
            <button
              key={kpi.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setAutoPlay(false)
                setActiveIndex(idx)
              }}
              className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors flex flex-col justify-center gap-0.5 ${
                selected
                  ? 'bg-[#0E1726] text-white border-[#0E1726] shadow-sm'
                  : 'bg-white text-[#0E1726] border-[#0E1726]/12 hover:border-[#007A7D]/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-lg sm:text-xl font-semibold tabular-nums leading-none ${selected ? 'text-white' : 'text-[#007A7D]'}`}>
                  {kpi.value}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${selected ? 'bg-[#D96B43]' : 'bg-[#0E1726]/15'}`}
                />
              </div>
              <span className={`text-xs font-medium leading-tight ${selected ? 'text-white/85' : 'text-[#4A5B6D]'}`}>
                {kpi.shortLabel}
              </span>
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        aria-label={active.title}
        className="rounded-3xl bg-white border border-[#0E1726]/10 p-5 sm:p-8 shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <p className="text-4xl sm:text-5xl font-semibold text-[#007A7D] tracking-[-0.035em] leading-none tabular-nums">
              {active.value}
            </p>
            <h3 className="text-base sm:text-lg font-semibold text-[#0E1726] leading-snug">
              {active.title}
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#64748B] shrink-0">
            {active.source}
          </span>
        </div>

        <div className="space-y-2">
          <div className="h-2.5 w-full rounded-full bg-[#F6F7F6] overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${barColor}`}
              style={{ width: `${active.barPercent || 50}%` }}
            />
          </div>
          <p className="text-xs font-medium text-[#64748B]">
            {active.barCaption}
          </p>
        </div>

        <p className="text-sm sm:text-base text-[#4A5B6D] leading-relaxed max-w-[66ch]">
          {active.detail}
        </p>
      </div>
    </div>
  )
}
