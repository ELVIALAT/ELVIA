import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { useLocale } from '../context/LocaleStore'
import { useCV } from '../context/CVContext'
import { optimizarCV, descargarCV, obtenerInfografia } from '../services/cvService'
import { useTrackEvent } from '../hooks/useTrackEvent'
import CVInfographic from '../components/cv/CVInfographic'
import { cvApi } from '../features/cv/api'
import FileUpload from '../components/common/FileUpload'
import LanguageSelector from '../components/common/LanguageSelector'
import EmailField from '../components/common/EmailField'
import Button from '../components/common/Button'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import { FileMagnifyingGlass } from '@phosphor-icons/react'

const LABEL_IDIOMA = { es: 'Español', en: 'Inglés', pt: 'Portugués' }

const ATS_SECCIONES = [
  {
    key: 'estructura', label: 'Estructura',
    checks: [
      { id: 'resumen',     label: 'Resumen / objetivo ejecutivo',  test: t => /resumen|perfil\s+profesional|objetivo|summary|profile/i.test(t) },
      { id: 'experiencia', label: 'Sección de experiencia laboral', test: t => /experiencia|experience|work\s+history/i.test(t) },
      { id: 'educacion',   label: 'Sección de educación',           test: t => /educaci[oó]n|education|formaci[oó]n/i.test(t) },
      { id: 'habilidades', label: 'Sección de habilidades',         test: t => /habilidades|skills|competencias|aptitudes/i.test(t) },
    ],
  },
  {
    key: 'contacto', label: 'Datos de contacto',
    checks: [
      { id: 'email',    label: 'Email de contacto',  test: t => /[\w.\-]+@[\w.\-]+\.\w{2,}/i.test(t) },
      { id: 'telefono', label: 'Teléfono',            test: t => /(\+?\d[\d\s\-(). ]{7,}\d)/i.test(t) },
      { id: 'linkedin', label: 'LinkedIn URL',        test: t => /linkedin\.com\//i.test(t) },
    ],
  },
  {
    key: 'contenido', label: 'Contenido',
    checks: [
      { id: 'numeros',  label: 'Resultados medibles (%, $, cantidades)', test: t => /\d+\s*%|\$\s*[\d,.]+|\d+\s*(personas|empleados|usuarios|clientes|millones|proyectos)/i.test(t) },
      { id: 'longitud', label: 'Longitud adecuada (estimado ≤ 2 pág.)',  test: t => t.length < 7500 },
      { id: 'cliches',  label: 'Sin clichés ("proactivo", "team player")', test: t => !/(proactivo|team player|apasionado\s+por|trabajo\s+en\s+equipo\s+y)/i.test(t) },
    ],
  },
  {
    key: 'formato', label: 'Formato ATS',
    checks: [
      { id: 'fechas',  label: 'Fechas de experiencia detectadas',        test: t => /(20\d{2}|19\d{2})/i.test(t) },
      { id: 'tablas',  label: 'Sin tablas ASCII (problemáticas en ATS)', test: t => !/\|\s*[-–]+\s*\|/.test(t) },
    ],
  },
]

const semaforoSeccion = (checks, texto) => {
  const pasados = checks.filter(c => c.test(texto)).length
  const pct = pasados / checks.length
  if (pct >= 0.8) return { dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', statusKey: 'complete', label: 'Completa' }
  if (pct >= 0.5) return { dot: 'bg-amber-400',   text: 'text-amber-700',   bg: 'bg-amber-50',   statusKey: 'incomplete', label: 'Incompleta' }
  return            { dot: 'bg-red-500',     text: 'text-red-700',     bg: 'bg-red-50',     statusKey: 'needsWork', label: 'Necesita trabajo' }
}

const formatFecha = (iso, dateLocale = 'es-MX') => {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString(dateLocale, { day: '2-digit', month: 'short', year: 'numeric' })
}

const nombreCV = (cv, fallback = 'CV optimizado') => {
  const linea = cv.contenido?.split('\n').find(l => l.trim().length > 2)?.trim()
  return linea || fallback
}

export default function CVOptimizer() {
  const { t } = useTranslation('cv')
  const { locale } = useLocale()
  const dateLocale = locale === 'en' ? 'en-US' : 'es-MX'
  const { user, loading: authLoading } = useAuth()
  const { refreshUsage, perfil, featuresDesbloqueadas } = useProfile()
  const { cvArchivo, setCvArchivo, setResultadoOptimize, resultadoOptimize } = useCV()
  const navigate = useNavigate()
  const track = useTrackEvent()
  useEffect(() => { track('page_view', 'cv_optimizer') }, [])

  const [language, setLanguage]           = useState('')
  const [loading, setLoading]             = useState(false)
  const [error, setError]                 = useState('')
  const [tabActiva, setTabActiva]         = useState('cv')
  const [cvsExistentes, setCvsExistentes] = useState([])
  const [descargando, setDescargando]         = useState({})
  const [cargandoPerfil, setCargandoPerfil]   = useState(false)
  const [vistaInfografia, setVistaInfografia] = useState(false)
  const [datosInfografia, setDatosInfografia] = useState(null)
  const [cargandoInfografia, setCargandoInfografia] = useState(false)
  // null = sin decidir, 'perfil' = usar CV del perfil, 'nuevo' = subir nuevo
  const [cvDecision, setCvDecision] = useState(null)
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  if (authLoading) return null

  if (!featuresDesbloqueadas) {
    return (
      <FeatureLocked
        titulo={t('optimizer.locked.title', 'Optimizador de CV')}
        descripcion={t('optimizer.locked.description', 'Crea una versión de tu CV de alto impacto con formato Harvard, optimizada para ATS y revisada por nuestra IA.')}
        icono={<FileMagnifyingGlass size={44} weight="light" />}
      />
    )
  }

  // Cargar CVs optimizados existentes del usuario (excluyendo infografías JSON)
  useEffect(() => {
    if (!user) return
    cvApi.getOptimizedCVs(user.id)
      .then(({ data }) => {
        const filtrados = (data || []).filter(cv => {
          if (cv.contenido && cv.contenido.trim().startsWith('{')) return false;
          return true;
        });
        setCvsExistentes(filtrados);
      })
  }, [user])

  const toggleInfografia = async () => {
    if (vistaInfografia) { setVistaInfografia(false); return }
    if (!datosInfografia && resultadoOptimize?.id) {
      setCargandoInfografia(true)
      try {
        const datos = await obtenerInfografia(resultadoOptimize.id)
        setDatosInfografia(datos)
      } catch {
        // Si falla, no bloqueamos — simplemente no mostramos la infografía
      } finally {
        setCargandoInfografia(false)
      }
    }
    setVistaInfografia(true)
  }

  const handleDescargar = async (id, fmt) => {
    setDescargando(d => ({ ...d, [id]: fmt }))
    await descargarCV(id, fmt)
    setDescargando(d => ({ ...d, [id]: null }))
  }

  // Carga el CV guardado en Storage desde el onboarding
  const usarCvDePerfil = async () => {
    if (!perfil?.cv_path) return
    setCargandoPerfil(true)
    setError('')
    try {
      const { data, error: dlErr } = await cvApi.downloadCVFile(perfil.cv_path)
      if (dlErr) throw dlErr
      const ext      = perfil.cv_path.split('.').pop()
      const mimeMap  = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
      const file     = new File([data], perfil.cv_filename || `cv.${ext}`, { type: mimeMap[ext] || 'application/octet-stream' })
      setCvArchivo(file)
      setCvDecision('perfil')
    } catch (err) {
      setError(t('optimizer.errors.profileLoadFailed', 'No se pudo cargar el CV del perfil. Sube el archivo manualmente.'))
      setCvDecision('nuevo')
    } finally {
      setCargandoPerfil(false)
    }
  }

  const handleOptimizarClick = () => {
    if (!cvArchivo) return setError(t('optimizer.errors.selectFileFirst', 'Selecciona un archivo primero'))
    if (cvsExistentes.length > 0) {
      setShowConfirmModal(true)
    } else {
      analizar()
    }
  }

  const analizar = async () => {
    if (!cvArchivo) return setError(t('optimizer.errors.selectFileFirst', 'Selecciona un archivo primero'))
    if (!user)      return navigate('/auth')

    setShowConfirmModal(false)
    setLoading(true)
    setError('')
    track('feature_used', 'cv_optimizer', { language })
    try {
      const data = await optimizarCV(cvArchivo, language)
      if (data.error) {
        if (data.error === 'LIMIT_REACHED') setError(t('optimizer.errors.limitReached', 'Agotaste tus análisis gratuitos. Suscríbete para continuar.'))
        else if (data.error === 'ACCOUNT_SUSPENDED') setError(t('optimizer.errors.accountSuspended', 'Tu cuenta ha sido suspendida. Contacta a soporte.'))
        else setError(data.error)
        return
      }

      // Limpieza de historial: Conservar máximo los últimos 5 CVs en total para no saturar la BD (y se mantienen visibles en Mis CVs)
      const nuevosCVs = [ {id: data.id}, ...cvsExistentes ]
      if (nuevosCVs.length > 5) {
        const aEliminar = nuevosCVs.slice(5).map(c => c.id) // Todos a partir del sexto
        await cvApi.deleteCVs(aEliminar)
      }

      // Recargar lista de CVs existentes (excluyendo infografías JSON)
      const { data: actualizados } = await cvApi.getOptimizedCVs(user.id)

      const filtradosActualizados = (actualizados || []).filter(cv => {
        if (cv.contenido && cv.contenido.trim().startsWith('{')) return false;
        return true;
      });
      setCvsExistentes(filtradosActualizados)
      setResultadoOptimize(data)
      setTabActiva('cv')
      refreshUsage()
    } catch (err) {
      setError(err.message || t('optimizer.errors.serverConnection', 'Error al conectar con el servidor'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 relative">

      {/* Encabezado */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          {t('optimizer.header.title', 'CV Optimizer')}
          <HelpBadge id="cvoptimizer.main" />
        </h1>
        <p className="text-gray-500">
          {t('optimizer.header.subtitle', 'Sube tu CV y obtén una versión optimizada en formato Harvard. Sin inventar información.')}
        </p>
      </div>

      {/* CVs optimizados existentes */}
      {cvsExistentes.length > 0 && (
        <div className="card mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-900">{t('optimizer.existing.title', 'Tus CVs optimizados')}</h2>
            <button onClick={() => navigate('/mis-cvs')}
              className="text-xs text-primary font-medium hover:underline">
              {t('optimizer.existing.viewAllLink', 'Ver todos en Mis documentos →')}
            </button>
          </div>
          <div className="space-y-3">
            {cvsExistentes.map(cv => (
              <div key={cv.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {nombreCV(cv, t('optimizer.existing.fallbackName', 'CV optimizado'))}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {cv.metadata?.language && (
                      <span className="text-xs bg-purple-50 text-purple-600 border border-purple-100 rounded-full px-2 py-0.5">
                        {t(`languages.${cv.metadata.language}`, LABEL_IDIOMA[cv.metadata.language] || cv.metadata.language)}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">{formatFecha(cv.created_at, dateLocale)}</span>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => handleDescargar(cv.id, 'pdf')} disabled={!!descargando[cv.id]}
                    className="text-xs border border-gray-300 text-gray-600 hover:border-primary hover:text-primary rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50">
                    {descargando[cv.id] === 'pdf' ? '...' : t('common.downloadPdfShort', '↓ PDF')}
                  </button>
                  <button onClick={() => handleDescargar(cv.id, 'word')} disabled={!!descargando[cv.id]}
                    className="text-xs border border-gray-300 text-gray-600 hover:border-primary hover:text-primary rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50">
                    {descargando[cv.id] === 'word' ? '...' : t('common.downloadWordShort', '↓ Word')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload */}
      <div className="card mb-6">
        <h2 className="text-base font-semibold text-gray-900 mb-1">
          {cvsExistentes.length > 0
            ? t('optimizer.upload.titleNew', 'Subir nuevo CV')
            : t('optimizer.upload.titleFirst', 'Sube tu CV')}
        </h2>
        <p className="text-sm text-gray-400 mb-5">{t('optimizer.upload.formatsHint', 'PDF, DOC o DOCX — máx. 5MB')}</p>

        {/* Pregunta: ¿usar CV del perfil? — se muestra solo si hay CV guardado, aún no se ha decidido y NO hay CVs optimizados */}
        {perfil?.cv_path && cvDecision === null && cvsExistentes.length === 0 ? (
          <div className="mb-2 p-5 bg-primary/5 border border-primary/20 rounded-2xl">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xl">📄</span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800">
                  {t('optimizer.upload.profilePromptTitle', 'Tienes un CV guardado en tu perfil')}
                </p>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {perfil.cv_filename || t('optimizer.upload.profileFallbackName', 'CV de mi perfil')}
                </p>
              </div>
            </div>
            <p className="text-sm text-gray-700 mb-4">
              {t('optimizer.upload.profilePromptQuestion', '¿Quieres optimizar ese CV o prefieres subir uno diferente?')}
            </p>
            <div className="flex gap-3">
              <button
                onClick={usarCvDePerfil}
                disabled={cargandoPerfil}
                className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50">
                {cargandoPerfil ? t('common.loading', 'Cargando...') : t('optimizer.upload.useProfileCv', 'Sí, usar este CV')}
              </button>
              <button
                onClick={() => setCvDecision('nuevo')}
                disabled={cargandoPerfil}
                className="flex-1 border border-gray-300 text-gray-700 text-sm font-semibold py-2.5 rounded-xl hover:border-primary hover:text-primary transition-colors disabled:opacity-50">
                {t('optimizer.upload.uploadAnother', 'No, subir otro')}
              </button>
            </div>
          </div>
        ) : null}

        {/* CV cargado del perfil — resumen */}
        {cvDecision === 'perfil' && cvArchivo && (
          <div className="mb-4 flex items-center justify-between gap-3 p-3 bg-primary/5 border border-primary/20 rounded-xl">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-primary text-base shrink-0">📄</span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate">{cvArchivo.name}</p>
                <p className="text-xs text-gray-400">{t('optimizer.upload.loadedFromProfile', 'CV cargado desde tu perfil')}</p>
              </div>
            </div>
            <button
              onClick={() => { setCvArchivo(null); setCvDecision('nuevo') }}
              className="shrink-0 text-xs text-gray-400 hover:text-red-500 border border-gray-200 rounded-lg px-3 py-1.5 transition-colors">
              {t('common.change', 'Cambiar')}
            </button>
          </div>
        )}

        {/* Upload normal — solo si decidió subir nuevo, no hay CV en perfil, o ya tiene historial previo */}
        {(cvDecision === 'nuevo' || !perfil?.cv_path || cvsExistentes.length > 0) && (
          <FileUpload onFileSelect={setCvArchivo} archivoActual={cvArchivo} />
        )}

        <div className="mt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-5 border-t border-gray-100">
          <LanguageSelector value={language} onChange={setLanguage} />
          <Button onClick={handleOptimizarClick} loading={loading} disabled={!cvArchivo}>
            {loading ? t('common.analyzing', 'Analizando...') : t('optimizer.upload.optimizeCta', 'Optimizar CV →')}
          </Button>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 flex gap-2">
            <span className="shrink-0">⚠️</span>{error}
          </div>
        )}

        {!user && (
          <div className="mt-4 p-4 bg-amber-50 border border-amber-100 rounded-xl text-sm text-amber-700 flex gap-2">
            <span className="shrink-0">🔒</span>
            <span>
              <Trans
                i18nKey="cv:optimizer.upload.authRequired"
                defaults="Necesitas <authLink>iniciar sesión</authLink> para analizar tu CV."
                components={{
                  authLink: <button onClick={() => navigate('/auth')} className="underline font-semibold" />,
                }}
              />
            </span>
          </div>
        )}
      </div>

      {/* Resultado */}
      {resultadoOptimize && (
        <div className="card">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-6 border-b border-gray-100">
            <div>
              <h2 className="text-base font-semibold text-gray-900">{t('optimizer.result.title', 'Tu CV optimizado')}</h2>
              <p className="text-sm text-gray-400">{t('optimizer.result.subtitle', 'Listo para descargar o enviar')}</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={() => descargarCV(resultadoOptimize.id, 'pdf')}>
                {t('common.downloadPdfShort', '↓ PDF')}
              </Button>
              <Button variant="outline" onClick={() => descargarCV(resultadoOptimize.id, 'word')}>
                {t('common.downloadWordShort', '↓ Word')}
              </Button>
              <button
                onClick={toggleInfografia}
                disabled={cargandoInfografia}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-xl border transition-all ${
                  vistaInfografia
                    ? 'bg-primary text-white border-primary'
                    : 'border-gray-300 text-gray-700 hover:border-primary hover:text-primary'
                } disabled:opacity-50`}
              >
                {cargandoInfografia ? (
                  <><span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full" /> {t('common.generating', 'Generando...')}</>
                ) : (
                  <>{vistaInfografia ? t('optimizer.result.textView', '📄 Vista Texto') : t('optimizer.result.infographicView', '🎨 Vista Infográfica')}</>
                )}
              </button>
              <Button onClick={() => navigate('/cv-vs-job')}>{t('optimizer.result.cvVsJobCta', 'CV vs Vacante →')}</Button>
            </div>
          </div>

          {/* Vista Infográfica */}
          {vistaInfografia && datosInfografia && (
            <div className="mb-6 overflow-x-auto">
              <CVInfographic
                datos={datosInfografia}
                watermark={resultadoOptimize.watermark}
              />
            </div>
          )}

          {/* Tabs — solo visibles en vista texto */}
          {!vistaInfografia && <div className="flex gap-6 mb-6 border-b border-gray-100 overflow-x-auto">
            {[
              { key: 'cv',              label: t('optimizer.result.tabs.cv', 'CV Optimizado') },
              { key: 'cambios',         label: t('optimizer.result.tabs.changes', { count: resultadoOptimize.changes?.length || 0, defaultValue: `Cambios (${resultadoOptimize.changes?.length || 0})` }) },
              { key: 'recomendaciones', label: t('optimizer.result.tabs.recommendations', { count: resultadoOptimize.recommendations?.length || 0, defaultValue: `Recomendaciones (${resultadoOptimize.recommendations?.length || 0})` }) },
              ...(resultadoOptimize.weakBullets?.length > 0 ? [{ key: 'bullets', label: t('optimizer.result.tabs.weakBullets', { count: resultadoOptimize.weakBullets.length, defaultValue: `Bullets mejorados (${resultadoOptimize.weakBullets.length})` }) }] : []),
              { key: 'checklist',       label: t('optimizer.result.tabs.checklist', 'Checklist ATS') },
            ].map((tab) => (
              <button key={tab.key} onClick={() => setTabActiva(tab.key)}
                className={`pb-3 text-sm font-medium border-b-2 transition-all -mb-px ${
                  tabActiva === tab.key ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-700'
                }`}>
                {tab.label}
              </button>
            ))}
          </div>}

          {!vistaInfografia && tabActiva === 'cv' && (
            <pre className="whitespace-pre-wrap font-mono text-sm text-gray-700 bg-gray-50 rounded-xl p-6 leading-relaxed max-h-[600px] overflow-y-auto border border-gray-100">
              {resultadoOptimize.optimizedCV}
            </pre>
          )}
          {!vistaInfografia && tabActiva === 'cambios' && (
            <ul className="space-y-1">
              {resultadoOptimize.changes?.map((c, i) => (
                <li key={i} className="flex gap-3 text-sm text-gray-700 py-2.5 border-b border-gray-50 last:border-0">
                  <span className="text-teal shrink-0 font-bold mt-0.5">✓</span><span>{c}</span>
                </li>
              ))}
            </ul>
          )}
          {!vistaInfografia && tabActiva === 'recomendaciones' && (
            <ul className="space-y-1">
              {resultadoOptimize.recommendations?.map((r, i) => (
                <li key={i} className="flex gap-3 text-sm text-gray-700 py-2.5 border-b border-gray-50 last:border-0">
                  <span className="shrink-0 mt-0.5">💡</span><span>{r}</span>
                </li>
              ))}
            </ul>
          )}
          {!vistaInfografia && tabActiva === 'bullets' && (
            <div className="space-y-4">
              <p className="text-xs text-gray-400">
                {t('optimizer.result.weakBullets.intro', 'Los 3 bullets más débiles de tu CV original y cómo los mejoró ELVIA.')}
              </p>
              {resultadoOptimize.weakBullets?.map((b, i) => (
                <div key={i} className="rounded-xl border border-gray-100 overflow-hidden">
                  <div className="flex items-start gap-3 px-4 py-3 bg-red-50">
                    <span className="text-xs font-black text-red-400 uppercase tracking-widest mt-0.5 shrink-0">
                      {t('optimizer.result.weakBullets.before', 'Antes')}
                    </span>
                    <p className="text-sm text-gray-700 leading-relaxed">{b.antes}</p>
                  </div>
                  {b.problema && (
                    <div className="px-4 py-2 bg-amber-50 border-t border-amber-100">
                      <p className="text-xs text-amber-700">
                        <span className="font-bold">{t('optimizer.result.weakBullets.problem', 'Problema:')}</span> {b.problema}
                      </p>
                    </div>
                  )}
                  <div className="flex items-start gap-3 px-4 py-3 bg-emerald-50 border-t border-emerald-100">
                    <span className="text-xs font-black text-emerald-600 uppercase tracking-widest mt-0.5 shrink-0">
                      {t('optimizer.result.weakBullets.after', 'Después')}
                    </span>
                    <p className="text-sm text-gray-800 font-medium leading-relaxed">{b.despues}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!vistaInfografia && tabActiva === 'checklist' && (() => {
            const texto = resultadoOptimize.optimizedCV || ''
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                  {ATS_SECCIONES.map(sec => {
                    const color = semaforoSeccion(sec.checks, texto)
                    return (
                      <div key={sec.key} className={`${color.bg} rounded-xl p-3 flex items-center gap-2`}>
                        <div className={`w-2.5 h-2.5 rounded-full ${color.dot} shrink-0`} />
                        <div>
                          <p className={`text-xs font-bold ${color.text}`}>
                            {t(`optimizer.result.checklist.sections.${sec.key}.label`, sec.label)}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {t(`optimizer.result.checklist.status.${color.statusKey}`, color.label)}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {ATS_SECCIONES.map(sec => (
                  <div key={sec.key} className="border border-gray-100 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        {t(`optimizer.result.checklist.sections.${sec.key}.label`, sec.label)}
                      </h3>
                    </div>
                    <ul className="divide-y divide-gray-50">
                      {sec.checks.map(check => {
                        const ok = check.test(texto)
                        return (
                          <li key={check.id} className="flex items-center gap-3 px-4 py-3">
                            <span className={`text-sm shrink-0 font-bold ${ok ? 'text-emerald-500' : 'text-red-400'}`}>
                              {ok ? '✓' : '✗'}
                            </span>
                            <span className={`text-xs flex-1 ${ok ? 'text-gray-700' : 'text-gray-500'}`}>
                              {t(`optimizer.result.checklist.sections.${sec.key}.checks.${check.id}`, check.label)}
                            </span>
                            {!ok && (
                              <span className="text-[10px] text-amber-600 bg-amber-50 border border-amber-100 rounded-full px-2 py-0.5 shrink-0">
                                {t('optimizer.result.checklist.review', 'Revisar')}
                              </span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )
          })()}

          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-sm font-medium text-gray-700 mb-3">{t('optimizer.result.sendByEmail', 'Enviar por email:')}</p>
            <EmailField cvId={resultadoOptimize.id} />
          </div>
        </div>
      )}

      {/* Modal de confirmación para reemplazo de CV activo */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in-up">
            <div className="p-6">
              <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center mb-4 border border-amber-100">
                <span className="text-amber-500 text-2xl">ℹ</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                {t('optimizer.confirmModal.title', '¿Optimizar un nuevo CV?')}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                <Trans
                  i18nKey="cv:optimizer.confirmModal.body"
                  defaults="Al optimizar un nuevo CV, reemplazará el anterior del mismo idioma como tu versión activa. No te preocupes — los podrás encontrar todos en <strong>Mis documentos</strong> ordenados por fecha."
                  components={{ strong: <strong className="font-semibold text-gray-900" /> }}
                />
              </p>
            </div>
            <div className="flex gap-3 px-6 py-4 bg-gray-50 border-t border-gray-100">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors"
                disabled={loading}
              >
                {t('common.cancel', 'Cancelar')}
              </button>
              <button
                onClick={analizar}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-primary rounded-xl hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50"
              >
                {loading ? <span className="animate-spin inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full" /> : null}
                {loading ? t('common.analyzing', 'Analizando...') : t('optimizer.confirmModal.confirm', 'Optimizar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
