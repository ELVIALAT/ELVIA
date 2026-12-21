import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-hot-toast'
import {
  CheckCircle,
  Confetti,
  Lock,
  PencilSimple,
  RocketLaunch,
  Star,
  Trophy,
} from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { placementsApi } from '../features/placements/api'
import DiplomaCard from '../features/placements/DiplomaCard'
import NinetyDaysModal from '../features/placements/NinetyDaysModal'
import FeatureLocked from '../components/common/FeatureLocked'

const PREFILL_KEY = 'placement_prefill'

const DEFAULT_FORM = {
  outcome_type: 'employment',
  new_company: '',
  new_role: '',
  city: '',
  country: '',
  work_modality: 'hybrid',
  start_date: new Date().toISOString().slice(0, 10),
  currency: 'MXN',
  base_salary: '',
  salary_period: 'monthly',
  bonus_variable: '',
  benefits_summary: '',
  discovery_channel: 'elvia',
  share_name_with_hr: true,
  share_company_with_hr: false,
  source_saved_job_id: null,
}

function readPrefill() {
  try {
    const raw = sessionStorage.getItem(PREFILL_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PREFILL_KEY)
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export default function MiNuevoEmpleo() {
  const { t, i18n } = useTranslation('modules')
  const { session, user } = useAuth()
  const { perfil, featuresDesbloqueadas } = useProfile()
  const token = session?.access_token

  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [placement, setPlacement] = useState(null)
  const [profileSummary, setProfileSummary] = useState(null)
  const [notifications, setNotifications] = useState(null)
  const [form, setForm] = useState(() => {
    const pre = readPrefill()
    return pre
      ? {
          ...DEFAULT_FORM,
          new_company: pre.new_company || '',
          new_role: pre.new_role || '',
          city: pre.city || '',
          source_saved_job_id: pre.source_saved_job_id || null,
        }
      : DEFAULT_FORM
  })

  // Encuesta final de satisfacción + NPS
  const [satScore, setSatScore] = useState(0)
  const [npsScore, setNpsScore] = useState(null)
  const [satComment, setSatComment] = useState('')
  const [savingSurvey, setSavingSurvey] = useState(false)

  // Modal ELVIA 90Days
  const [ninetyModalOpen, setNinetyModalOpen] = useState(false)
  const [activating90, setActivating90] = useState(false)

  useEffect(() => {
    if (featuresDesbloqueadas === false || !token) {
      setLoading(false)
      return
    }
    let alive = true
    placementsApi.getMyPlacement(token)
      .then((data) => {
        if (!alive) return
        setProfileSummary(data.profileSummary || null)
        if (data.placement) {
          setPlacement(data.placement)
          setForm({
            outcome_type: data.placement.outcome_type || 'employment',
            new_company: data.placement.new_company || '',
            new_role: data.placement.new_role || '',
            city: data.placement.city || '',
            country: data.placement.country || '',
            work_modality: data.placement.work_modality || 'hybrid',
            start_date: data.placement.start_date || new Date().toISOString().slice(0, 10),
            currency: data.placement.currency || 'MXN',
            base_salary: data.placement.base_salary ?? '',
            salary_period: data.placement.salary_period || 'monthly',
            bonus_variable: data.placement.bonus_variable ?? '',
            benefits_summary: data.placement.benefits_summary || '',
            discovery_channel: data.placement.discovery_channel || 'elvia',
            share_name_with_hr: data.placement.share_name_with_hr ?? true,
            share_company_with_hr: data.placement.share_company_with_hr ?? false,
            source_saved_job_id: data.placement.source_saved_job_id || null,
          })
          if (data.placement.satisfaction_score) setSatScore(data.placement.satisfaction_score)
          if (data.placement.nps_score !== null && data.placement.nps_score !== undefined) {
            setNpsScore(data.placement.nps_score)
          }
          setSatComment(data.placement.satisfaction_comment || '')
        }
      })
      .catch((err) => {
        if (alive) toast.error(err.message || t('placement.errors.load'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [featuresDesbloqueadas, token, t])

  const participantName = profileSummary?.fullName
    || [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ').trim()
    || user?.email?.split('@')[0]
    || 'ELVIA'

  const handleSubmitPlacement = async (e) => {
    e.preventDefault()
    if (!token || saving) return
    setSaving(true)
    const wasFirstSave = !placement
    try {
      const res = await placementsApi.saveMyPlacement(token, form)
      setPlacement(res.placement)
      setNotifications(res.notifications || null)
      setEditing(false)
      toast.success(t('placement.savedToast'))
      if (wasFirstSave) {
        setNinetyModalOpen(true)
      }
    } catch (err) {
      toast.error(err.message || t('placement.errors.save'))
    } finally {
      setSaving(false)
    }
  }

  const handleSubmitSurvey = async (e) => {
    e.preventDefault()
    if (!token || savingSurvey) return
    if (!satScore || npsScore === null) {
      toast.error(t('placement.survey.validationError'))
      return
    }
    setSavingSurvey(true)
    try {
      const res = await placementsApi.savePlacementFeedback(token, {
        satisfaction_score: satScore,
        nps_score: npsScore,
        satisfaction_comment: satComment.trim() || null,
      })
      setPlacement(res.placement)
      toast.success(t('placement.survey.savedToast'))
    } catch (err) {
      toast.error(err.message || t('placement.errors.survey'))
    } finally {
      setSavingSurvey(false)
    }
  }

  const handleActivate90Days = async () => {
    if (!token || activating90) return
    setActivating90(true)
    try {
      const res = await placementsApi.request90DaysBenefit(token)
      setPlacement(res.placement)
      toast.success(t('placement.ninetyDays.activatedToast'))
    } catch (err) {
      toast.error(err.message || t('placement.errors.ninetyDays'))
    } finally {
      setActivating90(false)
    }
  }

  if (featuresDesbloqueadas === false) {
    return (
      <FeatureLocked
        titulo={t('placement.locked.title', 'Desbloquea ¡Ya conseguí empleo!')}
        descripcion={t('placement.locked.description', 'Completa tu sección de Autoconocimiento al 100% para habilitar el registro de colocación y tu Diploma.')}
        icono={<Trophy size={40} className="text-on-surface-variant/60" />}
      />
    )
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="rounded-2xl bg-white border border-[#0B1F36]/10 p-8 text-center text-sm text-[#4A5B6D]">
          {t('placement.loading')}
        </div>
      </div>
    )
  }

  const showForm = !placement || editing
  const daysText = Number.isFinite(Number(placement?.days_in_program ?? profileSummary?.daysInProgram))
    ? Number(placement?.days_in_program ?? profileSummary?.daysInProgram)
    : null
  const outcomeLabel = t(`placement.outcomes.${(placement?.outcome_type || form.outcome_type)}`)
  const completedDate = new Date(placement?.created_at || Date.now()).toLocaleDateString(
    i18n.language?.startsWith('en') ? 'en-US' : 'es-MX',
    { day: '2-digit', month: 'short', year: 'numeric' }
  )

  return (
    <div className="max-w-4xl mx-auto px-4 py-7 sm:py-10 space-y-6">
      {/* Cabecera emotiva */}
      <header className="rounded-3xl bg-[#0B1F36] text-white p-6 sm:p-8 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#5EEAD4]">
              <Confetti size={18} weight="duotone" />
              <span>{t('placement.hero.eyebrow')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-tight">
              {placement
                ? t('placement.hero.celebratingTitle', { name: participantName })
                : t('placement.hero.title', { name: participantName })}
            </h1>
            <p className="text-sm text-white/80 max-w-2xl leading-relaxed">
              {placement ? t('placement.hero.celebratingSubtitle') : t('placement.hero.subtitle')}
            </p>
          </div>

          {daysText !== null && (
            <div className="rounded-2xl bg-white/10 border border-white/15 px-5 py-3.5 text-center shrink-0">
              <p className="text-2xl sm:text-3xl font-bold text-[#5EEAD4] tabular-nums leading-none">
                {daysText}
              </p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-white/80">
                {t('placement.hero.daysInProgram')}
              </p>
            </div>
          )}
        </div>
      </header>

      {/* Formulario o Resumen Registrado */}
      {showForm ? (
        <form
          onSubmit={handleSubmitPlacement}
          className="rounded-2xl bg-white border border-[#0B1F36]/12 p-5 sm:p-8 space-y-6 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-[#0B1F36]">
                {t('placement.form.title')}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A5B6D] mt-0.5">
                {t('placement.form.subtitle')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F8FB] border border-[#0B1F36]/10 px-3 py-1.5 text-xs font-semibold text-[#007A7D]">
              <Lock size={14} weight="bold" />
              {t('placement.form.privacyBadge')}
            </span>
          </div>

          {/* Tipo de logro */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#0B1F36]">
              {t('placement.form.outcomeLabel')} *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {['employment', 'consulting', 'entrepreneurship'].map((type) => {
                const selected = form.outcome_type === type
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, outcome_type: type }))}
                    aria-pressed={selected}
                    className={`min-h-[48px] px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                        : 'bg-[#FAF9F6] text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#007A7D]'
                    }`}
                  >
                    {t(`placement.outcomes.${type}`)}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Datos del nuevo cargo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.form.newCompany')} *</span>
              <input
                type="text"
                required
                value={form.new_company}
                onChange={(e) => setForm((f) => ({ ...f, new_company: e.target.value }))}
                placeholder={t('placement.form.newCompanyPlaceholder')}
                className="w-full min-h-[46px] rounded-xl border border-[#0B1F36]/15 px-3.5 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.form.newRole')} *</span>
              <input
                type="text"
                required
                value={form.new_role}
                onChange={(e) => setForm((f) => ({ ...f, new_role: e.target.value }))}
                placeholder={t('placement.form.newRolePlaceholder')}
                className="w-full min-h-[46px] rounded-xl border border-[#0B1F36]/15 px-3.5 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.form.city')} *</span>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder={t('placement.form.cityPlaceholder')}
                className="w-full min-h-[46px] rounded-xl border border-[#0B1F36]/15 px-3.5 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.form.country')}</span>
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                placeholder={t('placement.form.countryPlaceholder')}
                className="w-full min-h-[46px] rounded-xl border border-[#0B1F36]/15 px-3.5 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.form.startDate')} *</span>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                className="w-full min-h-[46px] rounded-xl border border-[#0B1F36]/15 px-3.5 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.form.modality')} *</span>
              <select
                value={form.work_modality}
                onChange={(e) => setForm((f) => ({ ...f, work_modality: e.target.value }))}
                className="w-full min-h-[46px] rounded-xl border border-[#0B1F36]/15 px-3.5 text-sm text-[#0B1F36] bg-white focus:border-[#007A7D] focus:outline-none"
              >
                <option value="hybrid">{t('placement.modalities.hybrid')}</option>
                <option value="remote">{t('placement.modalities.remote')}</option>
                <option value="onsite">{t('placement.modalities.onsite')}</option>
              </select>
            </label>
          </div>

          {/* Compensación confidencial */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#0B1F36]/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1F36]">
              <Lock size={15} weight="duotone" className="text-[#007A7D]" />
              <span>{t('placement.form.compensationTitle')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5B6D]">{t('placement.form.currency')}</span>
                <select
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl border border-[#0B1F36]/15 px-3 text-sm bg-white text-[#0B1F36]"
                >
                  <option value="MXN">MXN</option>
                  <option value="USD">USD</option>
                  <option value="COP">COP</option>
                  <option value="ARS">ARS</option>
                  <option value="CLP">CLP</option>
                  <option value="PEN">PEN</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5B6D]">{t('placement.form.baseSalary')}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form.base_salary}
                  onChange={(e) => setForm((f) => ({ ...f, base_salary: e.target.value }))}
                  placeholder="0"
                  className="w-full min-h-[44px] rounded-xl border border-[#0B1F36]/15 px-3 text-sm bg-white text-[#0B1F36]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5B6D]">{t('placement.form.salaryPeriod')}</span>
                <select
                  value={form.salary_period}
                  onChange={(e) => setForm((f) => ({ ...f, salary_period: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl border border-[#0B1F36]/15 px-3 text-sm bg-white text-[#0B1F36]"
                >
                  <option value="monthly">{t('placement.form.monthly')}</option>
                  <option value="annual">{t('placement.form.annual')}</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5B6D]">{t('placement.form.bonus')}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={form.bonus_variable}
                  onChange={(e) => setForm((f) => ({ ...f, bonus_variable: e.target.value }))}
                  placeholder="0"
                  className="w-full min-h-[44px] rounded-xl border border-[#0B1F36]/15 px-3 text-sm bg-white text-[#0B1F36]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5B6D]">{t('placement.form.benefits')}</span>
                <input
                  type="text"
                  value={form.benefits_summary}
                  onChange={(e) => setForm((f) => ({ ...f, benefits_summary: e.target.value }))}
                  placeholder={t('placement.form.benefitsPlaceholder')}
                  className="w-full min-h-[44px] rounded-xl border border-[#0B1F36]/15 px-3 text-sm bg-white text-[#0B1F36]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5B6D]">{t('placement.form.channel')}</span>
                <select
                  value={form.discovery_channel}
                  onChange={(e) => setForm((f) => ({ ...f, discovery_channel: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl border border-[#0B1F36]/15 px-3 text-sm bg-white text-[#0B1F36]"
                >
                  <option value="elvia">{t('placement.channels.elvia')}</option>
                  <option value="linkedin">{t('placement.channels.linkedin')}</option>
                  <option value="headhunter">{t('placement.channels.headhunter')}</option>
                  <option value="network">{t('placement.channels.network')}</option>
                  <option value="job_board">{t('placement.channels.job_board')}</option>
                  <option value="other">{t('placement.channels.other')}</option>
                </select>
              </label>
            </div>
          </div>

          {/* Consentimiento explícito sobre qué recibe RR. HH. */}
          {profileSummary?.hasCompany && (
            <div className="space-y-3">
              <label className="flex items-start gap-3 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.share_name_with_hr}
                  onChange={(e) => setForm((f) => ({ ...f, share_name_with_hr: e.target.checked }))}
                  className="mt-1 h-4 w-4 rounded border-[#0B1F36]/30 text-[#007A7D]"
                />
                <span className="text-xs sm:text-sm text-[#0B1F36] leading-relaxed">
                  <strong className="block">{t('placement.form.shareNameLabel')}</strong>
                  <span className="text-[#4A5B6D]">
                    {t('placement.form.shareNameHelp', { company: profileSummary.companyName })}
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.share_company_with_hr)}
                  onChange={(e) => setForm((f) => ({ ...f, share_company_with_hr: e.target.checked }))}
                  className="mt-1 h-4 w-4 rounded border-[#0B1F36]/30 text-[#007A7D]"
                />
                <span className="text-xs sm:text-sm text-[#0B1F36] leading-relaxed">
                  <strong className="block">{t('placement.form.shareCompanyLabel')}</strong>
                  <span className="text-[#4A5B6D]">
                    {t('placement.form.shareCompanyHelp', { company: profileSummary.companyName })}
                  </span>
                </span>
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            {placement && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[48px] px-5 rounded-xl border border-[#0B1F36]/15 text-sm font-semibold text-[#4A5B6D] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {t('placement.form.cancelBtn')}
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-7 rounded-xl bg-[#007A7D] text-white text-sm font-semibold hover:bg-[#006366] disabled:opacity-50 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trophy size={18} weight="duotone" />
              <span>{saving ? t('placement.form.savingBtn') : t('placement.form.submitBtn')}</span>
            </button>
          </div>
        </form>
      ) : (
        <section className="rounded-2xl bg-white border border-[#0B1F36]/12 p-5 sm:p-7 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#007A7D]">
                <CheckCircle size={16} weight="fill" />
                {outcomeLabel}
              </span>
              <h2 className="mt-1 text-xl font-bold text-[#0B1F36]">
                {placement.new_role} · {placement.new_company}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A5B6D]">
                {placement.city}{placement.country ? `, ${placement.country}` : ''} · {t(`placement.modalities.${placement.work_modality}`)} · {t('placement.summary.startDateLabel', { date: placement.start_date })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setNinetyModalOpen(true)}
                className="min-h-[48px] px-4 rounded-xl bg-[#007A7D] text-white text-xs sm:text-sm font-semibold hover:bg-[#006366] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RocketLaunch size={16} weight="duotone" />
                <span>{placement.interested_in_90days ? t('placement.summary.view90DaysCode') : t('placement.summary.open90Days')}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="min-h-[48px] px-4 rounded-xl border border-[#0B1F36]/15 text-xs sm:text-sm font-semibold text-[#0B1F36] hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <PencilSimple size={16} />
                <span>{t('placement.summary.editBtn')}</span>
              </button>
            </div>
          </div>

          {notifications && (
            <div className="rounded-xl bg-[#F4F8FB] border border-[#0B1F36]/10 px-4 py-3 text-xs text-[#4A5B6D] flex flex-wrap gap-x-5 gap-y-1">
              <span>{notifications.diplomaSent ? '✓ ' : ''}{t('placement.summary.diplomaMailStatus')}</span>
              {profileSummary?.hasCompany && (
                <span>{notifications.hrNotified ? '✓ ' : ''}{t('placement.summary.hrMailStatus')}</span>
              )}
            </div>
          )}
        </section>
      )}

      {/* Si ya registró colocación: Encuesta final de satisfacción + Diploma PDF */}
      {placement && (
        <>
          <section
            id="encuesta"
            className="rounded-2xl bg-white border border-[#0B1F36]/12 p-5 sm:p-7 space-y-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#0B1F36]">
                  {t('placement.survey.title')}
                </h2>
                <p className="text-xs sm:text-sm text-[#4A5B6D]">
                  {t('placement.survey.subtitle')}
                </p>
              </div>
              {placement.satisfaction_score && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle size={14} weight="fill" />
                  {t('placement.survey.completedBadge')}
                </span>
              )}
            </div>

            <form onSubmit={handleSubmitSurvey} className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0B1F36]">
                  {t('placement.survey.scoreQuestion')} *
                </p>
                <div role="group" aria-label={t('placement.survey.scoreQuestion')} className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = satScore === n
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSatScore(n)}
                        aria-pressed={active}
                        className={`min-h-[48px] min-w-[54px] px-3.5 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                            : 'bg-[#FAF9F6] text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#007A7D]'
                        }`}
                      >
                        <Star size={16} weight={active ? 'fill' : 'regular'} className={active ? 'text-[#5EEAD4]' : 'text-[#007A7D]'} />
                        <span>{n}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0B1F36]">
                  {t('placement.survey.npsQuestion')} *
                </p>
                <div role="group" aria-label={t('placement.survey.npsQuestion')} className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                  {Array.from({ length: 11 }, (_, idx) => {
                    const active = npsScore === idx
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setNpsScore(idx)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#007A7D] text-white border-[#007A7D]'
                            : 'bg-[#FAF9F6] text-[#0B1F36] border-[#0B1F36]/15 hover:border-[#007A7D]'
                        }`}
                      >
                        {idx}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#0B1F36]">{t('placement.survey.commentLabel')}</span>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={satComment}
                  onChange={(e) => setSatComment(e.target.value)}
                  placeholder={t('placement.survey.commentPlaceholder')}
                  className="w-full rounded-xl border border-[#0B1F36]/15 p-3 text-sm text-[#0B1F36] focus:border-[#007A7D] focus:outline-none"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSurvey}
                  className="min-h-[48px] px-6 rounded-xl bg-[#0B1F36] text-white text-sm font-semibold hover:bg-[#132C4A] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {savingSurvey ? t('placement.survey.saving') : t('placement.survey.submit')}
                </button>
              </div>
            </form>
          </section>

          <DiplomaCard
            participantName={participantName}
            companyName={profileSummary?.companyName || null}
            completedDate={completedDate}
            outcomeLabel={outcomeLabel}
          />
        </>
      )}

      <NinetyDaysModal
        open={ninetyModalOpen}
        onClose={() => setNinetyModalOpen(false)}
        newRole={placement?.new_role || form.new_role}
        newCompany={placement?.new_company || form.new_company}
        interestedIn90Days={Boolean(placement?.interested_in_90days)}
        promoCode={placement?.ninety_days_promo_code}
        requesting={activating90}
        onActivateBenefit={handleActivate90Days}
      />
    </div>
  )
}
