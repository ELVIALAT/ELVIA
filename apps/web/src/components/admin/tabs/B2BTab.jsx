import React, { useState, useEffect, useCallback, useRef } from 'react'
import { ArrowClockwise, Buildings, Check, CheckCircle, CircleNotch, Copy, EnvelopeSimple, ListChecks, PaintBucket, Plus, ShieldCheck, UserPlus, UsersThree, Warning, X, XCircle } from '@phosphor-icons/react'
import CompanyPanel from '../../../features/contracts/CompanyPanel'
import { contractRequest } from '../../../features/contracts/api'
import AdminSkeleton from '../shared/AdminSkeleton'
import CohortTab from './CohortTab'
import { hasStaffPermission } from '../../../features/staff/permissions'
import { toast } from 'react-hot-toast'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const generateSlug = (name) =>
  name.toLowerCase()
    .replace(/[áàäâ]/g, 'a').replace(/[éèëê]/g, 'e')
    .replace(/[íìïî]/g, 'i').replace(/[óòöô]/g, 'o')
    .replace(/[úùüû]/g, 'u').replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

const SECTOR_OPTIONS = [
  { value: 'corporate',   label: 'Corporativo' },
  { value: 'university',  label: 'Universidad' },
  { value: 'government',  label: 'Gobierno' },
]

const PLAN_OPTIONS = [
  { value: 'starter',      label: 'Starter' },
  { value: 'professional', label: 'Professional' },
  { value: 'enterprise',   label: 'Enterprise' },
]

const WIZARD_STEPS = [
  { id: 1, label: 'Identidad',  icon: Buildings },
  { id: 2, label: 'Branding',   icon: PaintBucket },
  { id: 3, label: 'Acceso',     icon: ShieldCheck },
  { id: 4, label: 'Admin HR',   icon: UserPlus },
]

const INITIAL_DATA = {
  nombre: '', slug: '', sector: 'corporate', plan: 'professional', country: 'MX',
  logo_url: '', primary_color: '#0066FF', secondary_color: '#0D1B2A', accent_color: '#00D4FF',
  hero_title: '', welcome_message: '',
  branding_mode: 'cobranded', show_program_badge: true, program_badge_text: '',
  allowed_email_domain: '', require_allowlist: false, require_invite: false, require_mfa: false,
  default_locale: 'es', allow_user_locale_override: true,
  hr_nombre: '', hr_apellido: '', hr_email: '',
  hr_admins: [{ nombre: '', apellido: '', email: '' }],
}

// ─── Shared input styles ──────────────────────────────────────────────────────

const inputCls = 'w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-3.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold placeholder:text-slate-700 transition-all'
const labelCls = 'block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5'

// ─── TenantWizard ─────────────────────────────────────────────────────────────

const TenantWizard = ({ onClose, onSuccess, db, API_URL }) => {
  const [step, setStep]         = useState(1)
  const [data, setData]         = useState(INITIAL_DATA)
  const [slugStatus, setSlugStatus] = useState(null) // null | 'checking' | 'available' | 'taken' | 'invalid'
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult]     = useState(null)

  const set = (field) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setData(prev => ({ ...prev, [field]: val }))
  }

  // Auto-generate slug when nombre changes (Step 1)
  const handleNombreChange = (e) => {
    const nombre = e.target.value
    setData(prev => ({ ...prev, nombre, slug: generateSlug(nombre) }))
    setSlugStatus(null)
  }

  const handleSlugChange = (e) => {
    setData(prev => ({ ...prev, slug: e.target.value }))
    setSlugStatus(null)
  }

  const checkSlug = async () => {
    const slug = data.slug.trim()
    if (!slug) return false
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) { setSlugStatus('invalid'); return false }
    setSlugStatus('checking')
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/admin/tenants/check-slug/${slug}`, {
        headers: { Authorization: `Bearer ${session.access_token}` }
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setSlugStatus(null); toast.error(json.error || 'No se pudo verificar el slug'); return false }
      const available = Boolean(json.available)
      setSlugStatus(available ? 'available' : 'taken')
      return available
    } catch {
      setSlugStatus(null)
      return false
    }
  }

  const updateHrAdmin = (idx, field, val) => {
    setData(prev => ({
      ...prev,
      hr_admins: prev.hr_admins.map((item, i) => i === idx ? { ...item, [field]: val } : item),
    }))
  }

  const addHrAdminRow = () => {
    setData(prev => prev.hr_admins.length >= 10
      ? prev
      : ({ ...prev, hr_admins: [...prev.hr_admins, { nombre: '', apellido: '', email: '' }] }))
  }

  const removeHrAdminRow = (idx) => {
    setData(prev => prev.hr_admins.length <= 1
      ? prev
      : ({ ...prev, hr_admins: prev.hr_admins.filter((_, i) => i !== idx) }))
  }

  const canNext = () => {
    if (step === 1) return data.nombre.trim() && data.slug.trim() && slugStatus !== 'taken' && slugStatus !== 'invalid'
    if (step === 4) return data.hr_admins.length > 0 && data.hr_admins.every(a => a.nombre.trim() && a.email.trim())
    return true
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const { data: { session } } = await db.auth.getSession()
      const cleanAdmins = data.hr_admins.map(a => ({
        nombre: a.nombre.trim(),
        apellido: a.apellido.trim(),
        email: a.email.trim().toLowerCase(),
      }))
      const payload = {
        ...data,
        hr_nombre: cleanAdmins[0]?.nombre || '',
        hr_apellido: cleanAdmins[0]?.apellido || '',
        hr_email: cleanAdmins[0]?.email || '',
        hr_admins: cleanAdmins,
        allowed_email_domain: data.allowed_email_domain.trim() || undefined,
        logo_url: data.logo_url.trim() || undefined,
        hero_title: data.hero_title.trim() || undefined,
        welcome_message: data.welcome_message.trim() || undefined,
      }
      const res = await fetch(`${API_URL}/api/admin/tenants`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (res.ok) {
        setResult(json)
        setStep(5)
        onSuccess()
        toast.success(`Tenant "${data.nombre}" creado correctamente`)
      } else {
        toast.error(json.error || 'Error creando tenant')
      }
    } catch {
      toast.error('Error de conexión con el servidor')
    } finally {
      setSubmitting(false)
    }
  }

  const SlugStatusIcon = () => {
    if (slugStatus === 'checking')  return <CircleNotch size={16} className="animate-spin text-slate-500" />
    if (slugStatus === 'available') return <CheckCircle size={16} className="text-emerald-400" />
    if (slugStatus === 'taken')     return <XCircle size={16} className="text-rose-400" />
    if (slugStatus === 'invalid')   return <Warning size={16} className="text-amber-400" />
    return null
  }

  const renderStep = () => {
    // ── Step 1: Identidad ───────────────────────────────────────────────────
    if (step === 1) return (
      <div className="space-y-5">
        <div>
          <label className={labelCls}>Nombre de la empresa *</label>
          <input type="text" value={data.nombre} onChange={handleNombreChange}
            className={inputCls} placeholder="Ej: Grupo Industrial Norte" />
        </div>

        <div>
          <label className={labelCls}>Slug (URL identificador) *</label>
          <div className="relative">
            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 text-xs font-bold select-none">
              elvia.lat/{data.sector === 'university' ? 'universidades' : 'empresas'}/
            </span>
            <input type="text" value={data.slug} onChange={handleSlugChange} onBlur={checkSlug}
              className={`${inputCls} ${data.sector === 'university' ? 'pl-[182px]' : 'pl-[152px]'}`} placeholder="empresa-latam" />
            <div className="absolute right-4 top-1/2 -translate-y-1/2"><SlugStatusIcon /></div>
          </div>
          {slugStatus === 'taken'   && <p className="text-rose-400 text-[10px] font-bold mt-1 ml-1">Slug en uso — elige otro</p>}
          {slugStatus === 'invalid' && <p className="text-amber-400 text-[10px] font-bold mt-1 ml-1">Solo letras minúsculas, números y guiones (2-60 chars)</p>}
          {slugStatus === 'available' && <p className="text-emerald-400 text-[10px] font-bold mt-1 ml-1">Disponible</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Sector</label>
            <select value={data.sector} onChange={set('sector')}
              className={inputCls}>
              {SECTOR_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Plan</label>
            <select value={data.plan} onChange={set('plan')}
              className={inputCls}>
              {PLAN_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>País</label>
            <select value={data.country} onChange={set('country')} className={inputCls}>
              <option value="MX">México</option>
              <option value="CO">Colombia</option>
              <option value="ES">España</option>
              <option value="AR">Argentina</option>
              <option value="CL">Chile</option>
              <option value="PE">Perú</option>
              <option value="US">Estados Unidos</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Idioma predeterminado</label>
            <select value={data.default_locale} onChange={set('default_locale')} className={inputCls}>
              <option value="es">Español (ES)</option>
              <option value="en">Inglés (EN)</option>
            </select>
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(data.allow_user_locale_override)}
            onChange={set('allow_user_locale_override')}
            className="mt-0.5 h-4 w-4 accent-indigo-500 shrink-0 cursor-pointer"
          />
          <span>
            <span className="block text-xs font-bold text-slate-200">Permitir que cada usuario elija su idioma</span>
            <span className="block text-[10px] text-slate-500 mt-0.5">Si lo desactivas, todo el portal operará en el idioma predeterminado.</span>
          </span>
        </label>
      </div>
    )

    // ── Step 2: Branding ───────────────────────────────────────────────────
    if (step === 2) return (
      <div className="space-y-5">
        <div>
          <label className={labelCls}>URL del logo (HTTPS)</label>
          <input type="url" value={data.logo_url} onChange={set('logo_url')}
            className={inputCls} placeholder="https://cdn.empresa.com/logo.webp" />
          <p className="text-slate-600 text-[10px] mt-1 ml-1">Déjalo vacío para usar el logo por defecto de ELVIA</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {[
            { field: 'primary_color',   label: 'Color Principal' },
            { field: 'secondary_color', label: 'Color Secundario' },
            { field: 'accent_color',    label: 'Color Acento' },
          ].map(({ field, label }) => (
            <div key={field}>
              <label className={labelCls}>{label}</label>
              <div className="relative">
                <input type="color" value={data[field]} onChange={set(field)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0" />
                <input type="text" value={data[field]} onChange={set(field)}
                  className={`${inputCls} pl-12 font-mono text-xs`} />
              </div>
            </div>
          ))}
        </div>

        <div
          className="rounded-2xl p-4 flex items-center gap-4 border"
          style={{ background: data.secondary_color, borderColor: data.primary_color + '40' }}
        >
          {data.logo_url
            ? <img src={data.logo_url} alt="preview" className="h-8 object-contain" onError={e => e.target.style.display='none'} />
            : <div className="text-xs font-bold text-white opacity-60">Sin logo</div>
          }
          <div>
            <p className="text-xs font-black uppercase" style={{ color: data.primary_color }}>
              {data.hero_title || data.nombre || 'ELVIA — Preview'}
            </p>
            <p className="text-[10px] opacity-60 text-white">Preview branding</p>
          </div>
          <div className="ml-auto flex gap-2">
            {[data.primary_color, data.secondary_color, data.accent_color].map((c, i) => (
              <div key={i} className="w-5 h-5 rounded-full border border-white/20" style={{ background: c }} />
            ))}
          </div>
        </div>

        <div>
          <label className={labelCls}>Visibilidad de marca frente al candidato</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { value: 'cobranded',   label: 'Co-brandeado',   desc: 'Logo cliente + ELVIA' },
              { value: 'tenant_only', label: 'Solo cliente',   desc: 'ELVIA discreto en footer' },
              { value: 'elvia_only',  label: 'Solo ELVIA',     desc: 'Cliente confidencial' },
            ].map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setData(prev => ({ ...prev, branding_mode: opt.value }))}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  data.branding_mode === opt.value
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-white">{opt.label}</p>
                <p className="text-[9px] text-slate-500 mt-1 leading-tight">{opt.desc}</p>
              </button>
            ))}
          </div>
          <p className="text-slate-600 text-[10px] mt-1.5 ml-1">
            Outplacement confidencial (M&A, layoffs masivos): elige <strong>"Solo ELVIA"</strong> para que el candidato nunca vea la marca del sponsor.
          </p>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <p className="text-[10px] font-black text-white uppercase tracking-widest">Badge in-app "Programa X"</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Muestra un badge en el dashboard del candidato recordando el programa</p>
            </div>
            <button
              type="button"
              onClick={() => setData(prev => ({ ...prev, show_program_badge: !prev.show_program_badge }))}
              className={`relative w-12 h-6 rounded-full transition-colors ${data.show_program_badge ? 'bg-indigo-500' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform ${data.show_program_badge ? 'translate-x-6' : 'translate-x-0.5'}`} />
            </button>
          </div>

          {data.show_program_badge && (
            <div>
              <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Texto del badge (opcional)</label>
              <input
                type="text" value={data.program_badge_text} onChange={set('program_badge_text')}
                className={`${inputCls} text-xs`}
                placeholder={`Programa ${data.nombre || 'Corporativo'}`}
              />
              <p className="text-[9px] text-slate-600 mt-1 ml-1">
                Déjalo vacío para usar "Programa {data.nombre || '{nombre}'}". Útil si necesitas confidencialidad: "Programa de Transición 2026".
              </p>
            </div>
          )}
        </div>

        <div>
          <label className={labelCls}>Título del hero (landing pública)</label>
          <input type="text" value={data.hero_title} onChange={set('hero_title')}
            className={inputCls} placeholder="Programa de Outplacement 2026" />
        </div>

        <div>
          <label className={labelCls}>Mensaje de bienvenida (dashboard candidato)</label>
          <textarea value={data.welcome_message} onChange={set('welcome_message')}
            rows={3} className={`${inputCls} resize-none`}
            placeholder="Bienvenido/a al programa de transición laboral..." />
        </div>
      </div>
    )

    // ── Step 3: Acceso ──────────────────────────────────────────────────────
    if (step === 3) return (
      <div className="space-y-6">
        <div>
          <label className={labelCls}>Dominio de email permitido (opcional)</label>
          <input type="text" value={data.allowed_email_domain} onChange={set('allowed_email_domain')}
            className={inputCls} placeholder="telefonica.com" />
          <p className="text-slate-600 text-[10px] mt-1 ml-1">
            Si se llena, solo emails de este dominio pueden registrarse. Deja vacío para outplacement (emails personales).
          </p>
        </div>

        <div className="space-y-3">
          {[
            {
              field: 'require_allowlist',
              label: 'Requerir allowlist',
              desc: 'Solo candidatos en la lista cargada por HR pueden registrarse',
              icon: ListChecks,
            },
            {
              field: 'require_invite',
              label: 'Requerir invitación',
              desc: 'Solo candidatos con link de invitación activo pueden acceder',
              icon: EnvelopeSimple,
            },
            {
              field: 'require_mfa',
              label: 'Requerir MFA (2FA) obligatorio para HR Admin',
              desc: 'Opcional: exige código 2FA adicional además de Cloudflare Turnstile al ingresar al portal corporativo',
              icon: ShieldCheck,
            },
          ].map(({ field, label, desc, icon: Icon }) => (
            <label key={field}
              className="flex items-start gap-4 p-4 rounded-2xl border border-slate-800 hover:border-indigo-500/30 cursor-pointer transition-colors">
              <div className="mt-0.5">
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                  data[field] ? 'bg-indigo-600 border-indigo-600' : 'bg-slate-900 border-slate-700'
                }`}>
                  {data[field] && <Check size={12} weight="bold" className="text-white" />}
                </div>
                <input type="checkbox" checked={data[field]} onChange={set(field)} className="sr-only" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <Icon size={14} className="text-indigo-400" />
                  <p className="text-[11px] font-black text-white uppercase tracking-wider">{label}</p>
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">{desc}</p>
              </div>
            </label>
          ))}
        </div>

        <div className="bg-slate-900/50 rounded-2xl p-4 border border-slate-800">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Configuración actual</p>
          <p className="text-xs text-slate-300">
            {!data.allowed_email_domain && !data.require_allowlist && !data.require_invite
              ? '⚡ Acceso abierto — cualquier email puede registrarse'
              : [
                  data.allowed_email_domain && `📧 Solo emails @${data.allowed_email_domain}`,
                  data.require_allowlist    && '📋 Gate allowlist activo',
                  data.require_invite       && '✉️ Se requiere invitación',
                ].filter(Boolean).join(' · ')
            }
          </p>
        </div>
      </div>
    )

    // ── Step 4: HR Admin (1..N responsables) ───────────────────────────────
    if (step === 4) return (
      <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
        <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-2xl p-4">
          <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-1">¿Qué pasa al crear?</p>
          <p className="text-xs text-slate-400">
            Se crearán las cuentas con rol <span className="text-indigo-400 font-bold">company_admin</span> y se enviará un correo con enlace seguro de activación a cada responsable HR (sin contraseñas en texto plano). La URL de acceso será:
          </p>
          <p className="text-xs font-mono text-indigo-300 mt-2">
            www.elvia.lat/{data.sector === 'university' ? 'universidades' : 'empresas'}/<span className="text-white">{data.slug || 'slug'}</span>/hr
          </p>
        </div>

        <div className="space-y-4">
          {data.hr_admins.map((hr, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-indigo-300 uppercase tracking-widest">
                  Responsable HR #{idx + 1}
                </span>
                {data.hr_admins.length > 1 && (
                  <button type="button" onClick={() => removeHrAdminRow(idx)} className="text-xs text-rose-400 hover:underline">
                    Quitar
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Nombre *</label>
                  <input type="text" value={hr.nombre} onChange={e => updateHrAdmin(idx, 'nombre', e.target.value)}
                    className={inputCls} placeholder="Ana" />
                </div>
                <div>
                  <label className={labelCls}>Apellido</label>
                  <input type="text" value={hr.apellido} onChange={e => updateHrAdmin(idx, 'apellido', e.target.value)}
                    className={inputCls} placeholder="García" />
                </div>
              </div>
              <div>
                <label className={labelCls}>Email del gestor HR *</label>
                <input type="email" value={hr.email} onChange={e => updateHrAdmin(idx, 'email', e.target.value)}
                  className={inputCls} placeholder="ana.garcia@empresa.com" />
              </div>
            </div>
          ))}
        </div>

        {data.hr_admins.length < 10 && (
          <button
            type="button"
            onClick={addHrAdminRow}
            className="w-full rounded-2xl border border-dashed border-indigo-500/40 py-2.5 text-xs font-bold text-indigo-300 hover:bg-indigo-500/10 transition-colors"
          >
            + Agregar otro responsable del cliente (HR)
          </button>
        )}

        <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
          <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">Resumen del tenant</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] text-slate-400">
            <span>Empresa:</span>     <span className="text-white font-bold">{data.nombre}</span>
            <span>Slug:</span>        <span className="text-white font-bold">{data.slug}</span>
            <span>Sector:</span>      <span className="text-white">{SECTOR_OPTIONS.find(o => o.value === data.sector)?.label}</span>
            <span>Plan:</span>        <span className="text-white">{data.plan}</span>
            <span>Responsables:</span><span className="text-white">{data.hr_admins.length}</span>
            <span>Acceso:</span>      <span className="text-white">{data.require_allowlist ? 'Allowlist' : data.require_invite ? 'Invitación' : 'Abierto'}</span>
          </div>
        </div>
      </div>
    )

    // ── Step 5: Éxito ───────────────────────────────────────────────────────
    if (step === 5 && result) return (
      <div className="text-center space-y-6 py-4">
        <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto">
          <CheckCircle size={32} className="text-emerald-400" weight="duotone" />
        </div>
        <div>
          <h3 className="text-lg font-black text-white uppercase italic">{result.company?.name || data.nombre}</h3>
          <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mt-1">Tenant creado correctamente</p>
        </div>

        <div className="bg-slate-900 rounded-2xl p-5 text-left space-y-3">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Portal HR</p>
          <div className="flex items-center gap-3">
            <code className="text-xs text-indigo-300 bg-slate-950 px-3 py-2 rounded-xl flex-1 truncate">{result.hr_url}</code>
            <button onClick={() => { navigator.clipboard.writeText(result.hr_url); toast.success('URL copiada') }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors">
              <Copy size={14} />
            </button>
          </div>
          <p className={`text-[10px] ${result.email_sent === false ? 'text-amber-400' : 'text-slate-500'}`}>
            {result.email_sent === false
              ? <>Tenant creado, pero algún correo de activación no pudo enviarse. Verifica Resend o solicita recuperación desde el portal HR.</>
              : <>Se envió enlace seguro de activación a <span className="text-white">{(result.hr_admins || []).map(a => a.email).join(', ') || result.hr_email}</span>.</>
            }
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[70] flex items-center justify-center p-4 animate-fade-in" onClick={step === 5 ? onClose : undefined}>
      <div className="bg-[#111827] border border-slate-800 rounded-[2.5rem] w-full max-w-lg shadow-2xl relative overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-600/5 blur-[100px] rounded-full pointer-events-none" />

        {/* Header */}
        <div className="px-10 pt-10 pb-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Buildings size={20} weight="duotone" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white uppercase italic tracking-tight">
                  {step === 5 ? 'Tenant Creado' : 'Nuevo Tenant B2B'}
                </h2>
                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">
                  {step < 5 ? `Paso ${step} de 4` : 'Completado'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-xl text-slate-600 hover:text-slate-400 hover:bg-slate-800 transition-colors">
              <X size={16} weight="bold" />
            </button>
          </div>

          {/* Step dots */}
          {step < 5 && (
            <div className="flex items-center gap-2">
              {WIZARD_STEPS.map((s, i) => {
                const done = step > s.id
                const active = step === s.id
                return (
                  <React.Fragment key={s.id}>
                    <div className={`flex items-center gap-1.5 transition-all ${active ? 'opacity-100' : done ? 'opacity-70' : 'opacity-30'}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
                        done ? 'bg-emerald-500 text-white' : active ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-500'
                      }`}>
                        {done ? <Check size={10} weight="bold" /> : s.id}
                      </div>
                      {active && <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest hidden sm:block">{s.label}</span>}
                    </div>
                    {i < WIZARD_STEPS.length - 1 && (
                      <div className={`flex-1 h-px transition-all ${done ? 'bg-emerald-500/40' : 'bg-slate-800'}`} />
                    )}
                  </React.Fragment>
                )
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="px-10 pb-6 max-h-[60vh] overflow-y-auto">
          {renderStep()}
        </div>

        {/* Footer */}
        <div className="px-10 pb-10 flex gap-3">
          {step === 5 ? (
            <button onClick={onClose}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase tracking-widest py-4 rounded-2xl transition-all text-[11px] italic">
              Listo
            </button>
          ) : (
            <>
              {step > 1 && (
                <button onClick={() => setStep(s => s - 1)}
                  className="px-6 py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-black text-[10px] uppercase tracking-widest transition-all">
                  ← Atrás
                </button>
              )}
              {step < 4 ? (
                <button
                  onClick={async () => {
                    if (step === 1) {
                      const ok = slugStatus === 'available' ? true : await checkSlug()
                      if (!ok) return
                    }
                    setStep(s => s + 1)
                  }}
                  disabled={!canNext() || slugStatus === 'checking'}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-black uppercase tracking-widest py-4 rounded-2xl transition-all text-[11px] italic">
                  Siguiente →
                </button>
              ) : (
                <button onClick={handleSubmit} disabled={!canNext() || submitting}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black uppercase tracking-widest py-4 rounded-2xl transition-all text-[11px] italic flex items-center justify-center gap-2">
                  {submitting ? <><CircleNotch size={16} className="animate-spin" /> Creando...</> : '✓ Crear Tenant'}
                </button>
              )}
              <button onClick={onClose}
                className="px-6 py-4 rounded-2xl bg-slate-800/50 hover:bg-slate-800 text-slate-500 font-black text-[10px] uppercase tracking-widest transition-all">
                Cancelar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── B2BTab ───────────────────────────────────────────────────────────────────

const metrics = [
  ['activated', 'Activas'], ['pending', 'No activas'], ['available', 'Disponibles'],
  ['expired', 'Vencidas'], ['reassigned', 'Reasignaciones'],
]

const HEALTH_FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'healthy', label: 'Saludable' },
  { id: 'attention', label: 'Atención' },
  { id: 'risk', label: 'Riesgo' },
  { id: 'unconfigured', label: 'Sin contrato' },
]

function HealthBadge({ health }) {
  const status = health?.status || 'unconfigured'
  const score = health?.score ?? 0
  if (status === 'healthy') {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 whitespace-nowrap">
        Score uso {score}/100
      </span>
    )
  }
  if (status === 'attention') {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300 whitespace-nowrap">
        Atención {score}/100
      </span>
    )
  }
  if (status === 'risk') {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-300 whitespace-nowrap">
        Riesgo {score}/100
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300 whitespace-nowrap">
      Sin contrato
    </span>
  )
}

function RenewalBadge({ company }) {
  const status = company.renewalStatus
  if (!company.contract_ends_on && (!status || status === 'no_date')) return null
  if (status === 'expired') {
    return (
      <span className="mt-1 inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300 whitespace-nowrap">
        Contrato vencido
      </span>
    )
  }
  if (status === 'expiring_soon') {
    return (
      <span className="mt-1 inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300 whitespace-nowrap">
        Renueva en {company.daysUntilRenewal ?? 0}d
      </span>
    )
  }
  if (company.contract_ends_on) {
    return (
      <span className="mt-1 inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
        Vence {company.contract_ends_on}
      </span>
    )
  }
  return null
}

const B2BTab = ({ db, API_URL, theme = 'dark', role = 'super_admin', refreshSignal = 0, onRefreshingChange }) => {
  const [viewMode, setViewMode] = useState('portfolio')
  const [selectedId, setSelectedId] = useState(null)
  const [metric, setMetric] = useState(null)
  const [healthFilter, setHealthFilter] = useState('all')
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [showWizard, setShowWizard] = useState(false)
  const prevSignal = useRef(refreshSignal)
  const canViewCohorts = hasStaffPermission(role, 'cohorts:view')
  const canCreateCompany = hasStaffPermission(role, 'companies:manage_all')
  const activeView = canViewCohorts ? viewMode : 'portfolio'

  const fetchCompanies = useCallback(async () => {
    setLoading(true)
    onRefreshingChange?.(true)
    setFetchError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      const items = await contractRequest('admin/cartera', session?.access_token, { base: API_URL })
      setCompanies(items.map(row => ({ ...row, id: row.company_id })))
      return true
    } catch (error) {
      setFetchError(error.message || 'No se pudo cargar la cartera')
      return false
    } finally {
      setLoading(false)
      onRefreshingChange?.(false)
    }
  }, [db, API_URL, onRefreshingChange])
  useEffect(() => { fetchCompanies() }, [fetchCompanies])

  const handleManualRefresh = useCallback(async () => {
    const ok = await fetchCompanies()
    if (ok) toast.success('Cartera actualizada')
  }, [fetchCompanies])

  useEffect(() => {
    if (refreshSignal === prevSignal.current) return
    prevSignal.current = refreshSignal
    handleManualRefresh()
  }, [refreshSignal, handleManualRefresh])

  const handleToggleActive = async company => {
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/admin/companies/${company.id}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !company.is_active }),
      })
      if (!res.ok) throw new Error()
      toast.success(company.is_active ? 'Cuenta suspendida' : 'Cuenta reactivada')
      await fetchCompanies()
    } catch { toast.error('No se pudo cambiar el estado de la cuenta') }
  }
  const activeAccounts = companies.filter(company => company.is_active && (company.has_contract || SECTOR_OPTIONS.some(option => option.value === company.sector)))
  const selected = companies.find(company => company.id === selectedId)
  const metricFiltered = metric ? activeAccounts.filter(company => metric === 'accounts' || company[metric] > 0) : companies
  const visible = healthFilter === 'all'
    ? metricFiltered
    : metricFiltered.filter(company => (company.health?.status || 'unconfigured') === healthFilter)
  const toggleMetric = id => setMetric(current => current === id ? null : id)
  const cards = [['accounts', 'Cuentas activas'], ...metrics]
  if (activeView === 'portfolio' && loading && !companies.length) return <AdminSkeleton type="table" />
  return (
    <div className="max-w-7xl space-y-6">
      {canViewCohorts && (
        <div className="inline-flex flex-wrap gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-1.5">
          <button
            type="button"
            onClick={() => setViewMode('portfolio')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              activeView === 'portfolio'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Buildings size={15} weight={activeView === 'portfolio' ? 'duotone' : 'bold'} />
            Cartera de Empresas
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cohorts')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              activeView === 'cohorts'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <UsersThree size={15} weight={activeView === 'cohorts' ? 'duotone' : 'bold'} />
            Seguimiento de Cohortes
          </button>
        </div>
      )}

      {activeView === 'cohorts' ? (
        <CohortTab db={db} API_URL={API_URL} theme={theme} role={role} />
      ) : (
        <>
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-6 py-5 text-white">
        <h1 className="text-2xl font-semibold text-white">Empresas y licencias</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <ArrowClockwise size={16} className={loading ? 'animate-spin' : ''} />
            Actualizar
          </button>
          {canCreateCompany && (
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white cursor-pointer transition-colors"
            >
              <Plus size={16} weight="bold" /> Nueva Empresa
            </button>
          )}
        </div>
      </header>
      {fetchError && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-900">{fetchError}
        <button className="ml-3 underline cursor-pointer" onClick={fetchCompanies}>Reintentar</button></div>}
      {(!fetchError || companies.length > 0) && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Indicadores de cuentas activas">
          {cards.map(([id, label]) => <button key={id} onClick={() => toggleMetric(id)} aria-pressed={metric === id}
            className={`rounded-xl border p-4 text-left text-white cursor-pointer ${metric === id ? 'border-indigo-300 bg-indigo-800' : 'border-slate-700 bg-slate-900 hover:bg-slate-800'}`}>
            <span className="block text-sm text-slate-200">{label}</span>
            <strong className="mt-2 block text-3xl">{id === 'accounts' ? activeAccounts.length : activeAccounts.reduce((sum,c) => sum + Number(c[id] || 0), 0)}</strong>
          </button>)}
        </div>
        {metric && <button className="rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 cursor-pointer" onClick={() => setMetric(null)}>Ver todas las empresas</button>}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por score de uso del cliente">
          {HEALTH_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setHealthFilter(f.id)}
              aria-pressed={healthFilter === f.id}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                healthFilter === f.id
                  ? 'border-indigo-400 bg-indigo-600 text-white'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900 p-2 text-slate-100" aria-busy={loading}>
          <table className="w-full text-left text-sm">
            <thead><tr>{['Empresa', 'Score uso', 'Estado', 'Plan y vigencia', ...metrics.map(([, label]) => label), 'Alta', 'Gestión'].map(label =>
              <th key={label} className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-300">{label}</th>)}</tr></thead>
            <tbody>{visible.map(c => <tr key={c.id} className="border-t border-slate-700">
              <td className="px-3 py-4">
                <button className="flex items-center gap-2 text-left font-semibold text-indigo-200 hover:underline cursor-pointer" onClick={() => setSelectedId(c.id)}>
                  {c.logo_url && <img alt="" src={c.logo_url} className="h-8 w-8 rounded bg-white object-contain" />}{c.name}
                </button>
                <span className="text-xs text-slate-400">{c.slug} · {SECTOR_OPTIONS.find(s => s.value === c.sector)?.label || c.sector}</span>
              </td>
              <td className="px-3 py-4">
                <HealthBadge health={c.health} />
              </td>
              <td className="px-3">{c.is_active ? 'Operativa' : 'Suspendida'}</td>
              <td className="px-3 py-3">
                <div className="flex flex-col items-start">
                  <span>{c.has_contract ? `${c.plan || 'Programa'} · ${c.license_days} días` : 'Sin contrato'}</span>
                  <RenewalBadge company={c} />
                  {Number(c.bonus_seats || 0) > 0 && (
                    <span className="mt-1 inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      +{c.bonus_seats} cortesía
                    </span>
                  )}
                </div>
              </td>
              {metrics.map(([id]) => <td key={id} className="px-3 tabular-nums">{c[id] ?? '—'}</td>)}
              <td className="px-3 whitespace-nowrap">{c.created_at && new Date(c.created_at).toLocaleDateString('es-MX')}</td>
              <td className="px-3 py-2">
                <button onClick={() => setSelectedId(c.id)} className="block whitespace-nowrap text-indigo-200 underline cursor-pointer">Abrir cuenta</button>
                {canCreateCompany && (
                  <button onClick={() => handleToggleActive(c)} className="mt-1 text-xs text-slate-300 underline cursor-pointer">{c.is_active ? 'Suspender' : 'Reactivar'}</button>
                )}
              </td>
            </tr>)}</tbody>
          </table>
          {!visible.length && <p className="p-4">No hay empresas para esta selección.</p>}
        </div>
      </>}
      {selected && <CompanyPanel key={selected.id} company={selected} db={db} base={API_URL}
        externalRefreshSignal={refreshSignal} onChange={fetchCompanies} onClose={() => setSelectedId(null)} />}
      {showWizard && canCreateCompany && <TenantWizard db={db} API_URL={API_URL} onClose={() => setShowWizard(false)} onSuccess={fetchCompanies} />}
        </>
      )}
    </div>
  )
}

export default B2BTab
