// Sección Ikigai 2.0 (Test MaxDiff 24 pantallas + Diagrama Venn SVG + Arquetipo + Talent Stack WEF 2027)
// Diseñada bajo DESIGN.md ("Calma Ejecutiva y Claridad Humana"): paleta luminosa, Elms Sans, Mobile-First >=48px.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  ArrowCounterClockwise,
  ArrowDown,
  ArrowRight,
  Compass,
  Lock,
  ShieldCheck,
  Target,
} from '@phosphor-icons/react'
import { assessmentsApi } from './api'
import IkigaiVennDiagram from './IkigaiVennDiagram'
import IkigaiWizard from './IkigaiWizard'

export default function IkigaiSection({
  userId,
  existingDrafts = {},
  canNavigateGated = false,
  onSubStepChange,
  onApplyDrafts,
  onAssessmentSaved,
  onScrollToValueProp,
}) {
  const { t, i18n } = useTranslation('career')
  const navigate = useNavigate()

  const [view, setView] = useState('loading') // 'loading' | 'intro' | 'wizard' | 'results'
  const [assessment, setAssessment] = useState(null)
  const [instrument, setInstrument] = useState(null)
  const [loadingWizard, setLoadingWizard] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmApplyMode, setConfirmApplyMode] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await assessmentsApi.getLatestIkigai()
        if (!active) return
        if (res?.assessment) {
          setAssessment(res.assessment)
          setView('results')
        } else {
          setView('intro')
        }
      } catch {
        if (active) setView('intro')
      }
    })()
    return () => {
      active = false
    }
  }, [i18n.language])

  const startWizard = async () => {
    if (loadingWizard) return
    setLoadingWizard(true)
    try {
      const loc = i18n.language === 'en' ? 'en' : 'es'
      const data = await assessmentsApi.getIkigaiQuestions(loc)
      setInstrument(data)
      setView('wizard')
    } catch (e) {
      toast.error(e?.message || t('ikigaiV2.errors.loadQuestions', 'No pudimos cargar el test Ikigai 2.0.'))
    } finally {
      setLoadingWizard(false)
    }
  }

  const handleSubmitWizard = async ({ answers, durationSeconds }) => {
    setSubmitting(true)
    try {
      const loc = i18n.language === 'en' ? 'en' : 'es'
      const res = await assessmentsApi.submitIkigai({
        locale: loc,
        durationSeconds,
        answers,
      })
      if (res?.assessment) {
        setAssessment(res.assessment)
        onAssessmentSaved?.(res)
        setView('results')
        toast.success(t('ikigaiV2.toast.completed', 'Tu mapa Ikigai 2.0 quedó listo. Ahora revísalo y hazlo tuyo abajo.'))
        return true
      }
      return false
    } catch (e) {
      toast.error(e?.message || t('ikigaiV2.errors.submit', 'No pudimos guardar tu test Ikigai 2.0.'))
      return false
    } finally {
      setSubmitting(false)
    }
  }

  const hasNonEmptyReflections = ['ikigai_amas', 'ikigai_bueno', 'ikigai_necesita', 'ikigai_pagar'].some(
    (k) => String(existingDrafts?.[k] || '').trim().length >= 20
  )

  const handleApplyClick = () => {
    if (!assessment?.quadrantDrafts) return
    if (hasNonEmptyReflections && !confirmApplyMode) {
      setConfirmApplyMode(true)
      return
    }
    onApplyDrafts?.(assessment.quadrantDrafts, assessment.triggerQuestions, { mode: 'replace' })
    setConfirmApplyMode(false)
    toast.success(t('ikigaiV2.toast.draftApplied', 'Borrador aplicado a tus 4 cajas de reflexión.'))
  }

  const handleRouteNavigate = (routeType) => {
    const dest = routeType === 'corporate' ? '/jobs' : '/emprendimiento'
    if (!canNavigateGated) {
      toast(t('ikigaiV2.routes.lockedHint', 'Se habilitará al completar tu Proyecto Laboral al 100%.'))
      return
    }
    navigate(dest)
  }

  if (view === 'loading') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-5 text-sm text-slate-500">
        {t('ikigaiV2.loading', 'Cargando tu diagnóstico Ikigai 2.0…')}
      </div>
    )
  }

  if (view === 'wizard' && instrument) {
    return (
      <IkigaiWizard
        instrument={instrument}
        userId={userId}
        submitting={submitting}
        onCancel={() => setView(assessment ? 'results' : 'intro')}
        onSubmit={handleSubmitWizard}
        onSubStepChange={onSubStepChange}
      />
    )
  }

  if (view === 'results' && assessment) {
    const arch = assessment.archetypeMeta || {}
    const stack = assessment.talentStack || {}
    const clusters = Array.isArray(stack.clusters) ? stack.clusters : []
    const routes = Array.isArray(assessment.careerRoutes) ? assessment.careerRoutes : []

    return (
      <div className="space-y-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        {/* Encabezado de resultado */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/80">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#007A7D] bg-[#EBF8F8] border border-[#99E2E4] px-3 py-1 rounded-full mb-2">
              <Compass size={14} weight="fill" />
              <span>{t('ikigaiV2.results.badge', 'Mapa Ikigai 2.0 · WEF 2027')}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-[#0B1F36]">
              {arch.name || assessment.archetype}
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">{arch.tagline}</p>
          </div>

          <button
            type="button"
            onClick={startWizard}
            disabled={loadingWizard}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 bg-[#FAF9F6] hover:bg-slate-100 text-xs font-semibold text-[#0B1F36] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowCounterClockwise size={15} />
            <span>{t('ikigaiV2.results.retakeBtn', 'Volver a realizar test')}</span>
          </button>
        </div>

        {/* Venn SVG + Arquetipo y Talent Stack WEF 2027 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6">
            <IkigaiVennDiagram
              pillarScores={assessment.pillarScores}
              intersections={assessment.intersections}
            />
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#007A7D]">
                {t('ikigaiV2.results.insightTitle', 'Síntesis estratégica')}
              </p>
              <p className="text-sm text-[#0B1F36] leading-relaxed">
                {assessment.executiveInsight || arch.description}
              </p>
              {arch.superpower && (
                <p className="text-xs text-slate-600 pt-1">
                  <strong className="text-[#0B1F36]">{t('ikigaiV2.results.superpowerLabel', 'Tu palanca:')}</strong>{' '}
                  {arch.superpower}
                </p>
              )}
              {arch.watchout && (
                <p className="text-xs text-slate-600">
                  <strong className="text-[#0B1F36]">{t('ikigaiV2.results.watchoutLabel', 'Punto a cuidar:')}</strong>{' '}
                  {arch.watchout}
                </p>
              )}
            </div>

            {/* Talent Stack WEF 2027 Cap. 4 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B1F36]">
                  {t('ikigaiV2.results.talentStackTitle', 'Talent Stack de Transición WEF 2027')}
                </h4>
                {stack.crossReferencedWithCompetencies && (
                  <span className="text-[11px] font-semibold text-[#007A7D] bg-[#EBF8F8] px-2.5 py-0.5 rounded-full">
                    {t('ikigaiV2.results.crossRefBadge', 'Cruzado con Competencias 2.0')}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {clusters.map((c) => (
                  <div key={c.id}>
                    <div className="flex justify-between text-xs font-semibold text-[#0B1F36] mb-1">
                      <span>{c.label}</span>
                      <span className="tabular-nums text-[#007A7D]">{c.score}%</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, Number(c.score || 0)))}%`,
                          backgroundColor: c.id === 'ai_data' ? '#00B4B8' : c.id === 'human' ? '#007A7D' : '#0B1F36',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3 Rutas Concretas + Puentes */}
        {routes.length > 0 && (
          <div className="space-y-3 pt-1">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B1F36]">
              {t('ikigaiV2.results.routesTitle', '3 rutas concretas sugeridas')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {routes.map((route) => {
                const isCorp = route.type === 'corporate'
                const btnLabel = isCorp
                  ? t('ikigaiV2.routes.openJobs', 'Explorar vacantes')
                  : t('ikigaiV2.routes.openEntrepreneurship', 'Ver Emprendimiento')
                return (
                  <div
                    key={route.type}
                    className="rounded-xl border border-slate-200 bg-[#FAF9F6] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#007A7D]">
                          {t(`ikigaiV2.routes.types.${route.type}`, route.type)}
                        </span>
                        {route.affinityPct != null && (
                          <span className="text-xs font-bold text-[#0B1F36] tabular-nums">
                            {route.affinityPct}%
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#0B1F36] leading-snug">{route.title}</p>
                      <p className="text-xs text-slate-600 leading-relaxed">{route.rationale}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRouteNavigate(route.type)}
                      className={`min-h-[48px] w-full px-3 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        canNavigateGated
                          ? 'bg-white border-slate-300 text-[#0B1F36] hover:border-[#00B4B8] hover:text-[#007A7D]'
                          : 'bg-slate-100 border-slate-200 text-slate-500'
                      }`}
                    >
                      {!canNavigateGated && <Lock size={13} />}
                      <span>{btnLabel}</span>
                      {canNavigateGated && <ArrowRight size={13} />}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Puente hacia Reflexión Personal Editable + Oferta de Valor */}
        <div className="rounded-xl border border-[#99E2E4] bg-[#F4F8FB] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-xl">
            <p className="text-sm font-bold text-[#0B1F36]">
              {t('ikigaiV2.results.reflectionStepTitle', 'Paso final: haz tuyo tu Ikigai antes de guardar')}
            </p>
            <p className="text-xs text-slate-600">
              {t(
                'ikigaiV2.results.reflectionStepDesc',
                'Aplica este borrador en tus 4 cajas editables y respóndete las preguntas detonadoras con tus propias palabras.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!confirmApplyMode ? (
              <button
                type="button"
                onClick={handleApplyClick}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-[#0B1F36] hover:bg-[#132E4E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowDown size={15} />
                <span>{t('ikigaiV2.results.applyDraftBtn', 'Aplicar borrador a mis 4 reflexiones')}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApplyDrafts?.(assessment.quadrantDrafts, assessment.triggerQuestions, { mode: 'fillEmpty' })
                    setConfirmApplyMode(false)
                    toast.success(t('ikigaiV2.toast.draftFilledEmpty', 'Completamos solo tus cajas vacías.'))
                  }}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-[#0B1F36] hover:bg-slate-50 cursor-pointer"
                >
                  {t('ikigaiV2.results.applyEmptyOnlyBtn', 'Solo cajas vacías')}
                </button>
                <button
                  type="button"
                  onClick={handleApplyClick}
                  className="min-h-[48px] px-3 py-2 rounded-xl bg-[#007A7D] text-white text-xs font-bold cursor-pointer"
                >
                  {t('ikigaiV2.results.applyReplaceBtn', 'Reemplazar las 4')}
                </button>
              </div>
            )}

            {onScrollToValueProp && (
              <button
                type="button"
                onClick={onScrollToValueProp}
                className="min-h-[48px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1F36] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Target size={14} className="text-[#007A7D]" />
                <span>{t('ikigaiV2.results.toValuePropBtn', 'Ir a Oferta de Valor')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Vista introductoria (calma ejecutiva DESIGN.md)
  return (
    <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#007A7D] bg-[#EBF8F8] border border-[#99E2E4] px-3 py-1 rounded-full">
            <Compass size={14} weight="fill" />
            <span>{t('ikigaiV2.intro.badge', 'Ikigai 2.0 · Elección Forzada MaxDiff (~6-8 min)')}</span>
          </div>
          <h3 className="text-lg font-bold text-[#0B1F36]">
            {t('ikigaiV2.intro.title', 'Descubre tu mapa de propósito sin respuestas obvias')}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {t(
              'ikigaiV2.intro.desc',
              'En 24 pantallas rápidas elegirás lo que más y menos va contigo. Calculamos tu Diagrama Venn, tu Arquetipo Profesional y tu Talent Stack WEF 2027 para darte un borrador editable.'
            )}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600">
        <ShieldCheck size={18} className="text-[#007A7D] shrink-0 mt-0.5" />
        <span>
          {t(
            'ikigaiV2.intro.privacy',
            'Confidencial para ti: tus elecciones individuales nunca se comparten con RR. HH. Al finalizar podrás editar cada cuadrante con tus propias palabras.'
          )}
        </span>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={startWizard}
          disabled={loadingWizard}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#132E4E] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
        >
          <span>
            {loadingWizard
              ? t('ikigaiV2.intro.loadingBtn', 'Preparando evaluación…')
              : t('ikigaiV2.intro.startBtn', 'Iniciar evaluación Ikigai 2.0')}
          </span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
}
