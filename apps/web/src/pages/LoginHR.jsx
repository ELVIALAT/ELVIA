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
const ELVIA_CYAN = '#00B4B8'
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

const inputCls = 'w-full min-h-[48px] bg-white border border-[#0B1F36]/15 rounded-[16px] px-4 py-2.5 text-sm text-[#0B1F36] placeholder:text-[#64748B]/75 transition focus:outline-none focus:ring-2 focus:ring-[#00B4B8]/30 focus:border-[#007A7D]'

function Alert({ tone = 'error', children }) {
  const tones = {
    error: 'bg-rose-50 border-rose-200 text-rose-800',
    info: 'bg-[#EBF8F8] border-[#00B4B8]/30 text-[#0B1F36]',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    warn: 'bg-amber-50 border-amber-200 text-amber-800',
  }
  const Icon = tone === 'success' ? CheckCircle : tone === 'info' ? ShieldCheck : WarningCircle
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`p-3.5 border rounded-[18px] text-sm flex items-start gap-2.5 ${tones[tone]}`}>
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
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB]">
        <div className="w-10 h-10 border-2 border-[#0B1F36]/15 border-t-[#0B1F36] rounded-full animate-spin" />
      </div>
    )
  }

  if (!tenant?.id) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8FB] px-6">
        <div className="max-w-md text-center bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-8">
          <WarningCircle size={56} weight="duotone" className="text-amber-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#0B1F36] mb-2">{t('login.notFound.title')}</h1>
          <p className="text-sm text-[#4A5B6D] mb-6">
            {t('login.notFound.description')} <code className="px-2 py-0.5 bg-[#F4F8FB] rounded">{slug}</code>.
          </p>
          <button onClick={() => navigate('/')} className="min-h-[48px] px-6 py-2.5 text-white text-sm font-semibold rounded-full hover:opacity-90 cursor-pointer" style={{ background: NAVY }}>
            {t('login.notFound.goHome')}
          </button>
        </div>
      </div>
    )
  }

  const primaryBtn = 'w-full min-h-[48px] py-3 px-6 rounded-full text-white font-semibold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer'
  const linkBtn = 'min-h-[40px] text-sm font-semibold hover:underline disabled:opacity-50 inline-flex items-center cursor-pointer'

  const Spinner = (txt) => (<><CircleNotch size={16} className="animate-spin" /> {txt}</>)

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#0B1F36]">

      {/* Header co-brandeado */}
      <header className="bg-white border-b border-[#0B1F36]/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <Link to={`/${sectorPath}/${slug}`} className="flex items-center gap-2 sm:gap-4 min-w-0 min-h-[48px]">
            {elviaProminent ? (
              <img src="/LOGOS/ELVIA_logo_fondo_transparente.svg" alt="ELVIA" className="h-8 md:h-10 w-auto object-contain shrink-0" />
            ) : (
              <>
                {showTenantLogo && (
                  <img src={tenant.logo_url} alt={tenant.name} className="h-7 sm:h-10 md:h-12 w-auto max-w-[116px] sm:max-w-[180px] md:max-w-[200px] object-contain shrink-0" />
                )}
                {showElviaLogo && (
                  <>
                    <div className="h-4 sm:h-6 w-px bg-[#0B1F36]/12 shrink-0" />
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] font-medium shrink-0">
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
            <Link to={`/${sectorPath}/${slug}`} className="hidden sm:inline-flex min-h-[48px] px-2 items-center text-sm font-semibold text-[#4A5B6D] hover:text-[#0B1F36] transition-colors whitespace-nowrap">
              {t('login.iamMember')}
            </Link>
          </div>
        </div>
      </header>

      <div className="grid lg:grid-cols-5 min-h-[calc(100vh-73px)]">

        {/* ── FORM SIDE ── */}
        <div className="lg:col-span-2 flex items-center justify-center px-5 sm:px-8 lg:px-10 py-10 md:py-14 order-2 lg:order-1">
          <div className="w-full max-w-md bg-white rounded-[32px] border border-[#0B1F36]/[0.08] shadow-[0_24px_60px_-28px_rgba(11,31,54,0.16)] p-7 sm:p-9">
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.08em] mb-5"
              style={{ background: `${primary}12`, color: primary }}
            >
              <ShieldCheck size={12} weight="bold" />
              {sectorT('adminAccessBadge')}
            </div>

            <h1 className="text-[28px] md:text-3xl font-bold text-[#0B1F36] tracking-[-0.025em] mb-2 leading-tight">
              {adminPanelTitle}<br /><span style={{ color: primary }}>{tenant.name}</span>
            </h1>
            <p className="text-sm text-[#4A5B6D] mb-7 leading-relaxed">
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
                    className="w-full text-left p-4 rounded-[24px] border-2 hover:shadow-md transition disabled:opacity-60 flex items-start gap-3.5 cursor-pointer"
                    style={{ borderColor: primary }}>
                    <span className="w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0" style={{ background: `${primary}12`, color: primary }}>
                      <EnvelopeSimple size={22} weight="duotone" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-[#0B1F36]">{t('login.mfa.emailOptionTitle')}</span>
                      <span className="block text-xs text-[#4A5B6D] mt-0.5">{t('login.mfa.emailOptionDesc')}</span>
                    </span>
                  </button>
                  <button type="button" onClick={startTotpEnroll} disabled={mfaLoading}
                    className="w-full text-left p-4 rounded-[24px] border border-[#0B1F36]/15 hover:border-[#0B1F36]/30 hover:shadow-md transition disabled:opacity-60 flex items-start gap-3.5 cursor-pointer">
                    <span className="w-10 h-10 rounded-[14px] bg-[#F4F8FB] text-[#4A5B6D] flex items-center justify-center shrink-0">
                      <DeviceMobile size={22} weight="duotone" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-[#0B1F36]">{t('login.mfa.appOptionTitle')}</span>
                      <span className="block text-xs text-[#4A5B6D] mt-0.5">{t('login.mfa.appOptionDesc')}</span>
                    </span>
                  </button>
                  {mfaLoading && <p className="text-xs text-[#4A5B6D] flex items-center gap-2">{Spinner(t('login.mfa.preparing'))}</p>}
                  <button type="button" onClick={cancelMfa} className={`${linkBtn} text-[#4A5B6D]`}>{t('common.signOut')}</button>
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
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[12px] text-[#64748B] hover:text-[#0B1F36] cursor-pointer">
                        {showPwd ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {error && <Alert>{error}</Alert>}

                  <div className="min-h-[76px] py-2 flex justify-center items-center">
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

                  <p className="text-center text-xs text-[#4A5B6D]">
                    {t('login.forgotQuestion')}{' '}
                    <Link to="/auth?forgot=1" className="font-semibold hover:underline" style={{ color: primary }}>{t('login.forgotLink')}</Link>
                  </p>
                </form>
              )}
            </div>

            <div className="mt-8 pt-5 border-t border-[#0B1F36]/[0.08]">
              <p className="text-xs text-[#64748B] leading-relaxed text-center">
                {t('login.supportPrefix')}
                <a href={`mailto:${tenant.support_email || 'soporte@elvia.lat'}`} className="font-semibold" style={{ color: primary }}>
                  {tenant.support_email || 'soporte@elvia.lat'}
                </a>.
              </p>
            </div>
          </div>
        </div>

        {/* ── INSTITUTIONAL SIDE ── */}
        <div className="lg:col-span-3 relative overflow-hidden order-1 lg:order-2 bg-[#0B1F36]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 h-1"
            style={{ backgroundColor: accent }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute bottom-8 right-10 w-3 h-3 rounded-full"
            style={{ backgroundColor: accent }}
          />

          <div className="relative z-10 flex flex-col justify-between h-full p-8 sm:p-12 lg:p-16 min-h-[360px]">
            <div>
              <div className="flex items-start justify-between gap-6 mb-10">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-[11px] font-bold uppercase tracking-[0.08em] mb-6 text-white">
                    <Briefcase size={12} weight="duotone" style={{ color: accent }} />
                    {t('login.institutional.eyebrow')}
                  </div>
                  <h2 className="text-3xl md:text-4xl font-bold leading-tight mb-4 text-white tracking-[-0.025em]" style={{ color: '#ffffff' }}>
                    {t('login.institutional.title', { mission: sectorT('programMission') })}
                  </h2>
                  <p className="text-base text-white/75 leading-relaxed max-w-lg">
                    {t('login.institutional.subtitle', { persona: sectorT('adminPersona') })}
                  </p>
                </div>

                <img
                  src="/landing-v3/diff-hr-v3.svg?v=2"
                  alt=""
                  aria-hidden="true"
                  className="hidden sm:block w-36 shrink-0 select-none"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { icon: UsersThree, title: sectorT('bullet1Title'), desc: sectorT('bullet1Desc') },
                  { icon: ChartLine, title: sectorT('bullet2Title'), desc: sectorT('bullet2Desc') },
                  { icon: ShieldCheck, title: sectorT('bullet3Title'), desc: sectorT('bullet3Desc') },
                  { icon: Export, title: sectorT('bullet4Title'), desc: sectorT('bullet4Desc') },
                ].map((f, i) => (
                  <div key={i} className="bg-white/[0.06] border border-white/12 rounded-[24px] p-5 hover:bg-white/[0.09] transition-colors">
                    <span className="inline-flex w-10 h-10 rounded-[14px] items-center justify-center mb-3" style={{ background: `${accent}26` }}>
                      <f.icon size={22} weight="duotone" style={{ color: accent }} />
                    </span>
                    <h3 className="text-sm font-bold mb-1 text-white" style={{ color: '#ffffff' }}>{f.title}</h3>
                    <p className="text-[13px] text-white/75 leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t border-white/12 mt-10">
              <p className="text-xs font-bold text-white mb-1">{t('login.institutional.securityTitle')}</p>
              <p className="text-xs text-white/75 leading-relaxed">
                {t('login.institutional.securityDesc')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
