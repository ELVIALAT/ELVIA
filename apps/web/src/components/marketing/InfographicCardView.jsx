import { useRef, useState } from 'react'
import { DownloadSimple, CheckCircle, LinkSimple, Sparkle } from '@phosphor-icons/react'
import { generarPdf } from '../../utils/pdf'

function getSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export default function InfographicCardView({
  spec,
  title,
  summary,
  citations = [],
  showPdfDownload = false,
}) {
  const cardRef = useRef(null)
  const [downloading, setDownloading] = useState(false)

  const eyebrow = spec?.eyebrow || 'ELVIA · Inteligencia de Carrera'
  const headline = spec?.headline || title || 'Infografía Ejecutiva ELVIA'
  const subheadline = spec?.subheadline || summary || ''
  const stats = Array.isArray(spec?.stats) ? spec.stats : []
  const takeaways = Array.isArray(spec?.takeaways) ? spec.takeaways : []
  const safeCitations = Array.isArray(citations) ? citations : []
  const footerSource = spec?.footerSource || ''

  const handleDownloadPdf = async () => {
    if (!cardRef.current || downloading) return
    setDownloading(true)
    try {
      await generarPdf(cardRef.current, {
        filename: 'Infografia-ELVIA.pdf',
        margin: 6,
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div
        ref={cardRef}
        className="relative overflow-hidden rounded-3xl bg-[#0B1F36] text-white border border-cyan-500/25 p-6 sm:p-8 shadow-2xl"
      >
        {/* Decoración SVG superior */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 120"
          className="pointer-events-none absolute top-0 right-0 w-72 opacity-20"
        >
          <defs>
            <linearGradient id="elviaInfoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <circle cx="510" cy="20" r="90" fill="url(#elviaInfoGrad)" />
          <circle cx="420" cy="70" r="45" fill="#06B6D4" fillOpacity="0.35" />
        </svg>

        {/* Header */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 mb-5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-teal-300">
            <Sparkle size={14} weight="fill" className="text-cyan-400" />
            {eyebrow}
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[11px] font-black tracking-[0.2em] uppercase">
            ELVIA
          </span>
        </div>

        {/* Headline & Subheadline */}
        <div className="relative mb-6">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
            {headline}
          </h2>
          {subheadline && (
            <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {subheadline}
            </p>
          )}
        </div>

        {/* KPI Stat Blocks */}
        {stats.length > 0 && (
          <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {stats.map((stat, idx) => {
              const barPct = Math.max(35, Math.min(96, 88 - idx * 14))
              return (
                <div
                  key={`${stat?.label || 'stat'}-${idx}`}
                  className="rounded-2xl bg-[#102A47] border border-teal-400/20 p-4 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-2xl sm:text-3xl font-black text-cyan-300 tracking-tight">
                      {stat?.value ?? '—'}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-200 leading-snug">
                      {stat?.label || ''}
                    </p>
                  </div>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 6"
                    className="w-full h-1.5 mt-3 overflow-visible"
                  >
                    <rect x="0" y="0" width="100" height="6" rx="3" fill="#1E3A5F" />
                    <rect x="0" y="0" width={barPct} height="6" rx="3" fill="#2DD4BF" />
                  </svg>
                </div>
              )
            })}
          </div>
        )}

        {/* Numbered Executive Takeaways */}
        {takeaways.length > 0 && (
          <div className="relative rounded-2xl bg-[#081729]/90 border border-slate-700/60 p-5 mb-6">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-teal-300 mb-3 flex items-center gap-1.5">
              <CheckCircle size={14} weight="fill" className="text-teal-400" />
              Claves ejecutivas
            </p>
            <ol className="space-y-2.5">
              {takeaways.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-100 leading-relaxed">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-teal-500/20 border border-teal-400/40 text-teal-300 text-xs font-black flex items-center justify-center mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{typeof item === 'string' ? item : item?.text || item?.title || ''}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Verified Sources Footer */}
        {(safeCitations.length > 0 || footerSource) && (
          <div className="relative pt-4 border-t border-slate-700/70 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300/90 flex items-center gap-1.5">
              <LinkSimple size={12} weight="bold" />
              Fuentes verificadas
            </p>
            {safeCitations.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
                {safeCitations.map((cit, idx) => {
                  const safeUrl = getSafeHttpsUrl(cit?.url)
                  const label = cit?.title || cit?.publisher || safeUrl || 'Fuente'
                  const suffix = cit?.publisher && cit?.title ? ` (${cit.publisher})` : ''
                  return (
                    <li key={`${label}-${idx}`}>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-teal-400/50 hover:text-cyan-300 transition-colors"
                        >
                          {label}
                          {suffix}
                        </a>
                      ) : (
                        <span>
                          {label}
                          {suffix}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {footerSource && (
              <p className="text-[11px] text-slate-400">{footerSource}</p>
            )}
          </div>
        )}
      </div>

      {showPdfDownload && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-black uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
          >
            <DownloadSimple size={16} weight="bold" />
            {downloading ? 'Generando PDF...' : 'Descargar PDF'}
          </button>
        </div>
      )}
    </div>
  )
}
