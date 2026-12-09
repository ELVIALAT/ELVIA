// features/competencies/CompetenciesSection.jsx
// Test Objetivo de Competencias Generales 2.0 (WEF Future of Jobs 2027 · Caps. 3-5)
// Reemplaza la selección manual de Power Skills dentro de PilarAutoconocimiento.
import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  ChartPolar, Table, ArrowRight, ArrowLeft, CheckCircle,
  ShieldCheck, Clock, ArrowsClockwise, Info, SpinnerGap,
} from '@phosphor-icons/react'
import { competenciesApi } from './api'
import { BAND_ORDER, inferBandFromRoleLevels, getLevelBadgeStyle, formatGap } from './bandUtils'
import CompetenciesRadarChart from './CompetenciesRadarChart'
import CompetencyDetailModal from './CompetencyDetailModal'

function getDraftKey(userId, band) {
  return `elvia_comp_v2_draft_${userId || 'anon'}_${band}`
}

export default function CompetenciesSection({
  data,
  perfilData,
  userId,
  onAssessmentComplete,
}) {
  const { t, i18n } = useTranslation('career')
  const detectedBand = inferBandFromRoleLevels(perfilData?.niveles_cargo || [])

  const [mode, setMode] = useState('loading') // 'loading' | 'intro' | 'wizard' | 'results'
  const [selectedBand, setSelectedBand] = useState(detectedBand)
  const [instrument, setInstrument] = useState(null)
  const [assessment, setAssessment] = useState(null)
  const [history, setHistory] = useState([])
  const [viewMode, setViewMode] = useState('table') // 'table' | 'radar'
  const [detailComp, setDetailComp] = useState(null)

  // Wizard state
  const [stepIdx, setStepIdx] = useState(0) // 0..13 = SJT, 14..20 = Ipsative
  const [sjtAnswers, setSjtAnswers] = useState({})
  const [ipsativeAnswers, setIpsativeAnswers] = useState({})
  const [loadingStep, setLoadingStep] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [loadError, setLoadError] = useState('')
  const startedAtRef = useRef(null)

  // Cargar última evaluación al montar o al cambiar idioma
  useEffect(() => {
    let active = true
    const loadLatest = async () => {
      setLoadError('')
      try {
        const res = await competenciesApi.getLatest()
        if (!active) return
        setHistory(Array.isArray(res?.history) ? res.history : [])
        if (res?.assessment) {
          setAssessment(res.assessment)
          setSelectedBand(res.assessment.band || detectedBand)
          setMode('results')
        } else {
          setAssessment(null)
          setSelectedBand(detectedBand)
          setMode('intro')
        }
      } catch (err) {
        if (!active) return
        setLoadError(err.message || '')
        setMode('intro')
      }
    }
    loadLatest()
    return () => { active = false }
  }, [i18n.language])

  // Si perfilData cambia y no hay evaluación aún, mantener banda sugerida alineada
  useEffect(() => {
    if (!assessment && mode === 'intro') {
      setSelectedBand(detectedBand)
    }
  }, [detectedBand, assessment, mode])

  const startWizard = async (bandToStart = selectedBand, { resetDraft = false } = {}) => {
    setLoadingStep(true)
    setLoadError('')
    try {
      const inst = await competenciesApi.getInstrument(bandToStart)
      setInstrument(inst)
      setSelectedBand(inst.band)

      const draftKey = getDraftKey(userId, inst.band)
      let restored = null
      if (!resetDraft) {
        try {
          const raw = sessionStorage.getItem(draftKey)
          if (raw) restored = JSON.parse(raw)
        } catch { restored = null }
      } else {
        sessionStorage.removeItem(draftKey)
      }

      setSjtAnswers(restored?.sjtAnswers || {})
      setIpsativeAnswers(restored?.ipsativeAnswers || {})
      setStepIdx(Number.isInteger(restored?.stepIdx) ? restored.stepIdx : 0)
      startedAtRef.current = Date.now()
      setMode('wizard')
    } catch (err) {
      toast.error(err.message || t('competencies.errors.loadInstrument', 'No pudimos cargar el test.'))
    } finally {
      setLoadingStep(false)
    }
  }

  // Persistir borrador automáticamente durante el wizard
  useEffect(() => {
    if (mode !== 'wizard' || !instrument) return
    try {
      sessionStorage.setItem(
        getDraftKey(userId, instrument.band),
        JSON.stringify({ stepIdx, sjtAnswers, ipsativeAnswers })
      )
    } catch { /* sin bloquear si storage falla */ }
  }, [mode, instrument, stepIdx, sjtAnswers, ipsativeAnswers, userId])

  const totalSjt = instrument?.sjt?.length || 14
  const totalIps = instrument?.ipsativeBlocks?.length || 7
  const totalSteps = totalSjt + totalIps
  const isSjtStep = stepIdx < totalSjt
  const currentSjt = isSjtStep ? instrument?.sjt?.[stepIdx] : null
  const currentIps = !isSjtStep ? instrument?.ipsativeBlocks?.[stepIdx - totalSjt] : null

  const canAdvance = (() => {
    if (!instrument) return false
    if (isSjtStep && currentSjt) {
      return Boolean(sjtAnswers[currentSjt.id])
    }
    if (!isSjtStep && currentIps) {
      const cur = ipsativeAnswers[currentIps.id]
      return Boolean(cur?.most && cur?.least && cur.most !== cur.least)
    }
    return false
  })()

  const handleIpsativePick = (blockId, role, itemKey) => {
    setIpsativeAnswers((prev) => {
      const cur = prev[blockId] || { most: '', least: '' }
      if (role === 'most') {
        return {
          ...prev,
          [blockId]: {
            most: itemKey,
            least: cur.least === itemKey ? '' : cur.least,
          },
        }
      }
      return {
        ...prev,
        [blockId]: {
          most: cur.most === itemKey ? '' : cur.most,
          least: itemKey,
        },
      }
    })
  }

  const handleSubmitWizard = async () => {
    if (!instrument || submitting) return
    setSubmitting(true)
    try {
      const durationSeconds = startedAtRef.current
        ? Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
        : null

      const res = await competenciesApi.submit({
        band: instrument.band,
        sjtAnswers,
        ipsativeAnswers,
        durationSeconds,
        targetRole: perfilData?.cargo_objetivo || '',
        targetArea: Array.isArray(perfilData?.areas) ? (perfilData.areas[0] || '') : '',
      })

      try { sessionStorage.removeItem(getDraftKey(userId, instrument.band)) } catch {}
      setAssessment(res.assessment)
      setMode('results')
      setViewMode('table')
      toast.success(t('competencies.toasts.completed', 'Evaluación completada y Power Skills sincronizadas'))
      if (onAssessmentComplete && res.syncedAutoconocimiento) {
        onAssessmentComplete(res.syncedAutoconocimiento)
      }
    } catch (err) {
      toast.error(err.message || t('competencies.errors.submit', 'No pudimos guardar tu evaluación.'))
    } finally {
      setSubmitting(false)
    }
  }

  const bandCards = BAND_ORDER.map((id) => ({
    id,
    label: t(`competencies.bands.${id}.label`),
    roles: t(`competencies.bands.${id}.roles`),
    desc: t(`competencies.bands.${id}.desc`),
  }))

  // ── RENDER: LOADING ─────────────────────────────────────────────────────────
  if (mode === 'loading') {
    return (
      <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-6 flex items-center gap-3">
        <SpinnerGap size={22} className="text-[#007A7D] animate-spin shrink-0" />
        <p className="text-sm text-[#4A5B6D]">
          {t('competencies.loading', 'Cargando tu evaluación objetiva de competencias…')}
        </p>
      </div>
    )
  }

  // ── RENDER: INTRO ───────────────────────────────────────────────────────────
  if (mode === 'intro') {
    const legacySoft = Array.isArray(data?.soft_skills) ? data.soft_skills : []
    return (
      <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-5 sm:p-6 space-y-5 overflow-x-clip">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25">
                {t('competencies.intro.badge', 'Competencias 2.0 · WEF 2027')}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                <Clock size={14} weight="duotone" className="text-[#007A7D]" />
                {t('competencies.intro.duration', '8–10 min · 21 reactivos objetivos')}
              </span>
            </div>
            <h4 className="text-base sm:text-lg font-semibold text-[#0B1F36] tracking-tight">
              {t('competencies.intro.title', 'Evaluación objetiva de Power Skills y AI Readiness')}
            </h4>
            <p className="text-sm text-[#4A5B6D] mt-1 leading-relaxed">
              {t('competencies.intro.subtitle', 'Reemplaza la autoselección subjetiva con escenarios de juicio situacional y bloques de elección forzada calibrados al nivel de cargo que buscas.')}
            </p>
          </div>
        </div>

        {/* Selector de banda de perfil */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <p className="text-xs font-semibold text-[#0B1F36]">
              {t('competencies.intro.bandSelectorTitle', '1. Confirma tu banda de evaluación')}
            </p>
            <span className="text-[11px] text-[#007A7D] font-medium">
              {t('competencies.intro.suggestedTag', {
                band: t(`competencies.bands.${detectedBand}.label`),
                defaultValue: `Sugerida según tu Perfilador: ${t(`competencies.bands.${detectedBand}.label`)}`,
              })}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {bandCards.map((b) => {
              const active = selectedBand === b.id
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBand(b.id)}
                  className={`min-h-[48px] text-left rounded-xl p-3.5 border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FFFFFF] border-[#00B4B8] ring-1 ring-[#00B4B8]'
                      : 'bg-[#FFFFFF] border-[#0B1F36]/10 hover:border-[#0B1F36]/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0B1F36]">{b.label}</span>
                    {active && <CheckCircle size={17} weight="fill" className="text-[#007A7D] shrink-0" />}
                  </div>
                  <p className="text-[11px] font-medium text-[#007A7D] mt-0.5">{b.roles}</p>
                  <p className="text-xs text-[#64748B] mt-1 leading-snug">{b.desc}</p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Confidencialidad + compatibilidad legacy */}
        <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl px-4 py-3 flex items-start gap-3">
          <ShieldCheck size={18} weight="duotone" className="text-[#007A7D] shrink-0 mt-0.5" />
          <div className="text-xs text-[#4A5B6D] leading-relaxed">
            <span className="font-semibold text-[#0B1F36]">
              {t('competencies.intro.privacyTitle', 'Confidencial para ti:')}
            </span>{' '}
            {t('competencies.intro.privacyBody', 'Tus puntajes individuales son privados y nunca se comparten con RR. HH. Al finalizar, ELVIA actualiza automáticamente tus Power Skills verificadas y tu Reporte Ejecutivo.')}
            {legacySoft.length > 0 && (
              <span className="block mt-1 text-[#64748B]">
                {t('competencies.intro.legacyNotice', {
                  count: legacySoft.length,
                  defaultValue: `Tienes ${legacySoft.length} Power Skills previas; al completar este test se actualizarán con tus fortalezas verificadas.`,
                })}
              </span>
            )}
          </div>
        </div>

        {loadError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
            {loadError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          {assessment ? (
            <button
              type="button"
              onClick={() => setMode('results')}
              className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl border border-[#0B1F36]/15 bg-[#FFFFFF] text-[#0B1F36] font-medium text-sm hover:bg-[#F4F8FB] transition-colors cursor-pointer"
            >
              {t('competencies.intro.backToResults', 'Ver mis últimos resultados')}
            </button>
          ) : <div />}

          <button
            type="button"
            disabled={loadingStep}
            onClick={() => startWizard(selectedBand)}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#0B1F36] hover:bg-[#031D48] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loadingStep ? (
              <><SpinnerGap size={16} className="animate-spin" /> {t('competencies.intro.starting', 'Preparando test…')}</>
            ) : (
              <>{t('competencies.intro.startCta', 'Iniciar evaluación objetiva')} <ArrowRight size={16} weight="bold" /></>
            )}
          </button>
        </div>
      </div>
    )
  }

  // ── RENDER: WIZARD ──────────────────────────────────────────────────────────
  if (mode === 'wizard' && instrument) {
    const progressPct = Math.round(((stepIdx + 1) / totalSteps) * 100)
    const isLastStep = stepIdx === totalSteps - 1

    return (
      <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-6 space-y-5 overflow-x-clip">
        {/* Cabecera de progreso */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#007A7D]">
              {isSjtStep
                ? t('competencies.wizard.part1', 'Parte 1 de 2 · Juicio situacional')
                : t('competencies.wizard.part2', 'Parte 2 de 2 · Elección forzada')}
            </span>
            <span className="text-xs font-semibold text-[#0B1F36] tabular-nums">
              {t('competencies.wizard.stepCounter', {
                current: stepIdx + 1,
                total: totalSteps,
                defaultValue: `Pregunta ${stepIdx + 1} de ${totalSteps}`,
              })}
            </span>
          </div>
          <div className="h-1.5 bg-[#0B1F36]/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#00B4B8] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Paso SJT */}
        {isSjtStep && currentSjt && (
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-5 space-y-4">
            <p className="text-sm sm:text-base font-medium text-[#0B1F36] leading-relaxed">
              {currentSjt.scenario}
            </p>
            <div className="space-y-2.5">
              {currentSjt.options.map((opt) => {
                const selected = sjtAnswers[currentSjt.id] === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSjtAnswers((prev) => ({ ...prev, [currentSjt.id]: opt.key }))}
                    className={`w-full min-h-[48px] text-left rounded-xl p-3.5 border flex items-start gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EBF8F8] border-[#00B4B8] text-[#0B1F36]'
                        : 'bg-[#FAF9F6] border-[#0B1F36]/10 text-[#4A5B6D] hover:bg-[#F4F8FB]'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 uppercase ${
                      selected ? 'bg-[#0B1F36] text-white' : 'bg-[#FFFFFF] text-[#0B1F36] border border-[#0B1F36]/15'
                    }`}>
                      {opt.key}
                    </span>
                    <span className="text-sm leading-relaxed">{opt.text}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Paso Ipsativo */}
        {!isSjtStep && currentIps && (
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h4 className="text-sm sm:text-base font-semibold text-[#0B1F36]">
                {t('competencies.wizard.ipsativeTitle', 'De estas cuatro conductas profesionales, elige una que MÁS te define y una que MENOS te define hoy:')}
              </h4>
              <p className="text-xs text-[#64748B] mt-1">
                {t('competencies.wizard.ipsativeHint', 'Todas son valiosas; priorizar entre ellas reduce el sesgo de deseabilidad social.')}
              </p>
            </div>
            <div className="space-y-2.5">
              {currentIps.items.map((item) => {
                const cur = ipsativeAnswers[currentIps.id] || {}
                const isMost = cur.most === item.key
                const isLeast = cur.least === item.key
                return (
                  <div
                    key={item.key}
                    className={`rounded-xl p-3.5 border transition-colors ${
                      isMost
                        ? 'bg-[#EBF8F8] border-[#00B4B8]'
                        : isLeast
                          ? 'bg-[#F4F8FB] border-[#0B1F36]/25'
                          : 'bg-[#FAF9F6] border-[#0B1F36]/10'
                    }`}
                  >
                    <p className="text-sm text-[#0B1F36] leading-relaxed mb-3">{item.text}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleIpsativePick(currentIps.id, 'most', item.key)}
                        className={`min-h-[48px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          isMost
                            ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                            : 'bg-[#FFFFFF] text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#00B4B8]'
                        }`}
                      >
                        {t('competencies.wizard.mostBtn', 'Más me define')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleIpsativePick(currentIps.id, 'least', item.key)}
                        className={`min-h-[48px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          isLeast
                            ? 'bg-[#007A7D] text-white border-[#007A7D]'
                            : 'bg-[#FFFFFF] text-[#4A5B6D] border-[#0B1F36]/15 hover:border-[#0B1F36]/30'
                        }`}
                      >
                        {t('competencies.wizard.leastBtn', 'Menos me define')}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Navegación simétrica mobile-first */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => (stepIdx > 0 ? setStepIdx((i) => i - 1) : setMode('intro'))}
              className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-xl border border-[#0B1F36]/15 bg-[#FFFFFF] text-[#4A5B6D] hover:bg-[#F4F8FB] font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft size={15} weight="bold" />
              {stepIdx > 0
                ? t('competencies.wizard.prev', 'Anterior')
                : t('competencies.wizard.cancel', 'Cambiar banda')}
            </button>
          </div>

          {!isLastStep ? (
            <button
              type="button"
              disabled={!canAdvance}
              onClick={() => setStepIdx((i) => i + 1)}
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#031D48] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-45 transition-colors cursor-pointer"
            >
              {t('competencies.wizard.next', 'Siguiente')}
              <ArrowRight size={15} weight="bold" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canAdvance || submitting}
              onClick={handleSubmitWizard}
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0B1F36] hover:bg-[#031D48] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-45 transition-colors cursor-pointer"
            >
              {submitting ? (
                <><SpinnerGap size={16} className="animate-spin" /> {t('competencies.wizard.submitting', 'Calculando resultados…')}</>
              ) : (
                <>{t('competencies.wizard.finish', 'Finalizar evaluación')} <CheckCircle size={16} weight="bold" /></>
              )}
            </button>
          )}
        </div>
      </div>
    )
  }

  // ── RENDER: RESULTS ─────────────────────────────────────────────────────────
  const scores = Array.isArray(assessment?.scores) ? assessment.scores : []
  const verifiedSkills = Array.isArray(assessment?.verifiedPowerSkills) ? assessment.verifiedPowerSkills : []
  const plan30Days = Array.isArray(assessment?.plan30Days) ? assessment.plan30Days : []
  const bandLabel = assessment?.bandMeta?.label || t(`competencies.bands.${assessment?.band || 'ic'}.label`)
  const skillItemMap = t('skills.items', { returnObjects: true, defaultValue: {} })
  const trSkill = (s) => (skillItemMap && typeof skillItemMap === 'object' && skillItemMap[s]) || s

  return (
    <div className="space-y-5 overflow-x-clip">
      {/* Cabecera ejecutiva */}
      <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25">
                {t('competencies.results.badge', 'Resultados Competencias 2.0 · WEF 2027')}
              </span>
              <span className="text-xs text-[#64748B]">{bandLabel}</span>
            </div>
            <h4 className="text-base sm:text-lg font-semibold text-[#0B1F36]">
              {t('competencies.results.title', 'Tu perfil objetivo de competencias')}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => setMode('intro')}
            className="w-full sm:w-auto min-h-[48px] px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FFFFFF] text-[#0B1F36] hover:bg-[#F4F8FB] font-medium text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowsClockwise size={15} weight="bold" />
            {t('competencies.results.retake', 'Volver a evaluar')}
          </button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-3.5">
            <p className="text-[11px] text-[#64748B]">{t('competencies.results.kpiFit', 'Ajuste a banda')}</p>
            <p className="text-2xl font-bold text-[#0B1F36] tabular-nums mt-0.5">{assessment?.overallFitPct ?? 0}%</p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-3.5">
            <p className="text-[11px] text-[#64748B]">{t('competencies.results.kpiHuman', 'Power Skills humanas')}</p>
            <p className="text-2xl font-bold text-[#007A7D] tabular-nums mt-0.5">
              {Number(assessment?.humanCognitiveAvg || 0).toFixed(1)}<span className="text-xs font-normal text-[#64748B]">/10</span>
            </p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-3.5">
            <p className="text-[11px] text-[#64748B]">{t('competencies.results.kpiAi', 'AI & Data Readiness')}</p>
            <p className="text-2xl font-bold text-[#0B1F36] tabular-nums mt-0.5">
              {Number(assessment?.aiDataAvg || 0).toFixed(1)}<span className="text-xs font-normal text-[#64748B]">/10</span>
            </p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-3.5">
            <p className="text-[11px] text-[#64748B]">{t('competencies.results.kpiHistory', 'Evaluaciones')}</p>
            <p className="text-2xl font-bold text-[#4A5B6D] tabular-nums mt-0.5">{Math.max(history.length, 1)}</p>
          </div>
        </div>

        {/* Síntesis ejecutiva */}
        {assessment?.executiveSummary && (
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-4 space-y-1.5">
            <p className="text-sm text-[#0B1F36] leading-relaxed">{assessment.executiveSummary}</p>
            {assessment?.strengthsNarrative && (
              <p className="text-xs text-[#4A5B6D] leading-relaxed">{assessment.strengthsNarrative}</p>
            )}
          </div>
        )}

        {/* Power Skills verificadas auto-llenadas */}
        {verifiedSkills.length > 0 && (
          <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-4">
            <p className="text-xs font-semibold text-[#0B1F36] mb-2">
              {t('competencies.results.verifiedSkillsTitle', 'Power Skills verificadas integradas a tu perfil (CV, Oferta de Valor y Vacantes):')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {verifiedSkills.map((s) => (
                <span
                  key={s}
                  className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25"
                >
                  {trSkill(s)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Toggle Tabla | Gráfico de Radar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10"
          role="tablist"
          aria-label={t('competencies.results.viewToggleLabel', 'Vista de resultados')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`flex-1 sm:flex-initial min-h-[48px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[#0B1F36] text-white'
                : 'text-[#4A5B6D] hover:text-[#0B1F36]'
            }`}
          >
            <Table size={16} weight="duotone" />
            {t('competencies.results.tabTable', 'Tabla')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'radar'}
            onClick={() => setViewMode('radar')}
            className={`flex-1 sm:flex-initial min-h-[48px] px-4 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              viewMode === 'radar'
                ? 'bg-[#0B1F36] text-white'
                : 'text-[#4A5B6D] hover:text-[#0B1F36]'
            }`}
          >
            <ChartPolar size={16} weight="duotone" />
            {t('competencies.results.tabRadar', 'Gráfico de Radar')}
          </button>
        </div>
      </div>

      {/* Vista Tabla (Desktop tabla + Móvil tarjetas verticales) */}
      {viewMode === 'table' && (
        <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl overflow-hidden">
          {/* Desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F8FB] border-b border-[#0B1F36]/10 text-[11px] font-semibold text-[#4A5B6D]">
                  <th className="py-3 px-4">{t('competencies.table.competency', 'Competencia')}</th>
                  <th className="py-3 px-3">{t('competencies.table.domain', 'Dominio')}</th>
                  <th className="py-3 px-3 text-right">{t('competencies.table.score', 'Puntaje')}</th>
                  <th className="py-3 px-3 text-right">{t('competencies.table.expected', 'Esperado')}</th>
                  <th className="py-3 px-3 text-right">{t('competencies.table.gap', 'Brecha')}</th>
                  <th className="py-3 px-3">{t('competencies.table.level', 'Nivel')}</th>
                  <th className="py-3 px-4 text-right">{t('competencies.table.actions', 'Detalles')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B1F36]/10 text-sm">
                {scores.map((item) => {
                  const st = getLevelBadgeStyle(item.level)
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#0B1F36]">{item.name}</p>
                        <p className="text-[11px] text-[#64748B]">{item.wefRef}</p>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-[#4A5B6D]">
                        {item.category === 'ai_data'
                          ? t('competencies.categories.ai_data', 'AI & Data Readiness')
                          : t('competencies.categories.cognitive_human', 'Power Skill Humana')}
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-[#0B1F36] tabular-nums">
                        {Number(item.score).toFixed(1)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#007A7D] font-medium tabular-nums">
                        {Number(item.expected).toFixed(1)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-[#0B1F36] tabular-nums">
                        {formatGap(item.gap)}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full border ${st.bg} ${st.text} ${st.border}`}>
                          {t(`competencies.levels.${item.level}`, item.level)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailComp(item)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 bg-[#FFFFFF] hover:bg-[#F4F8FB] text-xs font-semibold text-[#0B1F36] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Info size={14} weight="duotone" className="text-[#007A7D]" />
                          {t('competencies.table.detailsBtn', 'Detalles')}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards (< 768px) */}
          <div className="md:hidden divide-y divide-[#0B1F36]/10">
            {scores.map((item) => {
              const st = getLevelBadgeStyle(item.level)
              return (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#0B1F36]">{item.name}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {item.category === 'ai_data'
                          ? t('competencies.categories.ai_data', 'AI & Data Readiness')
                          : t('competencies.categories.cognitive_human', 'Power Skill Humana')}
                      </p>
                    </div>
                    <span className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${st.bg} ${st.text} ${st.border}`}>
                      {t(`competencies.levels.${item.level}`, item.level)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 bg-[#FAF9F6] rounded-xl p-2.5 text-center">
                    <div>
                      <p className="text-[10px] text-[#64748B]">{t('competencies.table.score', 'Puntaje')}</p>
                      <p className="text-sm font-bold text-[#0B1F36] tabular-nums">{Number(item.score).toFixed(1)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#64748B]">{t('competencies.table.expected', 'Esperado')}</p>
                      <p className="text-sm font-bold text-[#007A7D] tabular-nums">{Number(item.expected).toFixed(1)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#64748B]">{t('competencies.table.gap', 'Brecha')}</p>
                      <p className="text-sm font-bold text-[#0B1F36] tabular-nums">{formatGap(item.gap)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailComp(item)}
                    className="w-full min-h-[48px] px-4 py-2 rounded-xl border border-[#0B1F36]/15 bg-[#FFFFFF] hover:bg-[#F4F8FB] text-sm font-medium text-[#0B1F36] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Info size={16} weight="duotone" className="text-[#007A7D]" />
                    {t('competencies.table.detailsBtn', 'Detalles')}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Vista Gráfico de Radar */}
      {viewMode === 'radar' && (
        <CompetenciesRadarChart
          scores={scores}
          onSelectCompetency={(comp) => setDetailComp(comp)}
        />
      )}

      {/* Plan de desarrollo a 30 días */}
      {plan30Days.length > 0 && (
        <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-5 space-y-3">
          <h4 className="text-sm font-semibold text-[#0B1F36]">
            {t('competencies.results.planTitle', 'Hoja de ruta recomendada (30 días)')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plan30Days.map((wk) => (
              <div key={wk.week} className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl p-3.5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0B1F36] text-white tabular-nums">
                    {t('competencies.results.weekLabel', { week: wk.week, defaultValue: `Semana ${wk.week}` })}
                  </span>
                  <span className="text-xs font-semibold text-[#007A7D] truncate">{wk.focus}</span>
                </div>
                <p className="text-xs text-[#4A5B6D] leading-relaxed">{wk.action}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal de Detalles */}
      <CompetencyDetailModal
        competency={detailComp}
        bandLabel={bandLabel}
        targetRole={perfilData?.cargo_objetivo || ''}
        onClose={() => setDetailComp(null)}
      />
    </div>
  )
}
