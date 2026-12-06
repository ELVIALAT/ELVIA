// RegistroEmpresa — formulario de auto-registro B2B por slug de empresa
// Ruta: /empresas/:slug/registro   y   /universidades/:slug/registro
// Llama a POST /api/company/registration/:slug
// El backend valida: empresa activa, dominio corporativo (si aplica), invitación (si aplica)

import { useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { Turnstile } from '@marsidev/react-turnstile'
import { ArrowRight, CheckCircle, CircleNotch, Eye, EyeSlash, Info, ShieldCheck, UserPlus, WarningCircle } from '@phosphor-icons/react'
import { useTenant, DEFAULT_TENANT } from '../context/TenantContext'
import { useLocale } from '../context/LocaleStore'
import LanguageSwitch from '../components/common/LanguageSwitch'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const COPY = {
  es: {
    unavailableTitle: 'Programa no disponible',
    unavailablePrefix: 'No encontramos un programa activo con el identificador',
    goHome: 'Ir al inicio',
    nameRequired: 'Nombre y apellido son requeridos.',
    passwordWeak: 'La contraseña no cumple los requisitos mínimos.',
    acceptPolicyRequired: 'Debes aceptar las políticas del programa para continuar.',
    activationFailed: 'No fue posible completar tu activación. Intenta de nuevo en unos minutos.',
    networkError: 'Error de conexión. Verifica tu internet e intenta de nuevo.',
    linkedTitle: 'Cuenta vinculada al programa',
    linkedBodyBefore: 'Tu cuenta existente fue vinculada exitosamente al programa',
    linkedHintPrefix: 'Inicia sesión con tu',
    linkedHintBold: 'contraseña existente',
    linkedHintSuffix: '(la que ingresaste aquí no se aplicó porque ya tenías cuenta). Si no la recuerdas, usa "Olvidé mi contraseña".',
    activatedTitle: '¡Cuenta activada!',
    activatedBodyBefore: 'Tu cuenta del programa',
    activatedBodyAfter: 'ya está lista:',
    activatedHint: 'Inicia sesión con la contraseña que acabas de crear y empieza tu programa de transición profesional.',
    goToLogin: 'Ir a iniciar sesión',
    operatedBy: 'operado por',
    hasAccount: 'Ya tengo cuenta',
    badge: 'Activación de cuenta',
    welcomePrefix: 'Bienvenido al programa',
    subtitle: 'Crea tu cuenta para acceder al programa exclusivo de transición profesional. Toma menos de 1 minuto.',
    firstName: 'Nombre',
    firstNamePlaceholder: 'Tu nombre',
    lastName: 'Apellido',
    lastNamePlaceholder: 'Tu apellido',
    emailLabel: 'Correo',
    corporateHint: '(debe ser corporativo @{{domain}})',
    emailPlaceholderDefault: 'tu@email.com',
    emailPlaceholderPrefix: 'tu.nombre',
    passwordLabel: 'Contraseña',
    passwordPlaceholder: 'Mínimo 8 caracteres',
    strength: { length: '8+ caracteres', upper: '1 mayúscula', number: '1 número', special: '1 símbolo' },
    acceptPrefix: 'Acepto la',
    privacyLinkText: 'política de privacidad de ELVIA',
    acceptMid: 'y entiendo que mi información es',
    confidentialWord: 'confidencial',
    acceptSuffix: 'solo recibe métricas agregadas anónimas del programa.',
    emailExistsTitle: 'Ya tienes una cuenta con este correo.',
    emailExistsBodyBefore: 'Detectamos que',
    emailExistsBodyAfter: 'ya está registrado en ELVIA. Inicia sesión con tu contraseña existente.',
    notInAllowlistTitle: 'Tu correo no está en la lista aprobada.',
    notInAllowlistBodyBefore: 'Para acceder al programa',
    notInAllowlistBodyMid: 'tu área de Recursos Humanos debe incluirte previamente. Contacta a',
    hrFallback: 'tu área de RR. HH.',
    submitting: 'Activando cuenta...',
    submit: 'Activar mi cuenta',
    alreadyActivatedPrompt: '¿Ya activaste tu cuenta?',
    signInLink: 'Inicia sesión',
    sideTitle: 'Tu información, tu decisión.',
    sideSubtitle: 'financia tu programa, pero nunca accede a tu CV, conversaciones ni postulaciones individuales. Solo recibe métricas agregadas anónimas.',
    sideBullets: [
      'CV y postulaciones 100% confidenciales',
      'Borra tu cuenta y datos cuando quieras',
      'Mentores expertos validan tu plan',
      '24/7 acceso desde cualquier dispositivo',
    ],
    complianceTitle: 'Cumplimiento enterprise',
    complianceBody: 'SOC2 Type II en proceso · GDPR · LGPD · Cifrado en tránsito y en reposo · Backups diarios.',
  },
  en: {
    unavailableTitle: 'Program unavailable',
    unavailablePrefix: 'We could not find an active program with the identifier',
    goHome: 'Back to home',
    nameRequired: 'First and last name are required.',
    passwordWeak: 'Password does not meet the minimum requirements.',
    acceptPolicyRequired: 'You must accept the program policies to continue.',
    activationFailed: 'We could not complete your activation. Please try again in a few minutes.',
    networkError: 'Connection error. Check your internet connection and try again.',
    linkedTitle: 'Account linked to program',
    linkedBodyBefore: 'Your existing account has been successfully linked to the program',
    linkedHintPrefix: 'Sign in with your',
    linkedHintBold: 'existing password',
    linkedHintSuffix: '(the password entered here was not applied because you already had an account). If you forgot it, use "Forgot password".',
    activatedTitle: 'Account activated!',
    activatedBodyBefore: 'Your account for',
    activatedBodyAfter: 'is ready:',
    activatedHint: 'Sign in with the password you just created and start your career transition program.',
    goToLogin: 'Go to sign in',
    operatedBy: 'operated by',
    hasAccount: 'I already have an account',
    badge: 'Account activation',
    welcomePrefix: 'Welcome to the program',
    subtitle: 'Create your account to access your exclusive career transition program. It takes less than 1 minute.',
    firstName: 'First name',
    firstNamePlaceholder: 'Your first name',
    lastName: 'Last name',
    lastNamePlaceholder: 'Your last name',
    emailLabel: 'Email',
    corporateHint: '(must be corporate @{{domain}})',
    emailPlaceholderDefault: 'you@email.com',
    emailPlaceholderPrefix: 'your.name',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Minimum 8 characters',
    strength: { length: '8+ characters', upper: '1 uppercase', number: '1 number', special: '1 symbol' },
    acceptPrefix: 'I accept the',
    privacyLinkText: 'ELVIA privacy policy',
    acceptMid: 'and understand that my information is',
    confidentialWord: 'confidential',
    acceptSuffix: 'only receives aggregated, anonymous program metrics.',
    emailExistsTitle: 'You already have an account with this email.',
    emailExistsBodyBefore: 'We detected that',
    emailExistsBodyAfter: 'is already registered on ELVIA. Sign in with your existing password.',
    notInAllowlistTitle: 'Your email is not on the approved list.',
    notInAllowlistBodyBefore: 'To access the',
    notInAllowlistBodyMid: 'program, your HR team must add you first. Contact',
    hrFallback: 'your HR team',
    submitting: 'Activating account...',
    submit: 'Activate my account',
    alreadyActivatedPrompt: 'Already activated your account?',
    signInLink: 'Sign in',
    sideTitle: 'Your data, your decision.',
    sideSubtitle: 'sponsors your program, but never accesses your CV, conversations, or individual applications. It only receives aggregated anonymous metrics.',
    sideBullets: [
      '100% confidential CV and applications',
      'Delete your account and data anytime',
      'Expert mentors validate your plan',
      '24/7 access from any device',
    ],
    complianceTitle: 'Enterprise compliance',
    complianceBody: 'SOC2 Type II in progress · GDPR · LGPD · Encrypted in transit and at rest · Daily backups.',
  },
}

const checkPassword = (pwd) => ({
  length:  pwd.length >= 8,
  upper:   /[A-Z]/.test(pwd),
  number:  /[0-9]/.test(pwd),
  special: /[!@#$%^&*()\-_=+\[\]{};:'"\\|,.<>/?]/.test(pwd),
})

export default function RegistroEmpresa() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { locale } = useLocale()
  const c = COPY[locale] || COPY.es
  const { tenant, loading: tenantLoading, isUniversity, showTenantLogo, showElviaLogo, elviaProminent } = useTenant()

  const [nombre, setNombre]       = useState('')
  const [apellido, setApellido]   = useState('')
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [showPwd, setShowPwd]     = useState(false)
  const [aceptaDPA, setAceptaDPA] = useState(false)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [success, setSuccess]     = useState(false)
  const [linked, setLinked]       = useState(false)  // true si vinculamos cuenta existente en vez de crear

  const pwdChecks = checkPassword(password)
  const pwdStrong = Object.values(pwdChecks).filter(Boolean).length === 4

  const primary   = tenant.primary_color   || DEFAULT_TENANT.primary_color
  const secondary = tenant.secondary_color || DEFAULT_TENANT.secondary_color
  const sectorPath = isUniversity ? 'universidades' : 'empresas'

  // Estado de carga inicial
  if (tenantLoading && !tenant?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-10 h-10 border-2 border-gray-200 border-t-gray-700 rounded-full animate-spin" />
      </div>
    )
  }

  if (!tenant?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white px-6 relative">
        <div className="absolute top-4 right-6">
          <LanguageSwitch variant="light" />
        </div>
        <div className="max-w-md text-center">
          <WarningCircle size={56} weight="duotone" className="text-amber-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{c.unavailableTitle}</h1>
          <p className="text-sm text-gray-500 mb-6">
            {c.unavailablePrefix} <code className="px-2 py-0.5 bg-gray-100 rounded">{slug}</code>.
          </p>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800"
          >
            {c.goHome}
          </button>
        </div>
      </div>
    )
  }

  // ── Submit ─────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!nombre.trim() || !apellido.trim()) {
      setError(c.nameRequired)
      return
    }
    if (!pwdStrong) {
      setError(c.passwordWeak)
      return
    }
    if (!aceptaDPA) {
      setError(c.acceptPolicyRequired)
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API}/api/company/registration/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          nombre: nombre.trim(),
          apellido: apellido.trim(),
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        // Mostrar mensaje profesional. Si el backend dice "ya existe", ofrecer login.
        const rawMsg = (data.error || '').toLowerCase()
        if (rawMsg.includes('ya esta registrad') || rawMsg.includes('ya existe') || rawMsg.includes('already')) {
          setError('__EMAIL_EXISTS__')
        } else if (rawMsg.includes('no esta en la lista') || rawMsg.includes('lista aprobada')) {
          setError('__NOT_IN_ALLOWLIST__')
        } else if (rawMsg.includes('dominio') || rawMsg.includes('corporativo')) {
          setError(data.error)
        } else {
          setError(data.error || c.activationFailed)
        }
        setLoading(false)
        return
      }

      setLinked(Boolean(data.linked))
      setSuccess(true)
    } catch (err) {
      setError(c.networkError)
    } finally {
      setLoading(false)
    }
  }

  // ── Success screen ─────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6 relative">
        <div className="absolute top-4 right-6">
          <LanguageSwitch variant="light" />
        </div>
        <div className="max-w-md w-full text-center">
          <div
            className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center"
            style={{ background: `${primary}15` }}
          >
            <CheckCircle size={32} weight="duotone" style={{ color: primary }} />
          </div>
          {linked ? (
            <>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">{c.linkedTitle}</h1>
              <p className="text-sm text-gray-500 mb-2">{c.linkedBodyBefore} <strong>{tenant.name} × ELVIA</strong>.</p>
              <p className="text-base font-semibold text-gray-900 mb-6">{email}</p>
              <p className="text-xs text-gray-400 mb-8 leading-relaxed">
                {c.linkedHintPrefix} <strong>{c.linkedHintBold}</strong> {c.linkedHintSuffix}
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">{c.activatedTitle}</h1>
              <p className="text-sm text-gray-500 mb-2">{c.activatedBodyBefore} <strong>{tenant.name} × ELVIA</strong> {c.activatedBodyAfter}</p>
              <p className="text-base font-semibold text-gray-900 mb-6">{email}</p>
              <p className="text-xs text-gray-400 mb-8 leading-relaxed">
                {c.activatedHint}
              </p>
            </>
          )}
          <button
            onClick={() => navigate('/auth?returnTo=/dashboard')}
            className="w-full py-3 rounded-xl text-white text-sm font-semibold transition-opacity hover:opacity-90"
            style={{ background: primary }}
          >
            {c.goToLogin}
          </button>
        </div>
      </div>
    )
  }

  // ── Main form ──────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">

      {/* Header co-brandeado */}
      <header className="border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-4 flex items-center justify-between gap-4">
          <Link to={`/${sectorPath}/${slug}`} className="flex items-center gap-4">
            {elviaProminent ? (
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA"
                className="h-[48px] md:h-[60px] object-contain transition-all hover:scale-105" />
            ) : (
              <>
                {showTenantLogo && (
                  <img src={tenant.logo_url} alt={tenant.name}
                    className="h-[72px] md:h-[96px] max-w-[360px] object-contain transition-all hover:scale-105" />
                )}
                {showElviaLogo && (
                  <>
                    <div className="h-6 w-px bg-gray-200" />
                    <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
                      <span>{c.operatedBy}</span>
                      <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA"
                        className="h-4 md:h-5 object-contain opacity-80" />
                    </div>
                  </>
                )}
              </>
            )}
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitch variant="light" />
            <Link to="/auth" className="text-sm font-semibold text-gray-700 hover:text-gray-900">
              {c.hasAccount}
            </Link>
          </div>
        </div>
      </header>

      <div className="grid lg:grid-cols-5 min-h-[calc(100vh-73px)]">
        {/* ── Form ── */}
        <div className="lg:col-span-3 flex items-center justify-center px-6 lg:px-16 py-12 md:py-16">
          <div className="w-full max-w-md">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-5"
              style={{ background: `${primary}10`, color: primary }}
            >
              <UserPlus size={12} weight="bold" />
              {c.badge}
            </div>

            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2 leading-tight">
              {c.welcomePrefix}<br />{tenant.name} × ELVIA
            </h1>
            <p className="text-sm text-gray-500 mb-8">
              {c.subtitle}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Nombre + Apellido */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">{c.firstName}</label>
                  <input
                    type="text" value={nombre} onChange={e => setNombre(e.target.value)} required
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-offset-0 transition-colors"
                    style={{ '--tw-ring-color': `${primary}40` }}
                    placeholder={c.firstNamePlaceholder}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">{c.lastName}</label>
                  <input
                    type="text" value={apellido} onChange={e => setApellido(e.target.value)} required
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors"
                    style={{ '--tw-ring-color': `${primary}40` }}
                    placeholder={c.lastNamePlaceholder}
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  {c.emailLabel} {tenant.allowed_email_domain ? <span className="text-gray-400 font-normal">{c.corporateHint.replace('{{domain}}', tenant.allowed_email_domain)}</span> : ''}
                </label>
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)} required
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors"
                  style={{ '--tw-ring-color': `${primary}40` }}
                  placeholder={tenant.allowed_email_domain ? `${c.emailPlaceholderPrefix}@${tenant.allowed_email_domain}` : c.emailPlaceholderDefault}
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">{c.passwordLabel}</label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password} onChange={e => setPassword(e.target.value)} required
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 pr-12 text-sm focus:outline-none focus:ring-2 transition-colors"
                    style={{ '--tw-ring-color': `${primary}40` }}
                    placeholder={c.passwordPlaceholder}
                  />
                  <button
                    type="button" onClick={() => setShowPwd(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    {showPwd ? <EyeSlash size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {/* Indicador de fortaleza */}
                {password.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5">
                    {[
                      { key:'length',  label: c.strength.length  },
                      { key:'upper',   label: c.strength.upper   },
                      { key:'number',  label: c.strength.number  },
                      { key:'special', label: c.strength.special },
                    ].map(item => (
                      <p key={item.key} className={`text-xs flex items-center gap-1.5 ${pwdChecks[item.key] ? 'text-emerald-600' : 'text-gray-400'}`}>
                        <CheckCircle size={12} weight={pwdChecks[item.key] ? 'fill' : 'regular'} />
                        {item.label}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* DPA checkbox */}
              <label className="flex items-start gap-3 cursor-pointer select-none pt-2">
                <input
                  type="checkbox" checked={aceptaDPA}
                  onChange={e => { setAceptaDPA(e.target.checked); setError('') }}
                  className="mt-0.5 w-4 h-4 shrink-0 cursor-pointer"
                  style={{ accentColor: primary }}
                />
                <span className="text-xs text-gray-500 leading-relaxed">
                  {c.acceptPrefix} <a href="/privacidad" target="_blank" rel="noreferrer" className="font-semibold hover:underline" style={{ color: primary }}>{c.privacyLinkText}</a> {c.acceptMid} <strong className="text-gray-700">{c.confidentialWord}</strong>; {tenant.name} {c.acceptSuffix}
                </span>
              </label>

              {/* Error — renderizado contextual segun tipo */}
              {error === '__EMAIL_EXISTS__' && (
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                  <div className="flex items-start gap-2.5 mb-3">
                    <Info size={18} className="text-blue-600 shrink-0 mt-0.5" weight="duotone" />
                    <div className="text-sm text-blue-900">
                      <strong>{c.emailExistsTitle}</strong>
                      <div className="text-blue-700 mt-1 leading-relaxed">
                        {c.emailExistsBodyBefore} <strong>{email}</strong> {c.emailExistsBodyAfter}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/auth?returnTo=/dashboard')}
                    className="w-full py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 transition-opacity"
                    style={{ background: primary }}
                  >
                    {c.goToLogin}
                  </button>
                </div>
              )}
              {error === '__NOT_IN_ALLOWLIST__' && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5">
                  <WarningCircle size={18} className="text-amber-600 shrink-0 mt-0.5" weight="duotone" />
                  <div className="text-sm text-amber-900">
                    <strong>{c.notInAllowlistTitle}</strong>
                    <div className="text-amber-700 mt-1 leading-relaxed">
                      {c.notInAllowlistBodyBefore} <strong>{tenant.name}</strong>, {c.notInAllowlistBodyMid}{' '}
                      <a href={`mailto:${tenant.contact_email || 'rrhh@' + (tenant.allowed_email_domain || 'tu-empresa.com')}`} className="font-semibold underline">
                        {tenant.contact_email || c.hrFallback}
                      </a>.
                    </div>
                  </div>
                </div>
              )}
              {error && error !== '__EMAIL_EXISTS__' && error !== '__NOT_IN_ALLOWLIST__' && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-start gap-2">
                  <WarningCircle size={16} className="shrink-0 mt-0.5" weight="duotone" />
                  <span>{error}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading || !pwdStrong || !aceptaDPA || !nombre || !apellido || !email}
                className="w-full py-3.5 rounded-xl text-white font-semibold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
                style={{ background: primary, boxShadow: `0 6px 20px -6px ${primary}80` }}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <CircleNotch size={16} className="animate-spin" />
                    {c.submitting}
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    {c.submit}
                    <ArrowRight size={14} weight="bold" />
                  </span>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-gray-400">
              {c.alreadyActivatedPrompt} <Link to="/auth" className="font-semibold hover:underline" style={{ color: primary }}>{c.signInLink}</Link>
            </p>
          </div>
        </div>

        {/* ── Side panel testimonios + confidencialidad ── */}
        <div className="hidden lg:flex lg:col-span-2 relative overflow-hidden" style={{ background: secondary }}>
          {/* Gradient overlay */}
          <div
            className="absolute inset-0 opacity-30"
            style={{
              background: `radial-gradient(circle at 30% 20%, ${primary} 0%, transparent 60%)`,
            }}
          />

          <div className="relative z-10 flex flex-col justify-between p-12 text-white">
            <div>
              <ShieldCheck size={32} weight="duotone" className="mb-4 opacity-90" />
              <h2 className="text-2xl font-bold mb-3 leading-tight">
                {c.sideTitle}
              </h2>
              <p className="text-sm opacity-80 leading-relaxed mb-8">
                {tenant.name} {c.sideSubtitle}
              </p>

              <ul className="space-y-3">
                {c.sideBullets.map((item, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm opacity-90">
                    <CheckCircle size={16} weight="fill" style={{ color: primary }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Footer del panel */}
            <div className="pt-8 border-t border-white/10 text-xs opacity-60 leading-relaxed">
              <p className="mb-1 font-bold">{c.complianceTitle}</p>
              <p>{c.complianceBody}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
