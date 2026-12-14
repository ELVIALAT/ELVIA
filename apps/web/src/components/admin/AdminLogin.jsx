import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CircleNotch,
  Envelope,
  Lock,
  ShieldCheck,
  Warning,
} from '@phosphor-icons/react'
import { ownInternalProfile } from '../../features/staff/api'
import { markSessionActivity } from '../../hooks/useIdleSessionTimeout'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function AdminLogin({ db, apiUrl, onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [mfaStep, setMfaStep] = useState(null) // null | { factorId, challengeId, userObj }
  const [mfaCode, setMfaCode] = useState('')
  const [forgotMode, setForgotMode] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)

  const openForgot = () => {
    setError('')
    setForgotSent(false)
    setForgotMode(true)
  }

  const backToLogin = () => {
    setError('')
    setForgotSent(false)
    setForgotMode(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { data, error: authErr } = await db.auth.signInWithPassword({ email, password })
    if (authErr) {
      setError('Credenciales de acceso no válidas')
      setLoading(false)
      return
    }

    const adminUser = await ownInternalProfile(db, data.user.id)
    if (!adminUser) {
      await db.auth.signOut()
      setError('Acceso denegado: Se requiere una cuenta interna habilitada.')
      setLoading(false)
      return
    }

    // Si el usuario interno tiene TOTP enrolado, exigir verificación aal2 antes de abrir el panel
    const { data: aalData } = await db.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
      const { data: factors } = await db.auth.mfa.listFactors()
      const verified = factors?.totp?.find((f) => f.status === 'verified')
      if (verified) {
        const { data: ch, error: chErr } = await db.auth.mfa.challenge({ factorId: verified.id })
        if (chErr || !ch) {
          await db.auth.signOut()
          setError('No fue posible iniciar la verificación 2FA.')
          setLoading(false)
          return
        }
        setMfaStep({ factorId: verified.id, challengeId: ch.id, userObj: { ...data.user, ...adminUser } })
        setLoading(false)
        return
      }
    }

    markSessionActivity('admin', data.user.id)
    onLogin({ ...data.user, ...adminUser })
    setLoading(false)
  }

  const handleMfaSubmit = async (e) => {
    e.preventDefault()
    if (!mfaStep || mfaCode.length !== 6) return
    setError('')
    setLoading(true)
    const { error: verErr } = await db.auth.mfa.verify({
      factorId: mfaStep.factorId,
      challengeId: mfaStep.challengeId,
      code: mfaCode,
    })
    if (verErr) {
      setError('Código 2FA inválido o expirado.')
      setLoading(false)
      return
    }
    if (mfaStep.userObj?.id) {
      markSessionActivity('admin', mfaStep.userObj.id)
    }
    onLogin(mfaStep.userObj)
    setLoading(false)
  }

  const handleForgotSubmit = async (e) => {
    e.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      setError('Ingresa un correo electrónico válido.')
      return
    }

    setError('')
    setLoading(true)
    try {
      const resetUrl = `${window.location.origin}/reset-password`
      const base = String(apiUrl || '').replace(/\/+$/, '')
      const res = await fetch(`${base}/api/email/recuperacion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, resetUrl }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        setError(body?.error || 'No pudimos enviar el enlace de recuperación. Intenta más tarde.')
      } else {
        setForgotSent(true)
      }
    } catch {
      setError('No pudimos conectar con el servicio de recuperación. Intenta más tarde.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0F1A] flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/30 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-teal-600/30 blur-[120px] rounded-full" />
      </div>

      <div className="w-full max-w-sm relative z-10">
        <div className="text-center mb-10">
          <div className="mb-8 p-1 group">
            <img
              src="/LOGOS/ELVIA_logo_dark_bg.svg"
              alt="ELVIA Logo"
              className="h-14 mx-auto hover:scale-105 transition-transform duration-300"
            />
          </div>
          <h1 className="text-white text-4xl font-black tracking-tighter uppercase italic">
            ADMIN <span className="text-indigo-500">CENTER</span>
          </h1>
          <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em] mt-2 italic">
            ELVIA Operations
          </p>
        </div>

        <div className="bg-[#111827]/80 backdrop-blur-xl border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl">
          {mfaStep ? (
            <form onSubmit={handleMfaSubmit} className="space-y-6">
              <div className="flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-4">
                <ShieldCheck size={20} className="text-indigo-400 shrink-0" weight="duotone" />
                <p className="text-[11px] text-indigo-200 font-semibold leading-snug">
                  Ingresa el código de 6 dígitos de tu app autenticadora para acceder al panel.
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">
                  Código 2FA (TOTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl px-6 py-4 text-center font-mono tracking-[0.4em] text-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold"
                  placeholder="000000"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                />
              </div>
              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 flex items-center gap-3">
                  <Warning size={18} className="text-rose-500 shrink-0" />
                  <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest">{error}</p>
                </div>
              )}
              <button
                type="submit"
                disabled={loading || mfaCode.length !== 6}
                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-5 rounded-2xl transition-all shadow-xl shadow-indigo-900/40 flex items-center justify-center gap-3 italic text-[11px] cursor-pointer"
              >
                {loading ? <CircleNotch size={18} className="animate-spin" /> : <ShieldCheck size={18} weight="bold" />}
                {loading ? 'Verificando...' : 'Verificar 2FA'}
              </button>
            </form>
          ) : forgotMode ? (
            forgotSent ? (
              <div className="space-y-6 text-center">
                <div className="flex items-center justify-center">
                  <CheckCircle size={40} className="text-teal-400" weight="duotone" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-white text-base font-bold">Revisa tu bandeja de entrada</h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Si existe una cuenta interna vinculada a este correo, recibirás un enlace de restablecimiento válido por 60 minutos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={backToLogin}
                  className="w-full min-h-[44px] bg-slate-800/80 hover:bg-slate-800 text-white font-bold text-xs rounded-2xl py-3 px-4 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={16} weight="bold" />
                  <span>Volver a iniciar sesión</span>
                </button>
              </div>
            ) : (
              <form noValidate onSubmit={handleForgotSubmit} className="space-y-6">
                <div className="space-y-1">
                  <h2 className="text-white text-base font-bold">Recuperar clave de acceso</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Ingresa tu correo administrativo para enviarte un enlace seguro de restablecimiento.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">
                    Correo administrativo
                  </label>
                  <div className="relative group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-indigo-400 transition-colors">
                      <Envelope size={18} weight="bold" />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl pl-12 pr-6 py-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold transition-all"
                      placeholder="superadmin@elvia.lat"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div role="alert" className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 flex items-center gap-3">
                    <Warning size={18} className="text-rose-500 shrink-0" />
                    <p className="text-[11px] font-bold text-rose-400 leading-snug">{error}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-5 rounded-2xl transition-all shadow-xl shadow-indigo-900/40 flex items-center justify-center gap-3 italic text-[11px] cursor-pointer"
                >
                  {loading ? <CircleNotch size={18} className="animate-spin" /> : <ArrowRight size={18} weight="bold" />}
                  {loading ? 'Enviando enlace...' : 'Enviar enlace de recuperación'}
                </button>

                <button
                  type="button"
                  onClick={backToLogin}
                  disabled={loading}
                  className="w-full min-h-[44px] text-xs font-semibold text-slate-400 hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={15} weight="bold" />
                  <span>Volver a iniciar sesión</span>
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">
                  Protocolo de Identidad
                </label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-indigo-400 transition-colors">
                    <Envelope size={18} weight="bold" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="off"
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl pl-12 pr-6 py-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold transition-all"
                    placeholder="admin@elvia.lat"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">
                  Clave de Acceso
                </label>
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-indigo-400 transition-colors">
                    <Lock size={18} weight="bold" />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-2xl pl-12 pr-6 py-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold transition-all"
                    placeholder="••••••••••••"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 flex items-center gap-3 animate-shake">
                  <Warning size={18} className="text-rose-500 shrink-0" />
                  <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-5 rounded-2xl transition-all shadow-xl shadow-indigo-900/40 flex items-center justify-center gap-3 italic text-[11px] cursor-pointer"
              >
                {loading ? <CircleNotch size={18} className="animate-spin" /> : <ArrowRight size={18} weight="bold" />}
                {loading ? 'Validando...' : 'Iniciar Sesión'}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={openForgot}
                  className="min-h-[44px] px-3 text-xs font-semibold text-indigo-300 hover:text-indigo-200 underline underline-offset-4 transition-colors cursor-pointer"
                >
                  ¿Olvidaste tu clave? Recuperar acceso
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="mt-8 text-center text-[10px] text-slate-600 font-bold uppercase tracking-[0.2em] italic">
          © 2026 ELVIA SYSTEM | ENTERPRISE ADMIN
        </p>
      </div>
    </div>
  )
}
