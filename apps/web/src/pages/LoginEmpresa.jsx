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
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react'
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
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8FC]">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-700 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-slate-900 flex flex-col">
      {/* Header exclusivo para participantes (sin Acceso HR) */}
      <header className="bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link to={`/${sectorPath}/${slug}`} className="flex items-center gap-2 sm:gap-3.5 min-w-0">
            {elviaProminent ? (
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-8 sm:h-9 w-auto object-contain shrink-0" />
            ) : (
              <>
                {showTenantLogo && (
                  <img src={tenant.logo_url} alt={tenant?.name || 'ELVIA'} className="h-7 sm:h-10 w-auto object-contain max-w-[116px] sm:max-w-[160px] shrink-0" />
                )}
                {showElviaLogo && (
                  <>
                    {showTenantLogo && <div className="h-4 sm:h-5 w-px bg-slate-200 shrink-0" />}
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
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1F36] transition-colors whitespace-nowrap p-1.5 sm:p-0 rounded-lg hover:bg-slate-100 sm:hover:bg-transparent"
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
          <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-[0_20px_50px_-24px_rgba(11,31,54,0.22)] p-7 sm:p-8 space-y-5">
            {isCorpAdminSession ? (
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  <ShieldCheck size={14} weight="duotone" />
                  <span>{t('separation.badge')}</span>
                </div>
                <h1 className="text-2xl font-extrabold text-[#0B1F36]">
                  {t('separation.title')}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  <Trans
                    i18nKey="auth:separation.empresaBody"
                    values={{ email: user?.email }}
                    components={{ b: <strong /> }}
                  />
                </p>
                <div className="space-y-2.5 pt-2">
                  <Link
                    to="/acceso-empresas"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition hover:opacity-95"
                    style={{ backgroundColor: NAVY }}
                  >
                    <span>{t('separation.portalCta')}</span>
                    <ArrowRight size={15} weight="bold" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="w-full rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {t('separation.logoutAndSwitch')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-800 mb-3">
                    <Sparkle size={13} weight="duotone" />
                    <span>
                      {orgName
                        ? t('login.empresaBadge', { org: orgName })
                        : t('login.participantBadge')}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#0B1F36] tracking-tight">
                    {t('login.welcomeBackTitle')}
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {t('login.welcomeBackSubtitle')}
                  </p>
                </div>

                {justActivated && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
                    <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
                    <span>{t('login.justActivatedEmpresa')}</span>
                  </div>
                )}

                <form noValidate onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="participant-email" className="block text-xs font-bold text-slate-700 mb-1.5">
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
                      className="w-full px-4 py-3 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:border-teal-600"
                      style={{ '--tw-ring-color': `${primary}33` }}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="participant-password" className="block text-xs font-bold text-slate-700">
                        {t('login.passwordLabel')}
                      </label>
                      <Link
                        to="/auth?forgot=1"
                        className="text-xs font-semibold text-[#0891B2] hover:underline"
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
                        className="w-full px-4 py-3 pr-11 text-sm border border-slate-300 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:border-teal-600"
                        style={{ '--tw-ring-color': `${primary}33` }}
                      />
                      <button
                        type="button"
                        onClick={() => setVerPass((v) => !v)}
                        aria-label={verPass ? t('login.hidePassword') : t('login.showPassword')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {verPass ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                      <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5 text-rose-600" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 text-sm font-bold text-white rounded-xl shadow-sm hover:opacity-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: NAVY }}
                  >
                    {loading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>{t('login.submitting')}</span>
                      </>
                    ) : (
                      <>
                        <LockKey size={16} weight="duotone" className="text-[#14B8C4]" />
                        <span>{t('login.submitEmpresa')}</span>
                        <ArrowRight size={15} weight="bold" />
                      </>
                    )}
                  </button>
                </form>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
                  <Info size={16} className="text-[#0891B2] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <Trans
                      i18nKey="auth:login.firstTimeHint"
                      components={{ b: <strong /> }}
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
