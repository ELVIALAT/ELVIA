import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useLocale } from '../context/LocaleStore'
import { cvApi } from '../features/cv/api'
import { descargarCV } from '../services/cvService'
import { generarPdf } from '../utils/pdf'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import LinkedinReportePDF from '../components/LinkedinReportePDF'
import ReporteCompensacion from '../components/ReporteCompensacion'
import ReporteFinanzasPDF from '../features/finance/components/ReporteFinanzasPDF'
import ReporteEntrevistaPDF from '../components/ReporteEntrevistaPDF'
import ReporteLaboral from './ReporteLaboral'
import BotonesDescarga from '../components/cv/BotonesDescarga'
import InfoVacante from '../components/cv/InfoVacante'
import { mergeCompensacionData } from '../features/career-project/compensacion'
import { FilePdf, LinkedinLogo, Eye, X, DownloadSimple } from '@phosphor-icons/react'

const esDivisorCv       = (l) => /^[─━—\-]{3,}/.test(l)
const esHeaderSeccionCv = (l) => l.length > 3 && /^[A-ZÁÉÍÓÚÜÑ0-9\s&\/:\-]+$/.test(l) && /[A-ZÁÉÍÓÚÜÑ]{3,}/.test(l) && !/^\s*[•\-]/.test(l)
const esBulletCv        = (l) => /^\s*[•\-]/.test(l)
const esLineaExpCv      = (l) => /^.{3,}(—|-).+\|.+\|.+/.test(l)

function HarvardCvPreview({ contenido }) {
  const lineas = String(contenido || '').split('\n')
  let headerIdx = 0
  return (
    <div className="font-serif text-slate-900 space-y-1 text-[13.5px] leading-relaxed">
      {lineas.map((raw, i) => {
        const l = raw.trim()
        if (!l) return <div key={i} className="h-2" />
        if (esDivisorCv(l)) return <hr key={i} className="border-slate-300 my-2" />
        if (headerIdx === 0) {
          headerIdx++
          return <h3 key={i} className="text-center text-xl font-bold tracking-wide text-slate-900">{l}</h3>
        }
        if (headerIdx === 1) {
          headerIdx++
          return <p key={i} className="text-center text-xs text-slate-600 pb-2 border-b border-slate-300 mb-3">{l}</p>
        }
        if (esHeaderSeccionCv(l)) {
          return <h4 key={i} className="text-xs font-bold uppercase tracking-widest text-slate-900 border-b border-slate-300 pt-3 pb-0.5 mb-1">{l}</h4>
        }
        if (esBulletCv(l)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-3">
              <span className="text-slate-700 shrink-0">•</span>
              <span>{l.replace(/^\s*[•\-]\s*/, '')}</span>
            </div>
          )
        }
        if (esLineaExpCv(l)) {
          return <p key={i} className="font-bold text-slate-900 pt-1">{l}</p>
        }
        return <p key={i} className="text-slate-800">{l}</p>
      })}
    </div>
  )
}

const extraerNombre = (contenido, fallback = 'CV sin nombre') => {
  if (!contenido) return fallback
  return contenido.split('\n').find(l => l.trim().length > 2)?.trim() || fallback
}

const formatFecha = (iso, dateLocale = 'es-MX') => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString(dateLocale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const colorScore = (score) => {
  if (score >= 75) return 'text-green-600'
  if (score >= 50) return 'text-amber-500'
  return 'text-red-400'
}

const badgeScore = (score) => {
  if (score >= 75) return 'bg-green-50 border-green-200 text-green-700'
  if (score >= 50) return 'bg-amber-50 border-amber-200 text-amber-700'
  return 'bg-red-50 border-red-200 text-red-600'
}

const parsearJobKey = (key = '') => {
  const [titulo, empresa] = key.split('|')
  return { titulo: titulo?.trim() || key, empresa: empresa?.trim() || '' }
}

export default function MisCVs() {
  const { t } = useTranslation('cv')
  const { locale } = useLocale()
  const dateLocale = locale === 'en' ? 'en-US' : 'es-MX'
  const { user, loading: authLoading } = useAuth()
  const { featuresDesbloqueadas, perfil, jpData } = useProfile()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [cvsOptimizados, setCvsOptimizados] = useState([])
  const [cvsOriginal,    setCvsOriginal]    = useState([])
  const [cvsMatch,       setCvsMatch]       = useState([])
  const [cvsReportes,    setCvsReportes]    = useState([])
  const [cvsLinkedin,    setCvsLinkedin]    = useState([])
  const [cvsEntrevistas, setCvsEntrevistas] = useState([])
  const [cvsReporteComp, setCvsReporteComp] = useState([])
  const [cvsFinanzas,    setCvsFinanzas]    = useState([])
  const [cvsConsultoria, setCvsConsultoria] = useState([])
  const [checks, setChecks]                 = useState([])
  const [loading, setLoading]               = useState(true)
  const [descargando, setDescargando]       = useState({})
  // Tab inicial desde query string (?tab=reportes|entrevistas lo usa Entrevista, ?tab=linkedin lo usa LinkedinPro)
  const rawTabParam = searchParams.get('tab')
  const tabParam = rawTabParam === 'entrevistas' ? 'reportes' : rawTabParam
  const tabInicial = ['linkedin','reportes','match','compatibilidades','original','optimizados'].includes(tabParam) ? tabParam : 'optimizados'
  const [tab, setTab]                       = useState(tabInicial)
  const [filtroCompatibilidad, setFiltroCompatibilidad] = useState('todos')
  const [seleccionados, setSeleccionados]   = useState(new Set())
  const [vistaPrevia, setVistaPrevia]       = useState(null)
  const [vistaPreviaReporte, setVistaPreviaReporte] = useState(null)

  // Cerrar modales de vista previa con tecla Escape
  useEffect(() => {
    if (!vistaPrevia && !vistaPreviaReporte) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setVistaPrevia(null)
        setVistaPreviaReporte(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [vistaPrevia, vistaPreviaReporte])

  if (authLoading) return null

  if (!featuresDesbloqueadas) {
    return (
      <FeatureLocked
        titulo={t('documents.locked.title', 'Mis documentos guardados')}
        descripcion={t('documents.locked.description', 'Administra tus CVs optimizados, reportes ejecutivos e historial de compatibilidad.')}
        icono={<FilePdf size={44} weight="light" />}
      />
    )
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) { navigate('/auth'); return }
    cargarTodo()
  }, [user, authLoading])

  const cargarTodo = async () => {
    setLoading(true)
    const [{ data: cvData }, { data: checkData }, { data: savedData }] = await cvApi.getMisDocumentos(user.id)

    const savedMap = {}
    ;(savedData || []).forEach(s => { savedMap[s.job_key] = s.job_data })

    const todos = (cvData || []).map(cv => ({
      ...cv,
      // Normalizar subtipo para facilitar filtrado
      subtipo: cv.metadata?.subtipo || (cv.tipo === 'original' ? 'subida_usuario' : 'optimizacion_ia')
    }))

    // Categorización inteligente:
    // - Optimizados: tipo 'optimize' o 'generar' (incluye desde_cero y optimizacion_ia)
    // - Originales: tipo 'original'
    // - Reportes: subtipo 'infografia' o tipo 'infografia_proyecto' (legacy)
    
    // Optimizados: excluir infografía, análisis LinkedIn, entrevistas y reportes financieros (que tienen su propia tab)
    const SUBTIPOS_REPORTE = ['infografia_proyecto', 'linkedin_analysis', 'entrevista_simulada', 'reporte_compensacion', 'reporte_gastos', 'reporte_finanzas', 'plan_consultoria']
    setCvsOptimizados(todos.filter(c => (c.tipo === 'optimize' || c.tipo === 'generar') && c.subtipo !== 'original' && !SUBTIPOS_REPORTE.includes(c.subtipo)))
    setCvsOriginal(todos.filter(c => c.tipo === 'original'))
    // Reportes: infografías + LinkedIn + entrevistas + compensación (todo lo que no es CV)
    const ahora = new Date()
    const entrevistas = todos.filter(c => c.subtipo === 'entrevista_simulada' || c.metadata?.subtipo === 'entrevista_simulada').map(c => ({
      ...c,
      expirado: c.metadata?.expires_at ? new Date(c.metadata.expires_at) < ahora : false,
      diasRestantes: c.metadata?.expires_at
        ? Math.max(0, Math.ceil((new Date(c.metadata.expires_at) - ahora) / (1000 * 60 * 60 * 24)))
        : null,
    }))
    setCvsEntrevistas(entrevistas)
    setCvsReportes(todos.filter(c => c.subtipo === 'infografia_proyecto'))
    setCvsLinkedin(todos.filter(c => c.subtipo === 'linkedin_analysis'))
    setCvsReporteComp(todos.filter(c => c.subtipo === 'reporte_compensacion'))
    setCvsFinanzas(todos.filter(c => c.subtipo === 'reporte_finanzas'))
    setCvsConsultoria(todos.filter(c => c.subtipo === 'plan_consultoria'))
    
    setCvsMatch(todos.filter(c => c.tipo === 'match').map(cv => {
      const jobTitle   = cv.metadata?.jobData?.title || ''
      const jobCompany = cv.metadata?.jobData?.company || cv.metadata?.jobData?.empresa || ''
      const jobKey     = `${jobTitle.toLowerCase().trim()}|${jobCompany.toLowerCase().trim()}`
      return { ...cv, savedJob: savedMap[jobKey] || null }
    }))
    setChecks((checkData || []).map(c => ({
      ...c,
      jobData: c.job_data || savedMap[c.job_key] || null,
    })))
    setLoading(false)
  }

  const handleDescargar = async (id, formato) => {
    setDescargando(d => ({ ...d, [id]: formato }))
    try { await descargarCV(id, formato) }
    finally { setDescargando(d => ({ ...d, [id]: null })) }
  }

  const descargarLinkedinPDF = async (item) => {
    try {
      const meta = item.metadata || {}
      const nombreArchivo = (meta.filename || t('documents.reportsTab.linkedinFallback', 'Informe LinkedIn')).replace(/_/g, ' ').replace(/\.pdf$/i, '')

      let payload = {}
      try {
        payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {})
      } catch { /* usa vacío */ }

      const contenedor = document.createElement('div')
      contenedor.style.position = 'fixed'
      contenedor.style.left = '-9999px'
      contenedor.style.top = '0'
      document.body.appendChild(contenedor)

      const root = createRoot(contenedor)
      await new Promise(resolve => {
        root.render(
          <LinkedinReportePDF
            analisis={payload.analisis || payload}
            editables={payload.editables || {}}
            original={payload.original || {}}
          />
        )
        setTimeout(resolve, 300)
      })

      await generarPdf(contenedor.firstChild, {
        filename: `${nombreArchivo}.pdf`, margin: 8, quality: 0.95, format: 'a4', unit: 'mm',
      })

      root.unmount()
      document.body.removeChild(contenedor)
    } catch (err) {
      console.error('[descargarLinkedinPDF]', err)
      alert(t('documents.pdfGenerationError', 'No se pudo generar el PDF. Intenta de nuevo.'))
    }
  }

  const buildCompensacionPayload = (item) => {
    let savedPayload = {}
    try {
      savedPayload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {})
    } catch { /* usa vacío */ }
    // Enriquecer reportes anteriores con perfil/jpData actual para que nunca falten prestaciones, anualizado ni moneda de gastos
    const mergedLive = mergeCompensacionData(perfil || {}, jpData || {})
    const savedPerfil = savedPayload?.perfil || {}
    const tienePrestacionesSaved = Array.isArray(savedPerfil.prestaciones) && savedPerfil.prestaciones.length > 0
    return {
      perfil: tienePrestacionesSaved ? { ...mergedLive.perfil, ...savedPerfil } : mergedLive.perfil,
      recursos: savedPayload?.recursos?.recursos?.length ? savedPayload.recursos : mergedLive.recursos,
    }
  }

  const nombreUsuarioReporte = perfil?.nombre || [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || t('documents.defaultReportUser', 'Ejecutivo')

  const descargarReporteCompPDF = async (item) => {
    try {
      const meta = item.metadata || {}
      const payload = buildCompensacionPayload(item)

      const contenedor = document.createElement('div')
      contenedor.style.position = 'fixed'
      contenedor.style.left = '-9999px'
      contenedor.style.top = '0'
      document.body.appendChild(contenedor)

      const root = createRoot(contenedor)
      try {
        await new Promise(resolve => {
          root.render(
            <ReporteCompensacion
              data={payload}
              nombre={meta.nombre || nombreUsuarioReporte}
            />
          )
          setTimeout(resolve, 400)
        })

        await generarPdf(contenedor.firstChild, {
          filename: meta.filename || t('documents.reportsTab.compensationFallback', 'Reporte de Compensacion.pdf'),
          margin: 0, quality: 0.98, format: [794, 1123], unit: 'px',
        })
      } finally {
        root.unmount()
        if (contenedor.parentNode) document.body.removeChild(contenedor)
      }
    } catch (err) {
      console.error('[descargarReporteCompPDF]', err)
      alert(t('documents.pdfGenerationError', 'No se pudo generar el PDF. Intenta de nuevo.'))
    }
  }

  const descargarReporteFinanzasPDF = async (item) => {
    try {
      const meta = item.metadata || {}
      let payload = {}
      try {
        payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {})
      } catch { /* usa vacío */ }

      const contenedor = document.createElement('div')
      contenedor.style.position = 'fixed'
      contenedor.style.left = '-9999px'
      contenedor.style.top = '0'
      document.body.appendChild(contenedor)

      const root = createRoot(contenedor)
      try {
        await new Promise((resolve) => {
          root.render(
            <ReporteFinanzasPDF
              data={payload}
              nombre={meta.nombre || nombreUsuarioReporte}
            />
          )
          setTimeout(resolve, 400)
        })

        await generarPdf(contenedor.firstChild, {
          filename: meta.filename || t('documents.reportsTab.financeFallback', 'Reporte Finanzas Personales ELVIA.pdf'),
          margin: 0, quality: 0.98, format: [794, 1123], unit: 'px',
        })
      } finally {
        root.unmount()
        if (contenedor.parentNode) document.body.removeChild(contenedor)
      }
    } catch (err) {
      console.error('[descargarReporteFinanzasPDF]', err)
      alert(t('documents.pdfGenerationError', 'No se pudo generar el PDF. Intenta de nuevo.'))
    }
  }

  const descargarEntrevistaPDF = async (item) => {
    try {
      const meta = item.metadata || {}
      let payload = {}
      try {
        payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {})
      } catch { /* usa vacío */ }
      const nombreArchivo = (meta.filename || t('documents.reportsTab.interviewTitleFallback', { role: meta.cargo || '', defaultValue: `Entrevista ${meta.cargo || ''}` }).trim()).replace(/\.pdf$/i, '')

      const contenedor = document.createElement('div')
      contenedor.style.position = 'fixed'
      contenedor.style.left = '-9999px'
      contenedor.style.top = '0'
      document.body.appendChild(contenedor)

      const root = createRoot(contenedor)
      try {
        await new Promise(resolve => {
          root.render(
            <ReporteEntrevistaPDF
              payload={payload}
              metadata={meta}
              nombre={nombreUsuarioReporte}
            />
          )
          setTimeout(resolve, 400)
        })

        await generarPdf(contenedor.firstChild, {
          filename: `${nombreArchivo}.pdf`,
          margin: 0, quality: 0.96, format: [794, 1123], unit: 'px',
        })
      } finally {
        root.unmount()
        if (contenedor.parentNode) document.body.removeChild(contenedor)
      }
    } catch (err) {
      console.error('[descargarEntrevistaPDF]', err)
      alert(t('documents.pdfGenerationError', 'No se pudo generar el PDF. Intenta de nuevo.'))
    }
  }

  const descargarInfografiaPDF = async (item) => {
    try {
      const meta = item.metadata || {}
      let payload = {}
      try {
        payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {})
      } catch { /* usa vacío */ }
      const nombreArchivo = (meta.filename || t('documents.reportsTab.infographicFallback', 'Plan de Carrera Ejecutivo.pdf')).replace(/\.pdf$/i, '')

      const contenedor = document.createElement('div')
      contenedor.style.position = 'fixed'
      contenedor.style.left = '-9999px'
      contenedor.style.top = '0'
      document.body.appendChild(contenedor)

      const root = createRoot(contenedor)
      try {
        await new Promise(resolve => {
          root.render(<ReporteLaboral embeddedData={payload} />)
          setTimeout(resolve, 450)
        })

        await generarPdf(contenedor.firstChild?.firstChild || contenedor.firstChild, {
          filename: `${nombreArchivo}.pdf`,
          margin: 0,
          quality: 0.97,
          format: 'a4',
          unit: 'mm',
          html2canvas: { scrollY: 0, windowWidth: 794 },
          pagebreak: { mode: ['css', 'legacy'] },
        })
      } finally {
        root.unmount()
        if (contenedor.parentNode) document.body.removeChild(contenedor)
      }
    } catch (err) {
      console.error('[descargarInfografiaPDF]', err)
      alert(t('documents.pdfGenerationError', 'No se pudo generar el PDF. Intenta de nuevo.'))
    }
  }

  const eliminarCheck = async (id) => {
    await cvApi.deleteJobCheck(id)
    setChecks(prev => prev.filter(c => c.id !== id))
    setSeleccionados(prev => { const s = new Set(prev); s.delete(id); return s })
  }

  const eliminarSeleccionados = async () => {
    const ids = [...seleccionados]
    await cvApi.deleteJobChecks(ids)
    setChecks(prev => prev.filter(c => !seleccionados.has(c.id)))
    setSeleccionados(new Set())
  }

  const toggleSeleccion = (id) => {
    setSeleccionados(prev => {
      const s = new Set(prev)
      s.has(id) ? s.delete(id) : s.add(id)
      return s
    })
  }

  const EmptyState = ({ mensaje, cta, ruta }) => (
    <div className="text-center py-16 bg-gray-50/50 rounded-3xl border border-dashed border-gray-200">
      <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-4 border border-gray-100">
        <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
        </svg>
      </div>
      <p className="text-base text-gray-500 font-medium">{mensaje}</p>
      <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">
        {t('documents.emptyStateNote', 'Construido y optimizado por mentores de carrera expertos y tecnología de última generación.')}
      </p>
      <button onClick={() => navigate(ruta)} 
        className="mt-6 px-6 py-2.5 bg-primary text-white text-sm font-semibold rounded-xl hover:bg-primary/90 transition-all shadow-md shadow-primary/20">
        {cta}
      </button>
    </div>
  )

  // Filtrar compatibilidades
  const checksFiltrados = checks.filter(c => {
    if (filtroCompatibilidad === 'alto') return c.score >= 70
    if (filtroCompatibilidad === 'bajo') return c.score < 70
    return true
  })

  const checksAlto = checks.filter(c => c.score >= 70).length
  const checksBajo = checks.filter(c => c.score < 70).length

  const esCvAdaptado = (item) => {
    const score = item?.metadata?.matchScore
    if (score != null && Number(score) < 75) return false
    if (item?.metadata?.cvAdaptado === false) return false
    const texto = String(item?.contenido || '').trim()
    return texto.length >= 80 && !texto.startsWith('{') && !texto.startsWith('[')
  }
  const cvsAdaptados = cvsMatch.filter(esCvAdaptado)
  const cvsNoAdaptados = cvsMatch.filter(item => !esCvAdaptado(item))

  const totalReportes = cvsLinkedin.length + cvsEntrevistas.length + cvsReportes.length + cvsReporteComp.length + cvsFinanzas.length + cvsConsultoria.length
  const tabs = [
    // CV Original primero (solo si la persona subió un CV original; si lo creó desde cero no aparece)
    ...(cvsOriginal.length > 0 ? [{ key: 'original', label: t('documents.tabs.original', { count: cvsOriginal.length, defaultValue: `CV Original (${cvsOriginal.length})` }) }] : []),
    { key: 'optimizados',      label: t('documents.tabs.optimized', { count: cvsOptimizados.length, defaultValue: `CV Optimizado (${cvsOptimizados.length})` }) },
    { key: 'reportes',         label: t('documents.tabs.reports', { count: totalReportes, defaultValue: `Reportes (${totalReportes})` }) },
    { key: 'compatibilidades', label: t('documents.tabs.quickChecks', { count: checks.length, defaultValue: `Análisis Rápidos (${checks.length})` }) },
    { key: 'match',            label: t('documents.tabs.match', { count: cvsAdaptados.length, defaultValue: `CV Adaptados (${cvsAdaptados.length})` }) },
  ]

  const unnamedCvLabel = t('documents.unnamedCv', 'CV sin nombre')

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 transition-all duration-500">
      <div className="mb-10">
        <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">{t('documents.header.title', 'Mis Documentos')}</h1>
        <p className="mt-3 text-lg text-gray-500 max-w-2xl">
          {t('documents.header.subtitle', 'Tu ecosistema de carrera centralizado. Optimizado por expertos y tecnología ELVIA.')}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 w-fit flex-wrap">
        {tabs.map(tabItem => (
          <button key={tabItem.key} onClick={() => setTab(tabItem.key)}
            className={`text-sm font-medium py-2 px-4 rounded-lg transition-colors ${tab === tabItem.key ? 'bg-white text-primary shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
            {tabItem.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400 text-sm">{t('documents.loadingHistory', 'Cargando historial...')}</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 p-6">

          {/* Tab 1: CV Optimizado */}
          {tab === 'optimizados' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-2">
                <h3 className="text-sm font-bold text-gray-800">{t('documents.optimizedTab.heading', 'CVs Optimizados')}</h3>
                <HelpBadge id="miscvs.optimizados" />
              </div>
              {cvsOptimizados.length === 0
              ? <EmptyState
                  mensaje={t('documents.optimizedTab.emptyMessage', 'Aún no tienes documentos generados.')}
                  cta={t('documents.optimizedTab.emptyCta', 'Crear mi CV ahora')}
                  ruta="/cv-desde-cero"
                />
              : <div className="space-y-4">
                  {cvsOptimizados.map((item, idx) => (
                    <div key={item.id} className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white rounded-2xl hover:shadow-xl transition-all duration-300 ${idx === 0 ? 'border-2 border-primary/30 hover:border-primary/50' : 'border border-gray-100 hover:border-primary/30 hover:shadow-primary/5'}`}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg ${
                            item.subtipo === 'desde_cero'
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                              : 'bg-primary/5 text-primary border border-primary/10'
                          }`}>
                            {item.subtipo === 'desde_cero'
                              ? t('documents.optimizedTab.badgeFromScratch', 'Perfect Resume')
                              : t('documents.optimizedTab.badgeAiOptimized', 'Optimizado con IA')}
                          </span>
                          {idx === 0 && (
                            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg bg-indigo-600 text-white">
                              {t('documents.optimizedTab.baseCvBadge', 'CV Base')}
                            </span>
                          )}
                          {item.metadata?.language && (
                            <span className="text-[10px] font-bold text-gray-400 uppercase bg-gray-50 px-2 py-1 rounded-lg border border-gray-100">
                              {item.metadata.language}
                            </span>
                          )}
                        </div>
                        <p className="text-lg font-bold text-gray-800 truncate group-hover:text-primary transition-colors">
                          {extraerNombre(item.contenido, unnamedCvLabel)}
                        </p>
                        <p className="text-sm text-gray-400 mt-1 flex items-center gap-1.5 font-medium">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {formatFecha(item.created_at, dateLocale)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() => setVistaPrevia({
                            id: item.id,
                            titulo: extraerNombre(item.contenido, unnamedCvLabel),
                            etiqueta: item.subtipo === 'desde_cero'
                              ? t('documents.optimizedTab.badgeFromScratch', 'Perfect Resume')
                              : t('documents.optimizedTab.previewLabelOptimized', 'CV Optimizado'),
                            fecha: item.created_at,
                            contenido: item.contenido,
                          })}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold border border-indigo-200 text-indigo-700 bg-indigo-50/60 hover:bg-indigo-100 rounded-lg px-3 py-1.5 transition-colors"
                        >
                          <Eye size={14} weight="bold" />
                          {t('common.preview', 'Vista previa')}
                        </button>
                        <BotonesDescarga id={item.id} descargando={descargando} onDescargar={handleDescargar} />
                      </div>
                    </div>
                  ))}
                </div>
              }
            </div>
          )}

          {/* Tab Reportes: Infografías + LinkedIn + Entrevistas */}
          {tab === 'reportes' && (
            <div className="space-y-8">

              {/* Sección: Entrevistas simuladas */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                  <h3 className="text-sm font-bold text-gray-800">{t('documents.reportsTab.interviewsHeading', 'Simulaciones de Entrevista')}</h3>
                  <span className="text-[10px] text-gray-400 font-medium">{t('documents.reportsTab.availableDays', '· disponibles 14 días')}</span>
                </div>
                {cvsEntrevistas.length === 0
                ? <EmptyState
                    mensaje={t('documents.reportsTab.interviewsEmpty', 'Aún no tienes reportes de entrevista.')}
                    cta={t('documents.reportsTab.interviewsEmptyCta', 'Practicar entrevista')}
                    ruta="/entrevista"
                  />
                : <div className="space-y-3">
                    {cvsEntrevistas.map(item => {
                      const meta = item.metadata || {}
                      const score = meta.puntuacion
                      const scoreColor = score >= 80 ? 'bg-green-50 text-green-700 border-green-200'
                        : score >= 60 ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-red-50 text-red-600 border-red-200'
                      const interviewTitle = meta.filename || t('documents.reportsTab.interviewTitleFallback', { role: meta.cargo || '', defaultValue: `Entrevista ${meta.cargo || ''}` }).trim()
                      return (
                        <div key={item.id} className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border rounded-2xl transition-all duration-300 ${item.expirado ? 'opacity-50 bg-gray-50 border-gray-200' : 'bg-white border-gray-100 hover:border-primary/30 hover:shadow-lg'}`}>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-primary/5 text-primary border border-primary/10">
                                {t('documents.reportsTab.interviewBadge', { interviewer: meta.entrevistador || 'HR', defaultValue: `Entrevista — ${meta.entrevistador || 'HR'}` })}
                              </span>
                              {typeof score === 'number' && (
                                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border ${scoreColor}`}>
                                  {score} / 100
                                </span>
                              )}
                              {item.expirado
                                ? <span className="text-[10px] font-bold text-gray-400 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">
                                    {t('documents.reportsTab.expired', 'Expirado')}
                                  </span>
                                : item.diasRestantes !== null && (
                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                    {t('documents.reportsTab.daysRemaining', { count: item.diasRestantes, defaultValue: `${item.diasRestantes}d restantes` })}
                                  </span>
                                )
                              }
                            </div>
                            <p className="text-base font-bold text-gray-800 truncate">{interviewTitle}</p>
                            {meta.resumen && <p className="text-xs text-gray-400 mt-1 line-clamp-2">{meta.resumen}</p>}
                            <p className="text-sm text-gray-400 mt-1.5 flex items-center gap-1.5 font-medium">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {formatFecha(item.created_at, dateLocale)}
                            </p>
                          </div>
                          {!item.expirado && (
                            <div className="flex items-center gap-2 flex-wrap shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  let payload = {}
                                  try { payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {}) } catch { /* vacío */ }
                                  setVistaPreviaReporte({
                                    tipo: 'entrevista',
                                    titulo: interviewTitle,
                                    item,
                                    payload,
                                  })
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-xl transition-colors"
                              >
                                <Eye size={15} weight="bold" />
                                {t('documents.reportsTab.viewReport', 'Ver reporte')}
                              </button>
                              <button
                                type="button"
                                onClick={() => descargarEntrevistaPDF(item)}
                                className="px-5 py-2.5 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl inline-flex items-center justify-center gap-1.5 transition-all shadow-sm"
                              >
                                <DownloadSimple size={15} weight="bold" />
                                {t('common.downloadPdf', 'Descargar PDF')}
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                }
              </div>

              {/* Sección: Análisis LinkedIn */}
              {cvsLinkedin.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <LinkedinLogo size={16} weight="fill" className="text-[#0077B5]" />
                    <h3 className="text-sm font-bold text-gray-800">{t('documents.reportsTab.linkedinHeading', 'Análisis de LinkedIn®')}</h3>
                  </div>
                  <div className="space-y-4">
                    {cvsLinkedin.map(item => {
                      const meta = item.metadata || {}
                      const puntaje = meta.puntaje_global
                      const puntajeColor = puntaje >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : puntaje >= 60 ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : puntaje >= 40 ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                      const linkedinTitle = (meta.filename || t('documents.reportsTab.linkedinFallback', 'Informe LinkedIn')).replace(/_/g, ' ').replace(/\.pdf$/i, '')
                      return (
                        <div key={item.id} className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-gray-100 rounded-2xl hover:border-[#0077B5]/40 hover:shadow-xl hover:shadow-blue-50 transition-all duration-300">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-[#0077B5]/5 text-[#0077B5] border border-[#0077B5]/15">
                                {t('documents.reportsTab.linkedinBadge', 'Análisis LinkedIn')}
                              </span>
                              {typeof puntaje === 'number' && (
                                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border ${puntajeColor}`}>{puntaje} / 100</span>
                              )}
                            </div>
                            <p className="text-lg font-bold text-gray-800 truncate group-hover:text-[#0077B5] transition-colors">
                              {linkedinTitle}
                            </p>
                            <p className="text-sm text-gray-400 mt-1 flex items-center gap-1.5 font-medium">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                              {formatFecha(item.created_at, dateLocale)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                let payload = {}
                                try { payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {}) } catch { /* vacío */ }
                                setVistaPreviaReporte({
                                  tipo: 'linkedin',
                                  titulo: linkedinTitle,
                                  item,
                                  payload,
                                })
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#0077B5] bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl transition-colors"
                            >
                              <Eye size={15} weight="bold" />
                              {t('common.preview', 'Vista previa')}
                            </button>
                            <button onClick={() => descargarLinkedinPDF(item)}
                              className="px-6 py-2.5 text-sm font-bold text-white bg-[#0077B5] hover:bg-[#005e8d] rounded-xl flex items-center justify-center min-w-[160px] transition-all shadow-lg shadow-blue-100">
                              {t('common.downloadPdf', 'Descargar PDF')}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Sección: Infografías de Proyecto */}
              {cvsReportes.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <h3 className="text-sm font-bold text-gray-800">{t('documents.reportsTab.infographicHeading', 'Infografía de Autoconocimiento')}</h3>
                  </div>
                  <div className="space-y-4">
                    {cvsReportes.map(item => {
                      const meta = item.metadata || {}
                      return (
                        <div key={item.id} className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-gray-100 rounded-2xl hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                                {t('documents.reportsTab.infographicBadge', 'Infografía')}
                              </span>
                            </div>
                            <p className="text-base font-bold text-gray-800 truncate">{meta.filename || t('documents.reportsTab.infographicFallback', 'Plan de Carrera Ejecutivo.pdf')}</p>
                            <p className="text-sm text-gray-400 mt-1.5 flex items-center gap-1.5 font-medium">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {formatFecha(item.created_at, dateLocale)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                let payload = {}
                                try { payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {}) } catch { /* vacío */ }
                                setVistaPreviaReporte({
                                  tipo: 'infografia',
                                  titulo: meta.filename || t('documents.reportsTab.infographicFallback', 'Plan de Carrera Ejecutivo.pdf'),
                                  item,
                                  payload,
                                })
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-xl transition-colors cursor-pointer"
                            >
                              <Eye size={15} weight="bold" />
                              {t('common.preview', 'Vista previa')}
                            </button>
                            <button
                              type="button"
                              onClick={() => descargarInfografiaPDF(item)}
                              className="px-5 py-2.5 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl inline-flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                            >
                              <DownloadSimple size={15} weight="bold" />
                              {t('common.downloadPdf', 'Descargar PDF')}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Sección: Reportes de Finanzas Personales */}
              {cvsFinanzas.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <h3 className="text-sm font-bold text-gray-800">{t('documents.reportsTab.financeHeading', 'Reporte de Finanzas Personales')}</h3>
                  </div>
                  <div className="space-y-4">
                    {cvsFinanzas.map(item => {
                      const meta = item.metadata || {}
                      let payload = {}
                      try { payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {}) } catch { /* noop */ }
                      return (
                        <div key={item.id} className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-gray-100 rounded-2xl hover:border-teal-300 hover:shadow-xl hover:shadow-teal-50 transition-all duration-300">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
                                {t('documents.reportsTab.financeBadge', 'Finanzas Personales')}
                              </span>
                              {meta.moneda && (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600">{meta.moneda}</span>
                              )}
                            </div>
                            <p className="text-base font-bold text-gray-800 truncate">{meta.filename || t('documents.reportsTab.financeFallback', 'Reporte Finanzas Personales ELVIA.pdf')}</p>
                            <p className="text-sm text-gray-400 mt-1.5 flex items-center gap-1.5 font-medium">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {formatFecha(item.created_at, dateLocale)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => setVistaPreviaReporte({
                                tipo: 'finanzas',
                                titulo: meta.filename || t('documents.reportsTab.financeModalTitle', 'Reporte de Finanzas Personales'),
                                item,
                                payload,
                              })}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl transition-colors"
                            >
                              <Eye size={15} weight="bold" />
                              {t('common.preview', 'Vista previa')}
                            </button>
                            <button onClick={() => descargarReporteFinanzasPDF(item)}
                              className="px-6 py-2.5 text-sm font-bold text-white bg-[#0B1F36] hover:bg-[#133256] rounded-xl flex items-center justify-center gap-2 min-w-[160px] transition-all shadow-sm">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                              {t('common.downloadPdf', 'Descargar PDF')}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Sección: Reportes de Compensación */}
              {cvsReporteComp.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <h3 className="text-sm font-bold text-gray-800">{t('documents.reportsTab.compensationHeading', 'Reporte de Compensación')}</h3>
                  </div>
                  <div className="space-y-4">
                    {cvsReporteComp.map(item => {
                      const meta = item.metadata || {}
                      return (
                        <div key={item.id} className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-gray-100 rounded-2xl hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-50 transition-all duration-300">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {t('documents.reportsTab.compensationBadge', 'Compensación')}
                              </span>
                            </div>
                            <p className="text-base font-bold text-gray-800 truncate">{meta.filename || t('documents.reportsTab.compensationFallback', 'Reporte de Compensacion.pdf')}</p>
                            <p className="text-sm text-gray-400 mt-1.5 flex items-center gap-1.5 font-medium">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {formatFecha(item.created_at, dateLocale)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => setVistaPreviaReporte({
                                tipo: 'compensacion',
                                titulo: meta.filename || t('documents.reportsTab.compensationModalTitle', 'Reporte de Compensación'),
                                item,
                                payload: buildCompensacionPayload(item),
                              })}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-xl transition-colors"
                            >
                              <Eye size={15} weight="bold" />
                              {t('common.preview', 'Vista previa')}
                            </button>
                            <button onClick={() => descargarReporteCompPDF(item)}
                              className="px-6 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl flex items-center justify-center gap-2 min-w-[160px] transition-all shadow-sm">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                              {t('common.downloadPdf', 'Descargar PDF')}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Sección: Plan de Consultoría Independiente */}
              {cvsConsultoria.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                    <h3 className="text-sm font-bold text-gray-800">{t('documents.reportsTab.consultingHeading', 'Plan de Consultoría Independiente')}</h3>
                  </div>
                  <div className="space-y-4">
                    {cvsConsultoria.map(item => {
                      const meta = item.metadata || {}
                      let payload = {}
                      try { payload = typeof item.contenido === 'string' ? JSON.parse(item.contenido) : (item.contenido || {}) } catch { /* vacío */ }
                      return (
                        <div key={item.id} className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-gray-100 rounded-2xl hover:border-teal-300 hover:shadow-xl hover:shadow-teal-50 transition-all duration-300">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
                                {t('documents.reportsTab.consultingBadge', 'Consultoría')}
                              </span>
                            </div>
                            <p className="text-base font-bold text-gray-800 truncate">{meta.filename || t('documents.reportsTab.consultingFallback', 'Plan de Consultoría.pdf')}</p>
                            {payload.resumen_posicionamiento && (
                              <p className="text-xs text-gray-500 mt-1 line-clamp-2">{payload.resumen_posicionamiento}</p>
                            )}
                            <p className="text-sm text-gray-400 mt-1.5 font-medium">{formatFecha(item.created_at, dateLocale)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setVistaPreviaReporte({
                              tipo: 'consultoria',
                              titulo: meta.filename || t('documents.reportsTab.consultingFallback', 'Plan de Consultoría.pdf'),
                              item,
                              payload,
                            })}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-xl transition-colors cursor-pointer shrink-0"
                          >
                            <Eye size={15} weight="bold" />
                            {t('common.preview', 'Vista previa')}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {totalReportes === 0 && (
                <EmptyState
                  mensaje={t('documents.reportsTab.allEmptyMessage', 'Aún no tienes reportes generados.')}
                  cta={t('documents.reportsTab.allEmptyCta', 'Ir al simulador de entrevista')}
                  ruta="/entrevista"
                />
              )}
            </div>
          )}

          {/* Tab 1.5: CV Original */}
          {tab === 'original' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-2">
                <h3 className="text-sm font-bold text-gray-800">{t('documents.originalTab.heading', 'CV Original')}</h3>
                <HelpBadge id="miscvs.original" />
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-600 leading-relaxed">
                {t('documents.originalTab.note', 'Este es el CV que cargaste inicialmente en la plataforma como punto de partida. Si creaste tu CV desde cero, esta pestaña no mostrará documentos.')}
              </div>
              {cvsOriginal.length === 0
              ? <EmptyState
                  mensaje={t('documents.originalTab.emptyMessage', 'Aún no has creado tu CV base.')}
                  cta={t('documents.originalTab.emptyCta', 'Crear mi CV ahora')}
                  ruta="/cv-desde-cero"
                />
              : <div className="space-y-4">
                  {cvsOriginal.map(item => (
                    <div key={item.id} className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-gray-100 rounded-2xl hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-50 transition-all duration-300">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
                            {t('documents.originalTab.badge', 'Documento Inicial')}
                          </span>
                        </div>
                        <p className="text-lg font-bold text-gray-800 truncate group-hover:text-emerald-600 transition-colors">
                          {item.metadata?.filename || extraerNombre(item.contenido, unnamedCvLabel)}
                        </p>
                        <p className="text-sm text-gray-400 mt-1 flex items-center gap-1.5 font-medium">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          {formatFecha(item.created_at, dateLocale)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() => setVistaPrevia({
                            id: item.id,
                            titulo: item.metadata?.filename || extraerNombre(item.contenido, unnamedCvLabel),
                            etiqueta: t('documents.originalTab.badge', 'Documento Inicial'),
                            fecha: item.created_at,
                            contenido: item.contenido,
                          })}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold border border-emerald-200 text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100 rounded-lg px-3 py-1.5 transition-colors"
                        >
                          <Eye size={14} weight="bold" />
                          {t('common.preview', 'Vista previa')}
                        </button>
                        <BotonesDescarga id={item.id} descargando={descargando} onDescargar={handleDescargar} />
                      </div>
                    </div>
                  ))}
                </div>
              }
            </div>
          )}

          {/* Tab 2: Compatibilidades — ordenadas de mayor a menor */}
          {tab === 'compatibilidades' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-2">
                <h3 className="text-sm font-bold text-gray-800">{t('documents.checksTab.heading', 'Compatibilidad con Ofertas')}</h3>
                <HelpBadge id="miscvs.compatibilidades" />
              </div>
              {checks.length === 0
              ? <EmptyState
                  mensaje={t('documents.checksTab.emptyMessage', 'Aún no has verificado compatibilidades.')}
                  cta={t('documents.checksTab.emptyCta', 'Buscar vacantes →')}
                  ruta="/jobs"
                />
              : <>
                  {/* Filtros y acciones */}
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-gray-100">
                    <div className="flex gap-2 flex-wrap">
                      {[
                        { key: 'todos', label: t('documents.checksTab.filterAll', { count: checks.length, defaultValue: `Todas (${checks.length})` }) },
                        { key: 'alto',  label: t('documents.checksTab.filterHigh', { count: checksAlto, defaultValue: `≥ 70% (${checksAlto})` }) },
                        { key: 'bajo',  label: t('documents.checksTab.filterLow', { count: checksBajo, defaultValue: `< 70% (${checksBajo})` }) },
                      ].map(f => (
                        <button key={f.key} onClick={() => setFiltroCompatibilidad(f.key)}
                          className={`text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors ${filtroCompatibilidad === f.key ? 'bg-primary text-white border-primary' : 'text-gray-500 border-gray-200 hover:border-primary hover:text-primary'}`}>
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {seleccionados.size > 0 && (
                      <button onClick={eliminarSeleccionados}
                        className="text-xs font-medium text-red-500 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors">
                        {t('documents.checksTab.deleteSelected', { count: seleccionados.size, defaultValue: `Eliminar seleccionados (${seleccionados.size})` })}
                      </button>
                    )}
                  </div>

                  <div className="space-y-4">
                    {checksFiltrados.map(item => {
                      const { titulo, empresa } = parsearJobKey(item.job_key)
                      const motivos = Array.isArray(item.motivos) ? item.motivos : []
                      const job = item.jobData
                      const esBajo = item.score < 70
                      return (
                        <div key={item.id} className={`p-6 bg-white border rounded-3xl transition-all duration-300 ${seleccionados.has(item.id) ? 'border-primary ring-4 ring-primary/5 bg-primary/[0.02]' : 'border-gray-100 hover:border-gray-200 hover:shadow-lg hover:shadow-gray-200/40'}`}>
                          <div className="flex items-start gap-4">
                            {/* Checkbox for selection */}
                            {esBajo && (
                              <div className="mt-1.5 ring-offset-2">
                                <input type="checkbox" checked={seleccionados.has(item.id)}
                                  onChange={() => toggleSeleccion(item.id)}
                                  className="w-5 h-5 accent-primary rounded-lg cursor-pointer" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap mb-1">
                                    <p className="text-xl font-bold text-slate-800 capitalize leading-tight group-hover:text-primary">{job?.title || titulo}</p>
                                    {job?.via && <span className="text-[10px] font-black text-gray-400 bg-gray-50 border border-gray-200 rounded-lg px-2 py-0.5 tracking-widest uppercase">{job.via}</span>}
                                  </div>
                                  {(job?.company || empresa) && (
                                    <p className="text-base text-slate-500 font-semibold capitalize mb-2">{job?.company || empresa}</p>
                                  )}
                                  <div className="flex items-center gap-4 flex-wrap mb-3">
                                    {job?.location && (
                                      <span className="text-sm text-gray-400 flex items-center gap-1.5 font-medium">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                                        </svg>
                                        {job.location}
                                      </span>
                                    )}
                                    <span className="text-sm text-gray-400 font-medium flex items-center gap-1.5">
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                      </svg>
                                      {formatFecha(item.created_at, dateLocale)}
                                    </span>
                                  </div>
                                  {job?.link && (
                                    <a href={job.link} target="_blank" rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline group">
                                      {t('documents.checksTab.viewOriginalJob', 'Ver vacante original')}
                                      <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
                                      </svg>
                                    </a>
                                  )}
                                </div>
                                <div className="text-right shrink-0 p-3 bg-white border border-gray-100 rounded-2xl shadow-sm min-w-[100px]">
                                  <span className={`text-4xl font-black ${colorScore(item.score)} tracking-tighter`}>{item.score}%</span>
                                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">{t('documents.checksTab.matchRate', 'Match Rate')}</p>
                                </div>
                              </div>
                              {motivos.length > 0 && (
                                <div className="mt-5 p-4 bg-gray-50/50 rounded-2xl border border-gray-100">
                                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">{t('documents.checksTab.highlights', 'Highlights del Análisis')}</p>
                                  <ul className="space-y-2">
                                    {motivos.slice(0, 3).map((m, i) => (
                                      <li key={i} className="text-sm text-slate-600 flex gap-2 font-medium">
                                        <span className="text-primary mt-0.5 font-bold">»</span>{m}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              <div className="mt-6 flex items-center justify-between gap-3">
                                {false && /* botón Adaptar CV eliminado */ null}
                                {esBajo && (
                                  <button onClick={() => eliminarCheck(item.id)}
                                    className="text-sm font-bold text-red-500 hover:text-red-700 transition-colors ml-auto flex items-center gap-1.5 opacity-50 hover:opacity-100">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    {t('common.delete', 'Eliminar')}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {checksBajo > 0 && filtroCompatibilidad !== 'alto' && (
                    <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">
                      <button onClick={() => {
                        const idsBajos = checks.filter(c => c.score < 70).map(c => c.id)
                        setSeleccionados(new Set(idsBajos))
                      }}
                        className="text-xs text-gray-400 hover:text-red-500 transition-colors">
                        {t('documents.checksTab.selectAllLow', 'Seleccionar todas < 70%')}
                      </button>
                    </div>
                  )}
                </>
              }
            </div>
          )}

          {/* Tab 3: CV vs Vacante (Adaptados y No adaptados separados) */}
          {tab === 'match' && (
            <div className="space-y-8">
              <div className="space-y-6">
                <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-2">
                  <h3 className="text-sm font-bold text-gray-800">{t('documents.matchTab.heading', 'CV Adaptados a Vacante')}</h3>
                  <HelpBadge id="miscvs.match" />
                </div>
                {cvsAdaptados.length === 0
                ? <EmptyState
                    mensaje={t('documents.matchTab.emptyMessage', 'Aún no tienes adaptaciones personalizadas.')}
                    cta={t('documents.matchTab.emptyCta', 'Nuevo CV vs Vacante')}
                    ruta="/cv-vs-job"
                  />
                : <div className="space-y-6">
                    {[...cvsAdaptados].sort((a, b) => (b.metadata?.matchScore || 0) - (a.metadata?.matchScore || 0)).map(item => {
                      const jd = item.metadata?.jobData || {}
                      const saved = item.savedJob
                      const score = item.metadata?.matchScore
                      const vacTitle    = saved?.title    || jd.title    || ''
                      const vacCompany  = saved?.company  || jd.company  || jd.empresa || ''
                      const vacLocation = saved?.location || [jd.location, jd.country].filter(Boolean).join(', ') || ''
                      const vacLink     = saved?.link     || jd.link     || ''
                      const vacVia      = saved?.via      || ''
                      const vacSnippet  = saved?.snippet  || ''
                      return (
                        <div key={item.id} className="p-5 sm:p-6 bg-white border border-gray-100 rounded-3xl hover:border-teal-200 hover:shadow-xl hover:shadow-teal-900/5 transition-all duration-300">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
                                  {t('documents.matchTab.badge', 'CV adaptado a vacante')}
                                </span>
                                {item.metadata?.language && (
                                  <span className="text-[10px] font-bold text-gray-500 uppercase bg-gray-50 border border-gray-200 px-2 py-1 rounded-lg">
                                    {item.metadata.language}
                                  </span>
                                )}
                              </div>
                              <p className="text-lg sm:text-xl font-bold text-gray-800 truncate mb-1">{extraerNombre(item.contenido, unnamedCvLabel)}</p>
                              <p className="text-sm text-gray-400 font-medium flex items-center gap-1.5 leading-none">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                {formatFecha(item.created_at, dateLocale)}
                              </p>
                            </div>
                            {score != null && (
                              <div className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl border-2 shrink-0 min-w-[96px] sm:min-w-[120px] ${badgeScore(score)}`}>
                                <span className="text-2xl sm:text-3xl font-black tracking-tighter leading-none mb-1">{score}%</span>
                                <span className="text-[9px] font-bold uppercase tracking-widest opacity-75">{t('documents.matchTab.matchScore', 'Match score')}</span>
                              </div>
                            )}
                          </div>

                          {vacTitle && (
                            <div className="mt-5 border-t border-gray-50 pt-4">
                              <InfoVacante title={vacTitle} company={vacCompany} location={vacLocation}
                                  link={vacLink} via={vacVia} snippet={vacSnippet}
                                  jobText={item.metadata?.jobText || ''} />
                            </div>
                          )}

                          <div className="mt-5 flex items-center justify-end gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setVistaPrevia({
                                id: item.id,
                                titulo: extraerNombre(item.contenido, unnamedCvLabel),
                                etiqueta: t('documents.matchTab.previewLabel', 'CV Adaptado a Vacante'),
                                fecha: item.created_at,
                                contenido: item.contenido,
                                soloSiOptimizado: true,
                                score,
                              })}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold border border-teal-200 text-teal-800 bg-teal-50/70 hover:bg-teal-100 rounded-lg px-3 py-1.5 transition-colors"
                            >
                              <Eye size={14} weight="bold" />
                              {t('common.preview', 'Vista previa')}
                            </button>
                            <BotonesDescarga id={item.id} descargando={descargando} onDescargar={handleDescargar}
                              soloSiOptimizado score={score} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                }
              </div>

              {/* Sección separada: CVs no adaptados */}
              {cvsNoAdaptados.length > 0 && (
                <div className="space-y-4 pt-6 border-t border-slate-200">
                  <h3 className="text-sm font-bold text-slate-800">
                    {t('documents.matchTab.notAdaptedHeading', { count: cvsNoAdaptados.length, defaultValue: `CVs no adaptados (${cvsNoAdaptados.length})` })}
                  </h3>
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs sm:text-sm text-amber-950 leading-relaxed">
                    {t('documents.matchTab.notAdaptedExplanation', 'Estos análisis registraron una compatibilidad menor al 75 % con la vacante o no cumplieron el umbral mínimo para adaptar tu CV. En ELVIA no forzamos ni inventamos experiencia para proteger tu credibilidad ante reclutadores y filtros ATS; usa estas brechas para enfocar tu búsqueda o fortalecer esas competencias.')}
                  </div>
                  <div className="space-y-4">
                    {[...cvsNoAdaptados].sort((a, b) => (b.metadata?.matchScore || 0) - (a.metadata?.matchScore || 0)).map(item => {
                      const jd = item.metadata?.jobData || {}
                      const saved = item.savedJob
                      const score = item.metadata?.matchScore
                      const vacTitle    = saved?.title    || jd.title    || ''
                      const vacCompany  = saved?.company  || jd.company  || jd.empresa || ''
                      const vacLocation = saved?.location || [jd.location, jd.country].filter(Boolean).join(', ') || ''
                      const vacLink     = saved?.link     || jd.link     || ''
                      const vacVia      = saved?.via      || ''
                      const vacSnippet  = saved?.snippet  || ''
                      return (
                        <div key={item.id} className="p-5 bg-slate-50/70 border border-slate-200 rounded-2xl">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-200">
                                  {t('documents.matchTab.notAdaptedBadge', 'No adaptado (< 75%)')}
                                </span>
                                {item.metadata?.language && (
                                  <span className="text-[10px] font-bold text-slate-500 uppercase bg-white border border-slate-200 px-2 py-1 rounded-lg">
                                    {item.metadata.language}
                                  </span>
                                )}
                              </div>
                              <p className="text-base sm:text-lg font-semibold text-slate-800 truncate">
                                {vacTitle || extraerNombre(item.contenido, unnamedCvLabel)}
                              </p>
                              <p className="text-xs text-slate-500 mt-1">{formatFecha(item.created_at, dateLocale)}</p>
                            </div>
                            {score != null && (
                              <div className={`flex flex-col items-center justify-center p-3 rounded-xl border shrink-0 min-w-[88px] ${badgeScore(score)}`}>
                                <span className="text-xl font-black tracking-tight leading-none mb-0.5">{score}%</span>
                                <span className="text-[9px] font-bold uppercase tracking-wider opacity-75">{t('documents.matchTab.matchScore', 'Match score')}</span>
                              </div>
                            )}
                          </div>
                          {vacTitle && (
                            <div className="mt-4 border-t border-slate-200/80 pt-3">
                              <InfoVacante title={vacTitle} company={vacCompany} location={vacLocation}
                                  link={vacLink} via={vacVia} snippet={vacSnippet}
                                  jobText={item.metadata?.jobText || ''} />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* Modal de vista previa inline de CV */}
      {vistaPrevia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('documents.previewModal.ariaLabel', { title: vistaPrevia.titulo, defaultValue: `Vista previa de ${vistaPrevia.titulo}` })}
          onClick={() => setVistaPrevia(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div className="min-w-0">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 mb-1">
                  {vistaPrevia.etiqueta}
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 truncate">{vistaPrevia.titulo}</h2>
                {vistaPrevia.fecha && (
                  <p className="text-xs text-slate-400 mt-0.5">{formatFecha(vistaPrevia.fecha, dateLocale)}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setVistaPrevia(null)}
                aria-label={t('documents.previewModal.closeAria', 'Cerrar vista previa')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors shrink-0"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-xs">
                {vistaPrevia.contenido ? (
                  <HarvardCvPreview contenido={vistaPrevia.contenido} />
                ) : (
                  <p className="text-sm text-slate-400">{t('documents.previewModal.noContent', 'Sin contenido disponible para vista previa.')}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white flex-wrap">
              <button
                type="button"
                onClick={() => setVistaPrevia(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg"
              >
                {t('common.close', 'Cerrar')}
              </button>
              <BotonesDescarga
                id={vistaPrevia.id}
                descargando={descargando}
                onDescargar={handleDescargar}
                soloSiOptimizado={vistaPrevia.soloSiOptimizado}
                score={vistaPrevia.score ?? null}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal de vista previa visual de Reportes (Compensación / Entrevista / LinkedIn) */}
      {vistaPreviaReporte && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('documents.previewModal.ariaLabel', { title: vistaPreviaReporte.titulo, defaultValue: `Vista previa de ${vistaPreviaReporte.titulo}` })}
          onClick={() => setVistaPreviaReporte(null)}
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 bg-slate-50/80">
              <h2 className="text-base font-extrabold text-slate-900 truncate">{vistaPreviaReporte.titulo}</h2>
              <button
                type="button"
                onClick={() => setVistaPreviaReporte(null)}
                aria-label={t('documents.previewModal.closeReportAria', 'Cerrar vista previa del reporte')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors shrink-0"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100/80">
              <div className="mx-auto w-fit shadow-lg rounded-lg overflow-hidden bg-white">
                {vistaPreviaReporte.tipo === 'finanzas' && (
                  <ReporteFinanzasPDF
                    data={vistaPreviaReporte.payload}
                    nombre={vistaPreviaReporte.item?.metadata?.nombre || nombreUsuarioReporte}
                  />
                )}
                {vistaPreviaReporte.tipo === 'compensacion' && (
                  <ReporteCompensacion
                    data={vistaPreviaReporte.payload}
                    nombre={vistaPreviaReporte.item?.metadata?.nombre || nombreUsuarioReporte}
                  />
                )}
                {vistaPreviaReporte.tipo === 'entrevista' && (
                  <ReporteEntrevistaPDF
                    payload={vistaPreviaReporte.payload}
                    metadata={vistaPreviaReporte.item?.metadata || {}}
                    nombre={nombreUsuarioReporte}
                  />
                )}
                {vistaPreviaReporte.tipo === 'linkedin' && (
                  <LinkedinReportePDF
                    analisis={vistaPreviaReporte.payload?.analisis || vistaPreviaReporte.payload}
                    editables={vistaPreviaReporte.payload?.editables || {}}
                    original={vistaPreviaReporte.payload?.original || {}}
                  />
                )}
                {vistaPreviaReporte.tipo === 'infografia' && (
                  <ReporteLaboral embeddedData={vistaPreviaReporte.payload} />
                )}
                {vistaPreviaReporte.tipo === 'consultoria' && (
                  <div className="p-6 max-w-3xl space-y-4">
                    <p className="text-sm text-[#0B1F36] leading-relaxed font-medium">
                      {vistaPreviaReporte.payload?.resumen_posicionamiento}
                    </p>
                    {(vistaPreviaReporte.payload?.temas || []).map((tema, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
                        <p className="text-[11px] font-bold uppercase text-teal-700">#{idx + 1} · {tema.nicho_industria}</p>
                        <h4 className="text-sm font-bold text-[#0B1F36]">{tema.titulo}</h4>
                        <p>{tema.problema_critico}</p>
                        <p className="text-slate-500">{tema.modelo_pricing}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white">
              <button
                type="button"
                onClick={() => setVistaPreviaReporte(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg"
              >
                {t('common.close', 'Cerrar')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (vistaPreviaReporte.tipo === 'compensacion') descargarReporteCompPDF(vistaPreviaReporte.item)
                  else if (vistaPreviaReporte.tipo === 'entrevista') descargarEntrevistaPDF(vistaPreviaReporte.item)
                  else if (vistaPreviaReporte.tipo === 'linkedin') descargarLinkedinPDF(vistaPreviaReporte.item)
                  else if (vistaPreviaReporte.tipo === 'infografia') descargarInfografiaPDF(vistaPreviaReporte.item)
                  else if (vistaPreviaReporte.tipo === 'finanzas') descargarReporteFinanzasPDF(vistaPreviaReporte.item)
                  else if (vistaPreviaReporte.tipo === 'consultoria') {
                    const el = document.querySelector('[role="dialog"] .overflow-auto > div')
                    if (el) generarPdf(el, { filename: vistaPreviaReporte.titulo || 'Plan_Consultoria_ELVIA.pdf', margin: 10, format: 'a4' })
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl transition-all shadow-sm"
              >
                <DownloadSimple size={15} weight="bold" />
                {t('common.downloadPdf', 'Descargar PDF')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
