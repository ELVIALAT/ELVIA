import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { jobsApi } from '../features/jobs/api'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import DetalleVacanteDrawer from '../components/common/DetalleVacanteDrawer'
import { Kanban, Headphones, Trash, Trophy } from '@phosphor-icons/react'
import BarraEtapas, { ETAPAS, ETAPA_PERDIDA, colorEtapa, formatFechaCorta, getStageLabel } from '../components/pipeline/BarraEtapas'

const badgeScore = (score) => {
  if (score >= 75) return 'bg-green-100 text-green-700 border-green-200'
  if (score >= 50) return 'bg-amber-100 text-amber-700 border-amber-200'
  return 'bg-red-100 text-red-600 border-red-200'
}

function VacanteCard({ item, onMover, onEliminar, onGuardarNota, onGuardarContacto, onAbrirDetalle, onNavigate }) {
  const { t, i18n } = useTranslation('jobs')
  const job     = item.job_data || {}
  const check   = item.check
  const estado  = item.estado || 'Descubierto'
  const perdida = estado === ETAPA_PERDIDA
  const etapasFechas = item.etapas_fechas || {}
  const contactoInicial = item.contacto || {}

  const [nota, setNota]             = useState(item.notas || '')
  const [editandoNota, setEditando] = useState(false)
  const [guardando, setGuardando]   = useState(false)
  const [mostrarContacto, setMostrarContacto] = useState(false)
  const [contacto, setContacto]     = useState(contactoInicial)
  const [guardandoContacto, setGuardandoContacto] = useState(false)
  const [mostrarMenu, setMostrarMenu] = useState(false)

  const guardarNota = async () => {
    setGuardando(true)
    await onGuardarNota(item, nota)
    setGuardando(false)
    setEditando(false)
  }

  const guardarContactoHandler = async () => {
    setGuardandoContacto(true)
    await onGuardarContacto(item, contacto)
    setGuardandoContacto(false)
    setMostrarContacto(false)
  }

  return (
    <div
      onMouseEnter={() => setMostrarMenu(true)}
      onMouseLeave={() => setMostrarMenu(false)}
      className={`bg-white rounded-2xl border p-5 transition-all relative ${perdida ? 'border-red-200 opacity-70' : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex-1 min-w-0 ${!perdida ? 'cursor-pointer' : ''}`}
          onClick={() => !perdida && onAbrirDetalle(item.id)}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className={`font-semibold text-base leading-snug ${!perdida ? 'text-primary hover:underline cursor-pointer' : 'text-gray-900'}`}>{job.title || '—'}</h3>
            {check && (
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${badgeScore(check.score)}`}>
                {check.score}% · {check.score >= 75 ? t('pipeline.card.matchTop') : check.score >= 50 ? t('pipeline.card.matchGood') : t('pipeline.card.matchLow')}
              </span>
            )}
            {perdida && (
              <span className="text-xs bg-red-50 text-red-500 border border-red-200 rounded-full px-2 py-0.5 font-medium">{t('stages.notAdvanced')}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
            {job.company  && <span className="text-sm text-gray-600">{job.company}</span>}
            {job.location && <span className="text-xs text-gray-400">{job.location}</span>}
            {job.via      && <span className="text-xs text-gray-400 bg-gray-50 border border-gray-100 rounded px-1.5 py-0.5">{job.via}</span>}
            {item.created_at && <span className="text-xs text-gray-400">{t('pipeline.card.discoveredDate', { date: formatFechaCorta(item.created_at, i18n.language) })}</span>}
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-1.5">
          {!perdida && (
            <button
              className="sm:hidden text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              onClick={(e) => { e.stopPropagation(); setMostrarMenu(m => !m) }}
              aria-label={t('pipeline.card.actionsAria')}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"/>
              </svg>
            </button>
          )}
          {mostrarMenu && !perdida ? (
            /* Hover quick actions — inline in header */
            <>
              {!check && (
                <button
                  onClick={(e) => { e.stopPropagation(); sessionStorage.setItem('vacante_prefill', JSON.stringify({ texto: job.full_description || job.description || job.snippet || '' })); onNavigate('/cv-vs-job') }}
                  className="text-xs text-gray-600 border border-gray-200 rounded-lg px-2.5 py-1.5 hover:bg-gray-50 transition-colors whitespace-nowrap"
                >
                  {t('pipeline.card.checkCompatibility')}
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); sessionStorage.setItem('entrevista_prefill', JSON.stringify({ empresa: job.company, cargo: job.title, descripcion: job.full_description || job.description || job.snippet || '', jobId: item.id })); onNavigate('/entrevista') }}
                className="text-xs text-gray-600 border border-gray-200 rounded-lg px-2.5 py-1.5 hover:bg-gray-50 transition-colors whitespace-nowrap flex items-center gap-1"
              >
                <Headphones size={12} /> {t('pipeline.card.interview')}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onMover(item, ETAPA_PERDIDA) }}
                className="text-xs text-red-500 border border-red-200 rounded-lg px-2.5 py-1.5 hover:bg-red-50 transition-colors whitespace-nowrap flex items-center gap-1"
              >
                <Trash size={12} /> {t('pipeline.card.archive')}
              </button>
            </>
          ) : (
            /* Normal action buttons */
            <>
              {job.link && (
                <a href={job.link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
                  className="text-xs font-medium text-primary border border-primary rounded-lg px-3 py-1.5 hover:bg-primary hover:text-white transition-colors flex items-center gap-1">
                  {t('pipeline.card.view')}
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
                  </svg>
                </a>
              )}
              {perdida && (
                <button onClick={(e) => { e.stopPropagation(); onMover(item, 'Apliqué') }}
                  className="text-xs border border-gray-300 text-gray-500 hover:border-primary hover:text-primary rounded-lg px-3 py-1.5 transition-colors">
                  {t('pipeline.card.reactivate')}
                </button>
              )}
              <button onClick={(e) => { e.stopPropagation(); onEliminar(item) }} className="text-gray-300 hover:text-red-400 transition-colors p-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Barra de etapas con fechas */}
      <BarraEtapas
        estadoActual={estado}
        etapasFechas={etapasFechas}
        onCambiar={(nueva) => onMover(item, nueva)}
        perdida={perdida}
      />

      {/* Urgency coloring — entrevistas */}
      {estado === 'En entrevistas' && etapasFechas['En entrevistas'] && (() => {
        const dias = Math.floor((Date.now() - new Date(etapasFechas['En entrevistas']).getTime()) / 86400000)
        if (dias < 3) return null
        const urgente = dias >= 7
        return (
          <div className={`mt-2 text-xs flex items-center gap-1.5 font-medium ${urgente ? 'text-red-500' : 'text-amber-500'}`}>
            <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
            </svg>
            {t('pipeline.card.daysInInterviews', { count: dias })}
            {urgente && t('pipeline.card.followUpHint')}
          </div>
        )
      })()}

      {/* Comentarios */}
      <div className="mt-4 pt-4 border-t border-gray-100">
        {editandoNota ? (
          <div className="space-y-2">
            <textarea value={nota} onChange={e => setNota(e.target.value)}
              placeholder={t('pipeline.card.notesPlaceholder')}
              rows={3}
              className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              autoFocus />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setNota(item.notas || ''); setEditando(false) }}
                className="text-xs text-gray-400 hover:text-gray-600 px-3 py-1.5">{t('pipeline.card.cancel')}</button>
              <button onClick={guardarNota} disabled={guardando}
                className="text-xs bg-primary text-white rounded-lg px-3 py-1.5 hover:bg-primary-dark disabled:opacity-50 transition-colors">
                {guardando ? t('pipeline.card.saving') : t('pipeline.card.saveNote')}
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setEditando(true)} className="w-full text-left group">
            {nota ? (
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                </svg>
                <p className="text-sm text-gray-600 group-hover:text-gray-900 transition-colors">{nota}</p>
              </div>
            ) : (
              <span className="text-xs text-gray-300 group-hover:text-gray-500 transition-colors flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/>
                </svg>
                {t('pipeline.card.addComment')}
              </span>
            )}
          </button>
        )}

        {/* Contacto de la vacante */}
        <div className="mt-3">
          <button onClick={() => setMostrarContacto(!mostrarContacto)}
            className="text-xs text-gray-400 hover:text-primary transition-colors flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
            </svg>
            {contacto.nombre ? t('pipeline.card.contactLabel', { name: `${contacto.nombre} ${contacto.apellido || ''}`.trim() }) : t('pipeline.card.addContact')}
          </button>

          {mostrarContacto && (
            <div className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('pipeline.card.contactInfoTitle')}</p>
              <div className="grid grid-cols-2 gap-2">
                <input value={contacto.nombre || ''} onChange={e => setContacto(c => ({...c, nombre: e.target.value}))}
                  placeholder={t('pipeline.card.contactFirstName')} className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary" />
                <input value={contacto.apellido || ''} onChange={e => setContacto(c => ({...c, apellido: e.target.value}))}
                  placeholder={t('pipeline.card.contactLastName')} className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary" />
                <input value={contacto.email || ''} onChange={e => setContacto(c => ({...c, email: e.target.value}))}
                  placeholder={t('pipeline.card.contactEmail')} type="email" className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary" />
                <input value={contacto.telefono || ''} onChange={e => setContacto(c => ({...c, telefono: e.target.value}))}
                  placeholder={t('pipeline.card.contactPhone')} className="text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setMostrarContacto(false)} className="text-xs text-gray-400 px-2 py-1">{t('pipeline.card.cancel')}</button>
                <button onClick={guardarContactoHandler} disabled={guardandoContacto}
                  className="text-xs bg-primary text-white rounded-lg px-3 py-1.5 disabled:opacity-50 transition-colors">
                  {guardandoContacto ? t('pipeline.card.saving') : t('pipeline.card.save')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Genera y descarga CSV con el resumen de vacantes
const exportarExcel = (vacantes, t, lang = 'es') => {
  const dateLocale = String(lang || '').startsWith('en') ? 'en-US' : 'es-MX'
  const headers = [
    t('pipeline.csvHeaders.title'),
    t('pipeline.csvHeaders.company'),
    t('pipeline.csvHeaders.location'),
    t('pipeline.csvHeaders.stage'),
    t('pipeline.csvHeaders.matchPct'),
    t('pipeline.csvHeaders.dateDiscovered'),
    t('pipeline.csvHeaders.dateApplied'),
    t('pipeline.csvHeaders.dateAssessment'),
    t('pipeline.csvHeaders.dateInterviews'),
    t('pipeline.csvHeaders.dateOffer'),
    t('pipeline.csvHeaders.notes'),
    t('pipeline.csvHeaders.contactName'),
    t('pipeline.csvHeaders.contactEmail'),
    t('pipeline.csvHeaders.contactPhone'),
  ]
  const rows = vacantes.map(v => {
    const job = v.job_data || {}
    const ef  = v.etapas_fechas || {}
    const ct  = v.contacto || {}
    return [
      job.title || '',
      job.company || '',
      job.location || '',
      getStageLabel(v.estado || 'Descubierto', t),
      v.check?.score || '',
      v.created_at ? new Date(v.created_at).toLocaleDateString(dateLocale) : '',
      ef['Apliqué'] ? new Date(ef['Apliqué']).toLocaleDateString(dateLocale) : '',
      ef['Pruebas/Assessment'] ? new Date(ef['Pruebas/Assessment']).toLocaleDateString(dateLocale) : '',
      ef['En entrevistas'] ? new Date(ef['En entrevistas']).toLocaleDateString(dateLocale) : '',
      ef['Ofertado'] ? new Date(ef['Ofertado']).toLocaleDateString(dateLocale) : '',
      v.notas || '',
      ct.nombre || '',
      ct.email || '',
      ct.telefono || '',
    ]
  })

  const escapeCsvCell = (val) => {
    const raw = String(val ?? '').replace(/\r?\n/g, ' ')
    // Preservar teléfonos internacionales (+52 55...) y números simples; neutralizar fórmulas (=, +, -, @, tab, CR)
    const isPlainPhoneOrNum = /^[+\-]?[\d\s()-]+$/.test(raw)
    const safe = (/^[=+\-@\t\r]/.test(raw) && !isPlainPhoneOrNum) ? `'${raw}` : raw
    return `"${safe.replace(/"/g, '""')}"`
  }

  const csv = [headers, ...rows].map(r => r.map(escapeCsvCell).join(',')).join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url
  a.download = `Pipeline_${new Date().toLocaleDateString(dateLocale).replace(/\//g, '')}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function Pipeline() {
  const { t, i18n } = useTranslation('jobs')
  const { user, loading: authLoading } = useAuth()
  const { featuresDesbloqueadas } = useProfile()
  const navigate = useNavigate()

  const [vacantes, setVacantes]     = useState([])
  const [loading, setLoading]       = useState(true)
  const [filtroPerdidas, setFiltro] = useState(false)
  const [filtroEtapa, setFiltroEtapa] = useState(null) // null = todas
  const [detalleAbierto, setDetalleAbierto] = useState(null)
  const [ofertaReciente, setOfertaReciente] = useState(null)

  const cargarTodo = async () => {
    setLoading(true)
    try {
      const [{ data: saved, error: errSaved }, { data: checks, error: errChecks }] = await jobsApi.getVacantesYChecks(user.id)

      if (errSaved) console.error('Error cargando saved_jobs:', errSaved)
      if (errChecks) console.error('Error cargando job_checks:', errChecks)

      const checkMap = {}
      ;(checks || []).forEach(c => {
        if (c.job_key) {
          checkMap[c.job_key] = c
        }
      })

      const mappedVacantes = (saved || []).map(s => {
        // Fallback robusto: buscar compatibilidad por job_key (consistente) o por id (UUID legacy)
        const check = (s.job_key && checkMap[s.job_key]) || checkMap[s.id] || null
        return { ...s, check }
      })

      setVacantes(mappedVacantes)
    } catch (err) {
      console.error('Error general en cargarTodo de Pipeline:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) { navigate('/auth'); return }
    cargarTodo()
  }, [user, authLoading])

  if (authLoading) return null

  if (!featuresDesbloqueadas) {
    return (
      <FeatureLocked
        titulo={t('pipeline.locked.title')}
        descripcion={t('pipeline.locked.description')}
        icono={<Kanban size={44} weight="light" />}
      />
    )
  }

  const mover = async (item, nuevaEtapa) => {
    const etapasFechas = { ...(item.etapas_fechas || {}) }
    if (nuevaEtapa !== ETAPA_PERDIDA && !etapasFechas[nuevaEtapa]) {
      etapasFechas[nuevaEtapa] = new Date().toISOString()
    }
    await jobsApi.moverEtapa(item.id, { estado: nuevaEtapa, etapas_fechas: etapasFechas })
    setVacantes(prev => prev.map(v => v.id === item.id ? { ...v, estado: nuevaEtapa, etapas_fechas: etapasFechas } : v))
    if (nuevaEtapa === 'Ofertado') {
      setOfertaReciente(item)
    }
  }

  const eliminar = async (item) => {
    if (!confirm(t('pipeline.confirmDelete', { title: item.job_data?.title }))) return
    await jobsApi.eliminarVacante(item.id)
    setVacantes(prev => prev.filter(v => v.id !== item.id))
  }

  const guardarNota = async (item, nota) => {
    await jobsApi.guardarNota(item.id, nota)
    setVacantes(prev => prev.map(v => v.id === item.id ? { ...v, notas: nota } : v))
  }

  const guardarContacto = async (item, contacto) => {
    await jobsApi.guardarContacto(item.id, contacto)
    setVacantes(prev => prev.map(v => v.id === item.id ? { ...v, contacto } : v))
  }

  const activas  = vacantes.filter(v => (v.estado || 'Descubierto') !== ETAPA_PERDIDA)
  const perdidas = vacantes.filter(v => (v.estado || 'Descubierto') === ETAPA_PERDIDA)

  const visibles = filtroPerdidas
    ? perdidas
    : filtroEtapa
      ? activas.filter(v => (v.estado || 'Descubierto') === filtroEtapa)
      : activas

  const conteo = ETAPAS.reduce((acc, e) => {
    acc[e] = activas.filter(v => (v.estado || 'Descubierto') === e).length
    return acc
  }, {})

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
            {t('pipeline.title')}
            <HelpBadge id="pipeline.main" />
          </h1>
          <p className="mt-1 text-gray-500 text-sm">{t('pipeline.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => exportarExcel(vacantes, t, i18n.language)}
            className="text-sm border border-gray-300 text-gray-600 rounded-lg px-3 py-2 hover:border-primary hover:text-primary transition-colors flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
            </svg>
            {t('pipeline.exportCsv')}
          </button>
          <button onClick={() => navigate('/mis-vacantes')}
            className="text-sm border border-gray-300 text-gray-500 rounded-lg px-3 py-2 hover:border-primary hover:text-primary transition-colors">
            {t('pipeline.listView')}
          </button>
          <button onClick={() => navigate('/jobs')}
            className="text-sm bg-primary text-white font-medium rounded-lg px-4 py-2 hover:bg-primary-dark transition-colors">
            {t('pipeline.addJobs')}
          </button>
        </div>
      </div>

      {ofertaReciente && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Trophy size={22} weight="duotone" className="text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-emerald-950">
                {t('pipeline.offerBanner.title', {
                  role: ofertaReciente.job_data?.title || '',
                  company: ofertaReciente.job_data?.company || '',
                })}
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                {t('pipeline.offerBanner.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOfertaReciente(null)}
              className="text-xs font-semibold text-emerald-800 px-3 py-2 rounded-lg hover:bg-emerald-100"
            >
              {t('pipeline.offerBanner.later')}
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('placement_prefill', JSON.stringify({
                  new_company: ofertaReciente.job_data?.company || '',
                  new_role: ofertaReciente.job_data?.title || '',
                  city: ofertaReciente.job_data?.location || '',
                  source_saved_job_id: ofertaReciente.id || null,
                }))
                navigate('/mi-nuevo-empleo')
              }}
              className="text-xs font-bold bg-emerald-700 text-white px-4 py-2 rounded-xl hover:bg-emerald-800 transition-colors"
            >
              {t('pipeline.offerBanner.cta')}
            </button>
          </div>
        </div>
      )}

      {!loading && vacantes.length > 0 && (
        <div className="mb-6 flex gap-2 flex-wrap">
          {/* Todas las activas */}
          <button
            onClick={() => { setFiltro(false); setFiltroEtapa(null) }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors
              ${!filtroPerdidas && !filtroEtapa ? 'bg-primary text-white border-primary' : 'bg-white text-gray-500 border-gray-200 hover:border-primary hover:text-primary'}`}>
            {t('pipeline.filterAll', { count: activas.length })}
          </button>

          {/* Por etapa — clickeables */}
          {ETAPAS.map(etapa => {
            const c = colorEtapa(etapa)
            const activo = !filtroPerdidas && filtroEtapa === etapa
            const etiqueta = getStageLabel(etapa, t)
            return (
              <button
                key={etapa}
                onClick={() => { setFiltro(false); setFiltroEtapa(activo ? null : etapa) }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors
                  ${activo ? `${c.bg} text-white border-transparent` : 'bg-white border-gray-200 hover:border-gray-300'}`}>
                <div className={`w-2 h-2 rounded-full ${activo ? 'bg-white/80' : c.bg}`} />
                <span className={activo ? 'text-white' : 'text-gray-500'}>{etiqueta}</span>
                <span className={`font-bold ${activo ? 'text-white' : c.text}`}>{conteo[etapa]}</span>
              </button>
            )
          })}

          {/* No avanzó */}
          {perdidas.length > 0 && (
            <button
              onClick={() => { setFiltro(true); setFiltroEtapa(null) }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors
                ${filtroPerdidas ? 'bg-red-500 text-white border-red-500' : 'bg-white text-red-500 border-red-200 hover:border-red-300'}`}>
              {t('pipeline.filterNotAdvanced', { count: perdidas.length })}
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-gray-400 text-sm">{t('pipeline.loading')}</div>
      ) : visibles.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-200">
          <p className="text-gray-400 text-sm mb-3">
            {filtroPerdidas ? t('pipeline.emptyNotAdvanced') : t('pipeline.emptyActive')}
          </p>
          {!filtroPerdidas && (
            <button onClick={() => navigate('/jobs')} className="text-sm text-primary font-medium hover:underline">
              {t('pipeline.searchJobsCta')}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibles.map(item => (
            <VacanteCard
              key={item.id}
              item={item}
              onMover={mover}
              onEliminar={eliminar}
              onGuardarNota={guardarNota}
              onGuardarContacto={guardarContacto}
              onAbrirDetalle={setDetalleAbierto}
              onNavigate={navigate}
            />
          ))}
        </div>
      )}

      {/* Drawer — 4.3 */}
      <DetalleVacanteDrawer
        item={vacantes.find(v => v.id === detalleAbierto)}
        isOpen={!!detalleAbierto}
        onClose={() => setDetalleAbierto(null)}
        onMover={mover}
        onGuardarNota={guardarNota}
        onGuardarContacto={guardarContacto}
        onEliminar={eliminar}
        onNavigate={navigate}
      />
    </div>
  )
}
