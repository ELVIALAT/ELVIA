// features/landing-v2/ElviaBridgeCanvas.jsx
// Escenario editorial liviano del Arco Puente ELVIA ("Presente -> Futuro")
// mostrando los 4 caminos de salida posibles sin repetir texto de otras secciones.
import { useEffect, useState } from 'react'

const PATH_POINTS = [
  { x: 120, y: 126 },
  { x: 260, y: 74 },
  { x: 400, y: 74 },
  { x: 540, y: 126 },
]

export default function ElviaBridgeCanvas({ t }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [autoPlay, setAutoPlay] = useState(true)

  const paths = t.paths || []

  useEffect(() => {
    if (!autoPlay || paths.length === 0) return undefined
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % paths.length)
    }, 3500)
    return () => window.clearInterval(timer)
  }, [autoPlay, paths.length])

  const active = paths[activeIndex] || paths[0] || { label: '', detail: '' }
  const pt = PATH_POINTS[activeIndex] || PATH_POINTS[0]

  return (
    <div
      data-testid="elvia-bridge-canvas"
      className="border-y border-[#0E1726]/[0.08] py-6 sm:py-8 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#007A7D]">
          {t.caption}
        </span>
        <span className="text-xs font-semibold text-[#4A5B6D] tabular-nums">
          {`${t.origin} → ${t.destination}`}
        </span>
      </div>

      {/* Arco puente SVG editorial */}
      <div className="max-w-3xl mx-auto">
        <svg
          viewBox="0 0 660 175"
          className="w-full h-auto block"
          role="img"
          aria-label={t.ariaLabel}
        >
          <defs>
            <linearGradient id="elviaBridgeGradV2" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0E1726" />
              <stop offset="50%" stopColor="#00A8AC" />
              <stop offset="100%" stopColor="#D96B43" />
            </linearGradient>
          </defs>

          <line
            x1="48"
            y1="145"
            x2="612"
            y2="145"
            stroke="#0E1726"
            strokeOpacity="0.12"
            strokeWidth="1.5"
            strokeDasharray="4 6"
          />

          <path
            d="M 60 145 Q 330 22 600 145"
            fill="none"
            stroke="#0E1726"
            strokeOpacity="0.08"
            strokeWidth="4"
            strokeLinecap="round"
          />

          <path
            d="M 60 145 Q 330 22 600 145"
            fill="none"
            stroke="url(#elviaBridgeGradV2)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          <text x="48" y="166" fill="#64748B" fontSize="12" fontWeight="600">
            {t.origin}
          </text>
          <text x="612" y="166" textAnchor="end" fill="#007A7D" fontSize="12" fontWeight="700">
            {t.destination}
          </text>

          {PATH_POINTS.map((dot, idx) => {
            const selected = idx === activeIndex
            return (
              <g key={idx}>
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={selected ? 11 : 5}
                  fill={selected ? '#D96B43' : '#FFFFFF'}
                  fillOpacity={selected ? 0.2 : 1}
                />
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={selected ? 6.5 : 4}
                  fill={selected ? '#D96B43' : '#0E1726'}
                  fillOpacity={selected ? 1 : 0.35}
                />
              </g>
            )
          })}

          <circle
            cx={pt.x}
            cy={pt.y}
            r="15"
            fill="none"
            stroke="#00A8AC"
            strokeOpacity="0.4"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* 4 cápsulas limpias de caminos posibles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {paths.map((item, idx) => {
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
              className={`min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                selected
                  ? 'bg-[#0E1726] text-white border-[#0E1726]'
                  : 'bg-[#F6F7F6] text-[#0E1726] border-[#0E1726]/10 hover:border-[#007A7D]/40'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      <p className="text-xs sm:text-sm text-[#4A5B6D] text-center max-w-[64ch] mx-auto">
        <span className="font-semibold text-[#0E1726]">{`${active.label}: `}</span>
        <span>{active.detail}</span>
      </p>
    </div>
  )
}
