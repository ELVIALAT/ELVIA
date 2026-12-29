// pages/PortalClientes.jsx
// Landing y Portal de Acceso exclusivo para Clientes Corporativos (RRHH y Universidades).
// Ruta: /acceso-empresas (bilingüe ES ↔ EN, soporta TOTP MFA y redirige a /empresa-admin).
import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight,
  Eye, EyeSlash, CircleNotch, GlobeSimple, WarningCircle, CheckCircle,
} from '@phosphor-icons/react'
import {
  IconCompania,
  IconMentores,
  IconMetricas,
  IconPrivacidad,
  IconSeguridadIA,
} from '../components/icons/ElviaIcons'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { supabase } from '../services/authService'
import { useLandingLocale } from '../features/landing/useLandingLocale'
import { Turnstile } from '@marsidev/react-turnstile'

const COPY = {
  es: {
    back: 'Volver al inicio',
    eyebrow: 'Portal Corporativo · Empresas y Universidades',
    title: 'Acceso al Portal de Clientes',
    subtitle: 'Espacio exclusivo para equipos de Recursos Humanos y Directores de Empleabilidad que gestionan programas activos en ELVIA.',
    emailLabel: 'Correo corporativo',
    emailPlaceholder: 'rrhh@tuempresa.com',
    passLabel: 'Contraseña',
    passPlaceholder: 'Ingresa tu contraseña',
    submit: 'Ingresar al Portal de Clientes',
    submitting: 'Verificando acceso...',
    forgot: '¿Olvidaste tu contraseña?',
    userNoticeTitle: '¿Eres usuario o participante?',
    userNoticeLink: 'Ir a Acceso Usuarios',
    newClientTitle: '¿Tu organización aún no tiene programa activo?',
    newClientLink: 'Solicitar demostración',
    wrongRoleError: 'Esta cuenta corresponde a un usuario participante y no a un administrador de empresa. Puedes acceder a tu espacio desde Acceso Usuarios.',
    goDashboard: 'Ir a mi panel de usuario',
    invalidCreds: 'Correo o contraseña incorrectos. Verifica tus datos e intenta de nuevo.',
    unconfirmedError: 'Tu cuenta aún no está confirmada. Revisa tu correo o contacta a soporte@elvia.lat.',
    rateLimitError: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.',
    networkError: 'No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.',
    genericLoginError: 'No fue posible iniciar sesión. Intenta de nuevo o escribe a soporte@elvia.lat.',
    mfaTitle: 'Verificación en dos pasos (MFA)',
    mfaDesc: 'Ingresa el código de 6 dígitos generado por tu aplicación de autenticación.',
    mfaLabel: 'MFA (6 dígitos)',
    mfaSubmit: 'Verificar código',
    mfaInvalid: 'Código inválido o expirado. Intenta de nuevo.',
    togglePasswordAria: 'Mostrar u ocultar contraseña',
    turnstilePending: 'Verificación de seguridad pendiente de configuración en este entorno.',
    rightEyebrow: 'Qué gestionas desde tu portal',
    rightTitle: 'Control total de tu programa con cero fricción operativa',
    features: [
      {
        title: 'Tablero 100% Anonimizado',
        desc: 'Monitorea adopción, avance de cohorte y uso de herramientas sin invadir la privacidad del colaborador.',
      },
      {
        title: 'Gestión Ágil de Cohortes',
        desc: 'Da de alta participantes de forma individual o mediante carga masiva CSV con invitaciones automáticas.',
      },
      {
        title: 'Portal Co-Brandeado',
        desc: 'Personaliza el acceso con el logo y mensaje de bienvenida de tu empresa o universidad.',
      },
      {
        title: 'Seguridad Empresarial (RLS + MFA)',
        desc: 'Entorno estrictamente aislado por organización, doble factor TOTP, protección anti-bot Cloudflare Turnstile y auditoría de cumplimiento.',
      },
    ],
    footerNote: '¿Tienes un enlace personalizado de tu organización (ej. /empresas/tu-empresa/hr)? También puedes ingresar directamente desde allí.',
  },
  en: {
    back: 'Back to home',
    eyebrow: 'Corporate Portal · Enterprises & Universities',
    title: 'Client Portal Sign In',
    subtitle: 'Dedicated workspace for HR Leaders and University Career Directors managing active ELVIA programs.',
    emailLabel: 'Corporate email',
    emailPlaceholder: 'hr@yourcompany.com',
    passLabel: 'Password',
    passPlaceholder: 'Enter your password',
    submit: 'Sign In to Client Portal',
    submitting: 'Verifying access...',
    forgot: 'Forgot your password?',
    userNoticeTitle: 'Are you a program participant?',
    userNoticeLink: 'Go to User Login',
    newClientTitle: 'Not an ELVIA institutional client yet?',
    newClientLink: 'Request a demo',
    wrongRoleError: 'This account belongs to an individual participant rather than a corporate administrator. Please sign in via User Login.',
    goDashboard: 'Open my user dashboard',
    invalidCreds: 'Invalid email or password. Please check your credentials and try again.',
    unconfirmedError: 'Your account is not confirmed yet. Check your inbox or contact soporte@elvia.lat.',
    rateLimitError: 'Too many attempts. Please wait a few minutes before trying again.',
    networkError: 'We could not reach the server. Check your connection and try again.',
    genericLoginError: 'We could not sign you in. Please try again or write to soporte@elvia.lat.',
    mfaTitle: 'Two-Factor Verification (MFA)',
    mfaDesc: 'Enter the 6-digit code from your authenticator app.',
    mfaLabel: 'MFA (6 digits)',
    mfaSubmit: 'Verify code',
    mfaInvalid: 'Invalid or expired code. Please try again.',
    togglePasswordAria: 'Toggle password visibility',
    turnstilePending: 'Security verification is pending configuration in this environment.',
    rightEyebrow: 'Inside your institutional portal',
    rightTitle: 'Full program visibility with zero operational friction',
    features: [
      {
        title: '100% Anonymized Analytics',
        desc: 'Track cohort adoption, engagement, and milestones without ever accessing private participant content.',
      },
      {
        title: 'Effortless Cohort Management',
        desc: 'Onboard participants individually or via bulk CSV upload with automated invitation emails.',
      },
      {
        title: 'Co-Branded Experience',
        desc: 'Customize your portal with your company or university logo and welcome message.',
      },
      {
        title: 'Enterprise Security (RLS + MFA)',
        desc: 'Strict multi-tenant isolation, TOTP Two-Factor Authentication, Cloudflare Turnstile anti-bot protection, and compliance audit trails.',
      },
    ],
    footerNote: 'Have a dedicated organization URL (e.g. /empresas/your-company/hr)? You can also sign in directly there.',
  },
}

const FEATURE_ICONS = [IconMetricas, IconMentores, IconCompania, IconSeguridadIA]

// Traduce el error de Supabase Auth a un mensaje claro y accionable (sin exponer detalles crudos).
export function mapLoginError(err, copy) {
  const msg = String(err?.message || '').toLowerCase()
  const status = err?.status
  if (msg.includes('invalid login') || msg.includes('invalid credentials') || (status === 400 && !msg.includes('confirm'))) {
    return copy.invalidCreds
  }
  if (msg.includes('not confirmed')) return copy.unconfirmedError
  if (status === 429 || msg.includes('rate limit') || msg.includes('too many')) return copy.rateLimitError
  if (msg.includes('fetch') || msg.includes('network') || msg.includes('failed to') || status === 0) return copy.networkError
  return copy.genericLoginError
}

export default function PortalClientes() {
  const navigate = useNavigate()
  const { login, user } = useAuth()
  const { perfil, perfilCargado } = useProfile()
  const { lang, setLang } = useLandingLocale()
  const c = COPY[lang] || COPY.es

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isParticipantAccount, setIsParticipantAccount] = useState(false)
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const isLiveProdHost = typeof window !== 'undefined' && /(^|\.)elvia\.lat$/i.test(window.location.hostname)
  const effectiveSiteKey = turnstileSiteKey || (isLiveProdHost ? '' : '1x00000000000000000000AA')
  const requireCaptcha = isLiveProdHost || Boolean(turnstileSiteKey)
  const [turnstileToken, setTurnstileToken] = useState(null)
  const turnstileRef = useRef(null)

  // Soporte MFA si el admin corporativo ya tiene factor TOTP verificado
  const [mfaChallenge, setMfaChallenge] = useState(null) // { factorId, challengeId }
  const [mfaCode, setMfaCode] = useState('')
  const [mfaLoading, setMfaLoading] = useState(false)

  useEffect(() => {
    document.title = lang === 'en' ? 'ELVIA — Client Portal' : 'ELVIA — Portal de Clientes'
  }, [lang])

  useEffect(() => {
    if (!user || !perfilCargado || !perfil || mfaChallenge) return

    let cancelled = false
    const checkRoleAndRedirect = async () => {
      if (perfil.role === 'super_admin') {
        navigate('/admin', { replace: true })
        return
      }
      if (perfil.role === 'company_admin') {
        try {
          const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
          if (aalData?.currentLevel === 'aal2') {
            if (!cancelled) navigate('/empresa-admin', { replace: true })
            return
          }
          const { data: factors } = await supabase.auth.mfa.listFactors()
          const verified = factors?.totp?.find((f) => f.status === 'verified')
          if (verified) {
            const { data: ch } = await supabase.auth.mfa.challenge({ factorId: verified.id })
            if (!cancelled && ch) {
              setMfaChallenge({ factorId: verified.id, challengeId: ch.id })
              setLoading(false)
              return
            }
          }
        } catch { /* fallback directo a /empresa-admin que valida su propio guard */ }
        if (!cancelled) navigate('/empresa-admin', { replace: true })
        return
      }

      // Usuario participante intentando entrar por portal de clientes
      if (!cancelled) {
        setIsParticipantAccount(true)
        setError(c.wrongRoleError)
        setLoading(false)
      }
    }

    checkRoleAndRedirect()
    return () => { cancelled = true }
  }, [user, perfil, perfilCargado, mfaChallenge, navigate, c.wrongRoleError])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsParticipantAccount(false)
    setLoading(true)
    try {
      // Supabase NO lanza excepción en credenciales inválidas: devuelve { error }.
      const trimmedEmail = email.trim()
      const { error: authErr } = await (
        turnstileToken ? login(trimmedEmail, password, turnstileToken) : login(trimmedEmail, password)
      )
      if (authErr) {
        setError(mapLoginError(authErr, c))
        turnstileRef.current?.reset?.()
        setTurnstileToken(null)
        setLoading(false)
      }
      // Sin error: el efecto de rol/MFA se encarga de redirigir y apagar `loading`.
    } catch (err) {
      setError(mapLoginError(err, c))
      turnstileRef.current?.reset?.()
      setTurnstileToken(null)
      setLoading(false)
    }
  }

  const handleVerifyMfa = async (e) => {
    e.preventDefault()
    if (!mfaChallenge || mfaCode.trim().length !== 6) return
    setError('')
    setMfaLoading(true)
    try {
      const { error: vErr } = await supabase.auth.mfa.verify({
        factorId: mfaChallenge.factorId,
        challengeId: mfaChallenge.challengeId,
        code: mfaCode.trim(),
      })
      if (vErr) throw vErr
      navigate('/empresa-admin', { replace: true })
    } catch {
      setError(c.mfaInvalid)
    } finally {
      setMfaLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1F36] text-white flex flex-col">
      {/* Header limpio */}
      <header className="border-b border-white/10 bg-[#0B1F36]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="ELVIA" className="min-h-[48px] inline-flex items-center">
              <img src="/LOGOS/ELVIA_logo_dark_bg.svg" alt="ELVIA" className="h-8 w-auto object-contain" />
            </Link>
            <span className="hidden sm:inline-block h-5 w-px bg-white/15" />
            <Link to="/" className="hidden sm:inline-flex items-center gap-1.5 min-h-[48px] px-2 text-xs font-semibold text-white/75 hover:text-white transition-colors">
              <ArrowLeft size={14} weight="bold" />
              {c.back}
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-full bg-white/[0.08] border border-white/15 p-0.5" role="group" aria-label="Language">
              <GlobeSimple size={14} className="text-[#00B4B8] ml-2.5 mr-1 hidden sm:inline" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('es')}
                aria-pressed={lang === 'es'}
                className={`min-h-[44px] min-w-[44px] px-3 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  lang === 'es' ? 'bg-white text-[#0B1F36]' : 'text-white/80 hover:text-white'
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`min-h-[44px] min-w-[44px] px-3 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-[#0B1F36]' : 'text-white/80 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>
            <Link
              to="/auth"
              className="min-h-[48px] px-2 inline-flex items-center text-xs font-semibold text-white/80 hover:text-[#5EEAD4] transition-colors"
            >
              {c.userNoticeLink}
            </Link>
          </div>
        </div>
      </header>

      {/* Split Layout Ejecutivo */}
      <main className="flex-1 flex items-center py-10 sm:py-16">
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Izquierda: Tarjeta de Login del Portal de Clientes */}
          <div className="lg:col-span-6">
            <div className="rounded-[32px] bg-white text-[#0B1F36] p-7 sm:p-9 shadow-[0_24px_60px_-24px_rgba(3,29,72,0.5)] border border-[#0B1F36]/[0.08]">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 text-[#007A7D] text-[11px] font-bold uppercase tracking-[0.06em] mb-4">
                <IconCompania size={15} accent="#007A7D" />
                <span>{c.eyebrow}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F36] tracking-[-0.025em]">
                {mfaChallenge ? c.mfaTitle : c.title}
              </h1>
              <p className="text-sm text-[#4A5B6D] mt-1.5 leading-relaxed">
                {mfaChallenge ? c.mfaDesc : c.subtitle}
              </p>

              {error && (
                <div className="mt-5 rounded-[18px] bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <WarningCircle size={16} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {isParticipantAccount && (
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="inline-flex items-center gap-1.5 font-bold text-[#007A7D] hover:underline cursor-pointer"
                    >
                      {c.goDashboard} <ArrowRight size={13} weight="bold" />
                    </button>
                  )}
                </div>
              )}

              {mfaChallenge ? (
                <form onSubmit={handleVerifyMfa} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="mfa-code" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                      {c.mfaLabel}
                    </label>
                    <input
                      id="mfa-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      autoComplete="one-time-code"
                      className="w-full min-h-[48px] rounded-[16px] border border-[#0B1F36]/15 bg-white px-4 py-3 text-center text-lg font-mono tracking-[0.4em] text-[#0B1F36] focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={mfaLoading || mfaCode.length !== 6}
                    className="w-full min-h-[48px] py-3 px-6 rounded-full text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {mfaLoading && <CircleNotch size={16} className="animate-spin" />}
                    {c.mfaSubmit}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="hr-email" className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                      {c.emailLabel}
                    </label>
                    <input
                      id="hr-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={c.emailPlaceholder}
                      autoComplete="username"
                      className="w-full min-h-[48px] rounded-[16px] border border-[#0B1F36]/15 bg-white px-4 py-2.5 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="hr-password" className="block text-xs font-semibold text-[#0B1F36]">
                        {c.passLabel}
                      </label>
                      <Link to="/auth?forgot=1" className="text-xs font-semibold text-[#007A7D] hover:underline py-1">
                        {c.forgot}
                      </Link>
                    </div>
                    <div className="relative">
                      <input
                        id="hr-password"
                        type={showPwd ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={c.passPlaceholder}
                        autoComplete="current-password"
                        className="w-full min-h-[48px] rounded-[16px] border border-[#0B1F36]/15 bg-white px-4 py-2.5 pr-12 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((s) => !s)}
                        aria-label={c.togglePasswordAria}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
                      >
                        {showPwd ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-center items-center min-h-[76px] py-2 my-1">
                    {effectiveSiteKey ? (
                      <Turnstile
                        ref={turnstileRef}
                        siteKey={effectiveSiteKey}
                        onSuccess={(token) => setTurnstileToken(token)}
                        onExpire={() => setTurnstileToken(null)}
                        onError={() => {
                          turnstileRef.current?.reset?.()
                          setTurnstileToken(null)
                        }}
                      />
                    ) : (
                      <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-[16px] px-3 py-2">
                        {c.turnstilePending}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || (requireCaptcha && !turnstileToken)}
                    className="w-full min-h-[48px] py-3 px-6 rounded-full text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132C4A] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    {loading ? <CircleNotch size={16} className="animate-spin" /> : <IconPrivacidad size={17} accent="#00B4B8" />}
                    {loading ? c.submitting : c.submit}
                  </button>
                </form>
              )}

              {/* Separación clara con Acceso Usuarios y Solicitud de Demo */}
              <div className="mt-6 pt-5 border-t border-[#0B1F36]/[0.08] space-y-2.5 text-xs text-[#4A5B6D]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span>{c.userNoticeTitle}</span>
                  <Link to="/auth" className="font-bold text-[#007A7D] hover:underline inline-flex items-center gap-1 py-1">
                    {c.userNoticeLink} <ArrowRight size={12} weight="bold" />
                  </Link>
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span>{c.newClientTitle}</span>
                  <Link to="/#contacto-comercial" className="font-bold text-[#0B1F36] hover:text-[#007A7D] hover:underline inline-flex items-center gap-1 py-1">
                    {c.newClientLink} <ArrowRight size={12} weight="bold" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Derecha: Valor del Portal Corporativo */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-start justify-between gap-5">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5EEAD4]">
                  {c.rightEyebrow}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em] mt-2 leading-tight">
                  {c.rightTitle}
                </h2>
              </div>
              <img
                src="/landing-v3/diff-hr-v3.svg?v=2"
                alt=""
                aria-hidden="true"
                className="hidden sm:block w-36 shrink-0 select-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {c.features.map((feat, idx) => {
                const Icon = FEATURE_ICONS[idx] || CheckCircle
                return (
                  <div
                    key={idx}
                    className="rounded-[24px] bg-white/[0.06] border border-white/12 p-5 space-y-2.5"
                  >
                    <div className="w-10 h-10 rounded-[14px] bg-[#00B4B8]/15 border border-[#00B4B8]/30 flex items-center justify-center text-white">
                      <Icon size={20} accent="#5EEAD4" />
                    </div>
                    <h3 className="text-sm font-bold text-white">{feat.title}</h3>
                    <p className="text-xs text-white/75 leading-relaxed">{feat.desc}</p>
                  </div>
                )
              })}
            </div>

            <p className="text-xs text-white/65 leading-relaxed border-t border-white/12 pt-4">
              {c.footerNote}
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
