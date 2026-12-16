// features/landing-v3/components/OrbitSuiteV3.jsx
// Bloque 3 (#solucion): Rueda Orbital Interactiva de Doble Geometría (Autoconocimiento + 10 herramientas)
// reestilizada bajo la dirección de arte v3 sobre #0B1F36, cero crema (#F4F8FB / #FFFFFF / #00B4B8).
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CursorClick, Pause, Play } from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconBiblioteca,
  IconBienestar,
  IconCvHarvard,
  IconEmprendimiento,
  IconEntrevista,
  IconFinanzas,
  IconLinkedinPro,
  IconMentores,
  IconPipeline,
  IconVacantes,
} from '../../../components/icons/ElviaIcons'
import { OrganicBlobBadge } from './OrganicPrimitives'

const NODE_ICONS = {
  autoconocimiento: IconAutoconocimiento,
  'cv-ats': IconCvHarvard,
  linkedin: IconLinkedinPro,
  entrevista: IconEntrevista,
  vacantes: IconVacantes,
  pipeline: IconPipeline,
  bienestar: IconBienestar,
  finanzas: IconFinanzas,
  emprendimiento: IconEmprendimiento,
  mentores: IconMentores,
  biblioteca: IconBiblioteca,
}

function getOrbitAngles(count = 10) {
  return Array.from({ length: count }, (_, i) => ((-90 + i * (360 / count)) * Math.PI) / 180)
}

const ORBIT_RADIANS = getOrbitAngles(10)

function StageMicroPreview({ node }) {
  const p = node.preview || {}

  switch (node.id) {
    case 'autoconocimiento':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          {(p.metrics || []).map((m, idx) => {
            const widths = ['w-full', 'w-[92%]', 'w-[86%]']
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#0B1F36]">{m.label}</span>
                  <span className="font-semibold text-[#007A7D] tabular-nums">{m.value}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div className={`h-full rounded-full ${widths[idx] || 'w-4/5'} bg-[#00B4B8]`} />
                </div>
              </div>
            )
          })}
        </div>
      )

    case 'cv-ats':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-[#0B1F36] truncate">{p.role}</p>
              <div className="space-y-1 pt-1" aria-hidden="true">
                <div className="h-1.5 w-36 rounded-full bg-[#0B1F36]/20" />
                <div className="h-1.5 w-48 max-w-full rounded-full bg-[#0B1F36]/12" />
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-lg font-semibold text-[#007A7D] tabular-nums leading-none">{p.score}</p>
              <p className="text-xs text-[#4A5B6D] mt-1">{p.scoreLabel}</p>
            </div>
          </div>
          <p className="text-[13px] text-[#4A5B6D] pt-2 border-t border-[#0B1F36]/[0.07]">{p.note}</p>
        </div>
      )

    case 'linkedin':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-[#4A5B6D]">{p.scoreLabel}</span>
            <span className="text-base font-semibold text-[#0B1F36] tabular-nums">{p.score}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
            <div className="h-full w-[88%] rounded-full bg-[#0B1F36]" />
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {(p.pillars || []).map((pill, idx) => (
              <div
                key={idx}
                className="rounded-[14px] bg-white border border-[#0B1F36]/[0.08] px-2 py-1.5 text-xs font-medium text-[#0B1F36] text-center leading-tight"
              >
                {pill}
              </div>
            ))}
          </div>
        </div>
      )

    case 'entrevista':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#0B1F36]">{p.mode}</span>
            <svg width="64" height="22" viewBox="0 0 64 22" aria-hidden="true" className="shrink-0">
              {[5, 13, 19, 10, 17, 21, 14, 8, 16, 11].map((h, idx) => (
                <rect
                  key={idx}
                  x={idx * 6 + 2}
                  y={(22 - h) / 2}
                  width="3"
                  height={h}
                  rx="1.5"
                  fill={idx % 2 === 0 ? '#00B4B8' : '#0B1F36'}
                />
              ))}
            </svg>
          </div>
          <div className="text-[13px] text-[#4A5B6D] space-y-1 pt-1.5 border-t border-[#0B1F36]/[0.07]">
            <p className="font-medium text-[#0B1F36]">{p.metric}</p>
            <p>{p.privacy}</p>
          </div>
        </div>
      )

    case 'vacantes':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2">
          {(p.items || []).map((item, idx) => (
            <div
              key={idx}
              className="rounded-[14px] bg-white border border-[#0B1F36]/[0.08] px-3 py-2 flex items-center justify-between gap-2"
            >
              <span className="text-xs font-medium text-[#0B1F36] truncate">{item.role}</span>
              <span className="text-xs font-semibold text-[#007A7D] tabular-nums shrink-0">{item.match}</span>
            </div>
          ))}
          <p className="text-[13px] text-[#64748B] pt-0.5">{p.cadence}</p>
        </div>
      )

    case 'pipeline':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            {(p.columns || []).map((col, idx) => (
              <div key={idx} className="rounded-[14px] bg-white border border-[#0B1F36]/[0.08] p-2.5 text-center">
                <p className="text-base font-semibold text-[#0B1F36] tabular-nums leading-none">{col.count}</p>
                <p className="text-xs font-medium text-[#4A5B6D] mt-1 truncate">{col.name}</p>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-[#4A5B6D]">{p.conversion}</p>
        </div>
      )

    case 'bienestar':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <p className="text-xs italic text-[#0B1F36] bg-white rounded-[14px] border border-[#0B1F36]/[0.08] p-3 leading-relaxed">
            {p.prompt}
          </p>
          <div className="flex items-center justify-between text-xs pt-0.5">
            <span className="text-[#4A5B6D]">{p.pulseLabel}</span>
            <span className="font-semibold text-[#007A7D]">{p.pulseValue}</span>
          </div>
        </div>
      )

    case 'finanzas':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs text-[#4A5B6D]">{p.runwayLabel}</span>
            <span className="text-base font-semibold text-[#0B1F36] tabular-nums">{p.runwayValue}</span>
          </div>
          <div className="flex h-2 w-full rounded-full overflow-hidden bg-[#E2E8F0]">
            <div className="w-[58%] bg-[#0B1F36]" />
            <div className="w-[24%] bg-[#00B4B8]" />
            <div className="w-[18%] bg-[#007A7D]/55" />
          </div>
          <p className="text-[13px] text-[#4A5B6D]">{p.compBreakdown}</p>
        </div>
      )

    case 'emprendimiento':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {(p.tracks || []).map((tr, idx) => (
              <div
                key={idx}
                className="rounded-[14px] bg-white border border-[#0B1F36]/[0.08] px-2 py-2 text-xs font-semibold text-[#0B1F36] text-center leading-tight"
              >
                {tr}
              </div>
            ))}
          </div>
          <p className="text-[13px] text-[#4A5B6D]">{p.deliverable}</p>
        </div>
      )

    case 'mentores':
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <p className="text-sm font-semibold text-[#0B1F36]">{p.sessionLabel}</p>
          <p className="text-[13px] text-[#4A5B6D] leading-relaxed">{p.topics}</p>
          <p className="text-[13px] font-medium text-[#007A7D] pt-2 border-t border-[#0B1F36]/[0.08]">
            {p.disclaimer}
          </p>
        </div>
      )

    case 'biblioteca':
    default:
      return (
        <div className="rounded-[22px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] p-4 space-y-2.5">
          <p className="text-sm font-semibold text-[#0B1F36]">{p.formatLabel}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {(p.topics || []).map((topic, idx) => (
              <div
                key={idx}
                className="rounded-[14px] bg-white border border-[#0B1F36]/[0.08] px-2.5 py-2 text-xs font-medium text-[#0B1F36] text-center leading-tight"
              >
                {topic}
              </div>
            ))}
          </div>
          <p className="text-[13px] text-[#4A5B6D] pt-1 border-t border-[#0B1F36]/[0.07]">
            {p.note}
          </p>
        </div>
      )
  }
}

export default function OrbitSuiteV3({ t }) {
  const orbit = t.orbit
  const allOrderedNodes = [orbit.center, ...orbit.nodes]
  const orderedIds = useMemo(
    () => [orbit.center.id, ...orbit.nodes.map((n) => n.id)],
    [orbit],
  )
  const sectionRef = useRef(null)
  const hasEnteredRef = useRef(false)
  const userPausedRef = useRef(false)

  const [activeId, setActiveId] = useState(orbit.center.id)
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined')
  const [userPaused, setUserPaused] = useState(false)
  const [hoverPaused, setHoverPaused] = useState(false)

  useEffect(() => {
    userPausedRef.current = userPaused
  }, [userPaused])

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        setInView(entry.isIntersecting)
        if (entry.isIntersecting && !hasEnteredRef.current) {
          hasEnteredRef.current = true
          if (!userPausedRef.current) {
            setActiveId(orbit.center.id)
          }
        }
      },
      { threshold: 0.2 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [orbit.center.id])

  useEffect(() => {
    const prefersReduced = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (prefersReduced || !inView || userPaused || hoverPaused || orderedIds.length <= 1) {
      return undefined
    }
    const timerId = window.setInterval(() => {
      setActiveId((prev) => {
        const idx = orderedIds.indexOf(prev)
        const nextIdx = idx < 0 ? 0 : (idx + 1) % orderedIds.length
        return orderedIds[nextIdx]
      })
    }, 3000)
    return () => window.clearInterval(timerId)
  }, [inView, userPaused, hoverPaused, orderedIds])

  const activeIndex = Math.max(
    0,
    allOrderedNodes.findIndex((n) => n.id === activeId),
  )
  const activeNode = allOrderedNodes[activeIndex] || orbit.center
  const ActiveIcon = NODE_ICONS[activeNode.id] || IconAutoconocimiento

  const selectNode = (id) => {
    setUserPaused(true)
    setActiveId(id)
  }

  const stepPrev = () => {
    setUserPaused(true)
    const prevIdx = (activeIndex - 1 + allOrderedNodes.length) % allOrderedNodes.length
    setActiveId(allOrderedNodes[prevIdx].id)
  }

  const stepNext = () => {
    setUserPaused(true)
    const nextIdx = (activeIndex + 1) % allOrderedNodes.length
    setActiveId(allOrderedNodes[nextIdx].id)
  }

  const activeSatelliteIndex = orbit.nodes.findIndex((n) => n.id === activeNode.id)
  const isCenterSelected = activeNode.id === orbit.center.id

  return (
    <section
      ref={sectionRef}
      id="solucion"
      className="relative bg-[#0B1F36] text-white pt-16 sm:pt-20 pb-20 sm:pb-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center mb-8 sm:mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#00B4B8] mb-2">
            {orbit.eyebrow}
          </p>
          <h2 className="text-3xl sm:text-[2.65rem] font-semibold text-white tracking-[-0.03em] leading-[1.12]">
            {`${orbit.titleLead} ${orbit.titleAccent}`}
          </h2>
          <p className="text-sm sm:text-base text-white/75 mt-3 leading-relaxed">
            {orbit.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Columna izquierda: Rueda Orbital de Doble Geometría (Desktop 540×540 / Mobile 308×308) */}
          <div className="lg:col-span-7">
            <div className="flex justify-center mb-5">
              <div
                data-testid="orbital-interaction-hint"
                className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] border border-white/15 pl-4 pr-1 min-h-[48px] text-xs font-medium text-white/90"
              >
                <CursorClick size={16} weight="duotone" className="text-[#00B4B8] shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{orbit.interactionHintDesktop}</span>
                <span className="lg:hidden">{orbit.interactionHintMobile}</span>
                <span className="h-4 w-px bg-white/15 ml-0.5" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  aria-label={userPaused ? orbit.resumeTourLabel : orbit.pauseTourLabel}
                  title={userPaused ? orbit.resumeTourLabel : orbit.pauseTourLabel}
                  className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-full text-[#00B4B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  {userPaused ? <Play size={14} weight="fill" /> : <Pause size={14} weight="fill" />}
                </button>
              </div>
            </div>

            {/* 1. GEOMETRÍA DE ESCRITORIO (lg+: 540×540px, r = 205px, 10 satélites + núcleo) */}
            <div
              data-orbital-wheel="desktop"
              className="hidden lg:block w-[540px] h-[540px] mx-auto relative select-none"
            >
              <svg
                viewBox="0 0 540 540"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="270"
                  cy="270"
                  r="205"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.16"
                  strokeDasharray="6 6"
                  strokeWidth="1.25"
                />
                <circle
                  cx="270"
                  cy="270"
                  r="112"
                  fill="none"
                  stroke="#00B4B8"
                  strokeOpacity="0.32"
                  strokeDasharray="4 6"
                  strokeWidth="1.25"
                />
                {orbit.nodes.map((node, i) => {
                  const rad = ORBIT_RADIANS[i]
                  const x2 = 270 + 205 * Math.cos(rad)
                  const y2 = 270 + 205 * Math.sin(rad)
                  const active = node.id === activeNode.id
                  return (
                    <line
                      key={node.id}
                      x1="270"
                      y1="270"
                      x2={x2.toFixed(2)}
                      y2={y2.toFixed(2)}
                      stroke={active ? '#00B4B8' : '#FFFFFF'}
                      strokeOpacity={active ? '0.95' : '0.12'}
                      strokeWidth={active ? '2.25' : '1'}
                    />
                  )
                })}
              </svg>

              {/* Núcleo central en escritorio (136px × 136px) con contraste jerárquico invertido */}
              <button
                type="button"
                data-orbit-node={orbit.center.id}
                aria-pressed={isCenterSelected}
                onMouseEnter={() => setHoverPaused(true)}
                onMouseLeave={() => setHoverPaused(false)}
                onClick={() => selectNode(orbit.center.id)}
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[136px] h-[136px] min-h-[48px] rounded-full flex flex-col items-center justify-center gap-1.5 px-3 text-center transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out cursor-pointer ${
                  isCenterSelected
                    ? 'bg-white text-[#0B1F36] ring-4 ring-[#00B4B8] shadow-[0_18px_42px_-12px_rgba(0,180,184,0.45)]'
                    : 'bg-[#122B49] text-white border-2 border-[#00B4B8]/60 hover:bg-[#17365B] hover:scale-[1.03]'
                }`}
              >
                <IconAutoconocimiento
                  size={24}
                  accent={isCenterSelected ? '#00B4B8' : '#5EEAD4'}
                  className={isCenterSelected ? 'text-[#0B1F36]' : 'text-white'}
                />
                <span className="text-xs font-bold leading-tight tracking-[-0.01em]">
                  {orbit.hubShortLabel}
                </span>
              </button>

              {/* 10 Nodos satélite en escritorio: inactivos oscuros elegantes / activo blanco luminoso con anillo #00B4B8 */}
              {orbit.nodes.map((node, i) => {
                const rad = ORBIT_RADIANS[i]
                const leftPct = ((270 + 205 * Math.cos(rad)) / 5.4).toFixed(3)
                const topPct = ((270 + 205 * Math.sin(rad)) / 5.4).toFixed(3)
                const Icon = NODE_ICONS[node.id] || IconAutoconocimiento
                const selected = node.id === activeNode.id

                return (
                  <button
                    key={node.id}
                    type="button"
                    data-orbit-node={node.id}
                    aria-pressed={selected}
                    onMouseEnter={() => setHoverPaused(true)}
                    onMouseLeave={() => setHoverPaused(false)}
                    onClick={() => selectNode(node.id)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[112px] min-h-[48px] px-2.5 py-2 rounded-[20px] text-center flex flex-col items-center justify-center gap-1 transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out cursor-pointer ${
                      selected
                        ? 'bg-white text-[#0B1F36] border-2 border-[#00B4B8] ring-4 ring-[#00B4B8]/35 shadow-[0_14px_34px_-8px_rgba(0,180,184,0.55)] scale-[1.06]'
                        : 'bg-[#122B49] text-white/95 border border-white/20 shadow-[0_8px_20px_-8px_rgba(3,29,72,0.5)] hover:-translate-y-0.5 hover:border-[#00B4B8] hover:bg-[#17365B]'
                    }`}
                  >
                    <Icon
                      size={18}
                      accent={selected ? '#00B4B8' : '#5EEAD4'}
                      className={selected ? 'text-[#0B1F36] shrink-0' : 'text-white shrink-0'}
                    />
                    <span className="text-xs font-semibold leading-tight tracking-[-0.01em]">
                      {node.shortLabel}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* 2. GEOMETRÍA MÓVIL Y TABLET (<lg: 308px × 308px, r = 116px, dial táctil de iconos 48×48px) */}
            <div
              data-orbital-wheel="mobile"
              className="lg:hidden w-[308px] h-[308px] mx-auto relative select-none"
            >
              <svg
                viewBox="0 0 308 308"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="154"
                  cy="154"
                  r="116"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.18"
                  strokeDasharray="4 5"
                  strokeWidth="1"
                />
                {activeSatelliteIndex >= 0 && (
                  <line
                    x1="154"
                    y1="154"
                    x2={(154 + 116 * Math.cos(ORBIT_RADIANS[activeSatelliteIndex])).toFixed(2)}
                    y2={(154 + 116 * Math.sin(ORBIT_RADIANS[activeSatelliteIndex])).toFixed(2)}
                    stroke="#00B4B8"
                    strokeWidth="2"
                  />
                )}
              </svg>

              <button
                type="button"
                data-orbit-mobile-node={orbit.center.id}
                aria-pressed={isCenterSelected}
                onClick={() => selectNode(orbit.center.id)}
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[96px] h-[96px] min-h-[48px] rounded-full flex flex-col items-center justify-center gap-1 px-2 text-center transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out cursor-pointer ${
                  isCenterSelected
                    ? 'bg-white text-[#0B1F36] ring-2 ring-[#00B4B8]'
                    : 'bg-[#122B49] text-white border border-[#00B4B8]/60'
                }`}
              >
                <IconAutoconocimiento
                  size={22}
                  accent={isCenterSelected ? '#00B4B8' : '#5EEAD4'}
                  className={isCenterSelected ? 'text-[#0B1F36]' : 'text-white'}
                />
                <span className="text-xs font-bold leading-none">
                  {orbit.hubMobileLabel}
                </span>
                <span className="sr-only">{orbit.center.title}</span>
              </button>

              {orbit.nodes.map((node, i) => {
                const rad = ORBIT_RADIANS[i]
                const leftPct = ((154 + 116 * Math.cos(rad)) / 3.08).toFixed(3)
                const topPct = ((154 + 116 * Math.sin(rad)) / 3.08).toFixed(3)
                const Icon = NODE_ICONS[node.id] || IconAutoconocimiento
                const selected = node.id === activeNode.id

                return (
                  <button
                    key={node.id}
                    type="button"
                    data-orbit-mobile-node={node.id}
                    aria-label={node.title}
                    aria-pressed={selected}
                    onClick={() => selectNode(node.id)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[48px] h-[48px] min-h-[48px] min-w-[48px] rounded-full border flex items-center justify-center transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-out cursor-pointer ${
                      selected
                        ? 'bg-white text-[#0B1F36] border-[#00B4B8] ring-2 ring-[#00B4B8]/70 shadow-md'
                        : 'bg-[#122B49] text-white border-white/25 hover:border-[#00B4B8]'
                    }`}
                  >
                    <Icon
                      size={20}
                      accent={selected ? '#00B4B8' : '#5EEAD4'}
                      className={selected ? 'text-[#0B1F36]' : 'text-white'}
                    />
                    <span className="sr-only">{node.title}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Columna derecha: Tarjeta de Escenario Vivo (rounded-[36px] + mancha orgánica) */}
          <div className="lg:col-span-5 min-w-0">
            <div
              data-testid="orbital-live-stage"
              className="relative rounded-[36px] bg-white text-[#0B1F36] p-6 sm:p-8 space-y-5 shadow-[0_24px_60px_-20px_rgba(3,29,72,0.55)]"
            >
              {/* Mancha orgánica en esquina superior derecha contenida en su propio clip */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[36px] overflow-hidden"
              >
                <svg
                  viewBox="0 0 180 180"
                  className="absolute -top-12 -right-12 w-40 h-40 opacity-80"
                >
                  <path
                    d="M148 26C174 52 182 98 164 132C146 166 102 188 64 176C26 164 -6 118 4 76C14 34 62 -2 98 4C134 10 122 0 148 26Z"
                    fill="#EBF8F8"
                  />
                </svg>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#007A7D]">
                  <ActiveIcon size={19} className="text-[#0B1F36] shrink-0" />
                  <span>{activeNode.category}</span>
                </span>
                <OrganicBlobBadge tone="soft" size="sm">
                  <span className="text-xs font-bold text-[#0B1F36] tabular-nums">
                    {activeIndex + 1}/{allOrderedNodes.length}
                  </span>
                </OrganicBlobBadge>
              </div>

              <div className="relative z-10 space-y-2">
                <h3 className="text-xl sm:text-2xl font-semibold text-[#0B1F36] tracking-[-0.025em] leading-snug">
                  {activeNode.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5B6D] leading-relaxed">
                  {activeNode.desc}
                </p>
              </div>

              <div className="relative z-10">
                <StageMicroPreview node={activeNode} />
              </div>

              {/* Controles táctiles Anterior / Siguiente en píldora (min-h-[48px]) */}
              <div className="relative z-10 pt-2 border-t border-[#0B1F36]/[0.08] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={stepPrev}
                  className="min-h-[48px] min-w-[48px] px-5 rounded-full border border-[#0B1F36]/15 bg-white text-xs font-semibold text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft size={15} weight="regular" />
                  <span>{orbit.prevLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={stepNext}
                  className="min-h-[48px] min-w-[48px] px-5 rounded-full bg-[#0B1F36] text-xs font-semibold text-white hover:bg-[#132C4A] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{orbit.nextLabel}</span>
                  <ArrowRight size={15} weight="regular" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
