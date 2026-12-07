import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckCircle,
  DownloadSimple,
  Lightbulb,
  Lock,
  Robot,
  ShieldCheck,
  ThumbsUp,
  WarningCircle,
} from '@phosphor-icons/react'
import { exitPulseApi } from '../placements/exitPulseApi'
import { generarPdf } from '../../utils/pdf'

const DIM_KEYS = ['exitTreatment', 'leadership', 'culture', 'growth']

export default function IndicadorElviaPanel({ token, companyName = 'ELVIA', revision = 0 }) {
  const { t, i18n } = useTranslation('hrPortal')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const reportRef = useRef(null)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    setError('')
    exitPulseApi.getHrIndicador(token)
      .then((res) => {
        if (alive) setData(res)
      })
      .catch((err) => {
        if (alive) setError(err?.message || t('indicadorElvia.errors.load'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [token, revision, t])

  const handleAnalyze = async () => {
    if (!token || analyzing) return
    setAnalyzing(true)
    setError('')
    try {
      const lang = i18n.language?.startsWith('en') ? 'en' : 'es'
      const res = await exitPulseApi.analyzeHrIndicador(token, lang)
      setData((prev) => ({
        ...(prev || {}),
        insights: res.insights,
        canRefresh: false,
      }))
    } catch (err) {
      setError(err?.message || t('indicadorElvia.errors.analyze'))
    } finally {
      setAnalyzing(false)
    }
  }

  const handleExportPdf = async () => {
    if (!reportRef.current) return
    const safeSlug = String(companyName || 'elvia').replace(/[^a-zA-Z0-9_-]+/g, '_')
    await generarPdf(reportRef.current, {
      filename: `Indicador_ELVIA_${safeSlug}.pdf`,
      format: 'a4',
      margin: 10,
    })
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        {t('indicadorElvia.loading')}
      </div>
    )
  }

  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {error}
      </div>
    )
  }

  const unlocked = Boolean(data?.unlocked)
  const responseCount = Number(data?.responseCount || 0)
  const minRequired = Number(data?.minRequired || 5)
  const metrics = data?.metrics || {}
  const summary = data?.insights?.summary_json || null

  if (!unlocked) {
    const pct = Math.min(100, Math.round((responseCount / Math.max(1, minRequired)) * 100))
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center shrink-0">
            <Lock size={22} weight="duotone" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
              {t('indicadorElvia.locked.eyebrow')}
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              {t('indicadorElvia.locked.title')}
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
              {t('indicadorElvia.locked.desc', { count: responseCount, min: minRequired })}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>{t('indicadorElvia.locked.progressLabel')}</span>
            <span>{responseCount} / {minRequired}</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full bg-teal-700 rounded-full" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </section>
    )
  }

  const hasInsights = Boolean(summary && (summary.executive_summary || summary.praise_points?.length || summary.critical_points?.length))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
            {t('indicadorElvia.eyebrow')}
          </p>
          <h2 className="text-2xl font-bold text-slate-900 mt-0.5">
            {t('indicadorElvia.title')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('indicadorElvia.privacyBadge', { count: responseCount })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing || (hasInsights && !data?.canRefresh)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-900 disabled:opacity-50 transition cursor-pointer"
          >
            <Robot size={16} weight="duotone" />
            <span>
              {analyzing
                ? t('indicadorElvia.analyzingCta')
                : hasInsights && !data?.canRefresh
                  ? t('indicadorElvia.upToDateCta')
                  : t('indicadorElvia.analyzeCta')}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <DownloadSimple size={16} weight="bold" />
            <span>{t('indicadorElvia.exportPdf')}</span>
          </button>
        </div>
      </div>

      <div ref={reportRef} className="space-y-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        {/* Métricas globales */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#0B1F36] text-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
              {t('indicadorElvia.kpis.globalScore')}
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {metrics.overallScore} <span className="text-base font-normal text-white/70">/ 5.0</span>
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('indicadorElvia.kpis.enps')}
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {metrics.enps > 0 ? `+${metrics.enps}` : metrics.enps}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('indicadorElvia.kpis.sample')}
            </p>
            <p className="mt-2 text-3xl font-bold text-teal-800 tabular-nums">
              {responseCount}
            </p>
          </div>
        </div>

        {/* 4 Dimensiones */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900">{t('indicadorElvia.dimensionsTitle')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {DIM_KEYS.map((k) => {
              const score = Number(metrics.dimensions?.[k] || 0)
              const pct = Math.min(100, Math.round((score / 5) * 100))
              return (
                <div key={k} className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>{t(`indicadorElvia.dimensions.${k}`)}</span>
                    <span className="tabular-nums font-bold">{score} / 5</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-teal-700 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Síntesis IA */}
        {hasInsights ? (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck size={18} weight="duotone" className="text-teal-700" />
                <span>{t('indicadorElvia.aiTitle')}</span>
              </div>
              <span className="text-xs text-slate-500">
                {t('indicadorElvia.snapshotNote', { count: data.insights?.response_count_snapshot || responseCount })}
              </span>
            </div>

            {summary.executive_summary && (
              <p className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed">
                {summary.executive_summary}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                  <ThumbsUp size={15} weight="duotone" />
                  {t('indicadorElvia.praiseTitle')}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-800">
                  {(summary.praise_points || []).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle size={14} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                  <WarningCircle size={15} weight="duotone" />
                  {t('indicadorElvia.criticalTitle')}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-800">
                  {(summary.critical_points || []).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <WarningCircle size={14} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F4F8FB] p-4 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1F36]">
                  <Lightbulb size={15} weight="duotone" className="text-teal-700" />
                  {t('indicadorElvia.actionsTitle')}
                </p>
                <ul className="space-y-1.5 text-xs text-slate-800">
                  {(summary.hr_recommendations || []).map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-teal-700 font-bold">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-600">
            {t('indicadorElvia.noInsightsYet')}
          </div>
        )}
      </div>
    </div>
  )
}
