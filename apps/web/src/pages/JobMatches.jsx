import { useState, useEffect, useRef, useMemo } from 'react'
import DOMPurify from 'dompurify'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCV } from '../context/CVContext'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { jobsApi } from '../features/jobs/api'
import { api } from '../services/api'
import { useTrackEvent } from '../hooks/useTrackEvent'
import Button from '../components/common/Button'
import JobActionPanel from '../components/common/JobActionPanel'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import CuratedPortalsPanel from '../features/jobs/CuratedPortalsPanel'
import {
  buildSuggestedRoles,
  resolveDefaultLocation,
  isDistantRoleSearch,
  normalizeText,
} from '../features/jobs/searchSuggestions'
import { Briefcase, Globe, Compass } from '@phosphor-icons/react'

const REMOTE_SOURCES = new Set([
  'Remotive',
  'Himalayas',
  'Jobicy',
  'We Work Remotely',
  'Remote OK',
  'Working Nomads',
])

const SUBTIPOS_NO_CV = [
  'infografia_proyecto',
  'linkedin_analysis',
  'entrevista_simulada',
  'reporte_compensacion',
  'reporte_gastos',
  'reporte_finanzas',
]

const extraerTextoDesdeCvRow = (row) => {
  if (!row) return ''
  const sub = row.metadata?.subtipo
  if (SUBTIPOS_NO_CV.includes(sub)) return ''
  const raw = row.contenido
  if (!raw) return ''
  if (typeof raw === 'object') {
    const parts = [
      raw.optimizedCV || raw.tailoredCV || raw.cv_text || raw.texto || '',
      raw.nombre || raw.name || '',
      raw.resumen || raw.summary || raw.perfil || '',
    ].filter(Boolean)
    return parts.join('\n').trim()
  }
  const texto = String(raw).trim()
  if (!texto) return ''
  if (texto.startsWith('{')) {
    try {
      const parsed = JSON.parse(texto)
      if (!parsed || typeof parsed !== 'object') return ''
      if (parsed.optimizedCV || parsed.tailoredCV || parsed.cv_text || parsed.texto) {
        return String(parsed.optimizedCV || parsed.tailoredCV || parsed.cv_text || parsed.texto).trim()
      }
      // Reconstrucción legible para CVs estructurados (evita descartar CVs reales)
      const lineas = []
      const nombre = [parsed.nombre, parsed.apellido, parsed.name].filter(Boolean).join(' ').trim()
      if (nombre) lineas.push(nombre)
      if (parsed.titulo || parsed.cargo || parsed.title) lineas.push(parsed.titulo || parsed.cargo || parsed.title)
      if (parsed.resumen || parsed.summary || parsed.perfil) lineas.push(parsed.resumen || parsed.summary || parsed.perfil)
      if (Array.isArray(parsed.experiencia)) {
        for (const exp of parsed.experiencia.slice(0, 6)) {
          lineas.push([exp?.cargo || exp?.puesto || exp?.title, exp?.empresa || exp?.company, exp?.descripcion || exp?.description].filter(Boolean).join(' · '))
        }
      }
      if (Array.isArray(parsed.habilidades || parsed.skills)) {
        lineas.push((parsed.habilidades || parsed.skills).join(', '))
      }
      const reconstruido = lineas.filter(Boolean).join('\n').trim()
      return reconstruido.length >= 20 ? reconstruido : ''
    } catch {
      return ''
    }
  }
  if (texto.startsWith('[')) return ''
  return texto
}

const esCvTextoValido = (row) => extraerTextoDesdeCvRow(row).length >= 20

const extraerNombre = (contenido, metadata, fallback = 'CV guardado') => {
  const texto = String(contenido || '').trim()
  if (!texto || texto.startsWith('{') || texto.startsWith('[')) {
    return metadata?.filename || fallback
  }
  return texto.split('\n').find(l => l.trim().length > 2)?.trim() || metadata?.filename || fallback
}

const fechaRelativa = (fechaStr, t) => {
  if (!fechaStr) return null
  const diff = Date.now() - new Date(fechaStr).getTime()
  const dias = Math.floor(diff / 86400000)
  if (dias === 0) return t('jobMatches.relativeDate.today')
  if (dias === 1) return t('jobMatches.relativeDate.yesterday')
  if (dias < 30) return t('jobMatches.relativeDate.daysAgo', { count: dias })
  return null
}

const colorScore = (score) => {
  if (score >= 80) return { text: 'text-green-600', bg: 'bg-green-50 border-green-200' }
  if (score >= 50) return { text: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' }
  return { text: 'text-red-500', bg: 'bg-red-50 border-red-200' }
}



export default function JobMatches() {
  const { t } = useTranslation('jobs')
  const { resultadoMatch, resultadoOptimize } = useCV()
  const { user, loading: authLoading } = useAuth()
  const { refreshUsage, perfil, featuresDesbloqueadas } = useProfile()
  const navigate = useNavigate()
  const track = useTrackEvent()
  useEffect(() => { track('page_view', 'job_matches') }, [])

  // CV base para compatibilidad: primero el de contexto (sesión actual), si no el seleccionado de historial
  const cvTextContexto = resultadoOptimize?.optimizedCV || resultadoMatch?.tailoredCV || ''

  const [cvsSaved, setCvsSaved]         = useState([])
  const [cvSeleccionado, setCvSeleccionado] = useState(null)
  const [mostrarSelector, setMostrarSelector] = useState(false)
  const selectorRef = useRef(null)

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    const handleClickFuera = (e) => {
      if (selectorRef.current && !selectorRef.current.contains(e.target)) {
        setMostrarSelector(false)
      }
    }
    document.addEventListener('mousedown', handleClickFuera)
    return () => document.removeEventListener('mousedown', handleClickFuera)
  }, [])

  const cvText = cvTextContexto || cvSeleccionado?.contenido || ''

  // Cargar CVs base guardados (solo CVs reales — excluye reportes JSON, infografías, compensación, etc.)
  useEffect(() => {
    if (cvTextContexto || !user) return
    Promise.resolve(jobsApi.getCvsBase(user.id))
      .then((res) => {
        const data = res?.data
        if (!data?.length) return
        const cvBase = (data || [])
          .map(row => ({ ...row, _textoExtraido: extraerTextoDesdeCvRow(row) }))
          .filter(row => row._textoExtraido.length >= 20)
        if (!cvBase.length) return
        setCvsSaved(cvBase)
        setCvSeleccionado({
          id: cvBase[0].id,
          nombre: extraerNombre(cvBase[0]._textoExtraido, cvBase[0].metadata, t('jobMatches.savedCvFallback')),
          contenido: cvBase[0]._textoExtraido,
        })
      })
      .catch(() => {})
  }, [user, cvTextContexto])

  // --- Búsquedas guardadas en localStorage ---
  const STORAGE_KEY = 'cvopt_saved_searches'
  const cargarBusquedasGuardadas = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
  }
  const persistirBusqueda = (t, u, f, remote = false) => {
    const label = [t, remote ? '100% Remoto' : u].filter(Boolean).join(' · ')
    const nueva = { id: Date.now(), titulo: t, ubicacion: u, filtros: f, remoteOnly: remote, label }
    const previas = cargarBusquedasGuardadas().filter(s => s.label !== label)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([nueva, ...previas].slice(0, 6)))
    setBusquedasGuardadas([nueva, ...previas].slice(0, 6))
  }
  const eliminarBusquedaGuardada = (id) => {
    const actualizadas = cargarBusquedasGuardadas().filter(s => s.id !== id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(actualizadas))
    setBusquedasGuardadas(actualizadas)
  }

  const [modoEmpresasActivo, setModoEmpresasActivo] = useState(false) // búsqueda dirigida por empresas objetivo
  const [remoteOnly, setRemoteOnly] = useState(false) // modo 100% remoto (6 fuentes gratuitas + filtro)
  const [empresasObjetivo, setEmpresasObjetivo] = useState([]) // top5 del perfilador
  const [empresasSeleccionadas, setEmpresasSeleccionadas] = useState([]) // subset para búsqueda
  const [jobSearchProfile, setJobSearchProfile] = useState(null) // datos del perfilador para sugerencias y ubicación
  const [distantAlert, setDistantAlert] = useState(null) // modal suave cuando el rol buscado está lejos del perfil
  const userEditedLocationRef = useRef(false)
  const confirmedDistantQueriesRef = useRef(new Set())
  const [keywords, setKeywords] = useState('')
  const [compatScores, setCompatScores] = useState({}) // jobKey → score calculado
  const [avisosPerfil, setAvisosPerfil] = useState([]) // mensajes contextuales de campos faltantes
  const [paisSeleccionado, setPaisSeleccionado] = useState('') // selector de país
  const [ubicacion, setUbicacion] = useState('México')
  const [filtros, setFiltros] = useState({
    datecreated: '', employment_type: '', experience: '', radius: '', salary: '',
  })
  const [vacantes, setVacantes]             = useState([])
  const [total, setTotal]                   = useState(0)
  const [emptyTargetCompanies, setEmptyTargetCompanies] = useState(false)
  const [loading, setLoading]               = useState(false)
  const [error, setError]                   = useState('')
  const [buscado, setBuscado]               = useState(false)
  const [mostrarFiltros, setMostrarFiltros] = useState(true) // visibles al inicio
  const [panelAbierto, setPanelAbierto]     = useState({})
  const [ciudadSugerencias, setCiudadSugerencias] = useState([])

  const UBICACIONES_SUGERIDAS = [
    // Países principales
    'México', 'Colombia', 'Argentina', 'Chile', 'Perú', 'España', 'Estados Unidos', 
    'Ecuador', 'Uruguay', 'Panamá', 'Costa Rica', 'Dominicana',
    // Ciudades México
    'Ciudad de México, México', 'Guadalajara, México', 'Monterrey, México', 'Puebla, México', 'Querétaro, México',
    // Ciudades Colombia
    'Bogotá, Colombia', 'Medellín, Colombia', 'Cali, Colombia', 'Barranquilla, Colombia',
    // Ciudades Argentina
    'Buenos Aires, Argentina', 'Córdoba, Argentina', 'Rosario, Argentina',
    // Chile
    'Santiago, Chile', 'Valparaíso, Chile',
    // Perú
    'Lima, Perú', 'Arequipa, Perú',
    // Brasil
    'São Paulo, Brasil', 'Rio de Janeiro, Brasil',
    // USA
    'Miami, USA', 'Houston, USA', 'Los Angeles, USA', 'New York, USA', 'Dallas, USA', 'Austin, USA',
    // España
    'Madrid, España', 'Barcelona, España', 'Valencia, España',
    // Otros
    'Remote', 'Remoto',
  ]

  const filtrarUbicaciones = (texto) => {
    if (!texto || texto.length < 2) { setCiudadSugerencias([]); return }
    const matches = UBICACIONES_SUGERIDAS.filter(c => c.toLowerCase().includes(texto.toLowerCase())).slice(0, 8)
    setCiudadSugerencias(matches)
  }
  const [savedKeys, setSavedKeys]           = useState(new Set()) // job_keys con liked=true
  const [busquedasGuardadas, setBusquedasGuardadas] = useState(cargarBusquedasGuardadas)

  const activeRawCvRow = useMemo(() => {
    if (cvTextContexto) return null
    return cvsSaved.find((row) => row.id === cvSeleccionado?.id) || cvsSaved[0] || null
  }, [cvTextContexto, cvsSaved, cvSeleccionado])

  const suggestedRoles = useMemo(
    () => buildSuggestedRoles({ jobSearchProfile, cvText, rawCvRow: activeRawCvRow, max: 5 }),
    [jobSearchProfile, cvText, activeRawCvRow]
  )

  const profileAreas = useMemo(() => {
    const p = jobSearchProfile?.perfil || {}
    if (Array.isArray(p.areas)) return p.areas
    if (Array.isArray(p.areas_interes)) return p.areas_interes
    return []
  }, [jobSearchProfile])

  const defaultLocation = useMemo(
    () => resolveDefaultLocation({ perfil, jobSearchProfile, cvText, rawCvRow: activeRawCvRow, fallback: 'México' }),
    [perfil, jobSearchProfile, cvText, activeRawCvRow]
  )

  // Prioridad ubicación: perfil → ciudades_preferidas → CV → default México (sin pisar edición manual)
  useEffect(() => {
    if (userEditedLocationRef.current) return
    if (defaultLocation) setUbicacion(defaultLocation)
  }, [defaultLocation])

  // Cargar Perfilador: top5empresas + cargo_objetivo + avisos contextuales
  useEffect(() => {
    if (!user) return
    Promise.resolve(jobsApi.getJobSearchProfileJobs(user.id))
      .then((res) => {
        const p = res?.data
        const jp = p?.job_search_profile || {}
        setJobSearchProfile(jp)

        // Detectar campos clave faltantes para mostrar avisos contextuales
        const avisos = []
        const cargoObjDir = String(jp?.perfil?.cargo_objetivo || '').trim()
        const nivelCargo = (jp?.perfil?.niveles_cargo || []).length > 0
        if (!cargoObjDir && !nivelCargo) {
          avisos.push({ tipo: 'cargo', msgKey: 'jobMatches.profileNotices.targetRole', ruta: '/proyecto-laboral' })
        }
        const hardSkills = jp?.autoconocimiento?.hard_skills || []
        const softSkills = jp?.autoconocimiento?.soft_skills || []
        if (hardSkills.length < 2 || softSkills.length < 2) {
          avisos.push({ tipo: 'skills', msgKey: 'jobMatches.profileNotices.skills', ruta: '/proyecto-laboral' })
        }
        setAvisosPerfil(avisos)
        const empresas = (
          Array.isArray(jp?.perfil?.top5empresas) ? jp.perfil.top5empresas :
          Array.isArray(jp?.autoconocimiento?.top5empresas) ? jp.autoconocimiento.top5empresas : []
        ).filter(e => e && String(e).trim())
        if (empresas.length > 0) {
          setEmpresasObjetivo(empresas)
          setEmpresasSeleccionadas(empresas) // todas seleccionadas por default
        }
        // Al ingresar a Buscar Vacantes el campo de cargo inicia limpio (no arrastrar cargo previo ni búsqueda automática).
        // Solo conservamos empresas objetivo y avisos contextuales del perfil.
      })
      .catch(() => {})
  }, [user])

  const generarJobKey = (title, company) =>
    `${(title || '').toLowerCase().trim()}|${(company || '').toLowerCase().trim()}`

  // Cargar vacantes guardadas del usuario (liked=true para mostrar corazón activo)
  const recargarSavedKeys = async () => {
    if (!user) return
    const { data } = await jobsApi.getSavedJobsLiked()
    if (data) setSavedKeys(new Set(data.filter(r => r.liked).map(r => r.job_key)))
  }

  useEffect(() => { recargarSavedKeys() }, [user])

  const jobDataDe = (v) => ({
    title: v.title, company: v.company, location: v.location,
    link: v.link, snippet: v.snippet, via: v.via, salary: v.salary,
    full_description: [v.title, v.company, v.location, v.snippet].filter(Boolean).join('\n\n'),
  })

  const toggleLike = async (v) => {
    if (!user) return
    const key = generarJobKey(v.title, v.company)
    const tienelike = savedKeys.has(key)

    // Optimistic UI inmediato
    setSavedKeys(prev => {
      const s = new Set(prev); tienelike ? s.delete(key) : s.add(key); return s
    })

    if (tienelike) {
      const { error } = await jobsApi.unlikeJob(user.id, key)
      // Revertir si falla
      if (error) setSavedKeys(prev => new Set([...prev, key]))
    } else {
      const { error } = await jobsApi.likeJob({ userId: user.id, key, jobData: jobDataDe(v) })
      // Revertir si falla
      if (error) {
        console.error('[toggleLike] error:', error.message)
        setSavedKeys(prev => { const s = new Set(prev); s.delete(key); return s })
      }
    }
  }

  const autoSave = async (v) => {
    if (!user) return
    const key = generarJobKey(v.title, v.company)
    // ignoreDuplicates: no sobreescribir si ya existe (no queremos quitar el liked)
    await jobsApi.autoSaveJob({ userId: user.id, key, jobData: jobDataDe(v) })
    setSavedKeys(prev => new Set([...prev, key]))
  }

  // Al entrar a Buscar Vacantes el formulario inicia limpio (sin disparar búsqueda automática del último rol).

  const resolverErrorBusqueda = (data, fallbackKey) => {
    if (data?.scope === 'jobs_daily_search') {
      return t('jobMatches.errors.dailyCapReached')
    }
    return data?.error || t(fallbackKey)
  }

  const ejecutarBusqueda = async (kwOverride = keywords) => {
    const query = String(kwOverride || '').trim()
    if (!query) return setError(t('jobMatches.errors.missingKeywords'))
    setLoading(true)
    setError('')
    setBuscado(false)
    setPanelAbierto({})
    try {
      const params = new URLSearchParams({ keywords: query })
      if (ubicacion) params.append('location', ubicacion)
      if (remoteOnly) params.append('remoteOnly', 'true')
      Object.entries(filtros).forEach(([k, v]) => { if (v) params.append(k, v) })
      const data = await api.get(`/api/jobs/similar?${params}`)
      if (data?.error) return setError(resolverErrorBusqueda(data, 'jobMatches.errors.searchFailed'))
      setVacantes(data.vacantes || [])
      setTotal(data.total || 0)
      setEmptyTargetCompanies(false)
      setBuscado(true)
      setMostrarFiltros(false)
      persistirBusqueda(query, ubicacion, filtros, remoteOnly)
      recargarSavedKeys()
    } catch {
      setError(t('jobMatches.errors.searchFailed'))
    } finally {
      setLoading(false)
    }
  }

  const buscar = async ({ skipDistanceCheck = false } = {}) => {
    if (modoEmpresasActivo) return buscarEnEmpresas()
    if (!keywords.trim()) return setError(t('jobMatches.errors.missingKeywords'))
    if (!skipDistanceCheck) {
      const normQ = normalizeText(keywords)
      if (!confirmedDistantQueriesRef.current.has(normQ)) {
        const check = isDistantRoleSearch({
          query: keywords,
          suggestedRoles,
          areas: profileAreas,
          cvText,
        })
        if (check.isDistant) {
          setDistantAlert({ query: keywords.trim(), mode: 'normal' })
          return
        }
      }
    }
    return ejecutarBusqueda(keywords)
  }

  const buscarEnEmpresas = async (kwOverride = keywords) => {
    const query = String(kwOverride || '').trim()
    const empresas = empresasSeleccionadas.filter(e => e && String(e).trim())
    if (!query) return setError(t('jobMatches.errors.missingCompanyKeywords'))
    if (empresas.length === 0) return setError(t('jobMatches.errors.selectCompany'))
    setLoading(true)
    setError('')
    setBuscado(false)
    setPanelAbierto({})
    try {
      // Usamos keywords (no title) para evitar expansión de sinónimos que distorsiona resultados
      const params = new URLSearchParams({ keywords: query })
      if (ubicacion) params.append('location', ubicacion)
      empresas.slice(0, 5).forEach(e => params.append('companies', e))
      Object.entries(filtros).forEach(([k, v]) => { if (v) params.append(k, v) })
      const data = await api.get(`/api/jobs/similar?${params}`)
      if (data?.error) return setError(resolverErrorBusqueda(data, 'jobMatches.errors.companySearchFailed'))
      setVacantes(data.vacantes || [])
      setTotal(data.total || 0)
      setEmptyTargetCompanies(Boolean(data.emptyTargetCompanies) || (data.vacantes || []).length === 0)
      setBuscado(true)
      setMostrarFiltros(false)
      recargarSavedKeys()
    } catch {
      setError(t('jobMatches.errors.companySearchFailed'))
    } finally {
      setLoading(false)
    }
  }

  const seleccionarRolSugerido = (role) => {
    setKeywords(role)
    setError('')
    setDistantAlert(null)
    confirmedDistantQueriesRef.current.add(normalizeText(role))
    if (modoEmpresasActivo) {
      buscarEnEmpresas(role)
    } else {
      ejecutarBusqueda(role)
    }
  }

  const confirmarBusquedaDistante = () => {
    if (!distantAlert) return
    const { query, mode } = distantAlert
    confirmedDistantQueriesRef.current.add(normalizeText(query))
    setDistantAlert(null)
    if (mode === 'companies') {
      buscarEnEmpresas(query)
    } else {
      ejecutarBusqueda(query)
    }
  }

  const aplicarBusquedaGuardada = (b) => {
    userEditedLocationRef.current = true
    setKeywords(b.titulo)
    setUbicacion(b.ubicacion)
    setFiltros(b.filtros)
    const r = Boolean(b.remoteOnly)
    setRemoteOnly(r)
    if (r) setModoEmpresasActivo(false)
    setTimeout(() => buscarCon(b.titulo, b.ubicacion, b.filtros, r), 0)
  }

  const buscarCon = async (kw, u, f, r = remoteOnly) => {
    if (!kw.trim()) return
    setLoading(true); setError(''); setBuscado(false); setPanelAbierto({})
    track('feature_used', 'job_matches', { keywords: kw, ubicacion: u, remoteOnly: r })
    try {
      const params = new URLSearchParams({ keywords: kw })
      if (u) params.append('location', u)
      if (r) params.append('remoteOnly', 'true')
      Object.entries(f).forEach(([k, v]) => { if (v) params.append(k, v) })
      const data = await api.get(`/api/jobs/similar?${params}`)
      if (data?.error) return setError(resolverErrorBusqueda(data, 'jobMatches.errors.searchFailed'))
      setVacantes(data.vacantes || []); setTotal(data.total || 0); setBuscado(true)
    } catch { setError(t('jobMatches.errors.searchFailed')) }
    finally { setLoading(false) }
  }

  const togglePanel = (id) =>
    setPanelAbierto(prev => ({ ...prev, [id]: !prev[id] }))

  // Lleva a CV vs Vacante con la descripción de la vacante pre-cargada
  const generarCVAdaptado = (vacante) => {
    sessionStorage.setItem('vacante_prefill', JSON.stringify({
      texto: `${vacante.title}\n${vacante.company || ''}\n${vacante.location || ''}\n\n${vacante.snippet || ''}`,
    }))
    navigate('/cv-vs-job')
  }

  if (authLoading) return null

  if (!featuresDesbloqueadas) {
    return (
      <FeatureLocked
        titulo={t('jobMatches.locked.title')}
        descripcion={t('jobMatches.locked.description')}
        icono={<Briefcase size={44} weight="light" />}
      />
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
          {t('jobMatches.title')}
          <HelpBadge id="jobs.main" />
        </h1>
        <p className="mt-2 text-gray-600">{t('jobMatches.subtitle')}</p>
      </div>

      {/* CV en uso para compatibilidad */}
      {user && (
        <div className="mb-4">
          {cvTextContexto ? (
            <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 w-fit">
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
              {t('jobMatches.sessionCvActive')}
            </div>
          ) : cvSeleccionado ? (
            <div className="relative" ref={selectorRef}>
              <button onClick={() => setMostrarSelector(!mostrarSelector)}
                className="flex items-center gap-2 text-xs bg-white border border-gray-200 rounded-lg px-3 py-2 hover:border-primary transition-colors">
                <svg className="w-3.5 h-3.5 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <span className="text-gray-700">{t('jobMatches.cvInUseLabel')} <strong>{cvSeleccionado.nombre}</strong></span>
                <svg className={`w-3.5 h-3.5 text-gray-400 transition-transform ${mostrarSelector ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
                </svg>
              </button>
              {mostrarSelector && (
                <div className="absolute left-0 top-full mt-1 w-80 bg-white border border-gray-200 rounded-xl shadow-lg z-10 overflow-hidden">
                  <p className="text-xs text-gray-400 px-3 pt-2 pb-1">{t('jobMatches.selectBaseCv')}</p>
                  {cvsSaved.map(cv => (
                    <button key={cv.id} onClick={() => { setCvSeleccionado({ id: cv.id, nombre: extraerNombre(cv.contenido, cv.metadata, t('jobMatches.savedCvFallback')), contenido: cv.contenido }); setMostrarSelector(false) }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center justify-between gap-2 ${cvSeleccionado?.id === cv.id ? 'bg-blue-50 text-primary' : 'text-gray-700'}`}>
                      <span className="truncate">{extraerNombre(cv.contenido, cv.metadata, t('jobMatches.savedCvFallback'))}</span>
                      <span className="text-xs text-gray-400 shrink-0">{cv.tipo === 'generar' || cv.tipo === 'original' ? t('jobMatches.cvTypeInitial') : t('jobMatches.cvTypeOptimized')}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 w-fit">
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
              {t('jobMatches.noSavedCvsPrefix')} <button onClick={() => navigate('/')} className="underline font-medium ml-0.5">{t('jobMatches.noSavedCvsCta')}</button>
            </div>
          )}
        </div>
      )}

      {/* Avisos contextuales de perfil incompleto */}
      {avisosPerfil.length > 0 && (
        <div className="space-y-2 mb-4">
          {avisosPerfil.map(a => (
            <div key={a.tipo} className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
              <svg className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
              <span>{t(a.msgKey)} <button onClick={() => navigate(a.ruta)} className="underline font-semibold ml-0.5">{t('jobMatches.profileNotices.goToProject')}</button></span>
            </div>
          ))}
        </div>
      )}

      {/* Buscador */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">

        {/* Panel: Mis empresas objetivo */}
        {empresasObjetivo.length > 0 && (
          <div className={`mb-5 rounded-xl border-2 p-4 transition-colors ${modoEmpresasActivo ? 'border-indigo-300 bg-indigo-50/60' : 'border-gray-200 bg-gray-50'}`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-indigo-700">{t('jobMatches.targetCompanies.title')}</span>
                <span className="text-xs text-gray-400">{t('jobMatches.targetCompanies.selectedCount', { selected: empresasSeleccionadas.length, total: empresasObjetivo.length })}</span>
              </div>
              <button
                onClick={() => setModoEmpresasActivo(v => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${modoEmpresasActivo ? 'bg-indigo-600' : 'bg-gray-300'}`}>
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${modoEmpresasActivo ? 'translate-x-6' : 'translate-x-1'}`}/>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {empresasObjetivo.map(e => {
                const sel = empresasSeleccionadas.includes(e)
                return (
                  <button key={e}
                    onClick={() => setEmpresasSeleccionadas(prev => sel ? prev.filter(x => x !== e) : [...prev, e])}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer
                      ${sel ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-300 hover:border-indigo-400'}`}>
                    {e}
                    <span className={`text-xs leading-none ${sel ? 'text-indigo-200' : 'text-gray-400'}`}>{sel ? '✓' : '+'}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-gray-400">{t('jobMatches.targetCompanies.hint')}</p>
            {modoEmpresasActivo && (
              <div className="mt-3 flex items-center gap-2 text-xs text-indigo-600 bg-white border border-indigo-200 rounded-lg px-3 py-2">
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                {t('jobMatches.targetCompanies.keywordsToSearch')} <strong className="ml-1">{keywords || t('jobMatches.targetCompanies.unspecified')}</strong>
                {!keywords && <span className="text-amber-600 ml-1">{t('jobMatches.targetCompanies.enterRoleBelow')}</span>}
              </div>
            )}
          </div>
        )}

        {/* Sugerencias inteligentes según perfil y CV ($0 IA) */}
        {suggestedRoles.length > 0 && (
          <div className="mb-4 rounded-xl bg-[#F4F8FB] border border-[#DDE7F0] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <Compass size={16} weight="duotone" className="text-[#007A7D] shrink-0" />
                <span className="text-xs font-bold text-[#0B1F36]">
                  {t('jobMatches.suggestions.title')}
                </span>
              </div>
              {ubicacion && (
                <span className="text-xs text-[#4A5B6D]">
                  {t('jobMatches.suggestions.locationHint', { location: ubicacion })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestedRoles.map((role) => {
                const isActive = normalizeText(keywords) === normalizeText(role)
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => seleccionarRolSugerido(role)}
                    className={`min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                        : 'bg-white text-[#0B1F36] border-[#CBD8E4] hover:border-[#00B4B8] hover:text-[#007A7D]'
                    }`}
                  >
                    {role}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-[#4A5B6D]">
              {t('jobMatches.suggestions.helper')}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium text-gray-500 mb-1">
              {t('jobMatches.form.keywordsLabel')}
            </label>
            <input type="text" value={keywords} onChange={e => setKeywords(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && buscar()}
              placeholder={t('jobMatches.form.keywordsPlaceholder')}
              className={`w-full min-h-[44px] border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${modoEmpresasActivo ? 'border-indigo-300 focus:ring-indigo-400' : 'border-gray-300 focus:ring-primary'}`} />
          </div>
          <div className="sm:w-56 relative shrink-0">
            <label className="block text-xs font-medium text-gray-500 mb-1">{t('jobMatches.form.locationLabel')}</label>
            <input type="text" value={ubicacion}
              onChange={e => { userEditedLocationRef.current = true; setUbicacion(e.target.value); filtrarUbicaciones(e.target.value) }}
              onKeyDown={e => e.key === 'Enter' && buscar()}
              onBlur={() => setTimeout(() => setCiudadSugerencias([]), 150)}
              placeholder={t('jobMatches.form.locationPlaceholder')}
              className="w-full min-h-[44px] border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
            {ciudadSugerencias.length > 0 && (
              <div className="absolute left-0 top-full mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg z-20 overflow-hidden">
                {ciudadSugerencias.map(c => (
                  <button key={c} onMouseDown={() => { userEditedLocationRef.current = true; setUbicacion(c); setCiudadSugerencias([]) }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="remote-only-toggle"
              aria-pressed={remoteOnly}
              onClick={() => {
                setRemoteOnly((prev) => {
                  const next = !prev
                  if (next) setModoEmpresasActivo(false)
                  return next
                })
              }}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                remoteOnly
                  ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                  : 'bg-white text-[#4A5B6D] border-gray-300 hover:border-[#00B4B8] hover:text-[#007A7D]'
              }`}
            >
              <Globe size={16} weight="duotone" className={remoteOnly ? 'text-[#00B4B8]' : ''} />
              <span>{t('jobMatches.form.remoteOnlyBtn', '100% Remoto')}</span>
            </button>
            <Button
              onClick={buscar}
              loading={loading}
              className="min-h-[44px] whitespace-nowrap"
              disabled={modoEmpresasActivo ? empresasSeleccionadas.length === 0 : !keywords.trim()}
            >
              {modoEmpresasActivo ? t('jobMatches.form.searchInCompaniesBtn') : t('jobMatches.form.searchBtn')}
            </Button>
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-1.5">
          {modoEmpresasActivo ? t('jobMatches.form.keywordsHintCompanies') : t('jobMatches.form.keywordsHintDefault')}
        </p>
        {remoteOnly && !modoEmpresasActivo && (
          <p className="mt-2.5 text-xs text-[#007A7D] font-medium">
            {t('jobMatches.form.remoteOnlyHint', 'Modo 100% Remoto activo: consulta 6 bolsas remotas globales gratis (Himalayas, Jobicy, We Work Remotely, Remote OK, Remotive y Working Nomads) filtrando vacantes abiertas a tu región.')}
          </p>
        )}

        {/* Búsquedas guardadas */}
        {busquedasGuardadas.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 shrink-0">{t('jobMatches.form.recentSearches')}</span>
            {busquedasGuardadas.map(b => (
              <div key={b.id} className="flex items-center gap-0.5 bg-gray-50 border border-gray-200 rounded-full pl-3 pr-1 py-1">
                <button onClick={() => aplicarBusquedaGuardada(b)}
                  className="text-xs text-gray-600 hover:text-primary transition-colors">
                  {b.label}
                </button>
                <button onClick={() => eliminarBusquedaGuardada(b.id)}
                  className="ml-1 text-gray-300 hover:text-red-400 transition-colors p-0.5 rounded-full">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Filtros */}
        <div className="mt-4 border-t border-gray-100 pt-4">
          <button onClick={() => setMostrarFiltros(!mostrarFiltros)}
            className="text-sm text-gray-500 hover:text-primary flex items-center gap-1.5 transition-colors">
            <svg className={`w-4 h-4 transition-transform ${mostrarFiltros ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z"/>
            </svg>
            {mostrarFiltros ? t('jobMatches.form.hideFilters') : t('jobMatches.form.moreFilters')}
          </button>

          {mostrarFiltros && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { key: 'datecreated', label: t('jobMatches.filters.date.label'), options: [['',t('jobMatches.filters.date.any')],['1',t('jobMatches.filters.date.d1')],['3',t('jobMatches.filters.date.d3')],['7',t('jobMatches.filters.date.d7')],['30',t('jobMatches.filters.date.d30')]] },
                { key: 'employment_type', label: t('jobMatches.filters.type.label'), options: [['',t('jobMatches.filters.type.all')],['Full-time',t('jobMatches.filters.type.fullTime')],['Part-time',t('jobMatches.filters.type.partTime')],['Contract',t('jobMatches.filters.type.contract')],['Internship',t('jobMatches.filters.type.internship')],['Temporary',t('jobMatches.filters.type.temporary')]] },
                { key: 'experience', label: t('jobMatches.filters.experience.label'), options: [['',t('jobMatches.filters.experience.any')],['0',t('jobMatches.filters.experience.e0')],['1',t('jobMatches.filters.experience.e1')],['3',t('jobMatches.filters.experience.e3')],['5',t('jobMatches.filters.experience.e5')]] },
                { key: 'radius', label: t('jobMatches.filters.radius.label'), options: [['',t('jobMatches.filters.radius.unlimited')],['10',t('jobMatches.filters.radius.km10')],['25',t('jobMatches.filters.radius.km25')],['50',t('jobMatches.filters.radius.km50')],['100',t('jobMatches.filters.radius.km100')]] },
              ].map(({ key, label, options }) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
                  <select value={filtros[key]} onChange={e => setFiltros(f => ({...f, [key]: e.target.value}))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              ))}
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">{t('jobMatches.form.minSalaryLabel')}</label>
                <input type="number" value={filtros.salary} onChange={e => setFiltros(f => ({...f, salary: e.target.value}))}
                  placeholder={t('jobMatches.form.minSalaryPlaceholder')}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div className="flex items-end">
                <button onClick={() => setFiltros({ datecreated:'', employment_type:'', experience:'', radius:'', salary:'' })}
                  className="text-xs text-gray-400 hover:text-red-500 transition-colors">{t('jobMatches.form.clearFilters')}</button>
              </div>
            </div>
          )}
        </div>

        {error && <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>}
      </div>

      {/* Resultados */}
      {buscado && (
        <>
          {total === 0 && emptyTargetCompanies ? (
            <div className="bg-[#FAF9F6] border border-[#DDE7F0] rounded-2xl p-6 text-center mb-6">
              <p className="text-sm font-bold text-[#0B1F36]">
                {t('jobMatches.targetCompanies.emptyTitle')}
              </p>
              <p className="mt-1.5 text-sm text-[#4A5B6D] max-w-lg mx-auto leading-relaxed">
                {t('jobMatches.targetCompanies.emptyDesc')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setModoEmpresasActivo(false)
                  setEmptyTargetCompanies(false)
                  if (keywords.trim()) ejecutarBusqueda(keywords)
                }}
                className="mt-4 min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0B1F36] text-white text-xs font-bold hover:bg-[#132F4F] transition-colors cursor-pointer"
              >
                {t('jobMatches.targetCompanies.broadenBtn')}
              </button>
            </div>
          ) : (
            <p className="text-sm text-gray-500 mb-4">
              {total > 0 ? t('jobMatches.resultsCount', { count: total }) : t('jobMatches.noResults')}
            </p>
          )}
          <div className="space-y-3">
            {vacantes.map((v) => {
              const vid = v.id || v.link
              const jobKey = generarJobKey(v.title, v.company)
              const esGuardada = savedKeys.has(jobKey)
              const scoreAnalizado = compatScores[jobKey] // undefined si no se analizó
              const puedeGuardar = scoreAnalizado === undefined || scoreAnalizado >= 75
              const relDate = fechaRelativa(v.updated, t)
              return (
                <div key={vid} className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-300 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 text-base leading-snug">{v.title}</h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                        {v.company && <span className="text-sm text-gray-600">{v.company}</span>}
                        {v.location && (
                          <span className="text-sm text-gray-400 flex items-center gap-1">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                            </svg>
                            {v.location}
                          </span>
                        )}
                        {v.salary && <span className="text-sm text-green-700 font-medium">{v.salary}</span>}
                        {relDate && <span className="text-xs text-gray-400">{relDate}</span>}
                        {v.fuente && (
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                              REMOTE_SOURCES.has(v.fuente)
                                ? 'bg-[#EBF8F8] text-[#007A7D]'
                                : v.fuente === 'Google Jobs'
                                ? 'bg-blue-50 text-blue-600'
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {v.fuente}
                          </span>
                        )}
                        {v.company && empresasObjetivo.some(e => v.company.toLowerCase().includes(e.toLowerCase())) && (
                          <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-indigo-100 text-indigo-700 border border-indigo-200">
                            {t('jobMatches.targetCompanies.badge')}
                          </span>
                        )}
                      </div>
                      {v.snippet && (
                        <p className="mt-2 text-sm text-gray-500 line-clamp-2"
                          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(v.snippet) }} />
                      )}

                      {/* Panel de acciones IA */}
                      {(panelAbierto[vid] || esGuardada) && (
                        <JobActionPanel
                          vacante={v}
                          cvId={cvSeleccionado?.id || (resultadoOptimize ? 'context' : null)}
                          cvText={cvText}
                          compatibilidadInicial={null}
                          onRefreshUsage={refreshUsage}
                          onSave={() => autoSave(v)}
                          onCompatibilidadCalculada={(score) =>
                            setCompatScores(prev => ({ ...prev, [jobKey]: score }))
                          }
                        />
                      )}

                      {/* Botón toggle compatibilidad (solo si no está abierto) */}
                      {!panelAbierto[vid] && !esGuardada && (
                        <button onClick={() => togglePanel(vid)}
                          className="mt-3 flex items-center gap-2 text-xs font-medium text-primary hover:underline transition-all">
                          {t('jobMatches.checkCompatibilityLink')}
                        </button>
                      )}
                    </div>

                    <div className="shrink-0 flex flex-col items-stretch gap-2">
                      {/* Corazón — deshabilitado si score analizado < 75% */}
                      <button
                        onClick={() => puedeGuardar ? toggleLike(v) : null}
                        title={!puedeGuardar ? t('jobMatches.saveTooltipLocked', { score: scoreAnalizado }) : esGuardada ? t('jobMatches.removeSaved') : t('jobMatches.saveJob')}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 border text-xs font-medium transition-colors
                          ${!puedeGuardar
                            ? 'border-gray-100 text-gray-300 cursor-not-allowed bg-gray-50'
                            : esGuardada
                              ? 'bg-red-50 border-red-200 text-red-500 hover:bg-red-100'
                              : 'border-gray-200 text-gray-400 hover:border-red-200 hover:text-red-400'
                          }`}>
                        <svg className="w-4 h-4" fill={esGuardada ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
                        </svg>
                        {esGuardada ? t('jobMatches.saved') : t('jobMatches.save')}
                      </button>
                      {/* Ver vacante */}
                      <a href={v.link} target="_blank" rel="noopener noreferrer"
                        className="inline-flex flex-col items-center gap-0.5 text-sm font-medium text-primary border border-primary rounded-lg px-4 py-2 hover:bg-primary hover:text-white transition-colors">
                        <span className="flex items-center gap-1.5">
                          {t('jobMatches.viewJob')}
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
                          </svg>
                        </span>
                        {v.via && <span className="text-xs opacity-70 font-normal">{v.via}</span>}
                      </a>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {!buscado && !loading && (
        <div className="text-center py-12 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
          </svg>
          <p className="text-sm">{t('jobMatches.emptyPromptLine1')}<br/>{t('jobMatches.emptyPromptLine2')}</p>
        </div>
      )}

      <CuratedPortalsPanel keywords={keywords} remoteOnly={remoteOnly} />

      <p className="mt-4 text-[11px] text-[#64748B] text-center">
        {t('jobMatches.externalDisclaimer')}
      </p>

      {/* Modal suave de enfoque cuando la búsqueda se aleja del perfil */}
      {distantAlert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F36]/40 backdrop-blur-[2px] px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="distant-role-alert-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDE7F0] p-6 shadow-xl">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#EBF8F8] text-[#007A7D] flex items-center justify-center shrink-0">
                <Compass size={22} weight="duotone" />
              </div>
              <div>
                <h2 id="distant-role-alert-title" className="text-base font-bold text-[#0B1F36]">
                  {t('jobMatches.distantAlert.title')}
                </h2>
                <p className="mt-1 text-sm text-[#4A5B6D] leading-relaxed">
                  {t('jobMatches.distantAlert.description', { query: distantAlert.query })}
                </p>
              </div>
            </div>

            {suggestedRoles.length > 0 && (
              <div className="mb-5">
                <p className="text-xs font-semibold text-[#4A5B6D] mb-2">
                  {t('jobMatches.distantAlert.quickPickLabel')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestedRoles.slice(0, 3).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => seleccionarRolSugerido(role)}
                      className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-full text-xs font-semibold bg-[#F4F8FB] text-[#0B1F36] border border-[#CBD8E4] hover:border-[#00B4B8] hover:text-[#007A7D] transition-colors cursor-pointer"
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={confirmarBusquedaDistante}
                className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold border border-[#CBD8E4] bg-white text-[#4A5B6D] hover:bg-[#F4F8FB] transition-colors cursor-pointer"
              >
                {t('jobMatches.distantAlert.continueBtn')}
              </button>
              <button
                type="button"
                onClick={() => { setDistantAlert(null); setKeywords('') }}
                className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold bg-[#0B1F36] text-white hover:bg-[#132F4F] transition-colors cursor-pointer"
              >
                {t('jobMatches.distantAlert.useSuggestedBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
