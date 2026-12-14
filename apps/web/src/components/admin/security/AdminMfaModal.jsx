import React, { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle,
  CircleNotch,
  Copy,
  Key,
  LockKey,
  QrCode,
  ShieldCheck,
  ShieldWarning,
  Warning,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'

const AdminMfaModal = ({ db, open, onClose, theme = 'dark' }) => {
  const isLight = theme === 'light'
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [aal, setAal] = useState(null)
  const [verifiedFactor, setVerifiedFactor] = useState(null)
  const [enrollment, setEnrollment] = useState(null) // { factorId, qrCode, secret }
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  const loadMfaStatus = useCallback(async () => {
    if (!db?.auth?.mfa) return
    setLoading(true)
    setError('')
    try {
      const [{ data: factorsData, error: fErr }, { data: aalData, error: aErr }] = await Promise.all([
        db.auth.mfa.listFactors(),
        db.auth.mfa.getAuthenticatorAssuranceLevel(),
      ])
      if (fErr) throw fErr
      if (aErr) throw aErr
      const totpFactors = factorsData?.totp || []
      const verified = totpFactors.find((f) => f.status === 'verified') || null
      setVerifiedFactor(verified)
      setAal(aalData || null)
    } catch {
      setError('No se pudo consultar el estado de verificación en dos pasos.')
    } finally {
      setLoading(false)
    }
  }, [db])

  useEffect(() => {
    if (!open) return
    setEnrollment(null)
    setCode('')
    setError('')
    loadMfaStatus()
  }, [open, loadMfaStatus])

  if (!open) return null

  const handleStartEnrollment = async () => {
    if (!db?.auth?.mfa) return
    setSubmitting(true)
    setError('')
    try {
      const { data: factorsData } = await db.auth.mfa.listFactors()
      const staleFactors = (factorsData?.totp || []).filter((f) => f.status !== 'verified')
      for (const stale of staleFactors) {
        await db.auth.mfa.unenroll({ factorId: stale.id }).catch(() => null)
      }

      const { data, error: enrollErr } = await db.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'ELVIA Control Center',
      })
      if (enrollErr || !data?.id) throw enrollErr || new Error('Enroll failed')

      setEnrollment({
        factorId: data.id,
        qrCode: data.totp?.qr_code || '',
        secret: data.totp?.secret || '',
      })
      setCode('')
    } catch {
      setError('No fue posible generar tu clave 2FA. Intenta nuevamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyEnrollment = async (e) => {
    e.preventDefault()
    const targetFactorId = enrollment?.factorId || verifiedFactor?.id
    if (!targetFactorId || code.length !== 6) return

    setSubmitting(true)
    setError('')
    try {
      const { data: challengeData, error: chErr } = await db.auth.mfa.challenge({
        factorId: targetFactorId,
      })
      if (chErr || !challengeData?.id) throw chErr || new Error('Challenge failed')

      const { error: verErr } = await db.auth.mfa.verify({
        factorId: targetFactorId,
        challengeId: challengeData.id,
        code,
      })
      if (verErr) throw verErr

      toast.success('Autenticación en dos pasos verificada (AAL2)')
      setEnrollment(null)
      setCode('')
      await loadMfaStatus()
    } catch {
      setError('Código de 6 dígitos inválido o expirado. Verifica tu app autenticadora.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopySecret = async () => {
    if (!enrollment?.secret) return
    try {
      await navigator.clipboard.writeText(enrollment.secret)
      toast.success('Clave secreta copiada')
    } catch {
      toast.error('No se pudo copiar la clave secreta')
    }
  }

  const currentLevel = (aal?.currentLevel || 'aal1').toUpperCase()
  const isAal2 = aal?.currentLevel === 'aal2'

  const surfaceCls = isLight
    ? 'bg-white border-slate-200 text-slate-800'
    : 'bg-[#111827] border-slate-800 text-slate-100'
  const boxCls = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-900/60 border-slate-800'
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400'

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-mfa-title"
    >
      <div className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[2rem] border shadow-2xl ${surfaceCls}`}>
        {/* Header */}
        <div className={`px-5 sm:px-7 py-5 sm:py-6 border-b flex items-center justify-between ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500">
              <ShieldCheck size={22} weight="duotone" />
            </div>
            <div>
              <h2 id="admin-mfa-title" className="text-base font-black uppercase tracking-wider italic">
                Mi Seguridad (2FA)
              </h2>
              <p className={`text-[11px] font-medium ${mutedText}`}>
                Protección TOTP para tu cuenta interna ELVIA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de seguridad"
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              isLight ? 'hover:bg-slate-100 text-slate-500' : 'hover:bg-slate-800 text-slate-400'
            }`}
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {/* Body */}
        <div className="p-7 space-y-6">
          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3">
              <CircleNotch size={28} className="animate-spin text-indigo-500" />
              <p className={`text-xs font-bold uppercase tracking-widest ${mutedText}`}>
                Verificando estado 2FA...
              </p>
            </div>
          ) : (
            <>
              {/* Status summary */}
              <div className={`p-5 rounded-2xl border flex items-start justify-between gap-4 ${boxCls}`}>
                <div className="flex items-start gap-3">
                  {verifiedFactor ? (
                    <CheckCircle size={22} weight="duotone" className="text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldWarning size={22} weight="duotone" className="text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider">
                      {verifiedFactor ? '2FA TOTP Activo' : '2FA TOTP No Configurado'}
                    </p>
                    <p className={`text-xs mt-1 ${mutedText}`}>
                      {verifiedFactor
                        ? 'Tu cuenta tiene un autenticador verificado vinculado.'
                        : 'Activa tu app autenticadora (Google Authenticator, 1Password o Authy) para elevar tu sesión.'}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shrink-0 border ${
                    isAal2
                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                  }`}
                >
                  Nivel {currentLevel}
                </span>
              </div>

              {error && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-3 text-rose-500">
                  <Warning size={18} weight="bold" className="shrink-0" />
                  <p className="text-xs font-semibold">{error}</p>
                </div>
              )}

              {/* Enrollment flow */}
              {enrollment ? (
                <form onSubmit={handleVerifyEnrollment} className="space-y-5">
                  <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-center gap-5 ${boxCls}`}>
                    <div className="p-3 rounded-2xl bg-white border border-slate-200 shrink-0">
                      {enrollment.qrCode ? (
                        <img
                          src={enrollment.qrCode}
                          alt="Código QR para configurar 2FA en ELVIA"
                          className="w-36 h-36 object-contain"
                        />
                      ) : (
                        <div className="w-36 h-36 flex items-center justify-center text-slate-400">
                          <QrCode size={48} />
                        </div>
                      )}
                    </div>
                    <div className="space-y-3 flex-1 min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wider">
                        1. Escanea el código QR
                      </p>
                      <p className={`text-xs leading-relaxed ${mutedText}`}>
                        Abre tu app autenticadora y escanea este código. Si lo prefieres, ingresa la clave manual:
                      </p>
                      <div className="flex items-center gap-2">
                        <code className={`flex-1 truncate px-3 py-2 rounded-xl text-[11px] font-mono border ${
                          isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-slate-950 border-slate-800 text-indigo-300'
                        }`}>
                          {enrollment.secret}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopySecret}
                          className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border border-indigo-500/20 transition-colors cursor-pointer"
                          title="Copiar clave secreta"
                        >
                          <Copy size={16} weight="bold" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="mfa-totp-code" className={`block text-[10px] font-black uppercase tracking-widest ${mutedText}`}>
                      2. Ingresa el código de 6 dígitos
                    </label>
                    <input
                      id="mfa-totp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      autoComplete="one-time-code"
                      required
                      className={`w-full rounded-2xl px-5 py-3.5 text-center font-mono text-lg tracking-[0.4em] font-bold border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-900'
                          : 'bg-slate-950 border-slate-800 text-white'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEnrollment(null)
                        setCode('')
                      }}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                        isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || code.length !== 6}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                    >
                      {submitting ? <CircleNotch size={16} className="animate-spin" /> : <CheckCircle size={16} weight="bold" />}
                      <span>Activar y Verificar</span>
                    </button>
                  </div>
                </form>
              ) : !verifiedFactor ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <Key size={16} className="text-indigo-500 shrink-0" weight="duotone" />
                    <span className={mutedText}>Requerido para operaciones críticas en Fase 1</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartEnrollment}
                    disabled={submitting}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-900/30 transition-all cursor-pointer shrink-0"
                  >
                    {submitting ? <CircleNotch size={16} className="animate-spin" /> : <QrCode size={16} weight="bold" />}
                    <span>Configurar TOTP 2FA</span>
                  </button>
                </div>
              ) : !isAal2 ? (
                <form onSubmit={handleVerifyEnrollment} className="space-y-4">
                  <p className={`text-xs ${mutedText}`}>
                    Tu factor está configurado, pero tu sesión actual está en <strong>AAL1</strong>. Ingresa tu código de 6 dígitos para elevar la sesión a <strong>AAL2</strong>:
                  </p>
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      autoComplete="one-time-code"
                      required
                      className={`flex-1 rounded-2xl px-4 py-3 text-center font-mono text-base tracking-[0.35em] font-bold border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-900'
                          : 'bg-slate-950 border-slate-800 text-white'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={submitting || code.length !== 6}
                      className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                    >
                      {submitting ? <CircleNotch size={16} className="animate-spin" /> : <LockKey size={16} weight="bold" />}
                      <span>Elevar a AAL2</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between pt-2">
                  <p className={`text-xs font-medium ${mutedText}`}>
                    Tu sesión cuenta con verificación multifactor completa (AAL2).
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Entendido
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default AdminMfaModal
