// ProyectoLaboral.jsx  — Gerente de Proyecto de tu Búsqueda Laboral
// Design: Elms Sans · SaaS Professional · Light mode
import { useState, useEffect, useCallback, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import toast from 'react-hot-toast'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import '../i18n'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { usePlan } from '../context/usePlan'
import { careerProjectApi } from '../features/career-project/api'
import { extractarPerfilCV, descargarCV } from '../services/cvService'
import { generarPdf } from '../utils/pdf'
import ReporteCompensacion from '../components/ReporteCompensacion'
import ReporteLaboral from './ReporteLaboral'
import { renderizarYGuardarReporteFinanzasPDF } from '../features/finance/components/ReporteFinanzasPDF'
import { useTrackEvent } from '../hooks/useTrackEvent'
import { calcPerfilPts, calcularProgreso as calcProgreso, calcularPorPilar } from '../utils/progresoLaboral'
import {
  Brain, CalendarCheck, Toolbox, FileText,
  Heart, CheckSquare, Square,
  ArrowRight, Trophy, Play, Robot,
  LinkedinLogo, FileMagnifyingGlass, MagnifyingGlass,
  Notepad, PlusMinus, Trash, Target, SpinnerGap,
  CheckCircle, ChartLine, Briefcase,
  User, Lock, Sparkle, MicrophoneStage, Books, Kanban,
  BookmarkSimple, Folders, UsersThree, Globe,
  UploadSimple, CheckFat, WarningCircle, X, CaretDown
} from '@phosphor-icons/react'
import HelpBadge from '../components/common/HelpBadge'
import {
  PILARES, PAISES_LATAM, INDICATIVOS, NIVELES_CARGO, INDUSTRIAS_LATAM,
  AREAS_FUNC, TIPOS_TRABAJO, IDIOMAS_LIST, NIVELES_CEFR, NIVELES_EDUCACION,
  MONEDAS_LIST, MONEDAS_US, MEXICO_DETALLE, CIUDADES_SUGERIDAS, ANIOS_EXP,
  COLORES, DIAS, HORARIOS, RECURSOS_DEFAULT,
} from '../features/career-project/constants'
import {
  detectarMoneda, indicativoPorPais, getPrestaciones, soloNumericos,
  formatearMonto, parseMonto, convertirDesdeMXN, sanitizarTexto,
} from '../features/career-project/utils'
import { mergeCompensacionData, normalizarPrestacionesDetalle } from '../features/career-project/compensacion'
import PilarMiPerfil from '../features/career-project/components/PilarMiPerfil'
import DashboardResumen from '../features/career-project/components/DashboardResumen'
import FeaturePreviewGrid from '../features/career-project/components/FeaturePreviewGrid'
import PilarAutoconocimiento from '../features/career-project/components/PilarAutoconocimiento'
import PilarRecursos from '../features/career-project/components/PilarRecursos'
import PilarSemana from '../features/career-project/components/PilarSemana'
import PilarOfertaDeValor from '../features/career-project/components/PilarOfertaDeValor'
import PilarOptimizadorCV from '../features/career-project/components/PilarOptimizadorCV'
import GerenteHero from '../features/career-project/components/GerenteHero'
import PillarFocusSheet from '../features/career-project/components/PillarFocusSheet'
import OnboardingVideoModal, { getIntroSeenKey } from '../features/career-project/components/OnboardingVideoModal'

// ─── Cálculo de progreso ─────────────────────────────────────────────────────
// calcPerfilPts y calcularProgreso importados desde utils/progresoLaboral.js
const calcularProgreso = calcProgreso




// ─── Componente Principal ────────────────────────────────────────────────────

export default function ProyectoLaboral() {
  const { t } = useTranslation('career')
  const { user } = useAuth()
  const { perfil, refreshPerfil, onboardingPendiente, refreshJpData } = useProfile()
  const { isPaidPlan } = usePlan()
  const track = useTrackEvent()
  useEffect(() => { track('page_view', 'proyecto_laboral', { pilar: 'perfil' }) }, [])
  const navigate = useNavigate()
  const location = useLocation()
  const [pilarId, setPilarId] = useState('perfil')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [subStepInfo, setSubStepInfo] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [videoGuideOpen, setVideoGuideOpen] = useState(false)
  const autoOpenedVideoRef = useRef(false)
  const [data, setData] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [justSaved, setJustSaved] = useState(null)  // pilar que acaba de guardarse
  const [modalOfertaIncompleta, setModalOfertaIncompleta] = useState(null) // null | { items, nextPilar }
  const [modalSeccionDesbloqueda, setModalSeccionDesbloqueda] = useState(null) // null | { nextPilarLabel, currentPilarLabel }
  const [weeklyPlanRefreshKey, setWeeklyPlanRefreshKey] = useState(0)

  const getPilarLabel = (id, fallback) => t(`pillars.${id}.label`, fallback || id)

  function ofertaIncompletos(oferta) {
    const o = oferta || {}
    const LABELS = {
      ikigai_amas:     t('offer.questions.ikigai_amas.validationLabel', '¿Qué es lo que AMAS?'),
      ikigai_bueno:    t('offer.questions.ikigai_bueno.validationLabel', '¿Para qué eres BUENO/A?'),
      ikigai_necesita: t('offer.questions.ikigai_necesita.validationLabel', '¿Qué NECESITA el mundo de ti?'),
      ikigai_pagar:    t('offer.questions.ikigai_pagar.validationLabel', '¿Por qué podrían PAGARTE?'),
    }
    const items = []
    if (String(o.oferta_valor||'').trim().length<20) items.push(t('page.validation.offerMin20', 'Tu oferta de valor (mínimo 20 caracteres)'))
    Object.keys(LABELS).forEach(function(k){
      if (String(o[k]||'').trim().length<50) items.push(t('page.validation.ikigaiMin50', { label: LABELS[k], defaultValue: `${LABELS[k]} (mínimo 50 caracteres)` }))
    })
    return items
  }

  function pilarIncompletos(pilar, d) {
    if (pilar==='autoconocimiento') {
      const a = d.autoconocimiento||{}
      const items=[]
      const hasPower = Boolean(a.competencias_v2?.completed_at) || (Array.isArray(a.soft_skills) && a.soft_skills.length>=2)
      if (!Array.isArray(a.hard_skills)||a.hard_skills.length<2)   items.push(t('page.validation.hardSkillsMin2', 'Hard Skills — selecciona al menos 2'))
      if (!hasPower)   items.push(t('page.validation.powerSkillsMin2', 'Competencias 2.0 — completa la evaluación objetiva de Power Skills'))
      return items
    }
    if (pilar==='recursos') {
      if (d.finanzas?.completado || d.finanzas?.optOut) return []
      const rawArr = d.recursos ? (Array.isArray(d.recursos)?d.recursos:(d.recursos.recursos||[])) : []
      const activos = rawArr.filter(function(r){return r.tengo===true}).length
      return activos<1 ? [t('page.validation.financeRequired', 'Guarda tus Finanzas Personales (o elige omitirlas por privacidad)')] : []
    }
    if (pilar==='semana') {
      const bN = Object.values((d.semana&&d.semana.bloques)||{}).filter(Boolean).length
      return bN<1 ? [t('page.validation.scheduleMin1', 'Agrega al menos 1 bloque de horas en tu horario semanal')] : []
    }
    if (pilar==='oferta') { return ofertaIncompletos(d.oferta) }
    return []
  }

  function handleSelectPilar(id, { skipIncompleteCheck = false } = {}) {
    if (sheetOpen && !skipIncompleteCheck && id !== pilarId) {
      const currentIdx = PILARES.findIndex((p) => p.id === pilarId)
      const targetIdx = PILARES.findIndex((p) => p.id === id)
      if (targetIdx > currentIdx) {
        const faltantes = pilarIncompletos(pilarId, data)
        if (faltantes.length > 0) {
          const pilarObjCur = PILARES[currentIdx]
          const pilarLabel = getPilarLabel(pilarId, pilarObjCur?.label || pilarId)
          setModalOfertaIncompleta({ items: faltantes, nextPilar: id, pilarLabel })
          return
        }
      }
    }
    setModalSeccionDesbloqueda(null)
    setSubStepInfo(null)
    setPilarId(id)
    setSheetOpen(true)
    track('page_view', 'proyecto_laboral', { pilar: id })
  }

  const handleCloseSheet = useCallback(() => {
    setSheetOpen(false)
    setDirty(false)
    setSubStepInfo(null)
    setModalSeccionDesbloqueda(null)
  }, [])
  const [cargando,setCargando] = useState(true)  // estado de carga inicial
  const [errorCarga, setErrorCarga] = useState(null)  // error al cargar datos
  const [bannerCvCreada, setBannerCvCreada] = useState(false)  // banner tras guardar CV
  const [generandoPdf, setGenerandoPdf] = useState(false)
  const [infografiaPreview, setInfografiaPreview] = useState(null) // { id, data }
  const [descargandoInfografia, setDescargandoInfografia] = useState(false)
  const infografiaSheetRef = useRef(null)
  const [generandoReporteComp, setGenerandoReporteComp] = useState(false)
  const pilarCardRef         = useRef(null)
  const saveTimeoutRef       = useRef(null)
  const cvAutoPopuladoRef    = useRef(false)
  const reporteCompRef       = useRef(null)

  const handleClickGenerarInfografia = async () => {
    const ofertaCompleta = porPilar?.oferta === 100
    if (pct < 50 && !ofertaCompleta) {
      toast.error(t('page.errors.infographicRequirement', 'Completa al menos el 50% de tu Proyecto Laboral o el 100% de tu Oferta de Valor para generar tu infografía.'))
      return
    }
    await generarInfografia()
  }

  const generarInfografia = async () => {
    setGenerandoPdf(true)
    try {
      const { id } = await careerProjectApi.generarInfografia(user.id)
      const { data: row, error: cvErr } = await careerProjectApi.getReporteLaboral(id)
      if (!cvErr && row?.contenido) {
        const parsed = typeof row.contenido === 'string' ? JSON.parse(row.contenido) : row.contenido
        setInfografiaPreview({ id, data: parsed })
        toast.success(t('page.toasts.infographicSaved', 'Infografía generada y guardada en Mis Documentos → Reportes.'))
      } else {
        navigate(`/reporte-visual/${id}`)
      }
    } catch(e) {
      toast.error(e.message || t('page.errors.infographicFailed', 'No pudimos generar la infografía en este momento.'))
    } finally {
      setGenerandoPdf(false)
    }
  }

  const handleDescargarInfografiaPreview = () => {
    const target = infografiaSheetRef.current?.firstChild || infografiaSheetRef.current
    if (!target || descargandoInfografia) return
    setDescargandoInfografia(true)
    const nombre = (infografiaPreview?.data?.nombreCandidato || t('report.defaultName', 'Ejecutivo')).replace(/\s+/g, '_')
    const prefix = t('report.pdfFilenamePrefix', 'Autoconocimiento')
    generarPdf(target, {
      filename: `${prefix}_${nombre}.pdf`,
      margin: 0,
      quality: 0.97,
      format: 'a4',
      unit: 'mm',
      html2canvas: { scrollY: 0, windowWidth: 794 },
      pagebreak: { mode: ['css', 'legacy'] },
    }).finally(() => setDescargandoInfografia(false))
  }

  // Renderiza un snapshot determinista de ReporteCompensacion offscreen y lo guarda en cv_results
  const renderizarYGuardarReporteComp = async ({ snapshot, subtipo, filename, titulo }) => {
    const nombreReporte = perfil?.nombre || [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || t('page.defaultCandidate', 'Ejecutivo')
    const contenedor = document.createElement('div')
    contenedor.style.position = 'fixed'
    contenedor.style.left = '-9999px'
    contenedor.style.top = '0'
    contenedor.style.zIndex = '-1'
    contenedor.style.pointerEvents = 'none'
    document.body.appendChild(contenedor)

    const root = createRoot(contenedor)
    try {
      await new Promise((resolve) => {
        root.render(
          <ReporteCompensacion
            data={snapshot}
            nombre={nombreReporte}
            titulo={titulo}
          />
        )
        setTimeout(resolve, 350)
      })
      const el = contenedor.firstChild
      if (!el) return
      const pdfBlob = await generarPdf(el, {
        filename, margin: 0, quality: 0.98, format: [794, 1123], unit: 'px', output: 'blob',
      })
      const pdfBase64 = await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onloadend = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(pdfBlob)
      })
      const metadata = { filename, frontend_pdf: true, subtipo, pdf_base64: pdfBase64, nombre: nombreReporte }
      await careerProjectApi.upsertReportePDF(user.id, {
        subtipo,
        contenido: JSON.stringify(snapshot),
        metadata,
      })
    } finally {
      root.unmount()
      if (contenedor.parentNode) document.body.removeChild(contenedor)
    }
  }

  // Reporte de Compensación — usa snapshot fresco (perfil + job_search_profile) sin race condition
  const generarReporteCompensacion = async (freshLp = null, currentData = data) => {
    if (!user) return
    setGenerandoReporteComp(true)
    try {
      const mergedPerfil = freshLp
        ? { ...(perfil || {}), ...freshLp }
        : (perfil || {})
      const mergedJsp = freshLp
        ? {
            ...(currentData || {}),
            perfil: {
              ...(currentData?.perfil || {}),
              salario_monto: freshLp.salario_monto,
              moneda: freshLp.moneda,
              fondo_ahorro_monto: freshLp.fondo_ahorro_monto,
              bonos_extra: freshLp.bonos_extra,
              expectativa_salarial_monto: freshLp.expectativa_salarial_monto,
              expectativa_prestaciones: freshLp.expectativa_prestaciones,
            },
          }
        : (currentData || {})
      const snapshot = mergeCompensacionData(mergedPerfil, mergedJsp)
      await renderizarYGuardarReporteComp({
        snapshot,
        subtipo: 'reporte_compensacion',
        filename: 'Reporte de Compensacion.pdf',
        titulo: t('page.reports.compensation', 'Reporte de Compensación'),
      })
    } catch (e) {
      console.error('Error generando Reporte de Compensación:', e)
    } finally {
      setGenerandoReporteComp(false)
    }
  }

  // Al guardar Finanzas Personales, genera Reporte de Finanzas Personales ELVIA en Mis Documentos
  // y mantiene sincronizado el Reporte de Compensación con los gastos de búsqueda.
  const generarReporteGastos = async (currentData) => {
    if (!user) return
    try {
      const nombreReporte = perfil?.nombre || [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || t('page.defaultParticipant', 'Participante')
      if (currentData?.finanzas && !currentData.finanzas.optOut) {
        await renderizarYGuardarReporteFinanzasPDF({
          userId: user.id,
          nombre: nombreReporte,
          finanzas: currentData.finanzas,
        })
      }
      const snapshot = mergeCompensacionData(perfil || {}, currentData || {})
      await renderizarYGuardarReporteComp({
        snapshot,
        subtipo: 'reporte_compensacion',
        filename: 'Reporte de Compensacion.pdf',
        titulo: t('page.reports.compensation', 'Reporte de Compensación'),
      })
    } catch (e) {
      console.error('Error actualizando reportes financieros:', e)
    }
  }

  // 1. Carga inicial de datos (sessionStorage -> Supabase)
  useEffect(function(){
    if (!user) return
    let mounted = true
    const CACHE_KEY = `jsp_${user.id}`

    const cargarDatos = async () => {
      // Intento desde caché para velocidad máxima
      const cached = sessionStorage.getItem(CACHE_KEY)
      if (cached && mounted) {
        try {
          setData(JSON.parse(cached))
          setCargando(false)
        } catch (e) { console.error('Cache corrupto:', e) }
      }

      // Siempre validar contra la DB si no hay caché o si queremos frescura
      try {
        const { data: res, error } = await careerProjectApi.getJobSearchProfile(user.id)
        if (mounted) {
          if (error) throw error
          if (res?.job_search_profile) {
            setData(res.job_search_profile)
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(res.job_search_profile))
            refreshJpData()
          }
          setCargando(false)
        }
      } catch (err) {
        console.error('Error cargando job_search_profile:', err)
        if (mounted) {
          setErrorCarga(t('page.errors.loadFailed', 'Error al cargar tus datos. Por favor recarga la página.'))
          setCargando(false)
        }
      }
    }

    cargarDatos()
    return () => { mounted = false }
    // Depender de user?.id (no de user) para evitar re-cargar y sobrescribir
    // edits en curso cuando el objeto user cambia de referencia (p.ej. al volver
    // a la pestaña tras un refresh de token de Supabase).
  }, [user?.id])

  // 2. Detectar banner de éxito o pilar objetivo (?pilar=semana|autoconocimiento) y limpiar URL
  useEffect(function(){
    const params = new URLSearchParams(location.search)
    const exito = params.get('exito')
    const targetPilar = params.get('pilar')
    if (exito === 'cv_creada') {
      setBannerCvCreada(true)
      navigate('/proyecto-laboral', { replace: true })
    } else if (targetPilar && ['perfil', 'autoconocimiento', 'recursos', 'semana', 'oferta', 'documentos'].includes(targetPilar)) {
      autoOpenedVideoRef.current = true
      setPilarId(targetPilar)
      setSubStepInfo(null)
      setSheetOpen(true)
      navigate('/proyecto-laboral', { replace: true })
    }
  }, [location.search, navigate])

  // Mostrar video guía automáticamente al entrar si el usuario no marcó "No volver a mostrar"
  useEffect(() => {
    if (cargando || !user?.id || sheetOpen || autoOpenedVideoRef.current) return
    const params = new URLSearchParams(location.search)
    if (params.get('pilar')) return
    autoOpenedVideoRef.current = true
    try {
      if (localStorage.getItem(getIntroSeenKey(user.id)) !== '1') {
        setVideoGuideOpen(true)
      }
    } catch {
      setVideoGuideOpen(true)
    }
  }, [cargando, user?.id, sheetOpen, location.search])

  // 3. Auto-poblar perfil si venimos de crear CV y los datos están listos
  useEffect(function(){
    // Solo actuamos si el banner está activo, no estamos cargando, y no lo hemos hecho ya en esta "instancia"
    if (!bannerCvCreada || cargando || !user || !perfil || cvAutoPopuladoRef.current) return
    
    // El lock se pone inmediatamente
    cvAutoPopuladoRef.current = true

    const cvDatos = data?.cv_datos_originales?.datos
    if (!cvDatos) return

    const updates = {}
    // Solo actualizamos lo que esté vacío para no sobreescribir cambios manuales del usuario
    if (!perfil.nombre1    && cvDatos.nombre)     updates.nombre1    = cvDatos.nombre.trim()
    if (!perfil.apellido1  && cvDatos.apellido)   updates.apellido1  = cvDatos.apellido.trim()
    if (!perfil.nombre2    && cvDatos.nombre2)    updates.nombre2    = cvDatos.nombre2.trim()
    if (!perfil.apellido2  && cvDatos.apellido2)  updates.apellido2  = cvDatos.apellido2.trim()
    if (!perfil.telefono1  && cvDatos.telefono)   updates.telefono1  = cvDatos.telefono.trim()
    if (!perfil.ciudad     && cvDatos.ciudad)     updates.ciudad     = cvDatos.ciudad.trim()
    if (!perfil.pais       && cvDatos.pais)       updates.pais       = cvDatos.pais.trim()
    
    // Indicativo especial
    if (!perfil.indicativo1 && (cvDatos.indicativo || cvDatos.pais)) {
      updates.indicativo1 = cvDatos.indicativo || indicativoPorPais(cvDatos.pais)
    }

    // Idiomas (se guardan en job_search_profile.perfil.idiomas)
    const existingJsp = perfil.job_search_profile || {}
    const existingPerfil = existingJsp.perfil || {}
    if ((!existingPerfil.idiomas || existingPerfil.idiomas.length === 0) && cvDatos.idiomas) {
      // Nota: Aquí actualizamos el objeto job_search_profile completo
      const newJsp = {
        ...existingJsp,
        perfil: {
          ...existingPerfil,
          idiomas: cvDatos.idiomas
        }
      }
      updates.job_search_profile = newJsp
    }

    if (Object.keys(updates).length > 0) {
      console.log('Auto-poblando perfil desde CV...', updates)
      // Limpiar caché de perfil para forzar refresco
      sessionStorage.removeItem(`perfil_lp_${user.id}`)
      careerProjectApi.updatePerfilColumnas(user.id, updates).then(function({ error }){
        if (!error) {
          refreshPerfil() // Refrescar el estado global del perfil
        }
      })
    }
  }, [bannerCvCreada, cargando, user, perfil, data, refreshPerfil])

  const saveData = useCallback(function(nd){
    if (!user) return
    setSaving(true)
    setErrorCarga(null)

    // Sanitizar campos de texto largo antes de guardar (deep-copy oferta para no mutar nd)
    const sanitizedData = { ...nd }
    if (sanitizedData.oferta && sanitizedData.oferta.oferta_valor) {
      sanitizedData.oferta = { ...sanitizedData.oferta, oferta_valor: sanitizarTexto(sanitizedData.oferta.oferta_valor) }
    }

    // Actualizar caché inmediatamente para que al regresar cargue instantáneo
    sessionStorage.setItem(`jsp_${user.id}`, JSON.stringify(sanitizedData))
    return careerProjectApi.saveJobSearchProfile(user.id, sanitizedData)
      .then(function({ error }){
        if (error) throw error
        setSaving(false)
        setDirty(false)
        setSaved(true)
        setTimeout(function(){setSaved(false)},2500)
        refreshJpData()  // sincronizar progreso global en AuthContext
        setWeeklyPlanRefreshKey((k) => k + 1)
        return true
      })
      .catch(function(err){
        console.error('Error guardando datos:', err)
        setSaving(false)
        setErrorCarga(t('page.errors.saveFailed', 'Error al guardar. Intenta nuevamente.'))
        setTimeout(function(){setErrorCarga(null)},5000)
        return false
      })
  },[user])

  // Guarda datos de Mi Perfil directamente en columnas de profiles
  const savePerfil = useCallback(async function(lp, { silent = false } = {}){
    if (!user) return
    // Preservar siempre nombre1 y apellido1 existentes si el estado local/caché viene vacío
    // (evita que un guardado en modo readOnly borre nombre1/apellido1 y dispare /bienvenida).
    const safeNombre1 = lp.nombre1?.trim() || perfil?.nombre1?.trim() || null
    const safeApellido1 = lp.apellido1?.trim() || perfil?.apellido1?.trim() || null
    const safeLp = {
      ...lp,
      nombre1: safeNombre1 || '',
      apellido1: safeApellido1 || '',
    }
    // Actualizar caché inmediatamente para carga instantánea al volver al pilar
    sessionStorage.setItem(`perfil_lp_${user.id}`, JSON.stringify(safeLp))
    setSaving(true)
    const nombreCompleto = [safeNombre1, lp.nombre2, safeApellido1, lp.apellido2].map(s=>(s||'').trim()).filter(Boolean).join(' ')
    const salario_esperado = lp.salario_monto ? `${lp.salario_monto} ${lp.moneda||'MXN'}` : ''
    
    // Check old progress of "perfil" before save
    const oldPorPilar = calcularPorPilar(data, perfil)
    const wasComplete = oldPorPilar.perfil === 100

    const normalizedDetalle = normalizarPrestacionesDetalle(
      lp.pais_prestaciones || lp.pais,
      lp.prestaciones || [],
      lp.prestaciones_detalle || {},
    )
    const { error } = await careerProjectApi.updatePerfilColumnas(user.id, {
      nombre1: safeNombre1,
      nombre2: lp.nombre2?.trim()||null,
      apellido1: safeApellido1,
      apellido2: lp.apellido2?.trim()||null,
      indicativo1: lp.indicativo1||null,
      telefono1: lp.telefono1?.trim()||null,
      email_secundario: lp.email_secundario?.trim()||null,
      pais: lp.pais||null,
      ciudad: lp.ciudad?.trim()||null,
      edad: lp.edad ? parseInt(lp.edad) : null,
      salario_esperado: salario_esperado||null,
      prestaciones: lp.prestaciones||[],
      nombre: nombreCompleto||null,
      // Compensación detallada
      pais_prestaciones: lp.pais_prestaciones||null,
      prestaciones_detalle: normalizedDetalle,
      bono_activo: lp.bono_activo||false,
      bono_tipo: lp.bono_tipo||null,
      bono_esquema: lp.bono_esquema||null,
      bono_frecuencia: lp.bono_frecuencia||null,
      bono_pct: lp.bono_pct||null,
      bono_num_salarios: lp.bono_num_salarios||null,
      bono_monto: lp.bono_monto||null,
      variable_monto: lp.variable_monto||null,
      prestaciones_otros: lp.prestaciones_otros||null,
    })
    setSaving(false)
    if (error) {
      console.error('Error guardando columnas de perfil:', error)
      if (!silent) {
        toast.error(t('page.errors.saveProfileFailed', 'No pudimos guardar algunos campos del perfil. Intenta nuevamente.'))
      }
      return
    }
    if (!error) { 
      setDirty(false)
      setSaved(true); 
      setTimeout(()=>setSaved(false),2500); 
      await refreshPerfil()

      // -- CHECK FOR AUTO-ADVANCE COMPLETION --
      const updatedPerfil = {
        ...perfil,
        ...lp,
        salario_esperado,
        prestaciones: lp.prestaciones||[]
      }
      const pData = data || {}
      const porPilarNew = calcularPorPilar(pData, updatedPerfil)
      const currentIdx  = PILARES.findIndex(function(p){ return p.id === 'perfil' })
      const nextPilar   = PILARES[currentIdx + 1]

      if (porPilarNew.perfil === 100 && nextPilar) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        setModalSeccionDesbloqueda({
          currentPilarLabel: getPilarLabel('perfil', 'Mi Perfil'),
          nextPilarLabel: getPilarLabel(nextPilar.id, nextPilar.label),
          nextPilarId: nextPilar.id,
        })
      } else if (!silent) {
        toast.success(t('page.toasts.profileSaved', 'Perfil guardado'), { duration: 2000 })
      }
    }
  },[user, refreshPerfil, data, perfil])

  const handleCompetenciesCompleted = useCallback(function(syncedAuto){
    setData(prev => {
      const nd = { ...prev, autoconocimiento: syncedAuto }
      try { sessionStorage.setItem(`jsp_${user?.id}`, JSON.stringify(nd)) } catch {}
      return nd
    })
    refreshJpData()
    setWeeklyPlanRefreshKey((k) => k + 1)
  }, [user?.id, refreshJpData])

  const updatePilar = useCallback(function(key,val){
    setDirty(true)
    setData(prev => {
      const merged = (key === 'perfil' && val && typeof val === 'object')
        ? { ...(prev?.perfil || {}), ...val }
        : val
      const nd = { ...prev, [key]: merged }
      saveData(nd)
      return nd
    })
  },[saveData])

  // Callback para PilarMiPerfil: al guardar desde sub-tab Compensación
  // Genera el Reporte de Compensación con el snapshot fresco y muestra el modal
  const handleSaveComp = useCallback(function(freshLp){
    const currentIdx = PILARES.findIndex(function(p){ return p.id === 'perfil' })
    const nextPilar  = PILARES[currentIdx + 1]
    generarReporteCompensacion(freshLp, data)
    if (nextPilar) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      setModalSeccionDesbloqueda({
        currentPilarLabel: t('modals.unlocked.compLabel', 'Mi Perfil — Compensación'),
        nextPilarLabel: getPilarLabel(nextPilar.id, nextPilar.label),
        nextPilarId: nextPilar.id,
        reporteGenerado: t('page.reports.compensation', 'Reporte de Compensación'),
      })
    }
  },[data, perfil])

  const handlePilarSave = useCallback(function(pilarId, updatedPilarData){
    const updatedData = updatedPilarData
      ? (pilarId === 'recursos' && updatedPilarData.finanzas
          ? { ...data, finanzas: updatedPilarData.finanzas, recursos: updatedPilarData.recursos || data.recursos }
          : { ...data, [pilarId]: updatedPilarData })
      : data

    if (updatedPilarData) setData(updatedData)
    setJustSaved(pilarId)
    saveData(updatedData)
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    saveTimeoutRef.current = setTimeout(function(){ setJustSaved(null) }, 2000)

    // Calcular si el pilar recién guardado llegó a 100%
    const porPilarNew = calcularPorPilar(updatedData, perfil)
    track('pilar_saved', 'proyecto_laboral', { pilar: pilarId, pct: porPilarNew[pilarId] })
    const currentIdx  = PILARES.findIndex(function(p){ return p.id === pilarId })
    const nextPilar   = PILARES[currentIdx + 1]

    if (porPilarNew[pilarId] === 100 && nextPilar) {
      // Scroll al top y mostrar modal de sección desbloqueada
      window.scrollTo({ top: 0, behavior: 'smooth' })
      // Si es Finanzas Personales, generar Reporte Financiero ELVIA en Mis Documentos
      const esFinanzas = pilarId === 'recursos'
      if (esFinanzas) setTimeout(() => generarReporteGastos(updatedData), 300)
      setModalSeccionDesbloqueda({
        currentPilarLabel: getPilarLabel(PILARES[currentIdx].id, PILARES[currentIdx].label),
        nextPilarLabel: getPilarLabel(nextPilar.id, nextPilar.label),
        nextPilarId: nextPilar.id,
        reporteGenerado: (esFinanzas && !updatedData?.finanzas?.optOut) ? t('page.reports.personalFinance', 'Reporte de Finanzas Personales ELVIA') : null,
      })
    } else if (porPilarNew[pilarId] === 100) {
      // Último pilar — toast de felicitaciones
      toast.success(t('page.toasts.section100', '¡Sección completada al 100%! 🎉'), { duration: 3000 })
    } else {
      // Guardado parcial — toast simple
      toast.success(t('page.toasts.saved', 'Guardado correctamente'), { duration: 2000 })
    }
  },[data, saveData, perfil])

  const pct      = calcularProgreso(data, perfil)
  const porPilar = calcularPorPilar(data, perfil)
  const [heroVisible, setHeroVisible] = useState(true)

  const handleSaveAndContinue = useCallback(async (nextId) => {
    setDirty(false)
    await saveData(data)
    handleSelectPilar(nextId)
  }, [data, saveData]) // eslint-disable-line react-hooks/exhaustive-deps
  const mostrarHeroCompleto = heroVisible
  const pilarObj = PILARES.find(function(p){return p.id===pilarId})||PILARES[0]
  const col      = COLORES[pilarObj.color]||COLORES.violet
  const PilarIcon= pilarObj.icon

  const pctColor = pct>=70?'text-emerald-600':pct>=40?'text-amber-600':'text-violet-700'

  // Si hay error de carga, mostrar banner
  if (errorCarga && !cargando) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="max-w-md bg-white rounded-2xl shadow-lg p-6 border border-red-200 bg-red-50">
          <WarningCircle size={48} weight="fill" className="text-red-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">{t('page.errors.loadTitle', 'Error al cargar tus datos')}</h2>
          <p className="text-sm text-slate-600 mb-4">{errorCarga}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-bold transition-colors"
          >
            {t('page.errors.reload', 'Recargar página')}
          </button>
        </div>
      </div>
    )
  }

  // Si está cargando, mostrar spinner
  if (cargando) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="text-center">
          <SpinnerGap size={48} className="text-violet-600 animate-spin mx-auto mb-4" />
          <p className="text-slate-600 font-semibold">{t('page.loading', 'Cargando tu información...')}</p>
        </div>
      </div>
    )
  }

  const currentPilarIdx = PILARES.findIndex((p) => p.id === pilarId)
  const prevPilarObj = currentPilarIdx > 0 ? PILARES[currentPilarIdx - 1] : null
  const nextPilarObj = currentPilarIdx >= 0 && currentPilarIdx < PILARES.length - 1 ? PILARES[currentPilarIdx + 1] : null

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-20" style={{fontFamily:"'Elms Sans',sans-serif"}}>

      {/* ══════════ BANNERS DE ESTADO ══════════ */}
      {bannerCvCreada && (
        <div className="bg-emerald-50 border-b border-emerald-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-emerald-800">
              <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0" />
              <span>
                <Trans
                  i18nKey="career:page.cvBanner"
                  defaults="<b>¡Tu CV fue guardada!</b> Hemos pre-llenado tu perfil con la información detectada. Revisa y completa los campos en Mi Perfil."
                  components={{ b: <strong /> }}
                />
              </span>
            </div>
            <button onClick={()=>setBannerCvCreada(false)} className="text-emerald-600 hover:text-emerald-800 shrink-0 cursor-pointer">
              <X size={18} weight="bold" />
            </button>
          </div>
        </div>
      )}
      {errorCarga && (
        <div className="bg-red-50 border-b border-red-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center gap-2 text-sm text-red-700">
              <WarningCircle size={18} weight="fill" />
              <span className="font-semibold">{errorCarga}</span>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ CABECERA COMPACTA ══════════ */}
      <GerenteHero
        generandoPdf={generandoPdf}
        handleClickGenerarInfografia={handleClickGenerarInfografia}
        pct={pct}
        porPilar={porPilar}
        data={data}
        perfil={perfil}
        saved={saved}
        saving={saving}
        onOpenVideoGuide={() => setVideoGuideOpen(true)}
      />

      {/* ══════════ HUB DE 6 CAJAS EN 1 VISTA ══════════ */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        <DashboardResumen
          data={data}
          pct={pct}
          onSelect={(id) => handleSelectPilar(id)}
          perfil={perfil}
          activePilar={pilarId}
          sheetOpen={sheetOpen}
        />

        {/* Feature preview grid — solo mientras onboarding pendiente */}
        {onboardingPendiente && (
          <div className="mt-8 mb-10">
            <FeaturePreviewGrid />
          </div>
        )}
      </div>

      {/* ══════════ HOJA FLOTANTE ENFOCADA (PillarFocusSheet) ══════════ */}
      <PillarFocusSheet
        open={sheetOpen}
        pilar={pilarObj}
        pilarIndex={currentPilarIdx >= 0 ? currentPilarIdx : 0}
        totalPilares={PILARES.length}
        pctPilar={porPilar[pilarId] || 0}
        prevPilar={prevPilarObj}
        nextPilar={nextPilarObj}
        subStepInfo={subStepInfo}
        saving={saving}
        saved={saved}
        hasUnsavedChanges={saving || dirty}
        completionBanner={modalSeccionDesbloqueda}
        onDismissCompletion={() => setModalSeccionDesbloqueda(null)}
        onClose={handleCloseSheet}
        onNavigate={(targetId) => handleSelectPilar(targetId, { skipIncompleteCheck: PILARES.findIndex((p) => p.id === targetId) < currentPilarIdx })}
        onSaveAndContinue={handleSaveAndContinue}
      >
        {pilarId==='perfil' && (
          <PilarMiPerfil
            perfil={perfil}
            extraData={data.perfil}
            onChange={function(v){updatePilar('perfil',v)}}
            onSavePerfil={savePerfil}
            onSaveComp={handleSaveComp}
            saving={saving}
            isPaidPlan={isPaidPlan}
            data={data}
            userId={user?.id}
            pct={pct}
            onSubStepChange={setSubStepInfo}
          />
        )}
        {pilarId==='autoconocimiento' && (
          <PilarAutoconocimiento
            data={data.autoconocimiento}
            perfilData={data.perfil}
            userId={user?.id}
            onChange={function(v){updatePilar('autoconocimiento',v)}}
            onSave={function(v){handlePilarSave('autoconocimiento', v)}}
            onAssessmentComplete={handleCompetenciesCompleted}
            onUpdateCurrentRoleLevel={function(role){ updatePilar('perfil', { nivel_cargo_actual: role }) }}
            justSaved={justSaved==='autoconocimiento'}
            canOpenWeeklyHub={pct>=100}
          />
        )}
        {pilarId==='recursos' && (
          <PilarRecursos
            data={data.recursos}
            finanzasData={data.finanzas}
            onChange={function(v){
              setDirty(true)
              setData(function(prev){ return { ...prev, finanzas: v.finanzas, recursos: v.recursos } })
            }}
            onSave={function(v){handlePilarSave('recursos', v)}}
            justSaved={justSaved==='recursos'}
            saving={saving}
            pais={perfil?.pais_prestaciones || perfil?.pais || ''}
            onSubStepChange={setSubStepInfo}
          />
        )}
        {pilarId==='semana' && (
          <PilarSemana
            data={data.semana}
            onChange={function(v){updatePilar('semana',v)}}
            onSave={function(v){handlePilarSave('semana', v)}}
            justSaved={justSaved==='semana'}
            refreshKey={weeklyPlanRefreshKey}
            hideEmbeddedWeeklyPlan
            onboardingNotice={t('schedule.onboardingNotice', 'Más adelante podrás gestionar tu rutina y seguimiento de brechas directamente en la sección Brechas y Horario (los cambios se sincronizan automáticamente con tu perfil).')}
          />
        )}
        {pilarId==='oferta' && (
          <PilarOfertaDeValor
            data={data.oferta}
            onChange={function(v){updatePilar('oferta',v)}}
            onSave={function(v){handlePilarSave('oferta', v)}}
            justSaved={justSaved==='oferta'}
            contexto={{hard_skills:data?.autoconocimiento?.hard_skills||[],soft_skills:data?.autoconocimiento?.soft_skills||[],niveles_cargo:data?.perfil?.niveles_cargo||[],areas:data?.perfil?.areas||[]}}
            userId={user?.id}
            onSubStepChange={setSubStepInfo}
            canNavigateGated={pct>=100}
            onAssessmentComplete={function(res){
              if (res?.ikigaiSummary) {
                setData(function(prev){
                  const base = prev || {}
                  return {
                    ...base,
                    oferta: { ...(base.oferta || {}), ikigai_v2: res.ikigaiSummary },
                  }
                })
              }
            }}
          />
        )}
        {pilarId==='documentos' && <PilarOptimizadorCV pct={pct} />}
      </PillarFocusSheet>

      {/* ── Modal: navegación con sección incompleta ── */}
      {modalOfertaIncompleta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{backgroundColor:'rgba(15,10,40,0.55)', backdropFilter:'blur(4px)'}}
          onClick={function(e){ if(e.target===e.currentTarget) setModalOfertaIncompleta(null) }}
        >
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-rose-500 to-rose-600 rounded-t-3xl flex items-center gap-3">
              <WarningCircle size={24} className="text-white" weight="fill"/>
              <div>
                <h2 className="text-white font-bold text-base leading-tight">{t('page.modals.incomplete.title', 'Sección incompleta')}</h2>
                <p className="text-rose-100 text-xs mt-0.5">{t('page.modals.incomplete.subtitle', { label: modalOfertaIncompleta.pilarLabel, defaultValue: `${modalOfertaIncompleta.pilarLabel} tiene campos sin completar` })}</p>
              </div>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm text-slate-600 mb-4">{t('page.modals.incomplete.body', 'Si sales ahora, tu progreso no llegará al 100%. Faltan:')}</p>
              <ul className="space-y-2 mb-6">
                {modalOfertaIncompleta.items.map(function(item, i){
                  return (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-600 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">!</span>
                      {item}
                    </li>
                  )
                })}
              </ul>
              <div className="flex gap-3">
                <button
                  onClick={function(){ setModalOfertaIncompleta(null) }}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  {t('page.modals.incomplete.back', 'Volver a completar')}
                </button>
                <button
                  onClick={function(){
                    const next = modalOfertaIncompleta.nextPilar
                    setModalOfertaIncompleta(null)
                    handleSelectPilar(next, { skipIncompleteCheck: true })
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
                >
                  {t('page.modals.incomplete.leaveAnyway', 'Salir de todas formas')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Sección Desbloqueada con Éxito (solo fuera de la hoja flotante) ── */}
      {!sheetOpen && modalSeccionDesbloqueda && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{backgroundColor:'rgba(15,10,40,0.55)', backdropFilter:'blur(4px)'}}
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-6 py-5 bg-indigo-600 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Trophy size={20} className="text-white" weight="fill"/>
              </div>
              <div>
                <h2 className="text-white font-bold text-base leading-tight">{t('page.modals.unlocked.title', '¡Sección completada!')}</h2>
                <p className="text-indigo-200 text-xs mt-0.5">{modalSeccionDesbloqueda.currentPilarLabel}</p>
              </div>
            </div>
            <div className="px-6 py-6">
              {modalSeccionDesbloqueda.reporteGenerado && (
                <div className="flex gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 mb-4">
                  <span className="text-emerald-500 shrink-0 mt-0.5">📄</span>
                  <div>
                    <p className="text-xs font-bold text-emerald-800">{t('page.modals.unlocked.reportGenerated', { report: modalSeccionDesbloqueda.reporteGenerado, defaultValue: `Tu ${modalSeccionDesbloqueda.reporteGenerado} fue generado` })}</p>
                    <p className="text-xs text-emerald-700 mt-0.5 leading-relaxed">
                      <Trans
                        i18nKey="career:page.modals.unlocked.reportLocation"
                        defaults="Lo encontrarás en <b>Mis Documentos → Reportes</b>. Puedes regresar a actualizar esta sección cuando quieras."
                        components={{ b: <strong /> }}
                      />
                    </p>
                  </div>
                </div>
              )}
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                {t('page.modals.unlocked.nextPrompt', 'Ahora dirígete a la siguiente sección desbloqueada:')}
              </p>
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 mb-4">
                <p className="text-indigo-700 font-bold text-sm">→ {modalSeccionDesbloqueda.nextPilarLabel}</p>
              </div>
              <p className="text-xs text-slate-400 mb-5">
                {t('page.modals.unlocked.motto', 'No podemos perder tiempo. ¡Vamos con el mínimo viable profesional!')}
              </p>
              <button
                onClick={function(){
                  const nextId = modalSeccionDesbloqueda.nextPilarId
                  setModalSeccionDesbloqueda(null)
                  handleSelectPilar(nextId)
                }}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                {t('page.modals.unlocked.goTo', { label: modalSeccionDesbloqueda.nextPilarLabel, defaultValue: `Ir a ${modalSeccionDesbloqueda.nextPilarLabel} →` })}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Vista Previa de Infografía Ejecutiva (sin abandonar Proyecto Laboral) */}
      {infografiaPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('page.modals.infographicPreview.title', 'Vista previa — Infografía Ejecutiva')}
          onClick={() => setInfografiaPreview(null)}
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100 bg-slate-50/80">
              <div>
                <h2 className="text-base font-extrabold text-[#0B1F36]">
                  {t('page.modals.infographicPreview.title', 'Vista previa — Infografía Ejecutiva')}
                </h2>
                <p className="text-xs text-[#4A5B6D] mt-0.5">
                  {t('page.modals.infographicPreview.savedNote', 'Guardada automáticamente en Mis Documentos → Reportes para descargarla cuando la necesites.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInfografiaPreview(null)}
                aria-label={t('page.modals.infographicPreview.close', 'Cerrar vista previa')}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer shrink-0"
              >
                <X size={18} weight="bold" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-100/80">
              <div ref={infografiaSheetRef} className="mx-auto w-fit shadow-lg rounded-lg overflow-hidden bg-white">
                <ReporteLaboral embeddedData={infografiaPreview.data} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white flex-wrap">
              <button
                type="button"
                onClick={() => setInfografiaPreview(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-2 rounded-lg cursor-pointer"
              >
                {t('page.modals.infographicPreview.close', 'Cerrar')}
              </button>
              <button
                type="button"
                onClick={handleDescargarInfografiaPreview}
                disabled={descargandoInfografia}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0B1F36] hover:bg-[#133252] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {descargandoInfografia
                  ? t('report.generating', 'Generando…')
                  : t('report.downloadPdf', 'Descargar PDF')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal explicativo de bienvenida / guía anclada */}
      <OnboardingVideoModal
        open={videoGuideOpen}
        userId={user?.id}
        onClose={() => setVideoGuideOpen(false)}
      />

      {/* Componente oculto de vista sincronizada del Reporte de Compensación */}
      <div style={{ position: 'fixed', left: '-9999px', top: 0, zIndex: -1, pointerEvents: 'none' }}>
        <ReporteCompensacion
          reporteRef={reporteCompRef}
          data={mergeCompensacionData(perfil || {}, data || {})}
          nombre={perfil?.nombre || [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || t('page.defaultCandidate', 'Ejecutivo')}
        />
      </div>


    </div>
  )
}
