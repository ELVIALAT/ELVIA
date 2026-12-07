// features/landing-v2/ElviaBridgeCanvas.jsx
// Animación arquitectónica propia de ELVIA: el Arco Puente conectando "Presente" hacia "Futuro",
// con 4 hitos interactivos de transición laboral autogestionada y rotación automática cada 3 segundos.
import { useEffect, useState } from 'react'

const MILESTONE_POINTS = [
  { x: 110, y: 152 },
  { x: 250, y: 90 },
  { x: 410, y: 74 },
  { x: 550, y: 124 },
]

export default function ElviaBridgeCanvas({ t }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [autoPlay, setAutoPlay] = useState(true)
  const [pathIdx, setPathIdx] = useState(0)

  useEffect(() => {
    if (!autoPlay) return undefined
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % 4
        if (next === 3) {
          setPathIdx((p) => (p + 1) % (t.paths?.length || 4))
        }
        return next
      })
    }, 3000)
    return () => window.clearInterval(timer)
  }, [autoPlay, t.paths?.length])

  const milestones = t.milestones || []
  const current = milestones[activeIndex] || milestones[0] || { label: '', detail: '' }
  const point = MILESTONE_POINTS[activeIndex] || MILESTONE_POINTS[0]
  const activePathLabel = (t.paths && t.paths[pathIdx]) || ''

  return (
    <div
      data-testid="elvia-bridge-canvas"
      className="rounded-3xl bg-[#F6F7F6] border border-[#0E1726]/10 p-5 sm:p-8 space-y-6"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#0E1726] tabular-nums">
          {`${t.origin} → ${t.destination}`}
        </span>
        {activePathLabel && (
          <span className="text-xs font-semibold text-[#007A7D]">
            {`${t.nextChapterPrefix} ${activePathLabel}`}
          </span>
        )}
      </div>

      {/* Escenario SVG del Arco Puente ELVIA */}
      <div className="rounded-2xl bg-white border border-[#0E1726]/[0.08] px-3 py-4 sm:px-6 sm:py-5">
        <svg
          viewBox="0 0 660 200"
          className="w-full h-auto block"
          role="img"
          aria-label={`${t.origin} — ${t.destination}`}
        >
          <defs>
            <linearGradient id="elviaBridgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0E1726" />
              <stop offset="50%" stopColor="#00A8AC" />
              <stop offset="100%" stopColor="#D96B43" />
            </linearGradient>
          </defs>

          {/* Línea base de horizonte */}
          <line
            x1="48"
            y1="168"
            x2="612"
            y2="168"
            stroke="#0E1726"
            strokeOpacity="0.12"
            strokeWidth="1.5"
            strokeDasharray="4 6"
          />

          {/* Trazo guía suave del arco completo */}
          <path
            d="M 60 168 Q 330 22 600 168"
            fill="none"
            stroke="#0E1726"
            strokeOpacity="0.08"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Arco puente activo ELVIA */}
          <path
            d="M 60 168 Q 330 22 600 168"
            fill="none"
            stroke="url(#elviaBridgeGrad)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Etiquetas de origen y destino */}
          <text
            x="48"
            y="190"
            fill="#64748B"
            fontSize="12"
            fontWeight="600"
          >
            {t.origin}
          </text>
          <text
            x="612"
            y="190"
            textAnchor="end"
            fill="#007A7D"
            fontSize="12"
            fontWeight="700"
          >
            {t.destination}
          </text>

          {/* Hitos sobre la curva */}
          {MILESTONE_POINTS.map((pt, idx) => {
            const isActive = idx === activeIndex
            return (
              <g key={idx}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 11 : 6}
                  fill={isActive ? '#D96B43' : '#FFFFFF'}
                  fillOpacity={isActive ? 0.18 : 1}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 6.5 : 4.5}
                  fill={isActive ? '#D96B43' : '#0E1726'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </g>
            )
          })}

          {/* Pulso sutil del paso activo */}
          <circle
            cx={point.x}
            cy={point.y}
            r="16"
            fill="none"
            stroke="#00A8AC"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
        </svg>

        <div className="mt-3 pt-3 border-t border-[#0E1726]/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#0E1726]">
            {current.label}
          </p>
          <p className="text-xs sm:text-sm text-[#4A5B6D]">
            {current.detail}
          </p>
        </div>
      </div>

      {/* Selector táctil de 4 hitos (min-h-[48px], 0 transition-all) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {milestones.map((item, idx) => {
          const selected = idx === activeIndex
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setAutoPlay(false)
                setActiveIndex(idx)
              }}
              className={`min-h-[48px] px-3 py-2 rounded-xl text-left border transition-colors flex items-baseline gap-2 ${
                selected
                  ? 'bg-[#0E1726] text-white border-[#0E1726]'
                  : 'bg-white text-[#0E1726] border-[#0E1726]/12 hover:border-[#D96B43]/50'
              }`}
            >
              <span className={`text-xs font-semibold tabular-nums ${selected ? 'text-[#00B4B8]' : 'text-[#D96B43]'}`}>
                {`0${idx + 1}`}
              </span>
              <span className="text-xs sm:text-[13px] font-semibold leading-tight">
                {item.short}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
