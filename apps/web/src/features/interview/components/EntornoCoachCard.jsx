// features/interview/components/EntornoCoachCard.jsx
// Coach de Entorno de Videollamada (2 niveles):
// - Nivel 1 ($0, 100% local en navegador): iluminación/contraluz + ruido ambiental.
// - Nivel 2 (opcional con opt-in explícito): Claude Haiku Vision sobre 1 fotograma efímero sin almacenamiento.
import { Trans, useTranslation } from 'react-i18next'
import {
  Sun, Waveform, Sparkle, ShieldCheck, Spinner, CheckCircle, WarningCircle, ArrowClockwise,
} from '@phosphor-icons/react'
import '../constants'

const ESTADO_STYLE = {
  ok:       { dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  atencion: { dot: 'bg-amber-500',   pill: 'bg-amber-50 text-amber-700 border-amber-200' },
  mejorar:  { dot: 'bg-rose-500',    pill: 'bg-rose-50 text-rose-700 border-rose-200' },
}

export default function EntornoCoachCard({
  camaraActiva,
  entornoLocal,
  entornoIA,
  loadingEntornoLocal,
  loadingEntornoIA,
  errorEntorno,
  onCheckLocal,
  onCheckIA,
}) {
  const { t } = useTranslation('interview')
  if (!camaraActiva && !entornoIA && !entornoLocal) return null

  const luz = entornoLocal?.luz
  const ruido = entornoLocal?.ruido

  const luzLabel = luz?.estadoLuz
    ? t(`environment.light.${luz.estadoLuz}.label`, { defaultValue: luz.label })
    : luz?.label
  const luzSuggestion = luz?.estadoLuz
    ? t(`environment.light.${luz.estadoLuz}.suggestion`, { defaultValue: luz.sugerencia })
    : luz?.sugerencia

  const ruidoLabel = ruido?.estadoRuido
    ? t(`environment.noise.${ruido.estadoRuido}.label`, { defaultValue: ruido.label })
    : ruido?.label
  const ruidoSuggestion = ruido?.estadoRuido
    ? t(`environment.noise.${ruido.estadoRuido}.suggestion`, { defaultValue: ruido.sugerencia })
    : ruido?.sugerencia

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-800">{t('environmentCard.title')}</span>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {t('environmentCard.privateBadge')}
          </span>
        </div>

        {camaraActiva && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onCheckLocal}
              disabled={loadingEntornoLocal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-50 border border-slate-200 text-slate-700 hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
            >
              {loadingEntornoLocal
                ? <Spinner size={13} className="animate-spin" />
                : <ArrowClockwise size={13} weight="bold" />}
              {loadingEntornoLocal ? t('environmentCard.measuring') : t('environmentCard.checkLocal')}
            </button>

            <button
              type="button"
              onClick={onCheckIA}
              disabled={loadingEntornoIA}
              title={t('environmentCard.aiTooltip')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-50"
            >
              {loadingEntornoIA
                ? <Spinner size={13} className="animate-spin" />
                : <Sparkle size={13} weight="fill" />}
              {loadingEntornoIA ? t('environmentCard.analyzingAi') : t('environmentCard.checkAi')}
            </button>
          </div>
        )}
      </div>

      {/* Lecturas Nivel 1 — Local ($0) */}
      {(luz || ruido) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {luz && (
            <div className={`rounded-xl border px-3 py-2.5 text-xs ${ESTADO_STYLE[luz.estado]?.pill || ESTADO_STYLE.ok.pill}`}>
              <div className="flex items-center gap-1.5 font-bold">
                <Sun size={14} weight="duotone" />
                <span>{luzLabel}</span>
              </div>
              <p className="text-[11px] mt-1 opacity-90 leading-snug">{luzSuggestion}</p>
            </div>
          )}
          {ruido && (
            <div className={`rounded-xl border px-3 py-2.5 text-xs ${ESTADO_STYLE[ruido.estado]?.pill || ESTADO_STYLE.ok.pill}`}>
              <div className="flex items-center gap-1.5 font-bold">
                <Waveform size={14} weight="duotone" />
                <span>{ruidoLabel}</span>
              </div>
              <p className="text-[11px] mt-1 opacity-90 leading-snug">{ruidoSuggestion}</p>
            </div>
          )}
        </div>
      )}

      {/* Aviso de privacidad para Nivel 2 opt-in */}
      {camaraActiva && !entornoIA && !loadingEntornoIA && (
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <ShieldCheck size={13} weight="fill" className="text-emerald-600 shrink-0" />
          <span>
            <Trans i18nKey="interview:environmentCard.privacyNotice" components={{ strong: <strong /> }} />
          </span>
        </p>
      )}

      {errorEntorno && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {errorEntorno}
        </p>
      )}

      {/* Resultado Nivel 2 — Claude Vision (Fondo, Iluminación, Encuadre) */}
      {entornoIA && (
        <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/80 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                <Sparkle size={14} weight="fill" className="text-indigo-600" />
                {t('environmentCard.aiResultsTitle')}
              </p>
              {entornoIA.resumen && (
                <p className="text-xs text-indigo-900/80 mt-0.5 leading-snug">{entornoIA.resumen}</p>
              )}
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700 shrink-0">
              {entornoIA.estado_general
                ? t(`environmentCard.status.${entornoIA.estado_general}`, { defaultValue: entornoIA.estado_general })
                : t('environmentCard.reviewedDefault')}
            </span>
          </div>

          {Array.isArray(entornoIA.items) && entornoIA.items.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {entornoIA.items.map((item, idx) => {
                const st = ESTADO_STYLE[item.estado] || ESTADO_STYLE.atencion
                return (
                  <div key={idx} className="bg-white rounded-xl border border-slate-200/80 p-2.5 space-y-1">
                    <div className="flex items-center gap-1.5">
                      {item.estado === 'ok'
                        ? <CheckCircle size={13} weight="fill" className="text-emerald-600 shrink-0" />
                        : <WarningCircle size={13} weight="fill" className={item.estado === 'mejorar' ? 'text-rose-500 shrink-0' : 'text-amber-500 shrink-0'} />}
                      <span className="text-[11px] font-bold text-slate-800">{item.categoria}</span>
                      <span className={`w-1.5 h-1.5 rounded-full ml-auto ${st.dot}`} />
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">{item.sugerencia}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
