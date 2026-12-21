// features/interview/components/PasoEntrevista.jsx
// PASO 2 — Sala de Entrevista 2.0 estilo Videollamada:
// Avatar SVG reactivo al audio real (Web Audio API) + Cámara local opcional del candidato
// (100% privada en memoria) + Transcripción STT/texto + Feedback inmediato.
import { Trans, useTranslation } from 'react-i18next'
import {
  SpeakerHigh, SpeakerSimpleSlash, Spinner, ArrowRight,
  Microphone, MicrophoneSlash, ChatText, CheckCircle,
  VideoCamera, VideoCameraSlash, ShieldCheck, Record,
  Lightbulb, Info,
} from '@phosphor-icons/react'
import HelpBadge from '../../../components/common/HelpBadge'
import Estrellas from './Estrellas'
import BrowserPermisoHelp from './BrowserPermisoHelp'
import AvatarEntrevistador from './AvatarEntrevistador'
import EntornoCoachCard from './EntornoCoachCard'
import { getEntrevistadorMeta } from '../constants'
import { formatearDuracion } from '../speechMetrics'
import { useEntrevistaCtx } from '../EntrevistaContext'

export default function PasoEntrevista() {
  const { t } = useTranslation('interview')
  const {
    preguntaActual, preguntaIdx, preguntas, progreso, entrevistador,
    hablando, nivelVoz, leerEnVoz, muted, toggleMute,
    loadingFeedbackInm, feedbackInmediato, avanzarTraseFeedback,
    escuchando, toggleEscucha, esBrave, inputRespuesta, setInputRespuesta,
    respuestaCorta, setRespuestaCorta, MIN_CHARS, textareaRef, validarRespuesta,
    guardarRespuesta, finalizarEntrevista, setPreguntaIdx, siguientePregunta,
    tipoFeedback, loadingEval,
    camaraActiva, camaraError, grabando, duracionActual, grabaciones,
    attachPreview, activarCamara, desactivarCamara,
    entornoLocal, entornoIA, loadingEntornoLocal, loadingEntornoIA, errorEntorno,
    analizarEntornoLocal, analizarEntornoConIA,
  } = useEntrevistaCtx()

  const meta = getEntrevistadorMeta(entrevistador)
  const displayName = meta.nombre.replace(/®/g, '')
  const roleShort = t(`interviewers.${meta.value}.roleShort`, { defaultValue: meta.rolCorto })
  const clipActual = grabaciones?.[preguntaIdx]

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm">
        <h2 className="text-base font-bold text-gray-800 flex items-center gap-2">
          {t('room.title')}
          <HelpBadge id="entrevista.entrevista" />
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (camaraActiva ? desactivarCamara() : activarCamara())}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              camaraActiva
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-primary hover:text-primary'
            }`}
          >
            {camaraActiva ? <VideoCamera size={15} weight="fill" /> : <VideoCameraSlash size={15} />}
            {camaraActiva ? t('room.cameraActive') : t('room.activateCamera')}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? t('room.unmuteTitle') : t('room.muteTitle')}
            aria-pressed={muted}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              muted
                ? 'bg-amber-50 border-amber-200 text-amber-700'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-primary hover:text-primary'
            }`}
          >
            {muted ? <SpeakerSimpleSlash size={15} weight="duotone" /> : <SpeakerHigh size={15} weight="duotone" />}
            {muted ? t('room.muted') : t('room.voiceActive')}
          </button>
        </div>
      </div>

      {/* Progreso */}
      <div>
        <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
          <span>{t('room.questionProgress', { current: preguntaIdx + 1, total: preguntas.length })}</span>
          <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] uppercase tracking-wide
            ${preguntaActual.tipo === 'tecnica' ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-purple-50 text-purple-600 border border-purple-100'}`}>
            {preguntaActual.tipo === 'tecnica' ? t('room.questionTypeTechnical') : t('room.questionTypeSoft')}
          </span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
          <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${progreso}%` }} />
        </div>
      </div>

      {/* Stage estilo Videollamada: Entrevistador Avatar + Cámara local del candidato */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 items-stretch">
        <AvatarEntrevistador
          entrevistador={entrevistador}
          hablando={hablando}
          escuchando={escuchando}
          nivelVoz={nivelVoz}
        />

        {/* Panel de cámara local del candidato (100% privado) */}
        <div className="rounded-2xl border border-slate-200 bg-slate-900 overflow-hidden flex flex-col justify-between min-h-[240px] relative shadow-sm">
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-black/40 border-b border-white/10 z-10">
            <span className="text-[11px] font-semibold text-white/85">{t('room.yourCamera')}</span>
            {grabando && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-300 bg-rose-500/20 border border-rose-400/40 px-2 py-0.5 rounded-full animate-pulse">
                <Record size={11} weight="fill" className="text-rose-400" />
                {t('room.recPrefix')} {formatearDuracion(duracionActual)}
              </span>
            )}
          </div>

          <div className="flex-1 flex items-center justify-center relative bg-slate-950">
            {camaraActiva ? (
              <video
                ref={attachPreview}
                autoPlay
                muted
                playsInline
                className="w-full h-full min-h-[200px] max-h-[260px] object-cover -scale-x-100 bg-black"
              />
            ) : (
              <div className="p-5 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center mx-auto text-white/60">
                  <VideoCameraSlash size={24} weight="duotone" />
                </div>
                <p className="text-xs text-white/80 font-medium">
                  {t('room.cameraPrompt')}
                </p>
                <button
                  type="button"
                  onClick={activarCamara}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-colors"
                >
                  <VideoCamera size={14} weight="fill" />
                  {t('room.turnOnCamera')}
                </button>
              </div>
            )}
          </div>

          <div className="px-3.5 py-2 bg-black/45 border-t border-white/10 flex items-center gap-1.5 text-[10px] text-emerald-300/90">
            <ShieldCheck size={13} weight="fill" className="shrink-0" />
            <span>{t('room.localRecordingBadge')}</span>
          </div>
        </div>
      </div>

      {camaraError && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
          {camaraError}
        </p>
      )}

      {/* Coach de entorno en cámara: Nivel 1 local ($0) + Nivel 2 opt-in (Claude Vision) */}
      <EntornoCoachCard
        camaraActiva={camaraActiva}
        entornoLocal={entornoLocal}
        entornoIA={entornoIA}
        loadingEntornoLocal={loadingEntornoLocal}
        loadingEntornoIA={loadingEntornoIA}
        errorEntorno={errorEntorno}
        onCheckLocal={analizarEntornoLocal}
        onCheckIA={analizarEntornoConIA}
      />

      {/* Pregunta actual (subtítulo sincronizado con el avatar) */}
      <div className="card border-l-4 border-primary">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <p className="text-xs font-bold text-primary uppercase tracking-wider">{t('room.interviewerAsks', { name: displayName })}</p>
          <button
            type="button"
            onClick={() => leerEnVoz(preguntaActual.pregunta)}
            disabled={muted}
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <SpeakerHigh size={14} weight="duotone" />
            {t('room.replayQuestion')}
          </button>
        </div>
        <p className="text-base font-semibold text-gray-800 leading-snug">{preguntaActual.pregunta}</p>
      </div>

      {/* Feedback inmediato (si aplica) */}
      {loadingFeedbackInm && (
        <div className="card flex items-center gap-3 py-4">
          <Spinner size={18} className="animate-spin text-primary shrink-0" />
          <p className="text-sm text-gray-500">{t('room.analyzingAnswer')}</p>
        </div>
      )}

      {feedbackInmediato && !loadingFeedbackInm && (
        <div className="card border-l-4 border-primary space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-gray-800">{t('room.immediateFeedbackTitle', { name: displayName, role: roleShort })}</p>
            <Estrellas n={feedbackInmediato.calificacion || 3} />
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">{feedbackInmediato.comentario}</p>

          {feedbackInmediato.referencia_cv && (
            <div className="rounded-xl bg-sky-50/90 border border-sky-200 p-3.5 space-y-1">
              <p className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                <Lightbulb size={15} weight="fill" className="text-sky-600 shrink-0" />
                {t('room.cvReferenceTitle')}
              </p>
              <p className="text-xs text-sky-950/85 leading-relaxed">{feedbackInmediato.referencia_cv}</p>
            </div>
          )}

          <button onClick={avanzarTraseFeedback}
            className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
            {preguntaIdx + 1 >= preguntas.length ? t('room.seeFinalEval') : t('room.nextQuestion')}
            <ArrowRight size={16} weight="bold" />
          </button>
        </div>
      )}

      {/* Respuesta del usuario */}
      {!feedbackInmediato && (
        <div className="card space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold text-gray-600">{t('room.yourAnswer')}</p>
              {clipActual && !grabando && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  {t('room.clipSaved', {
                    media: clipActual.tieneVideo ? t('room.mediaVideo') : t('room.mediaAudio'),
                    duration: formatearDuracion(clipActual.duracionSeg),
                  })}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {escuchando && (
                <span className="text-xs text-red-500 font-medium flex items-center gap-1 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block"></span>
                  {t('room.listening')}{grabando ? ` · ${formatearDuracion(duracionActual)}` : '...'}
                </span>
              )}
              <button
                type="button"
                onClick={toggleEscucha}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  escuchando
                    ? 'bg-red-500 text-white shadow-lg shadow-red-200'
                    : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'
                }`}
              >
                {escuchando ? <MicrophoneSlash size={16} weight="fill" /> : <Microphone size={16} weight="duotone" />}
                {escuchando ? t('room.stopMic') : (camaraActiva ? t('room.speakAndRecord') : t('room.answerByVoice'))}
              </button>
            </div>
          </div>

          {esBrave && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
              <Trans i18nKey="interview:room.braveNotice" components={{ strong: <strong /> }} />
            </p>
          )}

          <textarea ref={textareaRef} value={inputRespuesta}
            onChange={e => { setInputRespuesta(e.target.value); setRespuestaCorta(false) }} rows={5}
            placeholder={t('room.answerPlaceholder')}
            className={`w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none bg-gray-50
              ${respuestaCorta ? 'border-amber-400 ring-1 ring-amber-300' : 'border-gray-200'}`} />

          {respuestaCorta && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-1.5">
              <span className="shrink-0 mt-0.5">⚠</span>
              {t('room.shortAnswer', { min: MIN_CHARS })}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            {tipoFeedback === 'pregunta' ? (
              <>
                <button
                  type="button"
                  onClick={siguientePregunta}
                  disabled={loadingFeedbackInm}
                  className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loadingFeedbackInm
                    ? <><Spinner size={15} className="animate-spin" /> {t('room.evaluatingAnswer')}</>
                    : <><ChatText size={16} weight="duotone" /> {t('room.seeFeedback')}</>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!validarRespuesta()) return
                    const nuevas = guardarRespuesta()
                    if (preguntaIdx + 1 >= preguntas.length) finalizarEntrevista(nuevas)
                    else { setPreguntaIdx(i => i + 1); setInputRespuesta(nuevas[preguntaIdx + 1] || ''); setTimeout(() => leerEnVoz(preguntas[preguntaIdx + 1].pregunta), 300) }
                  }}
                  disabled={loadingFeedbackInm}
                  className="border border-slate-300 text-slate-600 text-sm font-semibold px-4 py-2.5 rounded-xl hover:border-primary hover:text-primary transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  {preguntaIdx + 1 >= preguntas.length ? t('room.finish') : <>{t('room.skip')} <ArrowRight size={14} weight="bold" /></>}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!validarRespuesta()) return
                  const nuevas = guardarRespuesta()
                  if (preguntaIdx + 1 >= preguntas.length) finalizarEntrevista(nuevas)
                  else { setPreguntaIdx(i => i + 1); setInputRespuesta(nuevas[preguntaIdx + 1] || ''); setTimeout(() => leerEnVoz(preguntas[preguntaIdx + 1].pregunta), 300) }
                }}
                disabled={loadingFeedbackInm}
                className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {preguntaIdx + 1 >= preguntas.length ? <><CheckCircle size={16} weight="fill" /> {t('room.finishInterview')}</> : <>{t('room.next')} <ArrowRight size={15} weight="bold" /></>}
              </button>
            )}
          </div>

          <BrowserPermisoHelp />
        </div>
      )}

      {/* Terminar antes */}
      <button onClick={() => finalizarEntrevista()} disabled={loadingEval}
        className="w-full text-xs text-gray-400 hover:text-gray-600 transition-colors py-2">
        {loadingEval ? <span className="flex items-center justify-center gap-2"><Spinner size={14} className="animate-spin" /> {t('room.evaluating')}</span> : t('room.endEarly')}
      </button>

      {/* Disclaimer de simulación */}
      <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-[11px] text-slate-500 leading-relaxed">
        <Info size={14} weight="duotone" className="text-slate-400 shrink-0 mt-0.5" />
        <p>{t('disclaimer')}</p>
      </div>
    </div>
  )
}
