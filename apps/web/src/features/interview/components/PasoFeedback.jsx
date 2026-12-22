// features/interview/components/PasoFeedback.jsx
// PASO 3 — Evaluación y feedback final + Comunicación y Presencia (WPM, muletillas)
// + Reproductor local de video/audio grabado por pregunta para autoevaluación.
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import {
  Trophy, CheckCircle, Target, Star, ArrowLeft,
  VideoCamera, DownloadSimple, Timer, ChatCircleDots, ShieldCheck,
  Lightbulb, Info,
} from '@phosphor-icons/react'
import HelpBadge from '../../../components/common/HelpBadge'
import ScoreRing from './ScoreRing'
import Estrellas from './Estrellas'
import EntornoCoachCard from './EntornoCoachCard'
import '../constants'
import { formatearDuracion } from '../speechMetrics'
import { useEntrevistaCtx } from '../EntrevistaContext'

const RITMO_CLS = {
  optimo:    'bg-emerald-50 text-emerald-700 border-emerald-200',
  rapido:    'bg-amber-50 text-amber-700 border-amber-200',
  lento:     'bg-blue-50 text-blue-700 border-blue-200',
  sin_datos: 'bg-slate-50 text-slate-600 border-slate-200',
}

export default function PasoFeedback() {
  const { t } = useTranslation('interview')
  const {
    evaluacion, cargo, empresa, guardadoEnPipeline, preguntas,
    grabaciones, metricasEntrega, resumenEntrega, descargarClip,
    entornoLocal, entornoIA,
    reiniciar, navigate,
  } = useEntrevistaCtx()

  const [clipsAbiertos, setClipsAbiertos] = useState({})
  const toggleClip = (idx) => setClipsAbiertos((prev) => ({ ...prev, [idx]: !prev[idx] }))
  const totalClips = Object.keys(grabaciones || {}).length
  const ritmoKey = resumenEntrega?.estadoRitmoGlobal || 'sin_datos'
  const ritmoCls = RITMO_CLS[ritmoKey] || RITMO_CLS.sin_datos
  const ritmoLabel = t(`feedback.paceBadge.${ritmoKey}`, { defaultValue: t('feedback.paceBadge.sin_datos') })

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-2 bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
        <h2 className="text-base font-bold text-gray-800 flex items-center gap-2">
          {t('feedback.title')}
          <HelpBadge id="entrevista.feedback" />
        </h2>
      </div>

      {/* Score */}
      <div className="card flex flex-col sm:flex-row items-center gap-6">
        <ScoreRing score={evaluacion.puntuacion} />
        <div className="flex-1 text-center sm:text-left">
          <div className="flex items-center gap-2 justify-center sm:justify-start mb-2">
            <Trophy size={20} weight="duotone" className="text-amber-500" />
            <p className="text-lg font-bold text-gray-900">{t('feedback.resultTitle')}</p>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">{evaluacion.resumen}</p>
          <div className="flex items-center gap-2 mt-3 justify-center sm:justify-start flex-wrap">
            <p className="text-xs text-gray-500">{t('feedback.roleLabel')} <strong className="text-gray-700">{cargo}</strong></p>
            {empresa && <><span className="text-gray-300">·</span><p className="text-xs text-gray-500">{empresa}</p></>}
            {guardadoEnPipeline && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                {t('feedback.savedBadge')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Comunicación y Presencia (métricas locales + aviso de privacidad de clips) */}
      {resumenEntrega && (
        <div className="card space-y-4 border-indigo-100 bg-gradient-to-br from-white to-indigo-50/30">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <ChatCircleDots size={18} weight="duotone" className="text-indigo-600" />
              {t('feedback.deliveryTitle')}
            </h3>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${ritmoCls}`}>
              {ritmoLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-xl border border-slate-100 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('feedback.avgPaceLabel')}</p>
              <p className="text-xl font-black text-slate-800 mt-1">
                {resumenEntrega.wpmPromedio ? `${resumenEntrega.wpmPromedio} ${t('feedback.wpmUnit')}` : '—'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">{t('feedback.optimalPaceHint')}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-100 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('feedback.avgDurationLabel')}</p>
              <p className="text-xl font-black text-slate-800 mt-1">
                {resumenEntrega.duracionPromedioSeg ? formatearDuracion(resumenEntrega.duracionPromedioSeg) : '—'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">{t('feedback.idealStarHint')}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-100 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('feedback.fillerWordsLabel')}</p>
              <p className={`text-xl font-black mt-1 ${resumenEntrega.totalMuletillas === 0 ? 'text-emerald-600' : resumenEntrega.totalMuletillas <= 3 ? 'text-amber-600' : 'text-rose-600'}`}>
                {resumenEntrega.totalMuletillas}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                {resumenEntrega.topMuletillas.length > 0
                  ? resumenEntrega.topMuletillas.map((m) => `${m.termino} (${m.count})`).join(' · ')
                  : t('feedback.cleanDelivery')}
              </p>
            </div>
          </div>

          {totalClips > 0 && (
            <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
              <ShieldCheck size={16} weight="fill" className="text-emerald-600 shrink-0" />
              <span>
                <Trans
                  i18nKey="interview:feedback.localClipsBanner"
                  values={{ count: totalClips }}
                  components={{ strong: <strong /> }}
                />
              </span>
            </div>
          )}
        </div>
      )}

      {/* Resumen de entorno en cámara (si el candidato realizó el check durante la sala) */}
      {(entornoLocal || entornoIA) && (
        <EntornoCoachCard
          camaraActiva={false}
          entornoLocal={entornoLocal}
          entornoIA={entornoIA}
        />
      )}

      {/* Evaluación por secciones (nueva estructura) */}
      {evaluacion.secciones && evaluacion.secciones.length > 0 ? (
        <div className="space-y-4">
          {evaluacion.secciones.map((sec, idx) => (
            <div key={idx} className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">{sec.titulo}</h3>
                <span className={`text-sm font-bold px-3 py-1 rounded-full ${
                  sec.puntuacion >= 8 ? 'bg-green-100 text-green-700' :
                  sec.puntuacion >= 6 ? 'bg-amber-100 text-amber-700' :
                  'bg-red-100 text-red-600'
                }`}>
                  {sec.puntuacion}/10
                </span>
              </div>
              <p className="text-sm text-gray-700 mb-4 leading-relaxed">{sec.feedback}</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-600 mb-2 flex items-center gap-1">
                    <CheckCircle size={14} weight="fill" /> {t('feedback.strengths')}
                  </p>
                  <ul className="space-y-1.5">
                    {sec.fortalezas?.map((f, i) => (
                      <li key={i} className="text-xs text-gray-600 flex gap-2">
                        <span className="text-emerald-500 shrink-0 mt-0.5">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-600 mb-2 flex items-center gap-1">
                    <Target size={14} weight="fill" /> {t('feedback.areasToImprove')}
                  </p>
                  <ul className="space-y-1.5">
                    {sec.areas_mejora?.map((m, i) => (
                      <li key={i} className="text-xs text-gray-600 flex gap-2">
                        <span className="text-amber-500 shrink-0 mt-0.5">→</span>
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="card">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
              <CheckCircle size={16} weight="fill" className="text-green-500" /> {t('feedback.strengths')}
            </h3>
            <ul className="space-y-2">
              {evaluacion.fortalezas?.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm text-gray-600">
                  <span className="text-green-500 shrink-0 mt-0.5">✓</span>{f}
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
              <Target size={16} weight="fill" className="text-amber-500" /> {t('feedback.areasToImprove')}
            </h3>
            <ul className="space-y-2">
              {evaluacion.areas_mejora?.map((a, i) => (
                <li key={i} className="flex gap-2 text-sm text-gray-600">
                  <span className="text-amber-500 shrink-0 mt-0.5">→</span>{a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Recomendaciones */}
      <div className="card">
        <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
          <Star size={16} weight="duotone" className="text-primary" /> {t('feedback.recommendations')}
        </h3>
        <ul className="space-y-2">
          {evaluacion.recomendaciones?.map((r, i) => (
            <li key={i} className="flex gap-2 text-sm text-gray-600 py-2 border-b border-gray-50 last:border-0">
              <span className="shrink-0 font-bold text-primary text-xs mt-0.5">{i + 1}.</span>{r}
            </li>
          ))}
        </ul>
      </div>

      {/* Detalle por pregunta + reproductor local de video/audio */}
      {evaluacion.detalle?.length > 0 && (
        <div className="card">
          <h3 className="text-sm font-bold text-gray-800 mb-4">{t('feedback.perQuestionTitle')}</h3>
          <div className="space-y-4">
            {evaluacion.detalle.map((d, i) => {
              const clip = grabaciones?.[i]
              const met = metricasEntrega?.[i]
              const abierto = Boolean(clipsAbiertos[i])
              return (
                <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-semibold text-gray-800 flex-1">{i + 1}. {d.pregunta || preguntas[i]?.pregunta}</p>
                    <Estrellas n={d.calificacion || 3} />
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">{d.comentario}</p>

                  {d.referencia_cv && (
                    <div className="rounded-xl bg-sky-50/90 border border-sky-200 p-3 space-y-1">
                      <p className="text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
                        <Lightbulb size={14} weight="fill" className="text-sky-600 shrink-0" />
                        {t('feedback.cvReferenceTitle')}
                      </p>
                      <p className="text-xs text-sky-950/85 leading-relaxed">{d.referencia_cv}</p>
                    </div>
                  )}

                  {/* Pills de entrega + controles de clip grabado */}
                  {(met?.duracionSeg > 0 || met?.totalMuletillas > 0 || clip) && (
                    <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-gray-200/70">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {met?.duracionSeg > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                            <Timer size={11} /> {formatearDuracion(met.duracionSeg)}
                          </span>
                        )}
                        {met?.wpm && (
                          <span className="text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                            {met.wpm} {t('feedback.wpmUnit')}
                          </span>
                        )}
                        {met?.totalMuletillas > 0 && (
                          <span className="text-[10px] font-semibold bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.5 rounded-full">
                            {t('feedback.fillerCount', { count: met.totalMuletillas })}
                          </span>
                        )}
                      </div>

                      {clip && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleClip(i)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors"
                          >
                            <VideoCamera size={13} weight="fill" />
                            {abierto
                              ? t('feedback.hideRecording')
                              : (clip.tieneVideo ? t('feedback.watchVideo') : t('feedback.listenAudio'))}
                          </button>
                          <button
                            type="button"
                            onClick={() => descargarClip(i, cargo)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:border-primary hover:text-primary px-2.5 py-1 rounded-lg transition-colors"
                          >
                            <DownloadSimple size={13} weight="bold" />
                            {t('feedback.downloadClip')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {met?.consejos?.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {met.consejos.map((c, ci) => (
                        <li key={ci} className="text-[11px] text-indigo-700">• {c}</li>
                      ))}
                    </ul>
                  )}

                  {clip && abierto && (
                    <div className="pt-2">
                      {clip.tieneVideo ? (
                        <video
                          src={clip.url}
                          controls
                          playsInline
                          className="w-full max-w-md rounded-xl border border-slate-200 bg-black shadow-xs"
                        />
                      ) : (
                        <audio src={clip.url} controls className="w-full max-w-md" />
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Confirmación visible de reporte guardado en Mis Documentos */}
      {guardadoEnPipeline && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <CheckCircle size={20} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm font-medium text-emerald-900 leading-relaxed">
              {t('feedback.reportSavedBanner')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/mis-cvs?tab=reportes')}
            className="text-xs font-bold text-emerald-800 underline hover:text-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('feedback.viewInMyDocs')}
          </button>
        </div>
      )}

      {/* Acciones */}
      <div className="flex gap-3 flex-wrap">
        <button onClick={reiniciar}
          className="flex-1 border border-primary text-primary font-semibold py-3 rounded-xl hover:bg-primary/5 transition-colors flex items-center justify-center gap-2">
          <ArrowLeft size={16} weight="bold" /> {t('feedback.newInterview')}
        </button>
        <button onClick={() => navigate('/mis-cvs?tab=reportes')}
          className="flex-1 bg-primary text-white font-semibold py-3 rounded-xl hover:bg-primary/90 transition-colors">
          {t('feedback.viewInMyDocs')}
        </button>
      </div>

      {/* Disclaimer de simulación */}
      <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-[11px] text-slate-500 leading-relaxed">
        <Info size={14} weight="duotone" className="text-slate-400 shrink-0 mt-0.5" />
        <p>{t('disclaimer')}</p>
      </div>
    </div>
  )
}
