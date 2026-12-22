import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { DownloadSimple, ArrowClockwise, CheckCircle, Lightbulb, Target, Compass } from '@phosphor-icons/react'
import { generarPdf } from '../../../utils/pdf'

export default function ConsultingTab({ plan, readiness, onGenerate, generating, error }) {
  const { t } = useTranslation('modules')
  const [enfoque, setEnfoque] = useState('')
  const [downloading, setDownloading] = useState(false)
  const pdfRef = useRef(null)

  const handleDownloadPdf = async () => {
    if (!pdfRef.current) return
    setDownloading(true)
    try {
      await generarPdf(pdfRef.current, {
        filename: t('entrepreneurship.consulting.filename'),
        margin: 10,
        format: 'a4',
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner si falta CV/Autoconocimiento */}
      {readiness && !readiness.hasProfileContext && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lightbulb size={20} weight="duotone" className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">{t('entrepreneurship.consulting.banner.title')}</p>
              <p className="text-xs text-amber-800/80 mt-0.5">
                {t('entrepreneurship.consulting.banner.body')}
              </p>
            </div>
          </div>
          <Link
            to="/proyecto-laboral"
            className="text-xs font-bold text-amber-900 bg-white border border-amber-300 px-3 py-2 rounded-xl hover:bg-amber-100 transition-colors shrink-0 text-center"
          >
            {t('entrepreneurship.consulting.banner.cta')}
          </Link>
        </div>
      )}

      {/* Generador */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Compass size={20} weight="duotone" className="text-teal-600" />
              {t('entrepreneurship.consulting.title')}
            </h2>
            <p className="text-sm text-slate-600">
              <Trans i18nKey="entrepreneurship.consulting.subtitle" ns="modules" components={{ b: <strong /> }} />
            </p>
          </div>
          {plan && (
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors shrink-0 disabled:opacity-50"
            >
              <DownloadSimple size={16} weight="bold" />
              {downloading ? t('entrepreneurship.consulting.generatingPdf') : t('entrepreneurship.consulting.downloadPdf')}
            </button>
          )}
        </div>

        {!plan ? (
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={enfoque}
              onChange={(e) => setEnfoque(e.target.value)}
              maxLength={500}
              placeholder={t('entrepreneurship.consulting.focusPlaceholder')}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="button"
              onClick={() => onGenerate(enfoque)}
              disabled={generating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-primary text-white hover:opacity-95 transition-opacity disabled:opacity-50 shrink-0 cursor-pointer"
            >
              {generating ? (
                <>
                  <ArrowClockwise size={16} className="animate-spin" />
                  {t('entrepreneurship.consulting.generating')}
                </>
              ) : (
                <>
                  <Compass size={16} weight="bold" />
                  {t('entrepreneurship.consulting.generate')}
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-[#FAF9F6] border border-[#0B1F36]/10 px-4 py-3 text-xs text-[#4A5B6D] leading-relaxed">
            {t('entrepreneurship.consulting.oneTimeNote')}
          </div>
        )}

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
      </div>

      {/* Resultado */}
      {plan && (
        <div ref={pdfRef} className="space-y-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="border-b border-slate-100 pb-4">
            <span className="text-[10px] font-black uppercase tracking-widest text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-full">
              {t('entrepreneurship.consulting.badge')}
            </span>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed font-medium">
              {plan.resumen_posicionamiento}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5">
            {(plan.temas || []).map((tema, idx) => (
              <div key={idx} style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                      {t('entrepreneurship.consulting.lineLabel', { index: idx + 1, industry: tema.nicho_industria })}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 mt-0.5">{tema.titulo}</h3>
                  </div>
                  <span className="text-xs font-semibold bg-white border border-slate-200 text-slate-700 px-3 py-1 rounded-full">
                    {tema.modelo_pricing}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200/80">
                    <p className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                      <Target size={14} className="text-teal-600" /> {t('entrepreneurship.consulting.criticalProblem')}
                    </p>
                    <p className="leading-relaxed">{tema.problema_critico}</p>
                  </div>
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200/80">
                    <p className="font-bold text-slate-900 mb-1">{t('entrepreneurship.consulting.idealClient')}</p>
                    <p className="leading-relaxed">{tema.cliente_ideal_icp}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-bold text-slate-900 mb-1.5">{t('entrepreneurship.consulting.deliverables')}</p>
                    <ul className="space-y-1 text-slate-700">
                      {(tema.entregables_clave || []).map((e, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle size={14} weight="fill" className="text-teal-600 shrink-0 mt-0.5" />
                          <span>{e}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 mb-1.5">{t('entrepreneurship.consulting.validation')}</p>
                    <ul className="space-y-1 text-slate-700">
                      {(tema.validacion_sin_inversion || []).map((v, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="font-bold text-indigo-600">{i + 1}.</span>
                          <span>{v}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {tema.plan_30_60_90 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200/70 text-xs">
                    <div className="bg-white rounded-xl p-3 border border-slate-200/70">
                      <p className="font-extrabold text-teal-700 uppercase text-[10px]">{t('entrepreneurship.consulting.days30')}</p>
                      <p className="mt-1 text-slate-700 leading-snug">{tema.plan_30_60_90.dias_30}</p>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-slate-200/70">
                      <p className="font-extrabold text-indigo-700 uppercase text-[10px]">{t('entrepreneurship.consulting.days60')}</p>
                      <p className="mt-1 text-slate-700 leading-snug">{tema.plan_30_60_90.dias_60}</p>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-slate-200/70">
                      <p className="font-extrabold text-emerald-700 uppercase text-[10px]">{t('entrepreneurship.consulting.days90')}</p>
                      <p className="mt-1 text-slate-700 leading-snug">{tema.plan_30_60_90.dias_90}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <p className="text-[11px] text-slate-500">
            {t('entrepreneurship.consulting.startingPointNote')}
          </p>
        </div>
      )}
    </div>
  )
}
