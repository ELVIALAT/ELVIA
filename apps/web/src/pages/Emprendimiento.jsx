// Emprendimiento.jsx — módulo integral de Emprendimiento para todos los candidatos ELVIA.
// Regla arquitectónica: 0 llamadas supabase.from(...) directas; toda red pasa por entrepreneurshipApi.
import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { RocketLaunch, Compass, Briefcase, GlobeHemisphereWest, Storefront, Wallet, ArrowRight } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { calcularResumenFinanciero, formatMoney } from '../features/finance/calculos'
import { entrepreneurshipApi } from '../features/entrepreneurship/api'
import { buildSuggestedRoles } from '../features/jobs/searchSuggestions'
import ConsultingTab from '../features/entrepreneurship/components/ConsultingTab'
import FractionalTab from '../features/entrepreneurship/components/FractionalTab'
import RemoteJobsTab from '../features/entrepreneurship/components/RemoteJobsTab'
import FranchisesTabCandidate from '../features/entrepreneurship/components/FranchisesTabCandidate'
import FeatureLocked from '../components/common/FeatureLocked'

const BASE_TABS = [
  { id: 'consultoria', Icon: Compass },
  { id: 'fractional', Icon: Briefcase },
  { id: 'remoto', Icon: GlobeHemisphereWest },
  { id: 'franquicias', Icon: Storefront },
]

export default function Emprendimiento() {
  const { t } = useTranslation('modules')
  const { user, loading: authLoading } = useAuth()
  const { jpData, perfil, featuresDesbloqueadas } = useProfile()
  const [activeTab, setActiveTab] = useState('consultoria')

  const resumenFinanciero = useMemo(() => {
    const f = jpData?.finanzas
    if (!f || f.optOut || !f.completado) return null
    return calcularResumenFinanciero(f)
  }, [jpData])

  const suggestedRoles = useMemo(
    () => buildSuggestedRoles({ jobSearchProfile: jpData, max: 5 }),
    [jpData]
  )

  // Overview / Planes IA
  const [overview, setOverview] = useState(null)
  const [loadingOverview, setLoadingOverview] = useState(true)
  const [consultingPlan, setConsultingPlan] = useState(null)
  const [fractionalOffer, setFractionalOffer] = useState(null)
  const [genConsulting, setGenConsulting] = useState(false)
  const [genFractional, setGenFractional] = useState(false)
  const [errConsulting, setErrConsulting] = useState('')
  const [errFractional, setErrFractional] = useState('')

  // Directorio Fractional
  const [platforms, setPlatforms] = useState([])
  const [platformsLoaded, setPlatformsLoaded] = useState(false)

  // Vacantes Remotas
  const [remoteData, setRemoteData] = useState(null)
  const [loadingRemote, setLoadingRemote] = useState(false)
  const [errRemote, setErrRemote] = useState('')
  const [remoteQuery, setRemoteQuery] = useState('')
  const [includeB2, setIncludeB2] = useState(false)
  const [langFilter, setLangFilter] = useState('all')
  const [latamOnly, setLatamOnly] = useState(false)

  // Franquicias MVP
  const [franchisesEnabled, setFranchisesEnabled] = useState(true)
  const [franchises, setFranchises] = useState([])
  const [franchisesFx, setFranchisesFx] = useState(null)
  const [franchiseUserCountry, setFranchiseUserCountry] = useState('')
  const [loadingFranchises, setLoadingFranchises] = useState(false)
  const [franchisesLoaded, setFranchisesLoaded] = useState(false)

  // Carga inicial de planes y visibilidad
  useEffect(() => {
    if (!featuresDesbloqueadas) return
    let active = true
    ;(async () => {
      setLoadingOverview(true)
      const res = await entrepreneurshipApi.getOverview()
      if (!active) return
      if (res.ok && res.data) {
        setOverview(res.data)
        setConsultingPlan(res.data.plans?.consulting || null)
        setFractionalOffer(res.data.plans?.fractional || null)
        setFranchisesEnabled(res.data.franchisesEnabled !== false)
      }
      setLoadingOverview(false)
    })()
    return () => { active = false }
  }, [featuresDesbloqueadas])

  // Cargar directorio Fractional al entrar al tab
  useEffect(() => {
    if (!featuresDesbloqueadas || activeTab !== 'fractional' || platformsLoaded) return
    let active = true
    ;(async () => {
      const res = await entrepreneurshipApi.getFractionalPlatforms()
      if (!active) return
      if (res.ok && res.data?.platforms) setPlatforms(res.data.platforms)
      setPlatformsLoaded(true)
    })()
    return () => { active = false }
  }, [activeTab, platformsLoaded])

  const loadRemoteJobs = useCallback(async (overrides = {}) => {
    setLoadingRemote(true)
    setErrRemote('')
    const res = await entrepreneurshipApi.getRemoteJobs({
      q: overrides.q !== undefined ? overrides.q : remoteQuery,
      includeB2: overrides.includeB2 !== undefined ? overrides.includeB2 : includeB2,
      lang: overrides.lang !== undefined ? overrides.lang : langFilter,
      latamOnly: overrides.latamOnly !== undefined ? overrides.latamOnly : latamOnly,
    })
    setLoadingRemote(false)
    if (res.ok && res.data) {
      setRemoteData(res.data)
    } else {
      setErrRemote(res.error || t('entrepreneurship.errors.remoteJobs'))
    }
  }, [remoteQuery, includeB2, langFilter, latamOnly, t])

  // Cargar Vacantes Remotas al entrar al tab por primera vez
  useEffect(() => {
    if (!featuresDesbloqueadas) return
    if (activeTab === 'remoto' && !remoteData && !loadingRemote) {
      loadRemoteJobs()
    }
  }, [featuresDesbloqueadas, activeTab, remoteData, loadingRemote, loadRemoteJobs])

  const loadFranchises = useCallback(async (filters = {}) => {
    setLoadingFranchises(true)
    const res = await entrepreneurshipApi.getFranchises(filters)
    setLoadingFranchises(false)
    setFranchisesLoaded(true)
    if (res.ok && res.data) {
      setFranchisesEnabled(res.data.enabled !== false)
      setFranchises(res.data.franchises || [])
      if (res.data.fx) setFranchisesFx(res.data.fx)
      if (res.data.userCountry) setFranchiseUserCountry(res.data.userCountry)
    }
  }, [])

  useEffect(() => {
    if (!featuresDesbloqueadas) return
    if (activeTab === 'franquicias' && franchisesEnabled && !franchisesLoaded && !loadingFranchises) {
      loadFranchises()
    }
  }, [featuresDesbloqueadas, activeTab, franchisesEnabled, franchisesLoaded, loadingFranchises, loadFranchises])

  // Si SuperAdmin apagó Franquicias mientras estaba en ese tab, regresar al primero
  useEffect(() => {
    if (!franchisesEnabled && activeTab === 'franquicias') {
      setActiveTab('consultoria')
    }
  }, [franchisesEnabled, activeTab])

  const handleGenerateConsulting = async (enfoque) => {
    setGenConsulting(true)
    setErrConsulting('')
    const res = await entrepreneurshipApi.generateConsultingPlan(enfoque)
    setGenConsulting(false)
    if (res.ok && res.data?.plan) {
      setConsultingPlan(res.data.plan)
    } else {
      setErrConsulting(res.error || t('entrepreneurship.errors.consultingPlan'))
    }
  }

  const handleGenerateFractional = async (rolObjetivo) => {
    setGenFractional(true)
    setErrFractional('')
    const res = await entrepreneurshipApi.generateFractionalOffer(rolObjetivo)
    setGenFractional(false)
    if (res.ok && res.data?.offer) {
      setFractionalOffer(res.data.offer)
    } else {
      setErrFractional(res.error || t('entrepreneurship.errors.fractionalOffer'))
    }
  }

  const handleSaveRemoteJob = (job) => entrepreneurshipApi.saveRemoteJobToPipeline(user?.id, job)

  const visibleTabs = BASE_TABS.filter((t) => t.id !== 'franquicias' || franchisesEnabled)

  if (authLoading) return null

  if (!featuresDesbloqueadas) {
    return (
      <FeatureLocked
        titulo={t('entrepreneurship.locked.title', 'Desbloquea Emprendimiento')}
        descripcion={t('entrepreneurship.locked.description', 'Completa tu Gerente de Búsqueda al 100% para acceder a consultoría independiente, roles fraccionales, trabajo remoto internacional y franquicias.')}
        icono={<RocketLaunch size={40} className="text-on-surface-variant/60" />}
      />
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-900 rounded-2xl p-6 text-white shadow-md">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-white/10 shrink-0">
            <RocketLaunch size={24} weight="duotone" className="text-teal-300" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-teal-300">
              {t('entrepreneurship.header.eyebrow')}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight mt-0.5 text-white" style={{ color: '#ffffff' }}>{t('entrepreneurship.header.title')}</h1>
            <p className="text-sm text-slate-200/90 mt-1 max-w-2xl">
              {t('entrepreneurship.header.subtitle')}
            </p>
          </div>
        </div>
      </div>

      {/* Puente financiero: Capital Invertible Seguro (solo si el usuario completó Finanzas Personales) */}
      {resumenFinanciero && (
        <div className="bg-gradient-to-r from-teal-50/90 to-emerald-50/70 border border-teal-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-white border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <Wallet size={20} weight="duotone" />
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-teal-700">
                {t('entrepreneurship.financialBridge.eyebrow')}
              </p>
              <p className="text-sm font-bold text-[#0B1F36] mt-0.5">
                {t('entrepreneurship.financialBridge.label')}{' '}
                <span className="text-teal-700">{formatMoney(resumenFinanciero.capitalInvertibleSeguro, resumenFinanciero.moneda)}</span>{' '}
                <span className="text-xs font-semibold text-slate-500">({resumenFinanciero.moneda})</span>
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {t('entrepreneurship.financialBridge.description', {
                  months: resumenFinanciero.mesesReservaEmprendimiento,
                  amount: formatMoney(resumenFinanciero.reservaSeguridad, resumenFinanciero.moneda),
                })}
              </p>
            </div>
          </div>
          <Link
            to="/finanzas"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-teal-200 text-xs font-bold text-[#0B1F36] hover:border-teal-400 transition shrink-0 self-start sm:self-auto"
          >
            {t('entrepreneurship.financialBridge.cta')} <ArrowRight size={13} weight="bold" />
          </Link>
        </div>
      )}

      {/* Tabs horizontales */}
      <div
        role="tablist"
        aria-label={t('entrepreneurship.tabsAria')}
        className="flex gap-1.5 bg-slate-100 rounded-2xl p-1.5 overflow-x-auto"
      >
        {visibleTabs.map(({ id, Icon }) => {
          const active = activeTab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon size={17} weight={active ? 'duotone' : 'regular'} className={active ? 'text-teal-600' : ''} />
              <span>{t(`entrepreneurship.tabs.${id}`)}</span>
            </button>
          )
        })}
      </div>

      {/* Contenido activo */}
      {loadingOverview ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {t('entrepreneurship.loading')}
        </div>
      ) : (
        <>
          {activeTab === 'consultoria' && (
            <ConsultingTab
              plan={consultingPlan}
              readiness={overview?.readiness}
              onGenerate={handleGenerateConsulting}
              generating={genConsulting}
              error={errConsulting}
            />
          )}

          {activeTab === 'fractional' && (
            <FractionalTab
              offer={fractionalOffer}
              platforms={platforms}
              defaultRole={overview?.readiness?.cargo || ''}
              onGenerate={handleGenerateFractional}
              generating={genFractional}
              error={errFractional}
            />
          )}

          {activeTab === 'remoto' && (
            <RemoteJobsTab
              data={remoteData}
              loading={loadingRemote}
              error={errRemote}
              query={remoteQuery}
              setQuery={setRemoteQuery}
              includeB2={includeB2}
              setIncludeB2={setIncludeB2}
              langFilter={langFilter}
              setLangFilter={setLangFilter}
              latamOnly={latamOnly}
              setLatamOnly={setLatamOnly}
              onSearch={loadRemoteJobs}
              onSaveToPipeline={handleSaveRemoteJob}
              suggestedRoles={suggestedRoles}
            />
          )}

          {activeTab === 'franquicias' && franchisesEnabled && (
            <FranchisesTabCandidate
              franchises={franchises}
              loading={loadingFranchises}
              onFilter={loadFranchises}
              fx={franchisesFx}
              userCountry={franchiseUserCountry || perfil?.pais || ''}
            />
          )}
        </>
      )}
    </div>
  )
}
