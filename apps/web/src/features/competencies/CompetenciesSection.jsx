// features/competencies/CompetenciesSection.jsx
// Test Objetivo de Competencias Generales 2.0 (WEF Future of Jobs 2027 · Caps. 3-5)
// Reemplaza la selección manual de Power Skills dentro de PilarAutoconocimiento.
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import {
  ChartPolar, Table, ArrowRight, ArrowLeft, CheckCircle,
  ShieldCheck, Clock, ArrowsClockwise, Info, SpinnerGap,
  CaretDown, TrendUp, SlidersHorizontal, CalendarCheck,
} from '@phosphor-icons/react'
import { NIVELES_CARGO } from '../career-project/constants'
import { competenciesApi } from './api'
import {
  BAND_ORDER,
  resolveAssessmentBands,
  getLevelBadgeStyle,
  formatGap,
  computeRecommendedWeeklyHours,
} from './bandUtils'
import CompetenciesRadarChart from './CompetenciesRadarChart'
import CompetencyDetailModal from './CompetencyDetailModal'

function getDraftKey(userId, band) {
  return `elvia_comp_v2_draft_${userId || 'anon'}_${band}`
}

function MethodologyAccordion({ t }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-xl overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
      >
        <span className="text-xs font-semibold text-[#0B1F36] flex items-center gap-2">
          <Info size={16} weight="duotone" className="text-[#007A7D] shrink-0" />
          {t('competencies.methodology.title', 'Metodología y sustento científico')}
        </span>
        <CaretDown
          size={15}
          weight="bold"
          className={`text-[#64748B] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-[#0B1F36]/10 space-y-2 text-xs text-[#4A5B6D] leading-relaxed">
          <p>
            <strong className="text-[#0B1F36]">{t('competencies.methodology.item1Title', 'Marco de competencias:')}</strong>{' '}
            {t('competencies.methodology.item1Body', 'Basado en el World Economic Forum Future of Jobs Report 2027 (Caps. 3–5) y el principio de Leadership Pipeline, diferenciando estándares por nivel de responsabilidad.')}
          </p>
          <p>
            <strong className="text-[#0B1F36]">{t('competencies.methodology.item2Title', 'Diseño anti-sesgo:')}</strong>{' '}
            {t('competencies.methodology.item2Body', 'Combina 14 escenarios de Juicio Situacional (70 %) y 7 bloques ipsativos de elección forzada en diseño balanceado BIBD (30 %) para reducir el sesgo de deseabilidad social.')}
          </p>
          <p>
            <strong className="text-[#0B1F36]">{t('competencies.methodology.item3Title', 'Scoring determinístico y alcance:')}</strong>{' '}
            {t('competencies.methodology.item3Body', 'Todos los puntajes y brechas se calculan de forma 100 % matemática en el servidor. Es una herramienta diagnóstica confidencial para tu desarrollo y preparación de entrevistas; no constituye una prueba clínica ni un filtro de contratación.')}
          </p>
        </div>
      )}
    </div>
  )
}

export default function CompetenciesSection({
  data,
  perfilData,
  userId,
  onAssessmentComplete,
  onUpdateCurrentRoleLevel,
  canOpenWeeklyHub = true,
  embedMode = 'full', // 'full' | 'autoconocimiento'
}) {
  const isAutoconocimiento = embedMode === 'autoconocimiento'
  const { t, i18n } = useTranslation('career')
  const navigate = useNavigate()
  const roleDict = t('catalogs.roleLevels', { returnObjects: true, defaultValue: {} })
  const trRole = (k) => (roleDict && typeof roleDict === 'object' && roleDict[k]) || k

  const resolvedBands = resolveAssessmentBands(perfilData)

  const [mode, setMode] = useState('loading') // 'loading' | 'intro' | 'wizard' | 'results'
  const [selectedBand, setSelectedBand] = useState(resolvedBands.currentBand)
  const [showManualBands, setShowManualBands] = useState(false)
  const [instrument, setInstrument] = useState(null)
  const [assessment, setAssessment] = useState(null)
  const [previousAssessment, setPreviousAssessment] = useState(null)
  const [actionProgress, setActionProgress] = useState([])
  const [daysUntilReassessment, setDaysUntilReassessment] = useState(30)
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
        setPreviousAssessment(res?.previousAssessment || null)
        setActionProgress(Array.isArray(res?.actionProgress) ? res.actionProgress : [])
        setDaysUntilReassessment(typeof res?.daysUntilReassessment === 'number' ? res.daysUntilReassessment : 30)
        if (res?.assessment) {
          setAssessment(res.assessment)
          setSelectedBand(res.assessment.band || resolvedBands.currentBand)
          setMode('results')
        } else {
          setAssessment(null)
          setSelectedBand(resolvedBands.currentBand)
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

  // Si perfilData cambia en intro, alinear banda sugerida al nivel actual
  useEffect(() => {
    if (mode === 'intro' && !showManualBands) {
      setSelectedBand(resolvedBands.currentBand)
    }
  }, [resolvedBands.currentBand, mode, showManualBands])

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

  useEffect(() => {
    if (mode !== 'wizard' || !instrument) return
    try {
      sessionStorage.setItem(
        getDraftKey(userId, instrument.band),
        JSON.stringify({ stepIdx, sjtAnswers, ipsativeAnswers })
      )
    } catch { /* sin bloquear */ }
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
        targetBand: resolvedBands.targetBand || null,
        sjtAnswers,
        ipsativeAnswers,
        durationSeconds,
        targetRole: perfilData?.cargo_objetivo || '',
        targetArea: Array.isArray(perfilData?.areas) ? (perfilData.areas[0] || '') : '',
      })

      try { sessionStorage.removeItem(getDraftKey(userId, instrument.band)) } catch {}
      if (assessment) setPreviousAssessment((prev) => prev || assessment)
      setAssessment(res.assessment)
      setActionProgress([])
      setDaysUntilReassessment(30)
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

  const handleToggleAction = async (payload) => {
    const saved = await competenciesApi.toggleAction(payload)
    setActionProgress((prev) => {
      const rest = (Array.isArray(prev) ? prev : []).filter(
        (r) => !(r.competency_id === saved.competency_id && r.action_key === saved.action_key)
      )
      return [...rest, saved]
    })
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
    const activeBandLabel = t(`competencies.bands.${selectedBand}.label`)
    const targetBandLabel = t(`competencies.bands.${resolvedBands.targetBand}.label`)
    const showTargetProjectionNotice =
      resolvedBands.targetRoles.length > 0 && resolvedBands.targetBand !== selectedBand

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

        {/* Selector rápido si aún no define Nivel de cargo actual en Perfilador */}
        {!resolvedBands.hasExplicitCurrent && onUpdateCurrentRoleLevel && (
          <div className="bg-[#FFFFFF] border border-[#00B4B8]/40 rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#0B1F36]">
              {t('competencies.intro.missingCurrentTitle', 'Para calibrar mejor tu evaluación, indica tu nivel de cargo actual:')}
            </p>
            <div className="flex flex-wrap gap-2">
              {NIVELES_CARGO.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => onUpdateCurrentRoleLevel(role)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#0B1F36]/15 bg-[#FAF9F6] text-[#0B1F36] hover:border-[#00B4B8] hover:bg-[#EBF8F8] transition-colors cursor-pointer"
                >
                  {trRole(role)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Anuncio contextual: Nivel actual evaluado + brechas hacia cargo objetivo */}
        <div className="bg-[#FFFFFF] border border-[#0B1F36]/15 border-l-4 border-l-[#00B4B8] rounded-xl p-4 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#007A7D]">
                {t('competencies.intro.contextEyebrow', 'Calibración automática de tu evaluación')}
              </p>
              <p className="text-sm font-semibold text-[#0B1F36] mt-0.5">
                {showTargetProjectionNotice
                  ? t('competencies.intro.contextJumpTitle', {
                      current: activeBandLabel,
                      target: targetBandLabel,
                      defaultValue: `Evaluación en tu nivel actual (${activeBandLabel}) + brechas hacia ${targetBandLabel}`,
                    })
                  : t('competencies.intro.contextAlignedTitle', {
                      current: activeBandLabel,
                      defaultValue: `Evaluación calibrada a tu nivel: ${activeBandLabel}`,
                    })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowManualBands((v) => !v)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#0B1F36]/15 text-xs font-medium text-[#4A5B6D] hover:text-[#0B1F36] hover:bg-[#FAF9F6] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <SlidersHorizontal size={14} weight="duotone" />
              {showManualBands
                ? t('competencies.intro.hideManualBand', 'Ocultar ajuste manual')
                : t('competencies.intro.showManualBand', 'Cambiar banda manualmente')}
            </button>
          </div>
          <p className="text-xs text-[#4A5B6D] leading-relaxed">
            {showTargetProjectionNotice
              ? t('competencies.intro.contextJumpBody', {
                  currentRole: resolvedBands.currentRole || activeBandLabel,
                  targetRole: resolvedBands.targetRoles.join(', '),
                  target: targetBandLabel,
                  defaultValue: `Con base en tu cargo actual (${resolvedBands.currentRole || activeBandLabel}), responderás dilemas de tu contexto real y calcularemos además tu preparación y brechas para dar el salto a ${targetBandLabel}.`,
                })
              : t('competencies.intro.contextAlignedBody', {
                  band: activeBandLabel,
                  defaultValue: `Los escenarios, competencias y puntajes esperados corresponden directamente a la banda ${activeBandLabel}.`,
                })}
          </p>
        </div>

        {/* Selector manual de banda (colapsado por defecto) */}
        {showManualBands && (
          <div>
            <p className="text-xs font-semibold text-[#0B1F36] mb-2">
              {t('competencies.intro.bandSelectorTitle', 'Selecciona manualmente una banda de evaluación')}
            </p>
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
        )}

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

        {/* Acordeón de metodología y sustento científico */}
        <MethodologyAccordion t={t} />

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
  const targetReadiness = assessment?.targetReadiness || null
  const targetBandLabel = assessment?.targetBandMeta?.label
    || (assessment?.targetBand ? t(`competencies.bands.${assessment.targetBand}.label`) : '')
  const totalActions = scores.length * 4
  const completedActions = (Array.isArray(actionProgress) ? actionProgress : []).filter((r) => r.completed).length
  const recHours = computeRecommendedWeeklyHours(scores)
  const skillItemMap = t('skills.items', { returnObjects: true, defaultValue: {} })
  const trSkill = (s) => (skillItemMap && typeof skillItemMap === 'object' && skillItemMap[s]) || s

  return (
    <div className="space-y-5 overflow-x-clip">
      <div className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/25">
                {t('competencies.results.badge', 'Resultados Competencias 2.0 · WEF 2027')}
              </span>
              <span className="text-xs text-[#64748B]">{bandLabel}</span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FFFFFF] text-[#0B1F36] border border-[#0B1F36]/10 tabular-nums">
                {t('competencies.results.checklistProgress', {
                  done: completedActions,
                  total: totalActions,
                  defaultValue: `${completedActions}/${totalActions} acciones`,
                })}
              </span>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                {daysUntilReassessment > 0
                  ? t('competencies.results.reassessInDays', {
                      days: daysUntilReassessment,
                      defaultValue: `Re-evaluación recomendada en ${daysUntilReassessment} días`,
                    })
                  : t('competencies.results.reassessReady', 'Listo para re-evaluar avance (30 días)')}
              </span>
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

        {/* Tarjeta de Salto hacia Nivel Objetivo (si aplica) */}
        {targetReadiness && (
          <div className="bg-[#FFFFFF] border border-[#00B4B8]/40 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendUp size={18} weight="duotone" className="text-[#007A7D] shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#007A7D]">
                    {t('competencies.results.targetReadiness.eyebrow', 'Proyección de crecimiento')}
                  </p>
                  <h5 className="text-sm font-semibold text-[#0B1F36]">
                    {t('competencies.results.targetReadiness.title', {
                      target: targetBandLabel,
                      defaultValue: `Preparación hacia tu nivel objetivo: ${targetBandLabel}`,
                    })}
                  </h5>
                </div>
              </div>
              <span className="self-start sm:self-auto text-sm font-bold px-3 py-1 rounded-full bg-[#EBF8F8] text-[#007A7D] border border-[#00B4B8]/30 tabular-nums">
                {targetReadiness.readinessPct}%
              </span>
            </div>
            {targetReadiness.nextLevelNarrative && (
              <p className="text-xs text-[#4A5B6D] leading-relaxed">{targetReadiness.nextLevelNarrative}</p>
            )}
            {Array.isArray(targetReadiness.nextBandCompetencies) && targetReadiness.nextBandCompetencies.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-[#0B1F36] mb-1.5">
                  {t('competencies.results.targetReadiness.nextCompetenciesTitle', {
                    target: targetBandLabel,
                    defaultValue: `Competencias clave que te exigirá ${targetBandLabel}:`,
                  })}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {targetReadiness.nextBandCompetencies.map((nc) => (
                    <span
                      key={nc.id}
                      className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#FAF9F6] text-[#0B1F36] border border-[#0B1F36]/10"
                    >
                      {nc.shortName || nc.name} · <span className="text-[#007A7D] tabular-nums">{Number(nc.expected).toFixed(1)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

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

        {/* Recomendación de horas semanales según brechas */}
        <div className="bg-[#F4F8FB] border border-[#00B4B8]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FFFFFF] border border-[#00B4B8]/25 flex items-center justify-center shrink-0">
              <CalendarCheck size={18} weight="duotone" className="text-[#007A7D]" />
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#007A7D]">
                {t('competencies.results.recommendedHours.eyebrow', 'Plan sugerido de dedicación semanal')}
              </p>
              <p className="text-sm font-semibold text-[#0B1F36]">
                {t('competencies.results.recommendedHours.title', {
                  gapHours: recHours.gapHours,
                  searchHours: recHours.searchHours,
                  defaultValue: `${recHours.gapHours} h/semana en cierre de brechas + ${recHours.searchHours} h/semana en búsqueda activa`,
                })}
              </p>
              <p className="text-xs text-[#4A5B6D] leading-relaxed">
                {t('competencies.results.recommendedHours.body', {
                  gapCount: recHours.gapCount,
                  totalHours: recHours.totalHours,
                  defaultValue: `Detectamos ${recHours.gapCount} competencias con oportunidad de desarrollo. Dedica bloques semanales fijos al cierre de brechas y mantén al menos ${recHours.totalHours} h/semana en total.`,
                })}
              </p>
            </div>
          </div>
          {isAutoconocimiento ? (
            <p className="text-xs font-medium text-[#007A7D] bg-white border border-[#00B4B8]/25 rounded-xl px-3.5 py-2.5 sm:max-w-[260px] shrink-0 leading-relaxed">
              {t('competencies.results.recommendedHours.autoconocimientoNote', 'El detalle de tus brechas y seguimiento semanal se gestiona en la sección Brechas y Horario.')}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => navigate(canOpenWeeklyHub ? '/plan-semanal' : '/proyecto-laboral?pilar=semana')}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1F36] hover:bg-[#132C4E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              {canOpenWeeklyHub
                ? t('competencies.results.recommendedHours.cta', 'Ir a Brechas y Horario')
                : t('competencies.results.recommendedHours.ctaSchedule', 'Ir a Horario semanal')}
              <ArrowRight size={14} weight="bold" />
            </button>
          )}
        </div>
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

      {/* Vista Tabla */}
      {viewMode === 'table' && (
        <div className="bg-[#FFFFFF] border border-[#0B1F36]/10 rounded-2xl overflow-hidden">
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
          previousScores={previousAssessment?.scores || null}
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

      {/* Acordeón metodológico y alcance diagnóstico */}
      <MethodologyAccordion t={t} />

      <CompetencyDetailModal
        competency={detailComp}
        assessmentId={assessment?.id || null}
        actionProgress={actionProgress}
        onToggleAction={handleToggleAction}
        bandLabel={bandLabel}
        targetRole={perfilData?.cargo_objetivo || ''}
        readOnlyAutoconocimiento={isAutoconocimiento}
        onClose={() => setDetailComp(null)}
      />
    </div>
  )
}
