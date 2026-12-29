// Página de autenticación — login, registro y recuperar contraseña
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, EnvelopeSimple, Eye, EyeSlash, LockKey, ShieldCheck, WarningCircle } from '@phosphor-icons/react'
import { IconAutoconocimiento } from '../components/icons/ElviaIcons'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { supabase } from '../services/authService'
import { Turnstile } from '@marsidev/react-turnstile'
import ParticipantValuePanel from '../components/auth/ParticipantValuePanel'
import LanguageSwitch from '../components/common/LanguageSwitch'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const INDICATIVOS_REG = [
  {code:'+52',label:'MX +52'},{code:'+57',label:'CO +57'},{code:'+54',label:'AR +54'},
  {code:'+56',label:'CL +56'},{code:'+51',label:'PE +51'},{code:'+58',label:'VE +58'},
  {code:'+593',label:'EC +593'},{code:'+591',label:'BO +591'},{code:'+598',label:'UY +598'},
  {code:'+506',label:'CR +506'},{code:'+507',label:'PA +507'},{code:'+503',label:'SV +503'},
  {code:'+502',label:'GT +502'},{code:'+504',label:'HN +504'},{code:'+505',label:'NI +505'},
  {code:'+1',label:'DO +1'},{code:'+53',label:'CU +53'},{code:'+34',label:'ES +34'},
  {code:'+1',label:'US +1'},{code:'+1',label:'CA +1'},{code:'+55',label:'BR +55'},
]

const checkPassword = (pwd) => ({
  length:  pwd.length >= 8,
  upper:   /[A-Z]/.test(pwd),
  number:  /[0-9]/.test(pwd),
  special: /[!@#$%^&*()\-_=+\[\]{};:'"\\|,.<>/?]/.test(pwd),
})

function EmailStatusScreen({ icon, title, subtitle, email, hint, ctaLabel, onBack, backHomeLabel }) {
  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
      <header className="bg-white border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ELVIA" className="min-h-[48px] inline-flex items-center">
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-9 object-contain" />
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitch variant="light" />
            <Link to="/" className="min-h-[48px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] transition-colors">
              <ArrowLeft size={14} weight="bold" />
              <span>{backHomeLabel}</span>
            </Link>
          </div>
        </div>
      </header>
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] overflow-hidden text-center">
          <div className="h-1 bg-[#00B4B8]" />
          <div className="p-8 sm:p-10">
            <div className="w-16 h-16 bg-[#EBF8F8] text-[#007A7D] rounded-[20px] border border-[#00B4B8]/25 flex items-center justify-center mx-auto mb-5">
              {icon}
            </div>
            <h2 className="text-xl font-bold text-[#0B1F36] tracking-[-0.02em] mb-2">{title}</h2>
            <p className="text-[#4A5B6D] text-sm mb-3 leading-relaxed">{subtitle}</p>
            <p className="bg-[#F4F8FB] border border-[#0B1F36]/[0.08] rounded-[16px] px-4 py-2.5 text-sm font-semibold text-[#0B1F36] break-all mb-5">
              {email}
            </p>
            <p className="text-[#64748B] text-xs mb-6 leading-relaxed">{hint}</p>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1F36] hover:bg-[#132C4A] text-white font-semibold text-sm px-6 py-2.5 transition-colors cursor-pointer"
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Auth() {
  const { t } = useTranslation('auth')
  const { user, login, register, logout, isRecovering } = useAuth()
  const { onboardingPendiente, isCompanyAdmin, isAdmin, perfil } = useProfile()
  const navigate = useNavigate()
  const turnstileRef = useRef(null)

  const [searchParams] = useSearchParams()
  const justActivated = searchParams.get('activated') === '1'
  // /auth solo muestra login — registro B2C deshabilitado en modo comercial B2B
  const [modo, setModo]         = useState(
    searchParams.get('forgot') ? 'forgot' : 'login'
  )
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [showPwd, setShowPwd]     = useState(false)
  const [nombre, setNombre]       = useState('')
  const [apellido, setApellido]   = useState('')
  const [indicativo, setIndicativo] = useState('+52')
  const [telefono, setTelefono]   = useState('')
  const [pais, setPais]           = useState('')
  const [loading, setLoading]           = useState(false)
  const [error, setError]               = useState('')
  const [aceptaPolitica, setAceptaPolitica] = useState(false)
  const [codigoAcceso, setCodigoAcceso] = useState('')
  const [turnstileToken, setTurnstileToken] = useState(null)
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const isLiveProdHost = typeof window !== 'undefined' && /(^|\.)elvia\.lat$/i.test(window.location.hostname)
  const effectiveSiteKey = turnstileSiteKey || (isLiveProdHost ? '' : '1x00000000000000000000AA')

  const pwdChecks = checkPassword(password)
  const pwdScore  = Object.values(pwdChecks).filter(Boolean).length
  const pwdStrong = pwdScore === 4

  // Estados de pantallas de confirmación
  const [verificando, setVerificando]     = useState(false) // post-registro
  const [resetEnviado, setResetEnviado]   = useState(false) // post-forgot
  // loginSuccess: true solo cuando el usuario hizo login DESDE ESTE FORMULARIO.
  // Si ya había sesión activa al llegar a /auth, se muestra banner sin auto-redirect.
  const [loginSuccess, setLoginSuccess]   = useState(false)

  // Redirigir solo después de un login/registro explícito en este formulario
  useEffect(() => {
    const isRecoveryMode = sessionStorage.getItem('elvia_recovery_mode') === 'true' || isRecovering || window.location.hash.includes('type=recovery')
    if (isRecoveryMode) {
      if (!window.location.pathname.startsWith('/reset-password')) {
        const savedHash = sessionStorage.getItem('elvia_recovery_hash') || ''
        navigate('/reset-password' + (window.location.hash || savedHash), { replace: true })
      }
      return
    }

    if (!user || !loginSuccess) return
    if (isCompanyAdmin || isAdmin) return
    const returnTo = searchParams.get('returnTo')
    if (returnTo && returnTo.startsWith('/')) {
      navigate(returnTo, { replace: true })
    } else if (onboardingPendiente) {
      navigate('/bienvenida', { replace: true })
    } else {
      navigate('/proyecto-laboral', { replace: true })
    }
  }, [user, loginSuccess, isCompanyAdmin, isAdmin, onboardingPendiente, navigate, isRecovering, searchParams])

  const cambiarModo = (nuevoModo) => {
    setModo(nuevoModo)
    setError('')
    setPassword('')
    setNombre(''); setApellido(''); setTelefono('')
    setTurnstileToken(null)
    if (turnstileRef.current) turnstileRef.current.reset()
  }

  // ── Traducción de errores de Supabase ─────────────────────────────────────
  const traducirError = (msg) => {
    if (msg.includes('Invalid login credentials')) return '__NO_REGISTRADO__'
    if (msg.includes('Email not confirmed'))        return t('errors.notConfirmedAuth')
    if (msg.includes('User already registered'))    return t('errors.alreadyRegistered')
    if (msg.includes('Password should be'))         return t('errors.weakPassword')
    if (msg.includes('rate limit'))                 return t('errors.rateLimit')
    if (msg.includes('Auth session missing') || msg.includes('session_not_found')) return t('errors.securityValidation')
    if (msg.includes('captcha'))                    return t('errors.captcha')
    return msg
  }

  // ── Login / Registro ──────────────────────────────────────────────────────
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

    try {
      if (modo === 'login') {
        const { error } = await login(cleanEmail, password, turnstileToken)
        if (error) {
          setError(traducirError(error.message))
          if (turnstileRef.current) turnstileRef.current.reset()
          setTurnstileToken(null)
        } else {
          setLoginSuccess(true)
        }
      } else {
        // Validaciones de registro
        if (!nombre.trim())    { setError('El nombre es requerido.'); setLoading(false); return }
        if (!apellido.trim())  { setError('El apellido es requerido.'); setLoading(false); return }
        if (!pwdStrong)        { setError('La contraseña no cumple los requisitos de seguridad.'); setLoading(false); return }
        if (!aceptaPolitica)   { setError('Debes aceptar la política de tratamiento de datos.'); setLoading(false); return }

        const { error } = await register(email, password, {
          nombre1:    nombre.trim(),
          apellido1:  apellido.trim(),
          indicativo1: indicativo,
          telefono1:  telefono.trim() || null,
          pais:       pais || null,
        }, turnstileToken)
        if (error) {
          if (turnstileRef.current) turnstileRef.current.reset()
          setTurnstileToken(null)
          setError(traducirError(error.message))
        } else {
          if (codigoAcceso.trim()) {
            localStorage.setItem('pending_access_code', codigoAcceso.trim().toUpperCase())
          }
          fetch(`${API}/api/email/bienvenida`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
          }).catch(() => {})
          setVerificando(true)
        }
      }
    } catch {
      setError(t('errors.unexpected'))
    } finally {
      setLoading(false)
    }
  }

  // ── Recuperar contraseña ──────────────────────────────────────────────────
  const handleForgot = async (e) => {
    e.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t('errors.invalidEmail'))
      return
    }
    setLoading(true)
    setError('')

    try {
      const resetUrl = `${window.location.origin}/reset-password`
      // Delegamos la generación del link y el envío del mail al backend
      // Esto evita el mail genérico de Supabase y nos deja usar nuestro template de Resend
      const response = await fetch(`${API}/api/email/recuperacion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, resetUrl }),
      })

      if (!response.ok) {
        const data = await response.json()
        setError(data.error || t('errors.resetFailed'))
      } else {
        setResetEnviado(true)
      }
    } catch {
      setError(t('errors.unexpected'))
    } finally {
      setLoading(false)
    }
  }

  // ── Pantalla: verificar email (post-registro) ─────────────────────────────
  if (verificando) {
    return (
      <EmailStatusScreen
        icon={<EnvelopeSimple size={30} weight="duotone" />}
        title={t('verifySent.title')}
        subtitle={t('verifySent.subtitle')}
        email={email}
        hint={t('verifySent.hint')}
        ctaLabel={t('verifySent.cta')}
        backHomeLabel={t('nav.backHome')}
        onBack={() => { setVerificando(false); cambiarModo('login') }}
      />
    )
  }

  // ── Pantalla: reset enviado (post-forgot) ─────────────────────────────────
  if (resetEnviado) {
    return (
      <EmailStatusScreen
        icon={<LockKey size={30} weight="duotone" />}
        title={t('forgotSent.title')}
        subtitle={t('forgotSent.subtitle')}
        email={email}
        hint={t('forgotSent.hint')}
        ctaLabel={t('forgotSent.back')}
        backHomeLabel={t('nav.backHome')}
        onBack={() => { setResetEnviado(false); cambiarModo('login') }}
      />
    )
  }

  // ── Separación estricta: cuenta corporativa / RR. HH. / staff en login de usuarios ──
  if (user && (isCompanyAdmin || isAdmin) && !verificando && !resetEnviado) {
    const emailActivo = perfil?.email_principal || user.email || ''
    return (
      <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
        <header className="bg-white border-b border-[#0B1F36]/[0.08]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
            <Link to="/" aria-label="ELVIA" className="min-h-[48px] inline-flex items-center">
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-9 object-contain" />
            </Link>
            <div className="flex items-center gap-3">
              <LanguageSwitch variant="light" />
              <Link to="/" className="min-h-[48px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] transition-colors">
                <ArrowLeft size={14} weight="bold" />
                <span>{t('nav.backHome')}</span>
              </Link>
            </div>
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] p-8 shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
              <ShieldCheck size={14} weight="duotone" />
              <span>{t('separation.badge')}</span>
            </div>
            <h1 className="text-xl font-bold text-[#0B1F36] tracking-[-0.02em]">{t('separation.title')}</h1>
            <p className="text-sm text-[#4A5B6D] leading-relaxed">
              <Trans
                i18nKey="auth:separation.authBody"
                values={{ email: emailActivo }}
                components={{ b: <strong /> }}
              />
            </p>
            <div className="space-y-2.5 pt-2">
              <Link
                to="/acceso-empresas"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-6 bg-[#0B1F36] hover:bg-[#132C4A] text-white font-semibold text-sm rounded-full transition-colors"
              >
                <span>{t('separation.portalCta')}</span>
                <ArrowRight size={15} weight="bold" />
              </Link>
              <button
                type="button"
                onClick={async () => { await logout(); setLoginSuccess(false) }}
                className="w-full min-h-[48px] py-2.5 px-6 border border-[#0B1F36]/15 hover:bg-[#F4F8FB] text-[#0B1F36] font-semibold rounded-full transition-colors text-sm cursor-pointer"
              >
                {t('separation.logoutAndSwitch')}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Sesión activa (usuario llegó a /auth ya logueado, sin hacer login aquí) ──
  if (user && !loginSuccess && !verificando && !resetEnviado) {
    const destino = onboardingPendiente ? '/bienvenida' : '/proyecto-laboral'
    const emailActivo = perfil?.email_principal || user.email || ''
    const handleContinuar = () => navigate(destino, { replace: true })
    const handleCerrar = async () => { await logout(); setLoginSuccess(false) }

    return (
      <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
        <header className="bg-white border-b border-[#0B1F36]/[0.08]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
            <Link to="/" aria-label="ELVIA" className="min-h-[48px] inline-flex items-center">
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-9 object-contain" />
            </Link>
            <div className="flex items-center gap-3">
              <LanguageSwitch variant="light" />
              <Link to="/" className="min-h-[48px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] transition-colors">
                <ArrowLeft size={14} weight="bold" />
                <span>{t('nav.backHome')}</span>
              </Link>
            </div>
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md">
            <div className="bg-white rounded-[32px] border border-[#0B1F36]/[0.08] p-8 shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] text-center">
              <div className="w-14 h-14 bg-[#EBF8F8] border border-[#00B4B8]/25 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-[#007A7D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-[#0B1F36] tracking-[-0.02em] mb-1">{t('activeSession.title')}</h2>
              <p className="text-sm text-[#4A5B6D] mb-1">{t('activeSession.connectedAs')}</p>
              <p className="text-sm font-semibold text-[#0B1F36] mb-6 truncate">{emailActivo}</p>
              <button
                onClick={handleContinuar}
                className="w-full min-h-[48px] py-3 px-6 bg-[#0B1F36] hover:bg-[#132C4A] text-white font-semibold rounded-full transition-colors mb-3 cursor-pointer"
              >
                {t('activeSession.continue')}
              </button>
              <button
                onClick={handleCerrar}
                className="w-full min-h-[48px] py-2.5 px-6 border border-[#0B1F36]/15 hover:bg-[#F4F8FB] text-[#0B1F36] font-semibold rounded-full transition-colors text-sm cursor-pointer"
              >
                {t('activeSession.switchAccount')}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Formulario principal ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
      {/* Header limpio de participantes (sin login HR) */}
      <header className="bg-white border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ELVIA" className="min-h-[48px] inline-flex items-center">
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-9 object-contain" />
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitch variant="light" />
            <Link to="/" className="min-h-[48px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B6D] hover:text-[#0B1F36] transition-colors">
              <ArrowLeft size={14} weight="bold" />
              <span>{t('nav.backHome')}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-8 sm:py-12 px-5 sm:px-8">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-5">
            <div className="bg-white rounded-[32px] border border-[#0B1F36]/[0.08] p-7 sm:p-8 shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)]">

              {/* Encabezado de tarjeta */}
              <div className="mb-6">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF8F8] border border-[#00B4B8]/30 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#007A7D] mb-3">
                  <IconAutoconocimiento size={14} accent="#007A7D" />
                  <span>{modo === 'forgot' ? t('login.forgotBadge') : t('login.authBadge')}</span>
                </div>
                <h1 className="text-2xl sm:text-[26px] font-bold text-[#0B1F36] tracking-[-0.025em]">
                  {modo === 'login' ? t('login.authTitle') : modo === 'register' ? 'Crear cuenta' : t('login.forgotTitle')}
                </h1>
                <p className="text-sm text-[#4A5B6D] mt-1.5 leading-relaxed">
                  {modo === 'login'
                    ? t('login.authSubtitle')
                    : modo === 'register'
                      ? 'Crea tu cuenta'
                      : t('login.forgotSubtitle')}
                </p>
              </div>

              {justActivated && modo === 'login' && (
                <div className="mb-4 flex items-start gap-2.5 rounded-[18px] border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
                  <span>{t('login.justActivatedAuth')}</span>
                </div>
              )}

          {/* ── Formulario olvidé contraseña ── */}
          {modo === 'forgot' ? (
            <form noValidate onSubmit={handleForgot} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B1F36] mb-1.5">{t('login.accountEmailLabel')}</label>
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)} required
                  placeholder={t('login.emailPlaceholderAuth')}
                  onInvalid={e => e.target.setCustomValidity(t('errors.invalidEmail'))}
                  onInput={e => e.target.setCustomValidity('')}
                  className="w-full min-h-[48px] bg-white border border-[#0B1F36]/15 rounded-[16px] px-4 py-2.5 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors"
                />
              </div>

              {error && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-[18px] text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="submit" disabled={loading}
                className="w-full min-h-[48px] py-3 bg-[#0B1F36] text-white font-semibold text-sm rounded-full hover:bg-[#132C4A] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading
                  ? <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      {t('login.submittingForgot')}
                    </span>
                  : t('login.submitForgot')
                }
              </button>
            </form>

          ) : (
            /* ── Formulario login / registro ── */
            <form noValidate onSubmit={handleSubmit} className="space-y-4">

              {/* Nombre + Apellido — solo en registro */}
              {modo === 'register' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Nombre <span className="text-red-400">*</span></label>
                    <input
                      type="text" value={nombre} onChange={e => setNombre(e.target.value)} required
                      placeholder="Ej: María"
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Apellido <span className="text-red-400">*</span></label>
                    <input
                      type="text" value={apellido} onChange={e => setApellido(e.target.value)} required
                      placeholder="Ej: García"
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* País — solo en registro */}
              {modo === 'register' && (
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">País <span className="text-red-400">*</span></label>
                  <select
                    value={pais} onChange={e => setPais(e.target.value)} required
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 bg-white transition-colors"
                  >
                    <option value="">Selecciona tu país</option>
                    {['México','Colombia','Argentina','Chile','Perú','España','Estados Unidos','Venezuela','Ecuador','Bolivia','Uruguay','Paraguay','Costa Rica','Guatemala','Panamá','Otro'].map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Teléfono — solo en registro */}
              {modo === 'register' && (
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    Teléfono <span className="text-gray-400 font-normal">(opcional)</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={indicativo} onChange={e => setIndicativo(e.target.value)}
                      className="border border-gray-200 rounded-xl px-2 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 bg-white text-gray-700 shrink-0"
                    >
                      {INDICATIVOS_REG.map((i, idx) => (
                        <option key={idx} value={i.code}>{i.label}</option>
                      ))}
                    </select>
                    <input
                      type="tel" value={telefono} onChange={e => setTelefono(e.target.value.replace(/\D/g, ''))}
                      placeholder="55 1234 5678"
                      className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-[#0B1F36] mb-1.5">{t('login.emailLabelRequired')} <span className="text-red-400">*</span></label>
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)} required
                  placeholder={t('login.emailPlaceholderAuth')}
                  onInvalid={e => e.target.setCustomValidity(t('errors.invalidEmail'))}
                  onInput={e => e.target.setCustomValidity('')}
                  className="w-full min-h-[48px] border border-[#0B1F36]/15 rounded-[16px] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors bg-white text-[#0B1F36] placeholder:text-[#64748B]/75"
                />
              </div>

              {/* Contraseña */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#0B1F36]">
                    {t('login.passwordLabel')} <span className="text-red-400">*</span>
                  </label>
                  {modo === 'login' && (
                    <button type="button" onClick={() => cambiarModo('forgot')}
                      className="text-xs text-[#007A7D] hover:underline font-semibold py-1">
                      {t('login.forgotLink')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password} onChange={e => setPassword(e.target.value)} required
                    placeholder="••••••••"
                    className="w-full min-h-[48px] border border-[#0B1F36]/15 rounded-[16px] px-4 py-2.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D] transition-colors bg-white text-[#0B1F36]"
                  />
                  <button type="button" onClick={() => setShowPwd(v => !v)}
                    aria-label={showPwd ? t('login.hidePassword') : t('login.showPassword')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer">
                    {showPwd ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {/* Indicador de fortaleza — solo en registro */}
                {modo === 'register' && password.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {/* Barra */}
                    <div className="flex gap-1">
                      {[0,1,2,3].map(i => (
                        <div key={i} className={'h-1 flex-1 rounded-full transition-colors '+(
                          pwdScore > i
                            ? pwdScore === 4 ? 'bg-emerald-500'
                            : pwdScore === 3 ? 'bg-amber-400'
                            : 'bg-red-400'
                            : 'bg-gray-200'
                        )}/>
                      ))}
                    </div>
                    {/* Checklist */}
                    <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                      {[
                        { key:'length',  label:'8+ caracteres'  },
                        { key:'upper',   label:'1 mayúscula'    },
                        { key:'number',  label:'1 número'       },
                        { key:'special', label:'1 símbolo (!@#…)'},
                      ].map(c => (
                        <p key={c.key} className={'text-xs flex items-center gap-1 '+(pwdChecks[c.key]?'text-emerald-600':'text-gray-400')}>
                          <span>{pwdChecks[c.key] ? '✓' : '○'}</span> {c.label}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Código promocional — solo en registro */}
              {modo === 'register' && (
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    Código promocional <span className="text-gray-400 font-normal">(opcional)</span>
                  </label>
                  <input
                    type="text" value={codigoAcceso}
                    onChange={e => setCodigoAcceso(e.target.value.toUpperCase())}
                    placeholder="EJ: ELVIA2026" maxLength={30}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors uppercase tracking-widest"
                  />
                  <p className="text-xs text-gray-400 mt-1">¿Te compartieron un código? Ingrésalo aquí para activar tu plan.</p>
                </div>
              )}

              {/* Checkbox política — solo en registro */}
              {modo === 'register' && (
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input type="checkbox" checked={aceptaPolitica}
                    onChange={e => { setAceptaPolitica(e.target.checked); setError('') }}
                    className="mt-0.5 w-4 h-4 accent-teal-600 shrink-0 cursor-pointer"
                  />
                  <span className="text-xs text-gray-500 leading-relaxed">
                    He leído y acepto la{' '}
                    <a href="/privacidad" target="_blank" rel="noreferrer"
                       className="text-teal-600 font-semibold hover:underline">
                      Política de Privacidad y Tratamiento de Datos
                    </a>{' '}de ELVIA.
                  </span>
                </label>
              )}

              {/* Validación de robot (Cloudflare Turnstile) — login y registro */}
              <div className="flex justify-center items-center min-h-[76px] py-3 my-1">
                {effectiveSiteKey ? (
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={effectiveSiteKey}
                    onSuccess={(token) => setTurnstileToken(token)}
                    onExpire={() => setTurnstileToken(null)}
                    onError={() => {
                      setError(t('errors.turnstileWidget'))
                      if (turnstileRef.current) turnstileRef.current.reset()
                      setTurnstileToken(null)
                    }}
                  />
                ) : (
                  <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    {t('errors.turnstilePending')}
                  </p>
                )}
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2 p-3.5 bg-rose-50 border border-rose-200 rounded-[18px] text-xs font-medium text-rose-800">
                  <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5 text-rose-600" />
                  {error === '__NO_REGISTRADO__' ? (
                    <span>
                      {t('errors.noAccountPrefix')}{' '}
                      <button type="button" onClick={() => cambiarModo('forgot')}
                        className="underline font-semibold hover:text-rose-950 cursor-pointer">
                        {t('login.forgotLink')}
                      </button>
                      {' '}{t('errors.noAccountSuffix')}
                    </span>
                  ) : <span>{error}</span>}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (modo === 'register' && (!aceptaPolitica || !pwdStrong))}
                className="w-full min-h-[48px] py-3 px-6 bg-[#0B1F36] hover:bg-[#132C4A] text-white font-semibold text-sm rounded-full shadow-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading
                  ? <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"/>
                      {modo === 'login' ? t('login.entering') : 'Registrando...'}
                    </span>
                  : <>
                      <LockKey size={16} weight="duotone" className="text-[#00B4B8]" />
                      <span>{modo === 'login' ? t('login.submitAuth') : 'Registrarme'}</span>
                      <ArrowRight size={15} weight="bold" />
                    </>
                }
              </button>

              {modo === 'login' && (
                <p className="text-xs text-[#4A5B6D] leading-relaxed pt-3 border-t border-[#0B1F36]/[0.08]">
                  {t('login.noOrgCtaPrefix')}{' '}
                  <a href="/#contacto-comercial" className="font-semibold text-[#007A7D] hover:underline">
                    {t('login.noOrgCtaLink')}
                  </a>
                </p>
              )}
            </form>
          )}

          {/* Volver al login desde registro (B2B) */}
          {modo === 'register' && (
            <p className="mt-5 text-center text-sm text-[#4A5B6D]">
              ¿Ya tienes cuenta?{' '}
              <button onClick={() => cambiarModo('login')} className="text-[#007A7D] font-semibold hover:underline py-2">
                Inicia sesión
              </button>
            </p>
          )}
          {/* Olvidaste contraseña — volver desde forgot */}
          {modo === 'forgot' && (
            <p className="mt-5 text-center text-sm text-[#4A5B6D]">
              <button onClick={() => cambiarModo('login')} className="text-[#007A7D] font-semibold hover:underline py-2">
                {t('login.backToLogin')}
              </button>
            </p>
          )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <ParticipantValuePanel />
          </div>
        </div>
      </main>
    </div>
  )
}
