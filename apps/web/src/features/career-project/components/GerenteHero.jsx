// features/career-project/components/GerenteHero.jsx
// Cabecera ejecutiva editorial (DESIGN.md: Calma Ejecutiva, cero eyebrow pills, cero cajas anidadas).
import { useTranslation } from 'react-i18next'
import { CheckCircle, FilePdf, Play, SpinnerGap } from '@phosphor-icons/react'
import { PILARES } from '../constants'
import { calcularResumenFinanciero, normalizeFinanzas } from '../../finance/calculos'

export default function GerenteHero({
  generandoPdf,
  handleClickGenerarInfografia,
  pct = 0,
  porPilar = {},
  data = {},
  perfil = null,
  saved = false,
  saving = false,
  onOpenVideoGuide,
}) {
  const { t } = useTranslation('career')
  const clampedPct = Math.max(0, Math.min(100, Number(pct) || 0))
  const canGenerateInfographic = clampedPct >= 50 || porPilar?.oferta === 100

  // 4 indicadores estratégicos relevantes (en línea, sin cajas anidadas)
  const completedCount = PILARES.filter((p) => (porPilar?.[p.id] || 0) >= 100).length
  const wefFitPct = data?.autoconocimiento?.competencias_v2?.overall_fit_pct
  const horasSem = Object.values((data?.semana?.bloques) || {}).filter(Boolean).length * 2

  const runwayDisplay = (() => {
    const finRaw = data?.finanzas
    if (finRaw?.optOut) {
      return t('hero.metrics.runwayPrivate', 'Privado')
    }
    if (finRaw?.completado || (Array.isArray(finRaw?.egresosFijos) && finRaw.egresosFijos.length > 0)) {
      const f = normalizeFinanzas(finRaw, data?.recursos, perfil?.pais_prestaciones || perfil?.pais || '')
      const res = calcularResumenFinanciero(f)
      if (res.flujoPositivoNormal) {
        return t('hero.metrics.runwayPositive', 'Flujo positivo')
      }
      if (res.runwayNormalMeses !== null) {
        return t('hero.metrics.runwayMonths', {
          months: res.runwayNormalMeses,
          defaultValue: `${res.runwayNormalMeses} meses`,
        })
      }
    }
    return t('hero.metrics.tbd', 'Por definir')
  })()

  return (
    <header className="bg-white border-b border-[#0B1F36]/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* Izquierda: Identidad directa, barra de progreso única e indicadores relevantes */}
          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F36] tracking-tight leading-tight">
                  {t('hero.hubTitle', 'Mi Proyecto Laboral')}
                </h1>

                <div className="min-h-[24px] flex items-center" aria-live="polite">
                  {saving && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5B6D]">
                      <SpinnerGap size={13} className="animate-spin text-[#00B4B8]" />
                      {t('hero.syncing', 'Sincronizando en la nube...')}
                    </span>
                  )}
                  {!saving && saved && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#007A7D]">
                      <CheckCircle size={13} weight="fill" />
                      {t('hero.savedSecure', 'Guardado al día')}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm sm:text-[15px] text-[#4A5B6D] mt-1.5 max-w-2xl leading-relaxed">
                {t('hero.hubSubtitle', 'Tu mapa estratégico de transición. Avanza un pilar a la vez con total claridad.')}
              </p>
            </div>

            {/* Progreso global sereno */}
            <div className="max-w-lg space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold text-[#4A5B6D]">
                  {t('hero.globalProgress', 'Progreso global')}
                </span>
                <span className="text-lg font-bold text-[#0B1F36] tabular-nums">
                  {clampedPct}%
                </span>
              </div>
              <div className="h-1.5 bg-[#0B1F36]/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#00B4B8] rounded-full transition-all duration-500"
                  style={{ width: `${clampedPct}%` }}
                />
              </div>
            </div>

            {/* 4 indicadores relevantes en línea separados por divisores finos */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-0.5 text-xs sm:text-[13px] text-[#4A5B6D]">
              <div>
                {t('hero.metrics.pillarsLabel', 'Pilares:')}{' '}
                <strong className="font-semibold text-[#0B1F36] tabular-nums">
                  {t('hero.metrics.pillarsValue', {
                    done: completedCount,
                    total: PILARES.length,
                    defaultValue: `${completedCount} de ${PILARES.length} completos`,
                  })}
                </strong>
              </div>
              <span className="text-[#0B1F36]/20" aria-hidden="true">|</span>
              <div>
                {t('hero.metrics.wefLabel', 'Ajuste WEF:')}{' '}
                <strong className="font-semibold text-[#0B1F36] tabular-nums">
                  {wefFitPct != null ? `${Math.round(Number(wefFitPct))}%` : t('hero.metrics.pending', 'Pendiente')}
                </strong>
              </div>
              <span className="text-[#0B1F36]/20" aria-hidden="true">|</span>
              <div>
                {t('hero.metrics.runwayLabel', 'Oxígeno financiero:')}{' '}
                <strong className="font-semibold text-[#0B1F36] tabular-nums">{runwayDisplay}</strong>
              </div>
              <span className="text-[#0B1F36]/20" aria-hidden="true">|</span>
              <div>
                {t('hero.metrics.weeklyLabel', 'Dedicación:')}{' '}
                <strong className="font-semibold text-[#0B1F36] tabular-nums">
                  {horasSem > 0
                    ? t('hero.metrics.weeklyValue', { hours: horasSem, defaultValue: `${horasSem} h/sem` })
                    : t('hero.metrics.tbd', 'Por definir')}
                </strong>
              </div>
            </div>
          </div>

          {/* Derecha: Infografía Ejecutiva + Ancla de Video Guía justo debajo */}
          <div className="w-full lg:w-[320px] shrink-0 space-y-2.5">
            <button
              type="button"
              onClick={handleClickGenerarInfografia}
              disabled={generandoPdf}
              title={
                !canGenerateInfographic
                  ? t('hero.infographicTooltipDisabled', 'Requiere 50% de completitud o 100% de Oferta de Valor')
                  : t('hero.infographicTooltipReady', 'Genera tu presentación ejecutiva')
              }
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl font-semibold text-sm bg-[#0B1F36] hover:bg-[#133256] text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {generandoPdf ? (
                <SpinnerGap size={17} className="animate-spin text-[#00B4B8]" />
              ) : (
                <FilePdf size={18} weight="duotone" className="text-[#00B4B8]" />
              )}
              <span>{generandoPdf ? t('hero.processing', 'Procesando...') : t('hero.infographicCta', 'Infografía Ejecutiva')}</span>
            </button>

            {onOpenVideoGuide && (
              <button
                type="button"
                data-testid="video-guide-anchor"
                onClick={onOpenVideoGuide}
                className="group w-full min-h-[56px] flex items-center gap-3 p-2 pr-3.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F4F8FB] border border-[#0B1F36]/12 transition-colors text-left cursor-pointer"
              >
                <div className="relative w-20 h-12 rounded-lg bg-[#0B1F36] shrink-0 overflow-hidden flex items-center justify-center">
                  <svg className="absolute inset-0 w-full h-full opacity-50" viewBox="0 0 80 48" fill="none">
                    <path d="M10 38 C28 20, 52 20, 70 38" stroke="#00B4B8" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                  <span className="relative z-10 w-7 h-7 rounded-full bg-white text-[#0B1F36] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Play size={12} weight="fill" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0B1F36] group-hover:text-[#007A7D] transition-colors truncate">
                      {t('hero.videoGuide.title', 'Video guía · Cómo funciona')}
                    </span>
                    <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">1:30</span>
                  </div>
                  <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                    {t('hero.videoGuide.subtitle', 'Recorrido por tus 6 pilares')}
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
