// Página de restablecimiento de contraseña
// Se accede desde el link del email de recuperación enviado por Supabase
import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../services/authService'
import { useAuth } from '../context/AuthContext'
import { useLocale } from '../context/LocaleStore'
import LanguageSwitch from '../components/common/LanguageSwitch'
import { CheckCircle, LockKey, Eye, EyeSlash, Warning } from '@phosphor-icons/react'
import { Turnstile } from '@marsidev/react-turnstile'

const COPY = {
  es: {
    weakPassword: 'La contraseña no cumple los requisitos mínimos de seguridad.',
    mismatch: 'Las contraseñas no coinciden.',
    updateError: 'Error al actualizar la contraseña. El enlace puede haber expirado.',
    turnstileError: 'Error de validación de seguridad.',
    expiredTitle: 'El enlace expiró',
    expiredBodyPrefix: 'Los enlaces de recuperación son válidos por',
    expiredDuration: '60 minutos',
    expiredBodySuffix: 'Este ya no está activo — solicita uno nuevo y úsalo de inmediato.',
    requestNewLink: 'Solicitar nuevo enlace',
    invalidTitle: 'Enlace no válido',
    invalidBody: 'Este enlace de recuperación es inválido o ya expiró. Los enlaces son válidos por 60 minutos.',
    successTitle: '¡Contraseña actualizada!',
    successBody: 'Tu contraseña fue cambiada exitosamente. Serás redirigido en unos segundos...',
    goToLogin: 'Ir a iniciar sesión →',
    title: 'Nueva contraseña',
    subtitle: 'Elige una contraseña segura para tu cuenta',
    newPasswordLabel: 'Nueva contraseña',
    newPasswordPlaceholder: 'Mínimo 8 caracteres',
    confirmLabel: 'Confirmar contraseña',
    confirmPlaceholder: 'Repite tu nueva contraseña',
    strength: {
      length: '8+ caracteres',
      upper: '1 mayúscula',
      number: '1 número',
      special: '1 símbolo (!@#…)',
    },
    submitting: 'Actualizando...',
    submit: 'Guardar nueva contraseña',
  },
  en: {
    weakPassword: 'Password does not meet the minimum security requirements.',
    mismatch: 'Passwords do not match.',
    updateError: 'Failed to update password. The link may have expired.',
    turnstileError: 'Security validation error.',
    expiredTitle: 'Link expired',
    expiredBodyPrefix: 'Recovery links are valid for',
    expiredDuration: '60 minutes',
    expiredBodySuffix: 'This link is no longer active — request a new one and use it right away.',
    requestNewLink: 'Request new link',
    invalidTitle: 'Invalid link',
    invalidBody: 'This recovery link is invalid or has expired. Links are valid for 60 minutes.',
    successTitle: 'Password updated!',
    successBody: 'Your password was changed successfully. You will be redirected in a few seconds...',
    goToLogin: 'Go to sign in →',
    title: 'New password',
    subtitle: 'Choose a secure password for your account',
    newPasswordLabel: 'New password',
    newPasswordPlaceholder: 'Minimum 8 characters',
    confirmLabel: 'Confirm password',
    confirmPlaceholder: 'Repeat your new password',
    strength: {
      length: '8+ characters',
      upper: '1 uppercase',
      number: '1 number',
      special: '1 symbol (!@#…)',
    },
    submitting: 'Updating...',
    submit: 'Save new password',
  },
}

export default function ResetPassword() {
  const { setIsRecovering } = useAuth()
  const { locale } = useLocale()
  const c = COPY[locale] || COPY.es
  const navigate  = useNavigate()
  const [password, setPassword]   = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [verPass, setVerPass]     = useState(false)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [exito, setExito]         = useState(false)
  const [tokenValido, setTokenValido] = useState(false)
  const [tokenExpirado, setTokenExpirado] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState(null)
  const [loginPath, setLoginPath] = useState('/auth')

  const checkPassword = (pwd) => ({
    length:  pwd.length >= 8,
    upper:   /[A-Z]/.test(pwd),
    number:  /[0-9]/.test(pwd),
    special: /[!@#$%^&*()\-_=+\[\]{};:'"\\|,.<>/?]/.test(pwd),
  })

  const pwdChecks = checkPassword(password)
  const pwdScore  = Object.values(pwdChecks).filter(Boolean).length
  const pwdStrong = pwdScore === 4

  // Detectar error en el hash del URL antes de que Supabase procese la sesión
  useEffect(() => {
    const hash = window.location.hash
    if (hash.includes('error_code=otp_expired') || hash.includes('error=access_denied')) {
      setTokenExpirado(true)
      return
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setTokenValido(true)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setTokenValido(true)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!pwdStrong) {
      setError(c.weakPassword)
      return
    }
    if (password !== confirmar) {
      setError(c.mismatch)
      return
    }

    setLoading(true)
    const { data, error: err } = await supabase.auth.updateUser({ password })
    setLoading(false)

    if (err) {
      setError(err.message || c.updateError)
    } else {
      if (setIsRecovering) setIsRecovering(false) // <--- LIMPIAR ESTADO
      sessionStorage.removeItem('optima_recovery_mode')
      sessionStorage.removeItem('optima_recovery_hash')
      setExito(true)
      const destination = data?.user?.app_metadata?.elvia_staff_role ? '/admin' : '/auth'
      setLoginPath(destination)
      setTimeout(() => navigate(destination), 3000)
    }
  }

  // ── Enlace expirado (otp_expired en el hash) ──────────────────────────────
  if (tokenExpirado) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-10 relative">
        <div className="absolute top-4 right-4">
          <LanguageSwitch variant="light" />
        </div>
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl border border-amber-200 p-8 shadow-sm text-center space-y-4">
            <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto">
              <Warning size={28} weight="duotone" className="text-amber-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">{c.expiredTitle}</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              {c.expiredBodyPrefix} <strong>{c.expiredDuration}</strong>.{' '}
              {c.expiredBodySuffix}
            </p>
            <Link
              to="/auth?forgot=1"
              className="inline-flex items-center gap-2 mt-2 bg-gray-900 text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-gray-800 transition-colors"
            >
              {c.requestNewLink}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ── Enlace inválido (sin sesión y sin error conocido) ──────────────────────
  if (!tokenValido) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-10 relative">
        <div className="absolute top-4 right-4">
          <LanguageSwitch variant="light" />
        </div>
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm text-center space-y-4">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
              <Warning size={28} weight="duotone" className="text-amber-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">{c.invalidTitle}</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              {c.invalidBody}
            </p>
            <Link
              to="/auth"
              className="inline-block mt-2 bg-gray-900 text-white font-semibold text-sm px-6 py-2.5 rounded-xl hover:bg-gray-800 transition-colors"
            >
              {c.requestNewLink}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ── Contraseña actualizada ─────────────────────────────────────────────────
  if (exito) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-10 relative">
        <div className="absolute top-4 right-4">
          <LanguageSwitch variant="light" />
        </div>
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle size={32} weight="duotone" className="text-emerald-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">{c.successTitle}</h2>
            <p className="text-sm text-gray-500">
              {c.successBody}
            </p>
            <Link to={loginPath} className="inline-block text-teal-600 font-semibold text-sm hover:underline">
              {c.goToLogin}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // ── Formulario de nueva contraseña ─────────────────────────────────────────
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10 relative">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
          <div className="flex justify-end mb-2">
            <LanguageSwitch variant="light" />
          </div>

          {/* Header */}
          <div className="text-center mb-7">
            <img src="/LOGOS/ELVIA_logo_fondo_transparente.png" alt="ELVIA" className="h-12 w-auto mx-auto mb-4 object-contain" />
            <div className="w-14 h-14 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <LockKey size={26} weight="duotone" className="text-teal-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">{c.title}</h1>
            <p className="text-sm text-gray-500 mt-1">{c.subtitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nueva contraseña */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">{c.newPasswordLabel}</label>
              <div className="relative">
                <input
                  type={verPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={c.newPasswordPlaceholder}
                  minLength={8}
                  required
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setVerPass(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {verPass ? <EyeSlash size={17} /> : <Eye size={17} />}
                </button>
              </div>

              {/* Indicador de fortaleza */}
              {password.length > 0 && (
                <div className="mt-2 space-y-1.5">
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
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                    {[
                      { key:'length',  label: c.strength.length  },
                      { key:'upper',   label: c.strength.upper   },
                      { key:'number',  label: c.strength.number  },
                      { key:'special', label: c.strength.special },
                    ].map(item => (
                      <p key={item.key} className={'text-[10px] flex items-center gap-1 '+(pwdChecks[item.key]?'text-emerald-600':'text-gray-400')}>
                        <span>{pwdChecks[item.key] ? '✓' : '○'}</span> {item.label}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Confirmar contraseña */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">{c.confirmLabel}</label>
              <input
                type={verPass ? 'text' : 'password'}
                value={confirmar}
                onChange={e => setConfirmar(e.target.value)}
                placeholder={c.confirmPlaceholder}
                required
                className={`w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 transition-colors
                  ${confirmar && confirmar !== password
                    ? 'border-red-300 ring-1 ring-red-200 focus:ring-red-300'
                    : 'border-gray-200 focus:ring-teal-500/30 focus:border-teal-500'
                  }`}
              />
              {confirmar && confirmar !== password && (
                <p className="text-xs text-red-500 mt-1">{c.mismatch}</p>
              )}
            </div>

            {/* Cloudflare Turnstile */}
            <div className="flex justify-center py-2">
              <Turnstile
                siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'}
                onSuccess={(token) => setTurnstileToken(token)}
                onExpire={() => setTurnstileToken(null)}
                onError={() => setError(c.turnstileError)}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
                <Warning size={15} className="mt-0.5 shrink-0" weight="fill" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !pwdStrong || password !== confirmar || !turnstileToken}
              className="w-full py-3 bg-teal-600 text-white font-bold text-sm rounded-xl hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading
                ? <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    {c.submitting}
                  </span>
                : c.submit
              }
            </button>
          </form>

        </div>
      </div>
    </div>
  )
}
