// features/landing-v3/components/OrganicPrimitives.jsx
// Primitivas gráficas reutilizables para /propuesta-v3:
// - OrganicBlobBadge: mancha orgánica SVG + aro fino + punto detrás de métricas o pasos (01/02/03).
// - OrganicFrame: recorta cualquier foto rectangular con <clipPath> SVG y añade micro-formas flotantes ELVIA.
// - PillHoverButton: botón píldora (>= 48px) con relleno circular expansivo en hover.
// - DashedStepArrow & DashedVerticalDivider: conectores punteados vectoriales inspirados en Circle.
import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

const OBJECT_BBOX_BLOBS = {
  blob1:
    'M0.88,0.16 C0.97,0.28 0.98,0.47 0.93,0.63 C0.88,0.79 0.77,0.92 0.62,0.96 C0.47,0.99 0.29,0.96 0.17,0.85 C0.06,0.74 0.02,0.55 0.04,0.38 C0.06,0.21 0.16,0.06 0.31,0.03 C0.47,0.01 0.66,0.10 0.79,0.11 C0.83,0.11 0.86,0.13 0.88,0.16 Z',
  blob2:
    'M0.85,0.13 C0.95,0.24 0.98,0.43 0.93,0.60 C0.88,0.77 0.75,0.91 0.59,0.96 C0.44,0.99 0.26,0.95 0.14,0.84 C0.03,0.72 0.01,0.53 0.04,0.37 C0.08,0.20 0.21,0.05 0.37,0.03 C0.54,0.01 0.74,0.02 0.85,0.13 Z',
  blob3:
    'M0.82,0.12 C0.94,0.21 0.98,0.39 0.94,0.56 C0.90,0.74 0.77,0.90 0.61,0.95 C0.45,0.99 0.26,0.95 0.14,0.83 C0.03,0.71 0.01,0.52 0.05,0.36 C0.09,0.19 0.22,0.04 0.38,0.02 C0.54,0.01 0.70,0.03 0.82,0.12 Z',
}

export function OrganicBlobBadge({
  children,
  tone = 'soft',
  size = 'md',
  className = '',
}) {
  const prefersReduced = useReducedMotion()
  const isAccent = tone === 'accent'
  const dims =
    size === 'lg'
      ? 'w-[128px] h-[84px]'
      : size === 'sm'
        ? 'w-[54px] h-[56px]'
        : 'w-[78px] h-[64px]'

  const blobFill = isAccent ? '#00B4B8' : '#EBF8F8'
  const ringStroke = isAccent ? '#0B1F36' : '#00B4B8'
  const dotFill = isAccent ? '#0B1F36' : '#007A7D'

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, scale: 0.84, rotate: -10 }}
      whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dims} ${className}`}
    >
      <svg
        viewBox="0 0 120 96"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
      >
        <path
          d="M93.5 14.2C108.4 25.8 113.8 47.4 106.2 64.9C98.6 82.4 78 95.8 55.6 93.4C33.2 91 9 72.8 6.4 51.6C3.8 30.4 22.8 6.2 46.8 2.6C70.8 -1 78.6 2.6 93.5 14.2Z"
          fill={blobFill}
        />
        <circle
          cx="18"
          cy="20"
          r="8.5"
          fill="none"
          stroke={ringStroke}
          strokeWidth="1.75"
        />
        <circle cx="105" cy="72" r="4.2" fill={dotFill} />
      </svg>
      <span className="relative z-10">{children}</span>
    </motion.div>
  )
}

export function OrganicFrame({
  src,
  alt,
  variant = 'blob1',
  size = 'md',
  className = '',
}) {
  const rawId = useId()
  const clipId = `elvia-organic-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const prefersReduced = useReducedMotion()
  const path = OBJECT_BBOX_BLOBS[variant] || OBJECT_BBOX_BLOBS.blob1
  const isLarge = size === 'lg'
  const wrapDims = isLarge ? 'w-[232px] h-[232px]' : 'w-[156px] h-[156px]'
  const photoDims = isLarge ? 'w-[212px] h-[212px]' : 'w-[140px] h-[140px]'

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, scale: 0.88, rotate: -4 }}
      whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`relative ${wrapDims} aspect-square mx-auto flex items-center justify-center ${className}`}
    >
      {/* Definición de clipPath normalizado para recorte nativo sin distorsión en <img> */}
      <svg width="0" height="0" aria-hidden="true" className="absolute pointer-events-none">
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d={path} />
          </clipPath>
        </defs>
      </svg>

      {/* Mancha orgánica de fondo con desplazamiento sutil */}
      <svg
        viewBox="0 0 1 1"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full scale-[1.06] translate-x-1.5 translate-y-1.5 pointer-events-none"
      >
        <path d={path} fill="#EBF8F8" />
      </svg>

      {/* Fotografía HTML nativa 1:1 (cero distorsión, nitidez HiDPI completa) */}
      <div
        className={`relative z-10 ${photoDims} aspect-square drop-shadow-[0_12px_26px_rgba(11,31,54,0.12)]`}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          style={{
            clipPath: `url(#${clipId})`,
            WebkitClipPath: `url(#${clipId})`,
          }}
          className="w-full h-full object-cover object-[50%_20%] block select-none"
        />
        <svg
          viewBox="0 0 1 1"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <path
            d={path}
            fill="none"
            stroke="#0B1F36"
            strokeOpacity="0.14"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      {/* Micro-elementos flotantes estilo editorial */}
      <span
        aria-hidden="true"
        className="absolute top-1.5 left-1 w-5 h-5 rounded-full border-2 border-[#0B1F36] z-20 pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="absolute bottom-3 left-2 w-2.5 h-2.5 rounded-full bg-[#00B4B8] z-20 pointer-events-none"
      />
      <span
        aria-hidden="true"
        className="absolute top-4 right-0 w-3.5 h-3.5 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/60 z-20 pointer-events-none"
      />
    </motion.div>
  )
}

export function PillHoverButton({
  children,
  href,
  onClick,
  variant = 'primary',
  className = '',
  type = 'button',
}) {
  const isPrimary = variant === 'primary'
  const baseClass = isPrimary
    ? 'bg-[#00B4B8] text-[#0B1F36] hover:text-[#0B1F36]'
    : 'bg-transparent text-white border border-white/30 hover:text-[#0B1F36]'
  const fillClass = isPrimary ? 'bg-white' : 'bg-[#EBF8F8]'

  const inner = (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full scale-0 group-hover:scale-100 transition-transform duration-500 ease-out ${fillClass}`}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2 font-semibold text-sm tracking-[-0.01em]">
        {children}
      </span>
    </>
  )

  const shared = `group relative inline-flex items-center justify-center min-h-[48px] px-7 py-3 rounded-full overflow-hidden transition-colors duration-300 ${baseClass} ${className}`

  if (href) {
    return (
      <a href={href} onClick={onClick} className={shared}>
        {inner}
      </a>
    )
  }

  return (
    <button type={type} onClick={onClick} className={shared}>
      {inner}
    </button>
  )
}

export function DashedStepArrow({ flipped = false, withTip = false, className = '' }) {
  return (
    <svg
      viewBox="0 0 110 72"
      fill="none"
      aria-hidden="true"
      className={`w-20 h-14 text-[#007A7D]/55 pointer-events-none ${flipped ? '-scale-x-100' : ''} ${className}`}
    >
      <path
        d="M14 6C44 10 86 24 88 62"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      {withTip ? (
        <path
          d="M80 54L88 64L96 53"
          stroke="#00B4B8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <circle cx="88" cy="63" r="3.5" fill="#00B4B8" />
      )}
    </svg>
  )
}

export function DashedVerticalDivider({ className = '' }) {
  return (
    <svg
      viewBox="0 0 2 120"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`w-[2px] h-28 shrink-0 hidden lg:block ${className}`}
    >
      <line
        x1="1"
        y1="0"
        x2="1"
        y2="120"
        stroke="#0B1F36"
        strokeOpacity="0.16"
        strokeWidth="1.5"
        strokeDasharray="5 6"
      />
    </svg>
  )
}
