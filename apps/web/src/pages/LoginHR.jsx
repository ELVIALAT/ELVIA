// LoginHR — Landing + Login dedicado para HR Director / Gestor de programa B2B
// Ruta: /empresas/:slug/hr   y   /universidades/:slug/hr
// Diseño: split layout. Izquierda: tarjeta de acceso (+ 2FA). Derecha: panel institucional oscuro.
// Tras login: company_admin → /empresa-admin · super_admin → /admin · user → aviso.
//
// 2FA (solo si tenant.require_mfa): app autenticadora (TOTP) O código por correo.
// NOTA de estilo: index.css fija color en h1–h6, por eso los títulos sobre fondo oscuro
// llevan `text-white` explícito (heredarlo desde el contenedor NO funciona).

import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import {
  ArrowRight, ArrowLeft, Briefcase, ChartLine, CheckCircle, CircleNotch, Copy, EnvelopeSimple, Export,
  Eye, EyeSlash, ShieldCheck, DeviceMobile, UsersThree, WarningCircle,
} from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useTenant, DEFAULT_TENANT } from '../context/TenantContext'
import { supabase } from '../services/authService'
import { getEmailMfaStatus, sendEmailMfaCode, verifyEmailMfaCode } from '../features/mfa/api'
import { Turnstile } from '@marsidev/react-turnstile'
import LanguageSwitch from '../components/common/LanguageSwitch'
import '../i18n'

const NAVY = '#0B1F36'
const ELVIA_CYAN = '#14B8C4'
const RESEND_COOLDOWN_S = 45

// Luminancia relativa (0 oscuro … 1 claro) de un #rrggbb.
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return 0
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

// Color de acento legible sobre el panel oscuro: usa el del tenant solo si tiene luz suficiente.
function accentOnDark(tenant) {
  for (const c of [tenant?.accent_color, tenant?.primary_color]) {
    if (c && luminance(c) > 0.18) return c
  }
  return ELVIA_CYAN
}

const inputCls = 'w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition focus:outline-none focus:ring-4'

function Alert({ tone = 'error', children }) {
  const tones = {
    error: 'bg-red-50 border-red-200 text-red-700',
    info: 'bg-sky-50 border-sky-200 text-sky-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    warn: 'bg-amber-50 border-amber-200 text-amber-800',
  }
  const Icon = tone === 'success' ? CheckCircle : tone === 'info' ? ShieldCheck : WarningCircle
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`p-3.5 border rounded-xl text-sm flex items-start gap-2.5 ${tones[tone]}`}>
      <Icon size={18} weight={tone === 'success' ? 'fill' : 'bold'} className="shrink-0 mt-0.5" />
      <span className="leading-relaxed">{children}</span>
    </div>
  )
}

function CodeField({ id, label, value, onChange, autoFocus, ring }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
      <input
        id={id} type="text" inputMode="numeric" maxLength={6} value={value} autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        placeholder="000000" autoComplete="one-time-code"
        className={`${inputCls} text-center font-mono text-xl tracking-[0.5em]`}
        style={{ '--tw-ring-color': ring }}
      />
    </div>
  )
}

export default function LoginHR() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const justActivated = searchParams.get('activated') === '1'
  const { login, logout, user } = useAuth()
  const { perfil, perfilCargado } = useProfile()
  const { tenant, loading: tenantLoading, isUniversity, showTenantLogo, showElviaLogo, elviaProminent } = useTenant()
  const { t } = useTranslation(['hrPortal', 'common'])
  const sectorKey = tenant?.sector === 'university' ? 'university' : tenant?.sector === 'government' ? 'government' : 'corporate'
  const sectorT = useCallback((key) => t(`login.sectors.${sectorKey}.${key}`), [t, sectorKey])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const isLiveProdHost = typeof window !== 'undefined' && /(^|\.)elvia\.lat$/i.test(window.location.hostname)
  const effectiveSiteKey = turnstileSiteKey || (isLiveProdHost ? '' : '1x00000000000000000000AA')
  const requireCaptcha = isLiveProdHost || Boolean(turnstileSiteKey)
  const [turnstileToken, setTurnstileToken] = useState(null)
  const turnstileRef = useRef(null)

  // 2FA: null | 'choose' | 'enroll' | 'verify' | 'email'
  const [mfaScreen, setMfaScreen] = useState(null)
  const [mfaFactorId, setMfaFactorId] = useState(null)
  const [mfaChallengeId, setMfaChallengeId] = useState(null)
  const [mfaTotpUri, setMfaTotpUri] = useState(null)
  const [mfaSecret, setMfaSecret] = useState(null)
  const [secretCopied, setSecretCopied] = useState(false)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaLoading, setMfaLoading] = useState(false)
  const [mfaError, setMfaError] = useState('')
  const [emailMfaEnabled, setEmailMfaEnabled] = useState(false)
  const [emailInfo, setEmailInfo] = useState(null) // { emailMasked, expiresInSec }
  const [cooldown, setCooldown] = useState(0)
  const mfaInitInFlightRef = useRef(false)

  const primary = tenant.primary_color || DEFAULT_TENANT.primary_color
  const secondary = tenant.secondary_color || DEFAULT_TENANT.secondary_color
  const accent = accentOnDark(tenant)
  const sectorPath = isUniversity ? 'universidades' : 'empresas'
  const ring = `${primary}33`

  // Cuenta regresiva para "Reenviar código".
  useEffect(() => {
    if (cooldown <= 0) return undefined
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const resetMfaInputs = () => { setMfaCode(''); setMfaError('') }

  // Enrolamiento TOTP (perezoso: solo si el usuario elige la app autenticadora).
  const startTotpEnroll = useCallback(async () => {
    setMfaError('')
    setMfaLoading(true)
    try {
      const { data: factors } = await supabase.auth.mfa.listFactors()
      for (const stale of (factors?.totp || []).filter((f) => f.status !== 'verified')) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id }).catch(() => {})
      }
      const { data: enroll, error: enrollErr } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
      if (enrollErr || !enroll) {
        setMfaError(t('login.errors.enrollFailed'))
        return
      }
      setMfaFactorId(enroll.id)
      setMfaTotpUri(enroll.totp?.qr_code || null)
      setMfaSecret(enroll.totp?.secret || null)
      resetMfaInputs()
      setMfaScreen('enroll')
    } finally {
      setMfaLoading(false)
    }
  }, [t])

  // Envío del código por correo.
  const startEmailMfa = useCallback(async () => {
    setMfaError('')
    setMfaLoading(true)
    try {
      const out = await sendEmailMfaCode()
      setEmailInfo({ emailMasked: out?.emailMasked || '', expiresInSec: out?.expiresInSec || 600 })
      setCooldown(RESEND_COOLDOWN_S)
      setMfaCode('')
      setMfaScreen('email')
    } catch (err) {
      setMfaError(err?.message || t('login.errors.emailSendFailed'))
    } finally {
      setMfaLoading(false)
    }
  }, [t])

  // Valida MFA (aal2 o código de correo verificado en esta sesión) o abre la pantalla de 2FA.
  // Protegido con ref anti-concurrencia para evitar enrolls duplicados.
  const ensureMfaOrPrompt = useCallback(async () => {
    if (!tenant?.require_mfa) return true
    if (mfaInitInFlightRef.current) return false
    mfaInitInFlightRef.current = true
    try {
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (aalData?.currentLevel === 'aal2') return true

      const status = await getEmailMfaStatus()
      if (status.verified) return true
      setEmailMfaEnabled(status.enabled)

      const { data: factors } = await supabase.auth.mfa.listFactors()
      const verified = factors?.totp?.find((f) => f.status === 'verified')
      if (verified) {
        const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId: verified.id })
        if (chErr || !ch) {
          setError(t('login.errors.challengeFailed'))
          setLoading(false)
          return false
        }
        setMfaFactorId(verified.id)
        setMfaChallengeId(ch.id)
        resetMfaInputs()
        setMfaScreen('verify')
        setLoading(false)
        return false
      }

      // Sin app autenticadora configurada: si el correo está habilitado, el usuario elige.
      if (status.enabled) {
        resetMfaInputs()
        setMfaScreen('choose')
        setLoading(false)
        return false
      }
      await startTotpEnroll()
      setLoading(false)
      return false
    } finally {
      mfaInitInFlightRef.current = false
    }
  }, [tenant?.require_mfa, startTotpEnroll, t])

  // Si ya está logueado, validar rol, tenant y MFA antes de redirigir.
  // CRÍTICO: nunca redirigir a /empresa-admin mientras mfaScreen esté activo o falte verificación.
  useEffect(() => {
    if (!user || !perfilCargado || !perfil || !tenant?.id) return
    if (mfaScreen) return

    let cancelled = false

    const evaluateSession = async () => {
      if (perfil.role === 'super_admin') {
        navigate('/admin', { replace: true })
        return
      }

      if (perfil.role === 'company_admin') {
        if (!perfil.company_id || perfil.company_id !== tenant.id) {
          setError(t('login.errors.wrongTenant', { tenant: tenant.name }))
          setLoading(false)
          logout()
          return
        }
        const mfaOk = await ensureMfaOrPrompt()
        if (!cancelled && mfaOk) navigate('/empresa-admin', { replace: true })
        return
      }

      setLoading(false)
    }

    evaluateSession()
    return () => { cancelled = true }
  }, [user, perfil, perfilCargado, tenant, mfaScreen, ensureMfaOrPrompt, navigate, logout, t])

  const adminPanelTitle = sectorT('adminPanelTitle')
  useEffect(() => {
    if (tenant?.name) document.title = `${adminPanelTitle} · ${tenant.name} × ELVIA`
    return () => { document.title = 'ELVIA' }
  }, [tenant?.name, adminPanelTitle])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { error: authErr } = await (
        turnstileToken ? login(email, password, turnstileToken) : login(email, password)
      )
      if (authErr) {
        const msg = (authErr.message || '').toLowerCase()
        if (msg.includes('invalid')) setError(t('login.errors.invalidCredentials'))
        else if (msg.includes('not confirmed')) setError(t('login.errors.notConfirmed'))
        else if (msg.includes('rate') || authErr.status === 429) setError(t('login.errors.rateLimit'))
        else setError(t('login.errors.genericSignIn'))
        turnstileRef.current?.reset?.()
        setTurnstileToken(null)
        setLoading(false)
      }
      // Sin error: el efecto de arriba valida rol/tenant y dispara 2FA (fuente única de verdad).
    } catch {
      setError(t('login.errors.unexpected'))
      turnstileRef.current?.reset?.()
      setTurnstileToken(null)
      setLoading(false)
    }
  }

  const handleTotpVerify = async () => {
    if (mfaCode.length !== 6) return
    setMfaError('')
    setMfaLoading(true)
    try {
      if (mfaScreen === 'enroll') {
        const { error: vErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: mfaFactorId, code: mfaCode })
        if (vErr) { setMfaError(t('login.errors.totpEnrollInvalid')); return }
      } else {
        const { error: vErr } = await supabase.auth.mfa.verify({ factorId: mfaFactorId, challengeId: mfaChallengeId, code: mfaCode })
        if (vErr) { setMfaError(t('login.errors.invalidOrExpiredCode')); return }
      }
      setMfaScreen(null) // sesión sube a aal2; el efecto redirige
    } catch {
      setMfaError(t('login.errors.verifyFailed'))
    } finally {
      setMfaLoading(false)
    }
  }

  const handleEmailVerify = async () => {
    if (mfaCode.length !== 6) return
    setMfaError('')
    setMfaLoading(true)
    try {
      await verifyEmailMfaCode(mfaCode)
      setMfaScreen(null) // el efecto confirma con /status y redirige
    } catch (err) {
      setMfaError(err?.message || t('login.errors.invalidOrExpiredCode'))
    } finally {
      setMfaLoading(false)
    }
  }

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(mfaSecret || '')
      setSecretCopied(true)
      setTimeout(() => setSecretCopied(false), 2000)
    } catch { /* navegador sin portapapeles */ }
  }

  const cancelMfa = async () => {
    setMfaScreen(null)
    resetMfaInputs()
    await logout()
  }

  const isLoggedAsUser = user && perfilCargado && perfil && perfil.role === 'user'

  if (tenantLoading && !tenant?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8FC]">
        <div className="w-10 h-10 border-2 border-slate-200 border-t-slate-700 rounded-full animate-spin" />
      </div>
    )
  }

  if (!tenant?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8FC] px-6">
        <div className="max-w-md text-center bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <WarningCircle size={56} weight="duotone" className="text-amber-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('login.notFound.title')}</h1>
          <p className="text-sm text-slate-500 mb-6">
            {t('login.notFound.description')} <code className="px-2 py-0.5 bg-slate-100 rounded">{slug}</code>.
          </p>
          <button onClick={() => navigate('/')} className="px-5 py-2.5 text-white text-sm font-semibold rounded-xl hover:opacity-90" style={{ background: NAVY }}>
            {t('login.notFound.goHome')}
          </button>
        </div>
      </div>
    )
  }

  const primaryBtn = 'w-full py-3.5 rounded-xl text-white font-semibold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 flex items-center justify-center gap-2'
  const linkBtn = 'text-sm font-semibold hover:underline disabled:opacity-50'

  const Spinner = (txt) => (<><CircleNotch size={16} className="animate-spin" /> {txt}</>)

  return (
    <div className="min-h-screen bg-[#F5F8FC]">

      {/* Header co-brandeado */}
      <header className="bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link to={`/${sectorPath}/${slug}`} className="flex items-center gap-2 sm:gap-4 min-w-0">
            {elviaProminent ? (
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-8 md:h-[44px] w-auto object-contain shrink-0" />
            ) : (
              <>
                {showTenantLogo && (
                  <img src={tenant.logo_url} alt={tenant.name} className="h-7 sm:h-10 md:h-[52px] w-auto max-w-[116px] sm:max-w-[180px] md:max-w-[220px] object-contain shrink-0" />
                )}
                {showElviaLogo && (
                  <>
                    <div className="h-4 sm:h-6 w-px bg-slate-200 shrink-0" />
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium shrink-0">
                      <span className="hidden sm:inline">{t('common:brand.operatedBy')}</span>
                      <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-4 md:h-5 w-auto object-contain opacity-80 shrink-0" />
                    </div>
                  </>
                )}
              </>
            )}
          </Link>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitch variant="light" />
            <Link to={`/${sectorPath}/${slug}`} className="hidden sm:inline text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap">
              {t('login.iamMember')}
            </Link>
          </div>
        </div>
      </header>

      <div className="grid lg:grid-cols-5 min-h-[calc(100vh-65px)]">

        {/* ── FORM SIDE ── */}
        <div className="lg:col-span-2 flex items-center justify-center px-5 sm:px-8 lg:px-10 py-10 md:py-14 order-2 lg:order-1">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-[0_20px_60px_-24px_rgba(11,31,54,0.25)] p-7 sm:p-9">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-5"
              style={{ background: `${primary}12`, color: primary }}
            >
              <ShieldCheck size={12} weight="bold" />
              {sectorT('adminAccessBadge')}
            </div>

            <h1 className="text-[28px] md:text-3xl font-bold text-slate-900 mb-2 leading-tight">
              {adminPanelTitle}<br /><span style={{ color: primary }}>{tenant.name}</span>
            </h1>
            <p className="text-sm text-slate-500 mb-7 leading-relaxed">
              {t('login.subtitle', { subject: sectorT('programSubject') })}
            </p>

            <div className="space-y-4">
              {justActivated && !mfaScreen && (
                <Alert tone="success">{t('login.justActivated')}</Alert>
              )}

              {isLoggedAsUser && (
                <Alert tone="warn">
                  {t('login.wrongRolePrefix', { member: sectorT('member') })}
                  <Link to={`/${sectorPath}/${slug}`} className="underline font-semibold">{t('login.wrongRoleLink')}</Link>
                  {t('login.wrongRoleSuffix')}
                </Alert>
              )}

              {/* ── 2FA: elegir método ── */}
              {mfaScreen === 'choose' && (
                <div className="space-y-4">
                  <Alert tone="info">{t('login.mfa.chooseAlert')}</Alert>
                  {mfaError && <Alert>{mfaError}</Alert>}
                  <button type="button" onClick={startEmailMfa} disabled={mfaLoading}
                    className="w-full text-left p-4 rounded-2xl border-2 hover:shadow-md transition disabled:opacity-60 flex items-start gap-3.5"
                    style={{ borderColor: primary }}>
                    <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${primary}12`, color: primary }}>
                      <EnvelopeSimple size={22} weight="duotone" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{t('login.mfa.emailOptionTitle')}</span>
                      <span className="block text-xs text-slate-500 mt-0.5">{t('login.mfa.emailOptionDesc')}</span>
                    </span>
                  </button>
                  <button type="button" onClick={startTotpEnroll} disabled={mfaLoading}
                    className="w-full text-left p-4 rounded-2xl border border-slate-200 hover:border-slate-300 hover:shadow-md transition disabled:opacity-60 flex items-start gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                      <DeviceMobile size={22} weight="duotone" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{t('login.mfa.appOptionTitle')}</span>
                      <span className="block text-xs text-slate-500 mt-0.5">{t('login.mfa.appOptionDesc')}</span>
                    </span>
                  </button>
                  {mfaLoading && <p className="text-xs text-slate-500 flex items-center gap-2">{Spinner(t('login.mfa.preparing'))}</p>}
                  <button type="button" onClick={cancelMfa} className={`${linkBtn} text-slate-500`}>{t('common.signOut')}</button>
                </div>
              )}

              {/* ── 2FA: enrolar app autenticadora ── */}
              {mfaScreen === 'enroll' && (
                <div className="space-y-4">
                  <Alert tone="info">{t('login.mfa.enrollAlert')}</Alert>

                  {mfaTotpUri && (
                    <div className="flex justify-center">
                      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm">
                        <img src={mfaTotpUri} alt={t('login.mfa.qrAlt')} className="w-52 h-52" />
                      </div>
                    </div>
                  )}

                  {mfaSecret && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                      <p className="text-xs font-semibold text-slate-700 mb-1.5">{t('login.mfa.manualKeyPrompt')}</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 min-w-0 break-all text-[13px] font-mono tracking-wider text-slate-900 select-all">
                          {mfaSecret.match(/.{1,4}/g)?.join(' ')}
                        </code>
                        <button type="button" onClick={copySecret}
                          className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
                          {secretCopied ? <CheckCircle size={14} weight="fill" className="text-emerald-600" /> : <Copy size={14} />}
                          {secretCopied ? t('login.mfa.copied') : t('login.mfa.copy')}
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-2">{t('login.mfa.manualKeyHint')}</p>
                    </div>
                  )}

                  <CodeField id="mfa-enroll-code" label={t('login.mfa.code6DigitsLabel')} value={mfaCode} onChange={setMfaCode} ring={ring} />
                  {mfaError && <Alert>{mfaError}</Alert>}

                  <button type="button" onClick={handleTotpVerify} disabled={mfaCode.length !== 6 || mfaLoading}
                    className={primaryBtn} style={{ background: primary }}>
                    {mfaLoading ? Spinner(t('login.mfa.verifying')) : <>{t('login.mfa.activateAuthenticator')} <ArrowRight size={14} weight="bold" /></>}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {emailMfaEnabled ? (
                      <button type="button" onClick={startEmailMfa} disabled={mfaLoading} className={linkBtn} style={{ color: primary }}>
                        {t('login.mfa.preferEmailCode')}
                      </button>
                    ) : <span />}
                    <button type="button" onClick={cancelMfa} className={`${linkBtn} text-slate-500`}>{t('common.signOut')}</button>
                  </div>
                </div>
              )}

              {/* ── 2FA: verificar con app autenticadora ── */}
              {mfaScreen === 'verify' && (
                <div className="space-y-4">
                  <Alert tone="info">{t('login.mfa.verifyAlert')}</Alert>
                  <CodeField id="mfa-verify-code" label={t('login.mfa.verificationCodeLabel')} value={mfaCode} onChange={setMfaCode} ring={ring} autoFocus />
                  {mfaError && <Alert>{mfaError}</Alert>}
                  <button type="button" onClick={handleTotpVerify} disabled={mfaCode.length !== 6 || mfaLoading}
                    className={primaryBtn} style={{ background: primary }}>
                    {mfaLoading ? Spinner(t('login.mfa.verifying')) : <>{t('login.mfa.verifyCode')} <ArrowRight size={14} weight="bold" /></>}
                  </button>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {emailMfaEnabled ? (
                      <button type="button" onClick={startEmailMfa} disabled={mfaLoading} className={linkBtn} style={{ color: primary }}>
                        {t('login.mfa.noAppUseEmail')}
                      </button>
                    ) : <span />}
                    <button type="button" onClick={cancelMfa} className={`${linkBtn} text-slate-500`}>{t('common.signOut')}</button>
                  </div>
                </div>
              )}

              {/* ── 2FA: código por correo ── */}
              {mfaScreen === 'email' && (
                <div className="space-y-4">
                  <Alert tone="info">
                    <Trans
                      i18nKey="login.mfa.emailSentAlert"
                      ns="hrPortal"
                      values={{
                        email: emailInfo?.emailMasked || t('login.mfa.yourEmailFallback'),
                        minutes: Math.round((emailInfo?.expiresInSec || 600) / 60),
                      }}
                      components={{ strong: <strong /> }}
                    />
                  </Alert>
                  <CodeField id="mfa-email-code" label={t('login.mfa.emailCodeLabel')} value={mfaCode} onChange={setMfaCode} ring={ring} autoFocus />
                  {mfaError && <Alert>{mfaError}</Alert>}
                  <button type="button" onClick={handleEmailVerify} disabled={mfaCode.length !== 6 || mfaLoading}
                    className={primaryBtn} style={{ background: primary }}>
                    {mfaLoading ? Spinner(t('login.mfa.verifying')) : <>{t('login.mfa.verifyAndEnter')} <ArrowRight size={14} weight="bold" /></>}
                  </button>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button type="button" onClick={startEmailMfa} disabled={cooldown > 0 || mfaLoading} className={linkBtn} style={{ color: primary }}>
                      {cooldown > 0 ? t('login.mfa.resendIn', { seconds: cooldown }) : t('login.mfa.resend')}
                    </button>
                    <button type="button" onClick={() => { resetMfaInputs(); setMfaScreen('choose') }}
                      className={`${linkBtn} text-slate-500 inline-flex items-center gap-1`}>
                      <ArrowLeft size={12} weight="bold" /> {t('login.mfa.anotherMethod')}
                    </button>
                  </div>
                </div>
              )}

              {/* ── Login form (oculto durante 2FA) ── */}
              {!mfaScreen && (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="hr-email" className="block text-xs font-semibold text-slate-700 mb-1.5">{t('login.emailLabel')}</label>
                    <input
                      id="hr-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                      placeholder={sectorT('contactEmailHint')} autoComplete="email"
                      className={inputCls} style={{ '--tw-ring-color': ring }}
                    />
                  </div>

                  <div>
                    <label htmlFor="hr-password" className="block text-xs font-semibold text-slate-700 mb-1.5">{t('login.passwordLabel')}</label>
                    <div className="relative">
                      <input
                        id="hr-password" type={showPwd ? 'text' : 'password'}
                        value={password} onChange={(e) => setPassword(e.target.value)} required
                        placeholder="••••••••" autoComplete="current-password"
                        className={`${inputCls} pr-12`} style={{ '--tw-ring-color': ring }}
                      />
                      <button type="button" onClick={() => setShowPwd((v) => !v)} aria-label={showPwd ? t('login.hidePassword') : t('login.showPassword')}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                        {showPwd ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {error && <Alert>{error}</Alert>}

                  <div className="flex justify-center">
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
                      <Alert tone="warn">{t('login.turnstilePending')}</Alert>
                    )}
                  </div>

                  <button type="submit" disabled={loading || !email || !password || (requireCaptcha && !turnstileToken)}
                    className={primaryBtn} style={{ background: primary, boxShadow: `0 10px 24px -10px ${primary}99` }}>
                    {loading ? Spinner(t('login.submitting')) : <>{t('login.submit', { panelTitle: adminPanelTitle })} <ArrowRight size={14} weight="bold" /></>}
                  </button>

                  <p className="text-center text-xs text-slate-500">
                    {t('login.forgotQuestion')}{' '}
                    <Link to="/auth?forgot=1" className="font-semibold hover:underline" style={{ color: primary }}>{t('login.forgotLink')}</Link>
                  </p>
                </form>
              )}
            </div>

            <div className="mt-8 pt-5 border-t border-slate-100">
              <p className="text-[11px] text-slate-500 leading-relaxed text-center">
                {t('login.supportPrefix')}
                <a href={`mailto:${tenant.support_email || 'soporte@elvia.lat'}`} className="font-semibold" style={{ color: primary }}>
                  {tenant.support_email || 'soporte@elvia.lat'}
                </a>.
              </p>
            </div>
          </div>
        </div>

        {/* ── INSTITUTIONAL SIDE ── */}
        <div
          className="lg:col-span-3 relative overflow-hidden order-1 lg:order-2"
          style={{ background: `linear-gradient(155deg, ${NAVY} 0%, ${secondary} 100%)` }}
        >
          {/* Resplandor de acento + retícula sutil */}
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true"
            style={{ background: `radial-gradient(60% 50% at 85% 10%, ${accent}38 0%, transparent 70%), radial-gradient(45% 40% at 5% 95%, ${ELVIA_CYAN}22 0%, transparent 70%)` }} />
          <div className="absolute inset-0 pointer-events-none opacity-[0.35]" aria-hidden="true"
            style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)', backgroundSize: '26px 26px',
              maskImage: 'linear-gradient(to bottom, black 30%, transparent 95%)', WebkitMaskImage: 'linear-gradient(to bottom, black 30%, transparent 95%)' }} />

          <div className="relative z-10 flex flex-col justify-between h-full p-8 sm:p-12 lg:p-16 min-h-[360px]">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-widest mb-6 text-white">
                <Briefcase size={12} weight="duotone" style={{ color: accent }} />
                {t('login.institutional.eyebrow')}
              </div>
              <h2 className="text-3xl md:text-4xl font-bold leading-tight mb-4 text-white" style={{ color: '#ffffff' }}>
                {t('login.institutional.title', { mission: sectorT('programMission') })}
              </h2>
              <p className="text-base text-slate-300 leading-relaxed mb-10 max-w-lg">
                {t('login.institutional.subtitle', { persona: sectorT('adminPersona') })}
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { icon: UsersThree, title: sectorT('bullet1Title'), desc: sectorT('bullet1Desc') },
                  { icon: ChartLine, title: sectorT('bullet2Title'), desc: sectorT('bullet2Desc') },
                  { icon: ShieldCheck, title: sectorT('bullet3Title'), desc: sectorT('bullet3Desc') },
                  { icon: Export, title: sectorT('bullet4Title'), desc: sectorT('bullet4Desc') },
                ].map((f, i) => (
                  <div key={i} className="bg-white/[0.07] border border-white/15 rounded-2xl p-5 backdrop-blur-sm hover:bg-white/[0.10] transition-colors">
                    <span className="inline-flex w-10 h-10 rounded-xl items-center justify-center mb-3" style={{ background: `${accent}26` }}>
                      <f.icon size={22} weight="duotone" style={{ color: accent }} />
                    </span>
                    <h3 className="text-sm font-bold mb-1 text-white" style={{ color: '#ffffff' }}>{f.title}</h3>
                    <p className="text-[13px] text-slate-300 leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t border-white/15 mt-10">
              <p className="text-xs font-bold text-white mb-1">{t('login.institutional.securityTitle')}</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('login.institutional.securityDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
