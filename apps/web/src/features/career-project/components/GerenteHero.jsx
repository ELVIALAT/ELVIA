// features/career-project/components/GerenteHero.jsx
// Cabecera ejecutiva compacta del Hub de Proyecto Laboral (DESIGN.md: Calma Ejecutiva, Elms Sans).
import { useTranslation } from 'react-i18next'
import { CheckCircle, FilePdf, SpinnerGap, Target } from '@phosphor-icons/react'

export default function GerenteHero({
  generandoPdf,
  handleClickGenerarInfografia,
  pct = 0,
  porPilar = {},
  saved = false,
  saving = false,
}) {
  const { t } = useTranslation('career')
  const clampedPct = Math.max(0, Math.min(100, Number(pct) || 0))
  const canGenerateInfographic = clampedPct >= 50 || porPilar?.oferta === 100

  return (
    <header className="bg-white border-b border-slate-200/90">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Izquierda: Identidad y propósito */}
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#007A7D] tracking-wide mb-1.5">
              <span className="w-6 h-6 rounded-lg bg-[#EBF8F8] border border-[#00B4B8]/25 flex items-center justify-center shrink-0">
                <Target size={14} weight="bold" className="text-[#007A7D]" />
              </span>
              <span>{t('hero.eyebrow', 'Marco PMI · Planificación Estratégica')}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F36] tracking-tight">
                {t('hero.hubTitle', 'Gerente de tu Búsqueda Laboral')}
              </h1>

              {/* Estado de guardado */}
              <div className="min-h-[28px] flex items-center" aria-live="polite">
                {saving && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                    <SpinnerGap size={13} className="animate-spin text-[#00B4B8]" />
                    {t('hero.syncing', 'Sincronizando en la nube...')}
                  </span>
                )}
                {!saving && saved && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <CheckCircle size={13} weight="fill" />
                    {t('hero.savedSecure', 'Guardado Seguro')}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
              {t('hero.hubSubtitle', 'Avanza pilar por pilar con calma ejecutiva. Haz clic en cualquier tarjeta para enfocarte sin distracciones.')}
            </p>
          </div>

          {/* Derecha: Progreso global + CTA Infografía */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 lg:shrink-0">
            <div className="bg-[#F4F8FB] border border-slate-200 rounded-2xl px-4 py-3 min-w-[220px]">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className="text-xs font-bold text-slate-600">
                  {t('hero.globalProgress', 'Progreso global')}
                </span>
                <span className="text-base font-black text-[#0B1F36] tabular-nums">
                  {clampedPct}%
                </span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    clampedPct === 100 ? 'bg-emerald-600' : 'bg-[#00B4B8]'
                  }`}
                  style={{ width: `${clampedPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleClickGenerarInfografia}
              disabled={generandoPdf}
              title={
                !canGenerateInfographic
                  ? t('hero.infographicTooltipDisabled', 'Requiere 50% de completitud o 100% de Oferta de Valor')
                  : t('hero.infographicTooltipReady', 'Genera tu presentación ejecutiva')
              }
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
                canGenerateInfographic
                  ? 'bg-[#0B1F36] hover:bg-[#133256] text-white shadow-sm'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {generandoPdf ? (
                <SpinnerGap size={17} className="animate-spin" />
              ) : (
                <FilePdf size={17} weight="duotone" className={canGenerateInfographic ? 'text-[#00B4B8]' : 'text-slate-500'} />
              )}
              <span>{generandoPdf ? t('hero.processing', 'Procesando...') : t('hero.infographicCta', 'Infografía Ejecutiva')}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
