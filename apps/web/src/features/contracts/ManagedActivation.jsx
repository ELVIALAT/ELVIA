import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  ChartBar,
  ChatsCircle,
  CheckCircle,
  Compass,
  Eye,
  EyeSlash,
  FileText,
  Kanban,
  LinkedinLogo,
  LockKey,
  Quotes,
  ShieldCheck,
  Sparkle,
  Target,
  WarningCircle,
} from '@phosphor-icons/react'
import { DEFAULT_TENANT, useTenant } from '../../context/TenantContext'
import { redeemInvitation } from './invitationApi'

const NAVY = '#0B1F36'
const CYAN = '#14B8C4'

const MODULES = [
  {
    key: 'autoconocimiento',
    icon: Compass,
    title: 'Autoconocimiento y Ruta',
    desc: 'Define tu propósito, fortalezas clave y oferta de valor desde el primer día.',
  },
  {
    key: 'cv_optimizer',
    icon: FileText,
    title: 'CV Ejecutivo Harvard ATS',
    desc: 'Construye y optimiza tu CV con IA siguiendo el estándar internacional.',
  },
  {
    key: 'linkedin',
    icon: LinkedinLogo,
    title: 'LinkedIn® Pro',
    desc: 'Diagnóstico estratégico para multiplicar tu visibilidad ante reclutadores.',
  },
  {
    key: 'interview',
    icon: ChatsCircle,
    title: 'Simulador de Entrevistas 24/7',
    desc: 'Practica preguntas reales con retroalimentación accionable en tiempo real.',
  },
  {
    key: 'cv_match',
    icon: Target,
    title: 'CV vs Vacante y Empleos',
    desc: 'Mide tu nivel de ajuste antes de postular y prioriza las mejores oportunidades.',
  },
  {
    key: 'pipeline',
    icon: Kanban,
    title: 'Pipeline y Métricas',
    desc: 'Organiza postulaciones, entrevistas y avances en un tablero claro.',
  },
]

function validateActivationForm({ password, confirmPassword, acceptedPrivacy }) {
  if (!password || password.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (password.length > 128) {
    return 'La contraseña no puede superar los 128 caracteres.'
  }
  if (password !== confirmPassword) {
    return 'Las contraseñas no coinciden. Verifica ambos campos.'
  }
  if (!acceptedPrivacy) {
    return 'Debes aceptar el aviso de privacidad para continuar.'
  }
  return ''
}

export default function ManagedActivation({ token }) {
  const { slug } = useParams()
  const {
    tenant,
    isUniversity,
    showTenantLogo,
    showElviaLogo,
    elviaProminent,
  } = useTenant()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [activated, setActivated] = useState(false)

  const sectorPath = isUniversity ? 'universidades' : 'empresas'
  const loginPath = slug
    ? `/${sectorPath}/${slug}/login?activated=1`
    : '/auth?activated=1'
  const primary = tenant?.primary_color || DEFAULT_TENANT.primary_color
  const enabled = tenant?.enabled_features || {}
  const modules = MODULES.filter((m) => m.key === 'autoconocimiento' || enabled[m.key] !== false)
  const orgName = tenant?.name || 'tu organización'
  const lengthOk = password.length >= 8
  const matchesOk = Boolean(confirmPassword) && password === confirmPassword

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const clientError = validateActivationForm({ password, confirmPassword, acceptedPrivacy })
    if (clientError) {
      setError(clientError)
      return
    }
    setBusy(true)
    setError('')
    try {
      await redeemInvitation(token, password)
      setPassword('')
      setConfirmPassword('')
      setActivated(true)
    } catch (err) {
      setError(err.message || 'No se pudo activar tu licencia.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-slate-900 flex flex-col">
      {/* Header co-brandeado */}
      <header className="bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {elviaProminent ? (
              <img
                src="/LOGOS/ELVIA_logo_fondo_transparente.png"
                alt="ELVIA"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            ) : (
              <>
                {showTenantLogo && (
                  <img
                    src={tenant.logo_url}
                    alt={orgName}
                    className="h-10 sm:h-12 max-w-[180px] object-contain"
                  />
                )}
                {showElviaLogo && (
                  <>
                    {showTenantLogo && <div className="h-6 w-px bg-slate-200" />}
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <span className="hidden sm:inline">operado por</span>
                      <img
                        src="/LOGOS/ELVIA_logo_fondo_transparente.png"
                        alt="ELVIA"
                        className="h-5 sm:h-6 w-auto object-contain"
                      />
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck size={15} weight="duotone" className="text-emerald-600 shrink-0" />
            <span>Espacio 100% confidencial</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-8 sm:py-12 px-5 sm:px-8">
        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Columna izquierda: formulario de activación o confirmación */}
          <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-[0_20px_50px_-24px_rgba(11,31,54,0.22)] p-7 sm:p-8 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-800">
              <Sparkle size={13} weight="duotone" className="text-teal-700" />
              <span>{tenant?.name ? `Programa ${tenant.name}` : 'Bienvenida a ELVIA'}</span>
            </div>

            {activated ? (
              <div className="space-y-5 py-2">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle size={34} weight="duotone" />
                </div>
                <div className="space-y-2">
                  <h1 className="text-2xl font-extrabold text-[#0B1F36] tracking-tight">
                    ¡Licencia activada con éxito!
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Tu acceso en <strong>ELVIA</strong> ya está listo. Al ingresar comenzarás por el módulo de{' '}
                    <strong>Autoconocimiento</strong> para personalizar tu proyecto laboral y desbloquear toda tu suite.
                  </p>
                </div>
                <Link
                  to={loginPath}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white transition hover:opacity-95 shadow-sm"
                  style={{ backgroundColor: NAVY }}
                >
                  <span>Iniciar sesión y comenzar</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#0B1F36] leading-tight">
                    Activa tu licencia personal
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    <strong>{orgName}</strong> puso a tu disposición el acompañamiento integral de{' '}
                    <strong>ELVIA</strong> sin costo para ti. Crea tu contraseña para comenzar.
                  </p>
                </div>

                <form noValidate onSubmit={submit} className="space-y-4">
                  {/* Nueva contraseña */}
                  <div>
                    <label htmlFor="activation-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="activation-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        maxLength={128}
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value)
                          if (error) setError('')
                        }}
                        placeholder="Mínimo 8 caracteres"
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:border-teal-600"
                        style={{ '--tw-ring-color': `${primary}33` }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <p
                      className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                        lengthOk ? 'text-emerald-700 font-medium' : 'text-slate-500'
                      }`}
                    >
                      <span>{lengthOk ? '✓' : '○'}</span>
                      <span>
                        {lengthOk
                          ? 'Cumple el mínimo de 8 caracteres'
                          : password.length > 0
                            ? `Debe tener al menos 8 caracteres (llevas ${password.length} de 8)`
                            : 'Mínimo 8 caracteres. Si ya tienes cuenta en ELVIA, usa tu clave actual.'}
                      </span>
                    </p>
                  </div>

                  {/* Confirmar contraseña */}
                  <div>
                    <label htmlFor="activation-confirm" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Confirmar contraseña
                    </label>
                    <div className="relative">
                      <input
                        id="activation-confirm"
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(event) => {
                          setConfirmPassword(event.target.value)
                          if (error) setError('')
                        }}
                        placeholder="Repite tu contraseña"
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:border-teal-600"
                        style={{ '--tw-ring-color': `${primary}33` }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        aria-label={showConfirm ? 'Ocultar confirmación' : 'Mostrar confirmación'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showConfirm ? <EyeSlash size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {confirmPassword && (
                      <p
                        className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                          matchesOk ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'
                        }`}
                      >
                        <span>{matchesOk ? '✓' : '!'}</span>
                        <span>
                          {matchesOk ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden'}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Aviso de privacidad */}
                  <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={acceptedPrivacy}
                      onChange={(event) => {
                        setAcceptedPrivacy(event.target.checked)
                        if (error) setError('')
                      }}
                      className="mt-0.5 h-4 w-4 accent-[#0B1F36] cursor-pointer shrink-0"
                    />
                    <span className="leading-relaxed">
                      Acepto el{' '}
                      <a
                        href="/privacidad"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#0891B2] underline hover:text-[#0B1F36]"
                      >
                        aviso de privacidad
                      </a>{' '}
                      y confidencialidad de ELVIA.
                    </span>
                  </label>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                    >
                      <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5 text-rose-600" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-50 cursor-pointer shadow-sm"
                    style={{ backgroundColor: NAVY }}
                  >
                    <LockKey size={16} weight="duotone" className="text-[#14B8C4]" />
                    <span>{busy ? 'Activando tu licencia…' : 'Activar mi cuenta y comenzar'}</span>
                  </button>
                </form>

                <p className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-100 pt-4">
                  ¿Ya activaste antes tu licencia?{' '}
                  <Link
                    to={slug ? `/${sectorPath}/${slug}/login` : '/auth'}
                    className="font-semibold text-[#0891B2] hover:underline"
                  >
                    Inicia sesión aquí
                  </Link>
                </p>
              </>
            )}
          </section>

          {/* Columna derecha: bienvenida corporativa y módulos que desbloquea al entrar */}
          <aside
            className="lg:col-span-7 relative overflow-hidden rounded-3xl p-7 sm:p-10 text-white shadow-xl"
            style={{ background: `linear-gradient(155deg, ${NAVY} 0%, #102B48 100%)` }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  `radial-gradient(55% 45% at 90% 10%, ${CYAN}35 0%, transparent 70%),` +
                  `radial-gradient(45% 40% at 10% 95%, ${primary}28 0%, transparent 70%)`,
              }}
            />

            <div className="relative z-10 space-y-6">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#5eead4]">
                  <Briefcase size={13} weight="duotone" />
                  <span>Lo que encontrarás al ingresar</span>
                </p>
                <h2
                  className="mt-4 text-2xl sm:text-3xl font-extrabold leading-tight text-white"
                  style={{ color: '#ffffff' }}
                >
                  Tu siguiente etapa profesional merece estrategia, claridad y acompañamiento 24/7
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                  En menos de un minuto tendrás acceso a tu espacio privado en ELVIA. Empezarás por tu{' '}
                  <strong className="text-white">Autoconocimiento</strong> para alinear cada herramienta con tu perfil real.
                </p>
              </div>

              {tenant?.welcome_message && (
                <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-4 backdrop-blur-sm">
                  <div className="flex items-start gap-2.5">
                    <Quotes size={20} weight="duotone" className="text-[#5eead4] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs sm:text-sm italic text-slate-100 leading-relaxed">
                        {tenant.welcome_message}
                      </p>
                      <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Mensaje de {orgName}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {modules.map((mod) => {
                  const Icon = mod.icon || ChartBar
                  return (
                    <div
                      key={mod.key}
                      className="rounded-2xl border border-white/12 bg-white/[0.06] p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#14B8C4]/20 border border-[#14B8C4]/35 text-[#5eead4] shrink-0">
                          <Icon size={17} weight="duotone" />
                        </span>
                        <h3 className="text-sm font-bold text-white" style={{ color: '#ffffff' }}>
                          {mod.title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{mod.desc}</p>
                    </div>
                  )
                })}
              </div>

              <div className="border-t border-white/15 pt-4 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                <ShieldCheck size={17} weight="duotone" className="text-[#5eead4] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Confidencialidad por diseño:</strong> {orgName} únicamente recibe estadísticas globales anónimas del programa, nunca tu CV ni tus postulaciones.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
