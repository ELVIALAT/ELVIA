// Página de activación de cuenta B2B
// Ruta: /empresas/:slug/activar  y  /universidades/:slug/activar
// Llega aquí desde el email de invitación con hash de tipo 'recovery'
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../services/authService'
import { useTenant, DEFAULT_TENANT } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useLocale } from '../context/LocaleStore'
import LanguageSwitch from '../components/common/LanguageSwitch'
import { CheckCircle, LockKey, Eye, EyeSlash, Warning, ShieldCheck } from '@phosphor-icons/react'
import { Turnstile } from '@marsidev/react-turnstile'

import { confirmProgramActivation } from '../features/contracts/api'
import ManagedActivation from '../features/contracts/ManagedActivation'

const COPY = {
  es: {
    strength: { length: '8+ caracteres', upper: 'Mayúscula', number: 'Número', special: 'Carácter especial' },
    errors: {
      minLength: 'La contraseña debe tener al menos 8 caracteres.',
      requirements: 'La contraseña debe incluir mayúscula, número y carácter especial.',
      mismatch: 'Las contraseñas no coinciden.',
      saveFailed: 'No se pudo guardar la contraseña. Revisa el enlace de activación.',
      confirmFailed: 'No se pudo confirmar la activación. Vuelve a intentarlo.',
      turnstile: 'Error en la validación de seguridad. Intenta de nuevo.',
    },
    alreadyActiveTitle: 'Tu cuenta ya está activa',
    alreadyActiveBody: 'Ya tienes una sesión iniciada. Puedes ir directo a tu panel.',
    goToDashboard: 'Ir a mi panel',
    expiredTitle: 'Enlace expirado',
    expiredBody: 'Este enlace de acceso ha vencido. Pide a tu ejecutivo de ELVIA que revise tu invitación.',
    backHome: 'Volver al inicio',
    successTitle: '¡Cuenta activada!',
    successBody: 'Tu contraseña quedó configurada correctamente. Ahora inicia sesión con tu correo y la contraseña que acabas de crear.',
    goToHrPortal: 'Ir al portal HR',
    signIn: 'Iniciar sesión',
    greeting: 'Hola, {{name}}',
    activateAccountTitle: 'Activa tu cuenta',
    subtitleNamed: 'Bienvenido',
    subtitleProgram: 'al programa {{org}}',
    subtitlePrompt: 'Crea tu contraseña para empezar.',
    subtitleAnonProgram: 'Programa {{org}} · ',
    subtitleAnonPrompt: 'Crea tu contraseña para empezar',
    noLinkBodyPrefix: 'Para activar tu cuenta necesitas abrir el',
    noLinkBodyBold: 'enlace personal de activación',
    noLinkBodySuffix: 'que enviamos a tu correo electrónico.',
    noLinkHint: '¿No lo encuentras? Revisa tu carpeta de spam o pide a tu ejecutivo de ELVIA que revise la invitación.',
    noLinkCta: 'Ya activé mi cuenta · Iniciar sesión',
    verifyingLink: 'Verificando enlace de activación…',
    newPasswordLabel: 'Nueva contraseña',
    newPasswordPlaceholder: 'Mínimo 8 caracteres',
    confirmLabel: 'Confirmar contraseña',
    confirmPlaceholder: 'Repite la contraseña',
    hideConfirm: 'Ocultar confirmación',
    showConfirm: 'Mostrar confirmación',
    activating: 'Activando…',
    confirmActivation: 'Confirmar activación',
    activateAccountBtn: 'Activar cuenta',
    confidentialityNote: 'Tu información es confidencial y está protegida.',
  },
  en: {
    strength: { length: '8+ characters', upper: 'Uppercase', number: 'Number', special: 'Special character' },
    errors: {
      minLength: 'Password must be at least 8 characters long.',
      requirements: 'Password must include an uppercase letter, a number, and a special character.',
      mismatch: 'Passwords do not match.',
      saveFailed: 'Could not save the password. Please check your activation link.',
      confirmFailed: 'Could not confirm activation. Please try again.',
      turnstile: 'Security validation error. Please try again.',
    },
    alreadyActiveTitle: 'Your account is already active',
    alreadyActiveBody: 'You already have an active session. You can go straight to your dashboard.',
    goToDashboard: 'Go to my dashboard',
    expiredTitle: 'Link expired',
    expiredBody: 'This access link has expired. Ask your ELVIA representative to review your invitation.',
    backHome: 'Back to home',
    successTitle: 'Account activated!',
    successBody: 'Your password has been configured successfully. Now sign in with your email and the password you just created.',
    goToHrPortal: 'Go to HR portal',
    signIn: 'Sign in',
    greeting: 'Hi, {{name}}',
    activateAccountTitle: 'Activate your account',
    subtitleNamed: 'Welcome',
    subtitleProgram: 'to the {{org}} program',
    subtitlePrompt: 'Create your password to get started.',
    subtitleAnonProgram: '{{org}} Program · ',
    subtitleAnonPrompt: 'Create your password to get started',
    noLinkBodyPrefix: 'To activate your account, open the',
    noLinkBodyBold: 'personal activation link',
    noLinkBodySuffix: 'that we sent to your email address.',
    noLinkHint: 'Can’t find it? Check your spam folder or ask your ELVIA representative to resend the invitation.',
    noLinkCta: 'I already activated my account · Sign in',
    verifyingLink: 'Verifying activation link…',
    newPasswordLabel: 'New password',
    newPasswordPlaceholder: 'Minimum 8 characters',
    confirmLabel: 'Confirm password',
    confirmPlaceholder: 'Repeat your password',
    hideConfirm: 'Hide confirmation',
    showConfirm: 'Show confirmation',
    activating: 'Activating…',
    confirmActivation: 'Confirm activation',
    activateAccountBtn: 'Activate account',
    confidentialityNote: 'Your information is confidential and protected.',
  },
}

function PasswordStrength({ checks, score, labels }) {
  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map(n => (
          <div key={n} className={`h-1 flex-1 rounded-full transition-colors ${n <= score ? (score < 3 ? 'bg-amber-400' : 'bg-emerald-500') : 'bg-gray-200'}`} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {Object.entries(checks).map(([k, ok]) => (
          <span key={k} className={`text-[11px] font-medium flex items-center gap-1 ${ok ? 'text-emerald-600' : 'text-gray-400'}`}>
            <span>{ok ? '✓' : '○'}</span>{labels[k]}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function ActivarCuenta() {
  const [invitation] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('licencia'))
  return invitation ? <ManagedActivation token={invitation} /> : <LegacyActivation />
}

function LegacyActivation() {
  const { slug } = useParams()
  const navigate  = useNavigate()
  const { locale } = useLocale()
  const c = COPY[locale] || COPY.es
  const { tenant, loading: tenantLoading, isUniversity } = useTenant()
  const { setIsRecovering, user, loading: authLoading } = useAuth()
  const { isCompanyAdmin, onboardingPendiente, featuresDesbloqueadas } = useProfile()

  const [password, setPassword]       = useState('')
  const [confirmar, setConfirmar]     = useState('')
  const [verPass, setVerPass]         = useState(false)
  const [verConfirmar, setVerConfirmar] = useState(false)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState('')
  const [passwordSaved, setPasswordSaved] = useState(false)
  const [exito, setExito]             = useState(false)
  const [tokenValido, setTokenValido] = useState(false)
  const [tokenExpirado, setTokenExpirado] = useState(false)
  const [sinEnlace, setSinEnlace] = useState(false)
  const [wasCompanyAdmin, setWasCompanyAdmin] = useState(false)
  const [candidateName, setCandidateName] = useState('')
  const [turnstileToken, setTurnstileToken] = useState(null)
  const turnstileRef = useRef(null)
  // Capturar el hash UNA vez al montar (no leer window.location.hash en render)
  const [initialHash] = useState(() => (typeof window !== 'undefined' ? window.location.hash : ''))

  const sectorPath = isUniversity ? 'universidades' : 'empresas'
  const primary    = tenant?.primary_color || DEFAULT_TENANT.primary_color
  const logo       = tenant?.logo_url || null

  const checkPassword = (pwd) => ({
    length:  pwd.length >= 8,
    upper:   /[A-Z]/.test(pwd),
    number:  /[0-9]/.test(pwd),
    special: /[!@#$%^&*()\-_=+[\]{};:'"\\|,.<>/?]/.test(pwd),
  })
  const pwdChecks = checkPassword(password)
  const pwdScore  = Object.values(pwdChecks).filter(Boolean).length
  const pwdStrong = pwdScore === 4

  useEffect(() => {
    if (initialHash.includes('error_code=otp_expired') || initialHash.includes('error=access_denied')) {
      setTokenExpirado(true)
      return
    }

    // Si el hash contiene un token de activación, cerramos cualquier sesión previa
    // ÚNICAMENTE si el token del hash no coincide con la sesión actual.
    // Esto evita cerrar la sesión recién iniciada por el token de recuperación en la carga de la página.
    const hasActivationToken = initialHash.includes('access_token') || initialHash.includes('type=recovery')

    const init = async () => {
      if (hasActivationToken) {
        const { data: { session: existing } } = await supabase.auth.getSession()
        if (existing) {
          const params = new URLSearchParams(initialHash.replace('#', '?'))
          const hashToken = params.get('access_token')
          // Solo cerrar sesión si la sesión activa NO corresponde al token del enlace
          if (hashToken && existing.access_token !== hashToken) {
            await supabase.auth.signOut()
          }
        }
      } else {
        // Sin hash de token: revisar si ya hay sesión activa (caso cuenta ya activada)
        const { data: { session } } = await supabase.auth.getSession()
        if (session) {
          setTokenValido(true)
          const meta = session.user?.user_metadata || {}
          const name = [meta.nombre1 || meta.nombre, meta.apellido1 || meta.apellido].filter(Boolean).join(' ').trim()
          if (name) setCandidateName(name)
        } else {
          // Evita spinner infinito cuando llegan desde "Activar mi cuenta" sin enlace de correo
          setSinEnlace(true)
        }
      }
    }
    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setTokenValido(true)
        const meta = session?.user?.user_metadata || {}
        const name = [meta.nombre1, meta.apellido1].filter(Boolean).join(' ').trim()
        if (name) setCandidateName(name)
      } else if (event === 'SIGNED_OUT' || !session) {
        setTokenValido(false)
        setCandidateName('')
      }
    })
    return () => subscription.unsubscribe()
  }, [initialHash])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!passwordSaved && password.length < 8) {
      setError(c.errors.minLength)
      return
    }
    if (!passwordSaved && !pwdStrong) {
      setError(c.errors.requirements)
      return
    }
    if (!passwordSaved && password !== confirmar) {
      setError(c.errors.mismatch)
      return
    }

    setLoading(true)
    try {
      if (!passwordSaved) {
        const { error: passwordError } = await supabase.auth.updateUser({ password })
        if (passwordError) {
          turnstileRef.current?.reset()
          setTurnstileToken(null)
          throw new Error(c.errors.saveFailed)
        }
        setPasswordSaved(true)
      }
      const { data: { session } } = await supabase.auth.getSession()
      await confirmProgramActivation(session?.access_token)
    } catch (err) {
      setError(err.message || c.errors.confirmFailed)
      setLoading(false)
      return
    }

    // Capturar si el usuario activado es company_admin antes de signOut (limpia perfil)
    const activatedAsHr = Boolean(isCompanyAdmin)
    setWasCompanyAdmin(activatedAsHr)

    // CRÍTICO: cerrar sesión + limpiar estado de recovery.
    // Esto rompe el cordón umbilical con AuthContext y garantiza que el siguiente
    // paso (login manual) arranque desde cero, sin races ni perfiles stale.
    if (setIsRecovering) setIsRecovering(false)
    sessionStorage.removeItem('elvia_recovery_mode')
    sessionStorage.removeItem('elvia_recovery_hash')
    try { await supabase.auth.signOut() } catch { /* ignorar */ }

    setLoading(false)
    setExito(true)
    // NO auto-redirect. El usuario hace clic explícito en el botón de éxito.
  }

  if (tenantLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB]">
        <div className="w-8 h-8 border-2 border-[#0B1F36]/15 border-t-[#0B1F36] rounded-full animate-spin" />
      </div>
    )
  }

  // Si hay sesión activa pero NO hay token de recovery en el hash → cuenta ya activada
  // o es un admin que aterrizó aquí por error.
  const hasRecoveryHash = initialHash.includes('type=recovery') || initialHash.includes('access_token')
  if (user && !tokenValido && !hasRecoveryHash && !exito) {
    const destino = isCompanyAdmin
      ? '/empresa-admin'
      : onboardingPendiente
        ? '/bienvenida'
        : featuresDesbloqueadas
          ? '/dashboard'
          : '/proyecto-laboral'
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex flex-col items-center justify-center px-6 relative">
        <div className="absolute top-4 right-6">
          <LanguageSwitch variant="light" />
        </div>
        <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-8 text-center">
          <CheckCircle size={52} className="mx-auto mb-4" style={{ color: primary }} weight="duotone" />
          <h1 className="text-xl font-bold text-[#0B1F36] mb-2">{c.alreadyActiveTitle}</h1>
          <p className="text-sm text-[#4A5B6D] mb-6 leading-relaxed">
            {c.alreadyActiveBody}
          </p>
          <button
            onClick={() => navigate(destino)}
            className="min-h-[48px] px-7 py-2.5 text-white text-sm font-semibold rounded-full hover:opacity-90 transition-opacity cursor-pointer"
            style={{ backgroundColor: primary }}
          >
            {c.goToDashboard}
          </button>
        </div>
      </div>
    )
  }

  // ── Token expirado ────────────────────────────────────────────────────────
  if (tokenExpirado) {
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex flex-col items-center justify-center px-6 relative">
        <div className="absolute top-4 right-6">
          <LanguageSwitch variant="light" />
        </div>
        <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-8 text-center">
          <Warning size={52} className="text-amber-500 mx-auto mb-4" weight="duotone" />
          <h1 className="text-xl font-bold text-[#0B1F36] mb-2">{c.expiredTitle}</h1>
          <p className="text-sm text-[#4A5B6D] mb-6 leading-relaxed">
            {c.expiredBody}
          </p>
          <button
            onClick={() => navigate(`/${sectorPath}/${slug}`)}
            className="min-h-[48px] px-7 py-2.5 text-white text-sm font-semibold rounded-full hover:opacity-90 transition-opacity cursor-pointer"
            style={{ backgroundColor: primary }}
          >
            {c.backHome}
          </button>
        </div>
      </div>
    )
  }

  // ── Éxito ─────────────────────────────────────────────────────────────────
  if (exito) {
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex flex-col items-center justify-center px-6 relative">
        <div className="absolute top-4 right-6">
          <LanguageSwitch variant="light" />
        </div>
        <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-8 text-center">
          <CheckCircle size={64} className="mx-auto mb-5" style={{ color: primary }} weight="duotone" />
          <h1 className="text-2xl font-bold text-[#0B1F36] mb-2">{c.successTitle}</h1>
          <p className="text-sm text-[#4A5B6D] mb-8 leading-relaxed">
            {c.successBody}
          </p>
          <button
            onClick={() => navigate(
              wasCompanyAdmin
                ? `/${sectorPath}/${slug}/hr?activated=1`
                : `/${sectorPath}/${slug}/login?activated=1`,
              { replace: true }
            )}
            className="w-full min-h-[48px] py-3 px-6 text-sm font-semibold text-white rounded-full shadow-sm hover:opacity-90 transition-all cursor-pointer"
            style={{ backgroundColor: primary }}
          >
            {wasCompanyAdmin ? c.goToHrPortal : c.signIn}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36] flex flex-col">
      {/* Header minimal con logos */}
      <header className="bg-white border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-h-[48px]">
            {logo && (
              <img src={logo} alt={tenant?.name || ''} className="h-10 sm:h-12 object-contain max-w-[180px]" />
            )}
            {logo && (
              <div className="h-6 w-px bg-[#0B1F36]/12" />
            )}
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-8 object-contain opacity-85" />
          </div>
          <LanguageSwitch variant="light" />
        </div>
      </header>

      {/* Formulario */}
      <div className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-7 sm:p-9">
          <div className="text-center mb-7">
            <div
              className="inline-flex items-center justify-center w-14 h-14 rounded-[18px] mb-4"
              style={{ backgroundColor: `color-mix(in srgb, ${primary} 12%, transparent)` }}
            >
              <LockKey size={28} style={{ color: primary }} weight="duotone" />
            </div>
            <h1 className="text-2xl font-bold text-[#0B1F36] tracking-[-0.025em] mb-1">
              {candidateName ? c.greeting.replace('{{name}}', () => candidateName.split(' ')[0]) : c.activateAccountTitle}
            </h1>
            <p className="text-sm text-[#4A5B6D]">
              {candidateName
                ? `${c.subtitleNamed}${tenant?.name ? ` ${c.subtitleProgram.replace('{{org}}', () => tenant.name)}` : ''}. ${c.subtitlePrompt}`
                : `${tenant?.name ? c.subtitleAnonProgram.replace('{{org}}', () => tenant.name) : ''}${c.subtitleAnonPrompt}`}
            </p>
          </div>

          {sinEnlace && !tokenValido ? (
            <div className="bg-[#F4F8FB] border border-[#0B1F36]/[0.08] rounded-[24px] p-6 text-center space-y-4">
              <p className="text-sm text-[#4A5B6D] leading-relaxed">
                {c.noLinkBodyPrefix} <strong className="text-[#0B1F36]">{c.noLinkBodyBold}</strong> {c.noLinkBodySuffix}
              </p>
              <p className="text-xs text-[#64748B]">
                {c.noLinkHint}
              </p>
              <button
                type="button"
                onClick={() => navigate(`/${sectorPath}/${slug}/login`)}
                className="w-full min-h-[48px] py-3 px-6 text-sm font-semibold text-white rounded-full hover:opacity-90 transition-opacity cursor-pointer"
                style={{ backgroundColor: primary }}
              >
                {c.noLinkCta}
              </button>
            </div>
          ) : !tokenValido ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="w-7 h-7 border-2 border-[#0B1F36]/15 border-t-[#0B1F36] rounded-full animate-spin" />
              <p className="text-sm text-[#64748B]">{c.verifyingLink}</p>
            </div>
          ) : (
            <form noValidate onSubmit={handleSubmit} className="space-y-5">
              <fieldset hidden={passwordSaved} disabled={passwordSaved} className="space-y-5">
              {/* Contraseña */}
              <div>
                <label className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                  {c.newPasswordLabel}
                </label>
                <div className="relative">
                  <input
                    type={verPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    placeholder={c.newPasswordPlaceholder}
                    className="w-full min-h-[48px] px-4 py-2.5 pr-12 text-sm border border-[#0B1F36]/15 rounded-[16px] bg-white text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:border-[#007A7D] transition-colors"
                    style={{ '--tw-ring-color': `${primary}33` }}
                  />
                  <button
                    type="button"
                    onClick={() => setVerPass(v => !v)}
                    aria-label={c.newPasswordLabel}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
                  >
                    {verPass ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {password && <PasswordStrength checks={pwdChecks} score={pwdScore} labels={c.strength} />}
              </div>

              {/* Confirmar */}
              <div>
                <label className="block text-xs font-semibold text-[#0B1F36] mb-1.5">
                  {c.confirmLabel}
                </label>
                <div className="relative">
                  <input
                    type={verConfirmar ? 'text' : 'password'}
                    value={confirmar}
                    onChange={e => setConfirmar(e.target.value)}
                    placeholder={c.confirmPlaceholder}
                    className="w-full min-h-[48px] px-4 py-2.5 pr-12 text-sm border border-[#0B1F36]/15 rounded-[16px] bg-white text-[#0B1F36] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:border-[#007A7D] transition-colors"
                    style={{ '--tw-ring-color': `${primary}33` }}
                  />
                  <button
                    type="button"
                    onClick={() => setVerConfirmar(v => !v)}
                    aria-label={verConfirmar ? c.hideConfirm : c.showConfirm}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer"
                  >
                    {verConfirmar ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {confirmar && password !== confirmar && (
                  <p className="mt-1.5 text-xs text-rose-700 font-medium flex items-center gap-1">
                    <Warning size={12} />{c.errors.mismatch}
                  </p>
                )}
              </div>

              </fieldset>
              {error && (
                <div className="flex items-start gap-2 p-3.5 rounded-[18px] bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  <Warning size={16} className="shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              {!passwordSaved && <div className="min-h-[76px] py-2 flex justify-center items-center">
                <Turnstile
                  ref={turnstileRef}
                  siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'}
                  onSuccess={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => {
                    setError(c.errors.turnstile)
                    if (turnstileRef.current) turnstileRef.current.reset()
                    setTurnstileToken(null)
                  }}
                />
              </div>}

              <button
                type="submit"
                disabled={loading || (!passwordSaved && (!pwdStrong || password !== confirmar || !turnstileToken))}
                className="w-full min-h-[48px] py-3 px-6 text-sm font-semibold text-white rounded-full shadow-sm hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                style={{ backgroundColor: primary }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {c.activating}
                  </span>
                ) : passwordSaved ? c.confirmActivation : c.activateAccountBtn}
              </button>

              <div className="flex items-center gap-2 text-xs text-[#64748B] pt-1">
                <ShieldCheck size={14} className="text-[#007A7D] shrink-0" />
                <span>{c.confidentialityNote}</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
