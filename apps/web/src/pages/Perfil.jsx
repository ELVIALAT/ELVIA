import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import '../i18n'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { usePlan } from '../context/usePlan'
import { useTenant } from '../context/TenantContext'
import { Crown } from '@phosphor-icons/react'
import { profileApi } from '../features/profile/api'
import { competenciesApi } from '../features/competencies/api'
import HelpBadge from '../components/common/HelpBadge'
import { indicativoPorPais, MEXICO_DETALLE, detectarMoneda } from '../features/profile/constants'
import TabDatosPersonales from '../features/profile/components/TabDatosPersonales'
import TabCompensacion from '../features/profile/components/TabCompensacion'
import TabAspiraciones from '../features/profile/components/TabAspiraciones'

// ─── Componente ───────────────────────────────────────────────────────────────

export default function Perfil() {
  const { t, i18n } = useTranslation('profile')
  const { user, loading: authLoading } = useAuth()
  const { perfil, refreshPerfil } = useProfile()
  const { isPaidPlan } = usePlan()
  const { tenant, isB2B, programBadgeText } = useTenant()
  const navigate = useNavigate()

  const bloqueado = !!(perfil?.nombre1 && perfil?.apellido1)

  const [saving, setSaving]     = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [ciudadInput, setCiudadInput] = useState('')
  const [tab, setTab]           = useState('personal')
  const [digestOptOut, setDigestOptOut] = useState(Boolean(perfil?.weekly_digest_opt_out))
  const [savingDigest, setSavingDigest] = useState(false)

  const [form, setForm] = useState({
    // Sección 1
    nombre1: '', nombre2: '', apellido1: '', apellido2: '',
    indicativo1: '+52', telefono1: '', indicativo2: '+52', telefono2: '', email_secundario: '',
    pais: '', ciudad: '', ciudades_busqueda: [], edad: '',
    // Sección 2
    salario_monto: '', moneda: 'MXN', prestaciones: [],
    prestaciones_detalle: {},
    bono_activo: false, bono_tipo: '', bono_frecuencia: '',
    bono_monto: '', bono_pct: '', variable_monto: '',
    prestaciones_otros: '',
    // Sección 3
    nivel_cargo: '', industrias_deseadas: [], tipo_trabajo: '', area: '',
    areas: [],
    idiomas: [], educacion: [],
    // Campos legacy
    cargo_actual: '', cargo_objetivo: '', experiencia_anos: '',
    industria_actual: '',
  })

  useEffect(() => {
    if (authLoading) return
    if (!user) { navigate('/auth'); return }
  }, [user, authLoading])

  useEffect(() => {
    if (!perfil) return
    setDigestOptOut(Boolean(perfil.weekly_digest_opt_out))
    const [monto, monedaSaved] = String(perfil.salario_esperado ?? '').trim().split(/\s+/)
    setForm({
      nombre1:            perfil.nombre1 || '',
      nombre2:            perfil.nombre2 || '',
      apellido1:          perfil.apellido1 || '',
      apellido2:          perfil.apellido2 || '',
      indicativo1:        perfil.indicativo1 || '+52',
      telefono1:          perfil.telefono1 || '',
      indicativo2:        perfil.indicativo2 || '+52',
      telefono2:          perfil.telefono2 || '',
      email_secundario:   perfil.email_secundario || '',
      pais:               perfil.pais || '',
      ciudad:             perfil.ciudad || '',
      ciudades_busqueda:  perfil.ciudades_busqueda || [],
      edad:               perfil.edad || '',
      salario_monto:      monto || '',
      moneda:             monedaSaved || detectarMoneda(perfil.pais),
      prestaciones:       perfil.prestaciones || [],
      prestaciones_detalle: perfil.prestaciones_detalle
        ? { ...perfil.prestaciones_detalle, __bono: undefined, __otros: undefined }
        : {},
      prestaciones_otros:  perfil.prestaciones_detalle?.__otros || '',
      bono_activo:     !!(perfil.prestaciones_detalle?.__bono),
      bono_tipo:       perfil.prestaciones_detalle?.__bono?.tipo || '',
      bono_frecuencia: perfil.prestaciones_detalle?.__bono?.frecuencia || '',
      bono_monto:      perfil.prestaciones_detalle?.__bono?.tipo === 'Bono' ? (perfil.prestaciones_detalle?.__bono?.monto || '') : '',
      bono_pct:        perfil.prestaciones_detalle?.__bono?.pct || '',
      variable_monto:  perfil.prestaciones_detalle?.__bono?.tipo === 'Variable mensual' ? (perfil.prestaciones_detalle?.__bono?.monto || '') : '',
      nivel_cargo:        perfil.nivel_cargo || '',
      industrias_deseadas: perfil.industrias_deseadas || [],
      tipo_trabajo:       perfil.tipo_trabajo || '',
      area:               perfil.area || '',
      areas:              String(perfil.area || '').split(', ').filter(Boolean),
      idiomas:            Array.isArray(perfil.idiomas)   ? perfil.idiomas   : [],
      educacion:          Array.isArray(perfil.educacion) ? perfil.educacion : [],
      cargo_actual:       perfil.cargo_actual || '',
      cargo_objetivo:     perfil.cargo_objetivo || '',
      experiencia_anos:   perfil.experiencia_anos ?? '',
      industria_actual:   perfil.industria_actual || '',
    })
  }, [perfil])

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const handlePaisChange = (e) => {
    const pais = e.target.value
    const ind  = indicativoPorPais(pais)
    setForm(f => ({ ...f, pais, moneda: detectarMoneda(pais), indicativo1: ind, indicativo2: ind }))
  }

  const agregarCiudad = () => {
    const val = ciudadInput.trim()
    if (!val || form.ciudades_busqueda.length >= 5 || form.ciudades_busqueda.includes(val)) { setCiudadInput(''); return }
    setForm(f => ({ ...f, ciudades_busqueda: [...f.ciudades_busqueda, val] }))
    setCiudadInput('')
  }
  const quitarCiudad = (c) => setForm(f => ({ ...f, ciudades_busqueda: f.ciudades_busqueda.filter(x => x !== c) }))

  const toggleIndustria = (ind) => setForm(f => ({
    ...f,
    industrias_deseadas: f.industrias_deseadas.includes(ind)
      ? f.industrias_deseadas.filter(x => x !== ind)
      : [...f.industrias_deseadas, ind],
  }))

  const toggleArea = (a) => setForm(f => ({
    ...f,
    areas: f.areas.includes(a) ? f.areas.filter(x => x !== a) : [...f.areas, a],
  }))

  const toggleIdioma = (idioma) => setForm(f => {
    const existe = f.idiomas.find(i => i.idioma === idioma)
    if (existe) return { ...f, idiomas: f.idiomas.filter(i => i.idioma !== idioma) }
    return { ...f, idiomas: [...f.idiomas, { idioma, nivel: 'B2' }] }
  })

  const updateNivelIdioma = (idioma, nivel) => setForm(f => ({
    ...f,
    idiomas: f.idiomas.map(i => i.idioma === idioma ? { ...i, nivel } : i),
  }))

  const agregarEducacion = () => setForm(f => ({
    ...f,
    educacion: [...f.educacion, { nivel: '', titulo: '', institucion: '', anio: '' }],
  }))

  const quitarEducacion = (idx) => setForm(f => ({
    ...f,
    educacion: f.educacion.filter((_, i) => i !== idx),
  }))

  const updateEducacion = (idx, field, value) => setForm(f => ({
    ...f,
    educacion: f.educacion.map((e, i) => i === idx ? { ...e, [field]: value } : e),
  }))

  const togglePrestacion = (p) => setForm(f => {
    const isChecked = f.prestaciones.includes(p)
    const nuevas = isChecked ? f.prestaciones.filter(x => x !== p) : [...f.prestaciones, p]
    const detalle = { ...f.prestaciones_detalle }
    if (isChecked) delete detalle[p]
    else if (MEXICO_DETALLE[p]) detalle[p] = MEXICO_DETALLE[p].default
    return { ...f, prestaciones: nuevas, prestaciones_detalle: detalle }
  })

  const updateDetalle = (prestacion, valor) => setForm(f => ({
    ...f,
    prestaciones_detalle: { ...f.prestaciones_detalle, [prestacion]: valor },
  }))

  const guardar = async () => {
    setSaving(true)
    setGuardado(false)
    const nombreCompleto = [form.nombre1, form.nombre2, form.apellido1, form.apellido2]
      .map(s => s?.trim()).filter(Boolean).join(' ')
    const salario_esperado = form.salario_monto ? `${form.salario_monto} ${form.moneda}` : ''
    const prestaciones_detalle = {
      ...form.prestaciones_detalle,
      ...(form.bono_activo && form.bono_tipo ? {
        __bono: {
          tipo: form.bono_tipo,
          frecuencia: form.bono_tipo === 'Bono' ? form.bono_frecuencia : null,
          monto: form.bono_tipo === 'Bono' ? form.bono_monto : form.variable_monto,
          pct: form.bono_tipo === 'Bono' ? form.bono_pct : null,
        },
      } : {}),
      ...(form.prestaciones_otros?.trim() ? { __otros: form.prestaciones_otros.trim() } : {}),
    }
    const { salario_monto, moneda, bono_activo, bono_tipo, bono_frecuencia, bono_monto, bono_pct, variable_monto, areas, prestaciones_otros, ...rest } = form
    const { error } = await profileApi.updateProfile(user.id, {
      ...rest,
      area: form.areas.join(', '),
      idiomas: form.idiomas,
      educacion: form.educacion,
      salario_esperado, prestaciones_detalle, nombre: nombreCompleto,
      indicativo1: form.indicativo1, indicativo2: form.indicativo2,
    })
    setSaving(false)
    if (error) {
      toast.error(error.message || t('saveError', 'No pudimos guardar los cambios.'))
      return
    }
    setGuardado(true)
    refreshPerfil()
    setTimeout(() => setGuardado(false), 3000)
  }

  if (authLoading) return null

  const TABS = [
    { id: 'personal',      label: t('tabs.personal') },
    { id: 'compensacion',  label: t('tabs.compensacion') },
    { id: 'aspiraciones',  label: t('tabs.aspiraciones') },
    { id: 'plan',          label: t('tabs.plan') },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('title')}</h1>
        <p className="mt-0.5 text-gray-500 text-sm">{user?.email}</p>
      </div>

      {/* Tarjeta resumen destacada de Mi Programa */}
      {(() => {
        const expiresAt = perfil?.plan_expires_at ? new Date(perfil.plan_expires_at) : null
        const validExpiry = expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null
        const diasRest = validExpiry ? Math.max(0, Math.ceil((validExpiry - new Date()) / (1000 * 60 * 60 * 24))) : null
        const dateLocale = i18n.language === 'en' ? 'en-US' : 'es-MX'
        const orgLabel = (isB2B && tenant?.name) ? tenant.name : (programBadgeText || (perfil?.company_id ? t('plan.corporateLabel') : t('plan.programLabel')))
        return (
          <section
            data-testid="perfil-program-summary"
            className="mb-6 bg-[#FFFFFF] rounded-2xl border border-[#0B1F36]/10 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#EBF8F8] border border-[#00B4B8]/30 text-[#007A7D] flex items-center justify-center shrink-0">
                <Crown size={20} weight="duotone" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#007A7D]">
                    {t('plan.summaryTitle', 'Mi Programa')}
                  </span>
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold px-2 py-0.5 rounded-full">
                    {isPaidPlan || perfil?.company_id ? t('plan.statusActive') : t('plan.statusEnabled')}
                  </span>
                </div>
                <p className="text-base font-bold text-[#0B1F36] truncate">{orgLabel}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  {perfil?.cohort && (
                    <span>
                      <strong className="font-semibold text-[#0B1F36]">{t('plan.cohortLabel', 'Cohorte:')}</strong> {perfil.cohort}
                    </span>
                  )}
                  {perfil?.area && (
                    <span>
                      <strong className="font-semibold text-[#0B1F36]">{t('plan.areaLabel', 'Área:')}</strong> {perfil.area}
                    </span>
                  )}
                  {validExpiry && (
                    <span className={diasRest <= 7 ? 'text-amber-700 font-medium' : ''}>
                      {t('plan.validUntil')}{' '}
                      <strong className="font-semibold text-[#0B1F36]">
                        {validExpiry.toLocaleDateString(dateLocale, { day: '2-digit', month: 'long', year: 'numeric' })}
                      </strong>
                      {diasRest !== null && <span className="ml-1 text-slate-400">{t('plan.daysRemaining', { count: diasRest })}</span>}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {tab !== 'plan' && (
              <button
                type="button"
                onClick={() => setTab('plan')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F6] hover:bg-[#EBF8F8] text-[#0B1F36] hover:text-[#007A7D] border border-[#0B1F36]/12 hover:border-[#00B4B8]/40 text-xs font-bold transition-colors shrink-0 cursor-pointer"
              >
                {t('plan.viewDetails', 'Ver detalle →')}
              </button>
            )}
          </section>
        )
      })()}

      {/* Alerta onboarding */}
      {!perfil?.nombre1 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 mb-6">
          <span className="text-amber-500 text-xl shrink-0 mt-0.5">⚠</span>
          <div>
            <p className="text-sm font-semibold text-amber-800">{t('onboardingAlert.title')}</p>
            <p className="text-xs text-amber-700 mt-0.5">{t('onboardingAlert.description')}</p>
            <Link to="/onboarding" className="text-xs font-semibold text-primary underline mt-2 inline-block">{t('onboardingAlert.cta')}</Link>
          </div>
        </div>
      )}

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 overflow-x-auto">
        {TABS.map(item => (
          <button key={item.id} onClick={() => setTab(item.id)}
            className={`flex-1 text-xs sm:text-sm font-semibold py-2 px-3 rounded-lg whitespace-nowrap transition-colors
              ${tab === item.id ? 'bg-white text-primary shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'personal' && (
        <>
          <TabDatosPersonales
            form={form} set={set} setForm={setForm} user={user} bloqueado={bloqueado}
            handlePaisChange={handlePaisChange}
            ciudadInput={ciudadInput} setCiudadInput={setCiudadInput}
            agregarCiudad={agregarCiudad} quitarCiudad={quitarCiudad}
          />
          <div className="mt-5 bg-[#FFFFFF] rounded-2xl border border-[#0B1F36]/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0B1F36]">
                {t('weeklyDigest.title', 'Resumen semanal por correo')}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                {t('weeklyDigest.subtitle', 'Recibe cada lunes tu plan semanal con tus bloques de horario y foco en brechas de Competencias 2.0.')}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!digestOptOut}
              disabled={savingDigest}
              onClick={async () => {
                const nextOptOut = !digestOptOut
                setSavingDigest(true)
                try {
                  await competenciesApi.updateDigestPreference(nextOptOut)
                  setDigestOptOut(nextOptOut)
                  await refreshPerfil()
                  toast.success(
                    nextOptOut
                      ? t('weeklyDigest.disabledToast', 'Resumen semanal desactivado')
                      : t('weeklyDigest.enabledToast', 'Resumen semanal activado')
                  )
                } catch (err) {
                  toast.error(err.message || t('weeklyDigest.errorToast', 'No pudimos actualizar tu preferencia'))
                } finally {
                  setSavingDigest(false)
                }
              }}
              className={`min-h-[48px] px-4 py-2 rounded-xl text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                !digestOptOut
                  ? 'bg-[#EBF8F8] text-[#007A7D] border-[#00B4B8]/40'
                  : 'bg-[#FAF9F6] text-[#4A5B6D] border-[#0B1F36]/15'
              }`}
            >
              {!digestOptOut
                ? t('weeklyDigest.activeLabel', 'Activado (Lunes)')
                : t('weeklyDigest.pausedLabel', 'Pausado')}
            </button>
          </div>
        </>
      )}

      {tab === 'compensacion' && (
        <TabCompensacion
          form={form} set={set} setForm={setForm}
          togglePrestacion={togglePrestacion} updateDetalle={updateDetalle}
        />
      )}

      {tab === 'aspiraciones' && (
        <TabAspiraciones
          form={form} set={set} setForm={setForm}
          toggleArea={toggleArea} toggleIndustria={toggleIndustria} toggleIdioma={toggleIdioma}
          updateNivelIdioma={updateNivelIdioma}
          agregarEducacion={agregarEducacion} quitarEducacion={quitarEducacion} updateEducacion={updateEducacion}
        />
      )}

      {/* ── TAB: Mi Programa (100% B2B) ── */}
      {tab === 'plan' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
              <h2 className="text-base font-bold text-gray-800 flex items-center gap-2">
                {t('plan.title')}
                <HelpBadge id="perfil.plan" />
              </h2>
            </div>
            {(() => {
              const expiresAt = perfil?.plan_expires_at ? new Date(perfil.plan_expires_at) : null
              const diasRest  = expiresAt ? Math.max(0, Math.ceil((expiresAt - new Date()) / (1000 * 60 * 60 * 24))) : null
              const programaLabel = perfil?.company_id ? t('plan.corporateLabel') : t('plan.programLabel')
              const dateLocale = i18n.language === 'en' ? 'en-US' : 'es-MX'
              return (
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-2xl font-black text-primary">{programaLabel}</span>
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold px-2.5 py-0.5 rounded-full">
                      {isPaidPlan || perfil?.company_id ? t('plan.statusActive') : t('plan.statusEnabled')}
                    </span>
                  </div>
                  {expiresAt && (
                    <p className={`text-sm font-medium ${diasRest <= 7 ? 'text-amber-600' : 'text-gray-600'}`}>
                      {t('plan.validUntil')} <strong>{expiresAt.toLocaleDateString(dateLocale, { day: '2-digit', month: 'long', year: 'numeric' })}</strong>
                      {diasRest !== null && <span className="ml-2 text-xs text-gray-400">{t('plan.daysRemaining', { count: diasRest })}</span>}
                    </p>
                  )}
                  <p className="text-sm text-gray-600 leading-relaxed">
                    <Trans i18nKey="profile:plan.description" components={{ b: <strong /> }} />
                  </p>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 leading-relaxed">
                    {t('plan.supportNotice')}
                  </div>
                </div>
              )
            })()}
          </div>
        </div>
      )}

      {/* Botón guardar (no en tab Plan) */}
      {tab !== 'plan' && (
        <div className="flex items-center gap-3 mt-5 pb-8">
          <button onClick={guardar} disabled={saving}
            className="bg-primary text-white text-sm font-medium px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50">
            {saving ? t('saving') : t('save')}
          </button>
          {guardado && <span className="text-sm text-green-600">{t('saved')}</span>}
        </div>
      )}
    </div>
  )
}
