import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import {
  ArrowRight,
  Briefcase,
  CheckCircle,
  Eye,
  EyeSlash,
  LockKey,
  Quotes,
  ShieldCheck,
  WarningCircle,
} from '@phosphor-icons/react'
import {
  IconAutoconocimiento,
  IconCvHarvard,
  IconEntrevista,
  IconLinkedinPro,
  IconMetricas,
  IconPipeline,
  IconPrivacidad,
  IconVacantes,
} from '../../components/icons/ElviaIcons'
import { DEFAULT_TENANT, useTenant } from '../../context/TenantContext'
import { useLocale } from '../../context/LocaleStore'
import LanguageSwitch from '../../components/common/LanguageSwitch'
import { redeemInvitation } from './invitationApi'

const CYAN = '#00B4B8'

const MODULES = [
  { key: 'autoconocimiento', icon: IconAutoconocimiento },
  { key: 'cv_optimizer', icon: IconCvHarvard },
  { key: 'linkedin', icon: IconLinkedinPro },
  { key: 'interview', icon: IconEntrevista },
  { key: 'cv_match', icon: IconVacantes },
  { key: 'pipeline', icon: IconPipeline },
]

function validateActivationForm({ password, confirmPassword, acceptedPrivacy }, t) {
  if (!password || password.length < 8) {
    return t('activation:errors.minLength')
  }
  if (password.length > 128) {
    return t('activation:errors.maxLength')
  }
  if (password !== confirmPassword) {
    return t('activation:errors.mismatch')
  }
  if (!acceptedPrivacy) {
    return t('activation:errors.privacyRequired')
  }
  return ''
}

export default function ManagedActivation({ token }) {
  const { slug } = useParams()
  const { t } = useTranslation(['activation', 'common'])
  const { canUserOverride } = useLocale()
  const {
    tenant,
    isUniversity,
    showTenantLogo,
    showElviaLogo,
    elviaProminent,
  } = useTenant()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [activated, setActivated] = useState(false)
  const [explicitLocale, setExplicitLocale] = useState(null)

  const sectorPath = isUniversity ? 'universidades' : 'empresas'
  const loginPath = slug
    ? `/${sectorPath}/${slug}/login?activated=1`
    : '/auth?activated=1'
  const primary = tenant?.primary_color || DEFAULT_TENANT.primary_color
  const enabled = tenant?.enabled_features || {}
  const modules = MODULES.filter((m) => m.key === 'autoconocimiento' || enabled[m.key] !== false)
  const orgName = tenant?.name || t('activation:defaultOrgName')
  const lengthOk = password.length >= 8
  const matchesOk = Boolean(confirmPassword) && password === confirmPassword

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const clientError = validateActivationForm({ password, confirmPassword, acceptedPrivacy }, t)
    if (clientError) {
      setError(clientError)
      return
    }
    setBusy(true)
    setError('')
    try {
      await redeemInvitation(
        token,
        password,
        canUserOverride && explicitLocale ? explicitLocale : undefined,
      )
      setPassword('')
      setConfirmPassword('')
      setActivated(true)
    } catch (err) {
      setError(err.message || t('activation:form.defaultError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
      {/* Header co-brandeado */}
      <header className="bg-white border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-h-[48px]">
            {elviaProminent ? (
              <img
                src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
                alt="ELVIA"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            ) : (
              <>
                {showTenantLogo && (
                  <img
                    src={tenant.logo_url}
                    alt={orgName}
                    className="h-10 sm:h-12 max-w-[180px] object-contain"
                  />
                )}
                {showElviaLogo && (
                  <>
                    {showTenantLogo && <div className="h-6 w-px bg-[#0B1F36]/12" />}
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] font-medium">
                      <span className="hidden sm:inline">{t('common:brand.operatedBy')}</span>
                      <img
                        src="/LOGOS/ELVIA_logo_fondo_transparente.svg"
                        alt="ELVIA"
                        className="h-5 sm:h-6 w-auto object-contain"
                      />
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageSwitch variant="light" onSelect={(next) => setExplicitLocale(next)} />
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 px-3.5 py-1.5 text-xs font-semibold text-[#007A7D]">
              <ShieldCheck size={15} weight="duotone" className="text-[#007A7D] shrink-0" />
              <span className="hidden sm:inline">{t('common:brand.confidentialSpace')}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-8 sm:py-12 px-5 sm:px-8">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Columna izquierda: formulario de activación o confirmación */}
          <section className="lg:col-span-5 bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-7 sm:p-8 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#007A7D]">
              <IconAutoconocimiento size={14} accent="#007A7D" />
              <span>
                {tenant?.name
                  ? t('activation:badge.program', { org: tenant.name })
                  : t('activation:badge.welcome')}
              </span>
            </div>

            {activated ? (
              <div className="space-y-5 py-2">
                <div className="w-14 h-14 rounded-[18px] bg-[#EBF8F8] border border-[#00B4B8]/30 flex items-center justify-center text-[#007A7D]">
                  <CheckCircle size={34} weight="duotone" />
                </div>
                <div className="space-y-2">
                  <h1 className="text-2xl font-bold text-[#0B1F36] tracking-[-0.025em]">
                    {t('activation:success.title')}
                  </h1>
                  <p className="text-sm text-[#4A5B6D] leading-relaxed">
                    <Trans
                      i18nKey="activation:success.body"
                      components={{ b: <strong className="text-[#0B1F36]" /> }}
                    />
                  </p>
                </div>
                <Link
                  to={loginPath}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white bg-[#0B1F36] hover:bg-[#132C4A] transition-colors shadow-sm"
                >
                  <span>{t('activation:success.cta')}</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-[26px] font-bold text-[#0B1F36] tracking-[-0.025em] leading-tight">
                    {t('activation:title')}
                  </h1>
                  <p className="text-sm text-[#4A5B6D] leading-relaxed">
                    <Trans
                      i18nKey="activation:subtitle"
                      values={{ org: orgName }}
                      components={{ b: <strong className="text-[#0B1F36]" /> }}
                    />
                  </p>
                </div>

                <form noValidate onSubmit={submit} className="space-y-4">
                  {/* Nueva contraseña */}
                  <div>
                    <label htmlFor="activation-password" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                      {t('activation:form.passwordLabel')}
                    </label>
                    <div className="relative">
                      <input
                        id="activation-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        maxLength={128}
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value)
                          if (error) setError('')
                        }}
                        placeholder={t('activation:form.passwordPlaceholder')}
                        className="w-full min-h-[48px] rounded-[16px] border border-[#0B1F36]/15 bg-white px-4 py-2.5 pr-12 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? t('activation:form.hidePassword') : t('activation:form.showPassword')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
                      >
                        {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <p
                      className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                        lengthOk ? 'text-emerald-700 font-medium' : 'text-[#64748B]'
                      }`}
                    >
                      <span>{lengthOk ? '✓' : '○'}</span>
                      <span>
                        {lengthOk
                          ? t('activation:form.lengthOk')
                          : password.length > 0
                            ? t('activation:form.lengthProgress', { count: password.length })
                            : t('activation:form.lengthHint')}
                      </span>
                    </p>
                  </div>

                  {/* Confirmar contraseña */}
                  <div>
                    <label htmlFor="activation-confirm" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                      {t('activation:form.confirmLabel')}
                    </label>
                    <div className="relative">
                      <input
                        id="activation-confirm"
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(event) => {
                          setConfirmPassword(event.target.value)
                          if (error) setError('')
                        }}
                        placeholder={t('activation:form.confirmPlaceholder')}
                        className="w-full min-h-[48px] rounded-[16px] border border-[#0B1F36]/15 bg-white px-4 py-2.5 pr-12 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? t('activation:form.hideConfirm') : t('activation:form.showConfirm')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
                      >
                        {showConfirm ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {confirmPassword && (
                      <p
                        className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                          matchesOk ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'
                        }`}
                      >
                        <span>{matchesOk ? '✓' : '!'}</span>
                        <span>
                          {matchesOk ? t('activation:form.passwordsMatch') : t('activation:form.passwordsMismatch')}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Aviso de privacidad */}
                  <label className="flex items-start gap-2.5 text-xs text-[#4A5B6D] cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={acceptedPrivacy}
                      onChange={(event) => {
                        setAcceptedPrivacy(event.target.checked)
                        if (error) setError('')
                      }}
                      className="mt-0.5 h-4 w-4 accent-[#0B1F36] cursor-pointer shrink-0"
                    />
                    <span className="leading-relaxed">
                      {t('activation:form.privacyPrefix')}{' '}
                      <a
                        href="/privacidad"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#007A7D] underline hover:text-[#0B1F36]"
                      >
                        {t('activation:form.privacyLink')}
                      </a>{' '}
                      {t('activation:form.privacySuffix')}
                    </span>
                  </label>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-[18px] border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800"
                    >
                      <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5 text-rose-600" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white bg-[#0B1F36] hover:bg-[#132C4A] transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
                  >
                    <LockKey size={16} weight="duotone" className="text-[#00B4B8]" />
                    <span>{busy ? t('activation:form.submitting') : t('activation:form.submit')}</span>
                  </button>
                </form>

                <p className="text-xs text-[#64748B] leading-relaxed border-t border-[#0B1F36]/[0.08] pt-4">
                  {t('activation:form.alreadyActivatedPrompt')}{' '}
                  <Link
                    to={slug ? `/${sectorPath}/${slug}/login` : '/auth'}
                    className="font-semibold text-[#007A7D] hover:underline"
                  >
                    {t('activation:form.signInHere')}
                  </Link>
                </p>
              </>
            )}
          </section>

          {/* Columna derecha: bienvenida corporativa y módulos que desbloquea al entrar */}
          <aside className="lg:col-span-7 relative overflow-hidden rounded-[36px] bg-[#0B1F36] p-7 sm:p-10 text-white shadow-[0_24px_60px_-24px_rgba(11,31,54,0.45)]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 h-1"
              style={{ backgroundColor: primary || CYAN }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute bottom-7 right-8 w-2.5 h-2.5 rounded-full bg-[#00B4B8]"
            />

            <div className="relative z-10 space-y-6">
              <div className="flex items-start justify-between gap-5">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] border border-white/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#5EEAD4]">
                    <Briefcase size={13} weight="duotone" />
                    <span>{t('activation:panel.eyebrow')}</span>
                  </p>
                  <h2
                    className="mt-4 text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-tight text-white"
                    style={{ color: '#ffffff' }}
                  >
                    {t('activation:panel.title')}
                  </h2>
                  <p className="mt-3 text-sm sm:text-base text-white/75 leading-relaxed">
                    <Trans
                      i18nKey="activation:panel.subtitle"
                      components={{ b: <strong className="text-white" /> }}
                    />
                  </p>
                </div>

                <img
                  src="/landing-v3/hero-editorial-v3.svg"
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block w-36 shrink-0 select-none"
                />
              </div>

              {tenant?.welcome_message && (
                <div className="rounded-[24px] border border-white/15 bg-white/[0.06] p-5">
                  <div className="flex items-start gap-2.5">
                    <Quotes size={20} weight="duotone" className="text-[#5EEAD4] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs sm:text-sm italic text-white/90 leading-relaxed">
                        {tenant.welcome_message}
                      </p>
                      <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">
                        {t('activation:panel.messageFrom', { org: orgName })}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {modules.map((mod) => {
                  const Icon = mod.icon || IconMetricas
                  const modTitle = t(`activation:modules.${mod.key}.title`)
                  const modDesc = t(`activation:modules.${mod.key}.desc`)
                  return (
                    <div
                      key={mod.key}
                      className="rounded-[22px] border border-white/12 bg-white/[0.06] p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#00B4B8]/15 border border-[#00B4B8]/30 text-white shrink-0">
                          <Icon size={18} accent="#5EEAD4" />
                        </span>
                        <h3 className="text-sm font-bold text-white" style={{ color: '#ffffff' }}>
                          {modTitle}
                        </h3>
                      </div>
                      <p className="text-xs text-white/75 leading-relaxed">{modDesc}</p>
                    </div>
                  )
                })}
              </div>

              <div className="border-t border-white/12 pt-4 flex items-start gap-2.5 text-xs text-white/75 leading-relaxed">
                <IconPrivacidad size={18} accent="#5EEAD4" className="text-white shrink-0 mt-0.5" />
                <span>
                  <Trans
                    i18nKey="activation:panel.privacyGuarantee"
                    values={{ org: orgName }}
                    components={{ b: <strong className="text-white" /> }}
                  />
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
