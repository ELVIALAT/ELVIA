// Página de inicio de sesión B2B exclusiva para participantes de un programa corporativo/universitario
// Ruta: /empresas/:slug/login y /universidades/:slug/login
// Sin mezcla con Acceso HR ni registro abierto — los accesos de HR están separados en /acceso-empresas y /empresas/:slug/hr.
import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { supabase } from '../services/authService'
import { useTenant, DEFAULT_TENANT } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Eye,
  EyeSlash,
  Info,
  LockKey,
  ShieldCheck,
  WarningCircle,
} from '@phosphor-icons/react'
import { IconAutoconocimiento } from '../components/icons/ElviaIcons'
import ParticipantValuePanel from '../components/auth/ParticipantValuePanel'
import LanguageSwitch from '../components/common/LanguageSwitch'

const NAVY = '#0B1F36'

export default function LoginEmpresa() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { t } = useTranslation('auth')
  const justActivated = searchParams.get('activated') === '1'
  const { tenant, loading: tenantLoading, isUniversity, showTenantLogo, showElviaLogo, elviaProminent } = useTenant()
  const { user, loading: authLoading, logout } = useAuth()
  const {
    onboardingPendiente,
    bienvenidaPendiente,
    featuresDesbloqueadas,
    isCompanyAdmin,
    isAdmin,
    perfilCargado,
  } = useProfile()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verPass, setVerPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const sectorPath = isUniversity ? 'universidades' : 'empresas'
  const primary = tenant?.primary_color || DEFAULT_TENANT.primary_color
  const orgName = tenant?.name || null
  const isCorpAdminSession = Boolean(user && perfilCargado && (isCompanyAdmin || isAdmin))

  // Redirige automáticamente SOLO a participantes válidos; los administradores corporativos
  // mantienen separado su portal y reciben aviso si intentan entrar desde aquí.
  useEffect(() => {
    if (authLoading || tenantLoading || !user || !perfilCargado) return
    if (isCompanyAdmin || isAdmin) return

    if (onboardingPendiente || bienvenidaPendiente) {
      navigate('/bienvenida', { replace: true })
    } else if (!featuresDesbloqueadas) {
      navigate('/proyecto-laboral', { replace: true })
    } else {
      navigate('/dashboard', { replace: true })
    }
  }, [
    user,
    authLoading,
    tenantLoading,
    perfilCargado,
    isCompanyAdmin,
    isAdmin,
    onboardingPendiente,
    bienvenidaPendiente,
    featuresDesbloqueadas,
    navigate,
  ])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t('errors.invalidEmail'))
      return
    }
    if (!password) {
      setError(t('errors.missingPassword'))
      return
    }

    setLoading(true)
    const { error: err } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    })
    setLoading(false)

    if (err) {
      const msg = (err.message || '').toLowerCase()
      if (msg.includes('invalid login credentials') || msg.includes('invalid')) {
        setError(t('errors.invalidCredentialsEmpresa'))
      } else if (msg.includes('not confirmed')) {
        setError(t('errors.notConfirmedEmpresa'))
      } else if (msg.includes('rate limit') || err.status === 429) {
        setError(t('errors.rateLimit'))
      } else {
        setError(t('errors.genericSignIn'))
      }
    }
  }

  if (tenantLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB]">
        <div className="w-8 h-8 border-2 border-[#0B1F36]/15 border-t-[#0B1F36] rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
      {/* Header exclusivo para participantes (sin Acceso HR) */}
      <header className="bg-white border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link to={`/${sectorPath}/${slug}`} className="flex items-center gap-2 sm:gap-3.5 min-w-0 min-h-[48px]">
            {elviaProminent ? (
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-8 sm:h-9 w-auto object-contain shrink-0" />
            ) : (
              <>
                {showTenantLogo && (
                  <img src={tenant.logo_url} alt={tenant?.name || 'ELVIA'} className="h-7 sm:h-10 sm:max-w-[180px] w-auto object-contain max-w-[116px] shrink-0" />
                )}
                {showElviaLogo && (
                  <>
                    {showTenantLogo && <div className="h-4 sm:h-5 w-px bg-[#0B1F36]/12 shrink-0" />}
                    <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-5 sm:h-6 w-auto object-contain shrink-0" />
                  </>
                )}
              </>
            )}
          </Link>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitch variant="light" />
            <Link
              to={`/${sectorPath}/${slug}`}
              aria-label={t('nav.backProgram')}
              className="min-h-[48px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] transition-colors whitespace-nowrap rounded-lg hover:bg-slate-100 sm:hover:bg-transparent"
            >
              <ArrowLeft size={14} weight="bold" />
              <span className="hidden sm:inline">{t('nav.backProgram')}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-8 sm:py-12 px-5 sm:px-8">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Tarjeta izquierda: login de participantes o aviso de separación de portales */}
          <section className="lg:col-span-5 bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-7 sm:p-8 space-y-5">
            {isCorpAdminSession ? (
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  <ShieldCheck size={14} weight="duotone" />
                  <span>{t('separation.badge')}</span>
                </div>
                <h1 className="text-2xl font-bold text-[#0B1F36] tracking-[-0.02em]">
                  {t('separation.title')}
                </h1>
                <p className="text-sm text-[#4A5B6D] leading-relaxed">
                  <Trans
                    i18nKey="auth:separation.empresaBody"
                    values={{ email: user?.email }}
                    components={{ b: <strong /> }}
                  />
                </p>
                <div className="space-y-2.5 pt-2">
                  <Link
                    to="/acceso-empresas"
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white bg-[#0B1F36] hover:bg-[#132C4A] transition-colors"
                  >
                    <span>{t('separation.portalCta')}</span>
                    <ArrowRight size={15} weight="bold" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="w-full min-h-[48px] rounded-full border border-[#0B1F36]/15 px-6 py-2.5 text-sm font-semibold text-[#0B1F36] hover:bg-[#F4F8FB] transition-colors cursor-pointer"
                  >
                    {t('separation.logoutAndSwitch')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#007A7D] mb-3">
                    <IconAutoconocimiento size={14} accent="#007A7D" />
                    <span>
                      {orgName
                        ? t('login.empresaBadge', { org: orgName })
                        : t('login.participantBadge')}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-[26px] font-bold text-[#0B1F36] tracking-[-0.025em]">
                    {t('login.welcomeBackTitle')}
                  </h1>
                  <p className="mt-1.5 text-sm text-[#4A5B6D] leading-relaxed">
                    {t('login.welcomeBackSubtitle')}
                  </p>
                </div>

                {justActivated && (
                  <div className="flex items-start gap-2.5 rounded-[18px] border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
                    <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
                    <span>{t('login.justActivatedEmpresa')}</span>
                  </div>
                )}

                <form noValidate onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="participant-email" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                      {t('login.emailLabel')}
                    </label>
                    <input
                      id="participant-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (error) setError('')
                      }}
                      autoComplete="email"
                      placeholder={t('login.emailPlaceholderEmpresa')}
                      className="w-full min-h-[48px] px-4 py-2.5 text-sm border border-[#0B1F36]/15 rounded-[16px] bg-white text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="participant-password" className="block text-xs font-semibold text-[#0B1F36]">
                        {t('login.passwordLabel')}
                      </label>
                      <Link
                        to="/auth?forgot=1"
                        className="text-xs font-semibold text-[#007A7D] hover:underline py-1"
                      >
                        {t('login.forgotLink')}
                      </Link>
                    </div>
                    <div className="relative">
                      <input
                        id="participant-password"
                        type={verPass ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          if (error) setError('')
                        }}
                        autoComplete="current-password"
                        placeholder={t('login.passwordPlaceholder')}
                        className="w-full min-h-[48px] px-4 py-2.5 pr-12 text-sm border border-[#0B1F36]/15 rounded-[16px] bg-white text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setVerPass((v) => !v)}
                        aria-label={verPass ? t('login.hidePassword') : t('login.showPassword')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
                      >
                        {verPass ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="flex items-start gap-2 p-3.5 rounded-[18px] bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                      <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5 text-rose-600" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] py-3 px-6 text-sm font-semibold text-white rounded-full bg-[#0B1F36] hover:bg-[#132C4A] shadow-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>{t('login.submitting')}</span>
                      </>
                    ) : (
                      <>
                        <LockKey size={16} weight="duotone" className="text-[#00B4B8]" />
                        <span>{t('login.submitEmpresa')}</span>
                        <ArrowRight size={15} weight="bold" />
                      </>
                    )}
                  </button>
                </form>

                <div className="p-4 rounded-[20px] bg-[#F4F8FB] border border-[#0B1F36]/[0.08] flex items-start gap-2.5 text-xs text-[#4A5B6D]">
                  <Info size={16} className="text-[#007A7D] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <Trans
                      i18nKey="auth:login.firstTimeHint"
                      components={{ b: <strong className="text-[#0B1F36]" /> }}
                    />
                  </p>
                </div>
              </>
            )}
          </section>

          {/* Panel derecho de valor y engagement */}
          <div className="lg:col-span-7">
            <ParticipantValuePanel orgName={orgName} accentColor={primary} />
          </div>
        </div>
      </main>
    </div>
  )
}
