import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { X, Copy, Check, Spinner, Plus, PencilSimple, UserPlus } from '@phosphor-icons/react'
import { useAuth } from '../../context/AuthContext'
import BarraEtapas from '../pipeline/BarraEtapas'
import { api } from '../../services/api'
import { supabase } from '../../services/authService'
import {
  parseNotes,
  serializeNotes,
  createNote,
  updateNote,
  parseContacts,
  serializeContacts,
  createContact,
  updateContact,
  validateContact,
  formatDateTime,
} from '../../features/pipeline/pipelineData'

export default function DetalleVacanteDrawer({
  item,
  isOpen,
  onClose,
  onMover,
  onGuardarNota,
  onGuardarContacto,
  onEliminar,
  onNavigate
}) {
  const { t, i18n } = useTranslation('jobs')
  const { user } = useAuth()

  const [agregandoNota, setAgregandoNota] = useState(false)
  const [nuevaNotaTexto, setNuevaNotaTexto] = useState('')
  const [editandoNotaId, setEditandoNotaId] = useState(null)
  const [editNotaTexto, setEditNotaTexto] = useState('')
  const [editandoContactoId, setEditandoContactoId] = useState(null)
  const [contactoForm, setContactoForm] = useState({ nombre: '', cargo: '', empresa: '', email: '', telefono: '' })
  const [contactoErrors, setContactoErrors] = useState({})
  const [guardandoNota, setGuardandoNota] = useState(false)
  const [guardandoContacto, setGuardandoContacto] = useState(false)
  const [verDescripcion, setVerDescripcion] = useState(false)

  // 3.3 — Optimizar CV para esta vacante
  const [generandoCV, setGenerandoCV] = useState(false)
  const [cvOptimizado, setCvOptimizado] = useState(null)  // { changes, tailoredCV, matchScore }
  const [copiadoCV, setCopiadoCV] = useState(false)

  // 5.1 — Carta de presentación
  const [generandoCarta, setGenerandoCarta] = useState(false)
  const [carta, setCarta] = useState(null)
  const [copiadoCarta, setCopiadoCarta] = useState(false)

  useEffect(() => {
    setAgregandoNota(false)
    setNuevaNotaTexto('')
    setEditandoNotaId(null)
    setEditNotaTexto('')
    setEditandoContactoId(null)
    setContactoErrors({})
    setVerDescripcion(false)
    setCvOptimizado(null)
    setCarta(null)
  }, [item?.id])

  if (!item) return null

  const optimizarCV = async () => {
    if (!job.description || !user) return
    setGenerandoCV(true)
    setCvOptimizado(null)
    try {
      const { data: latestCV } = await supabase
        .from('cv_results')
        .select('id, contenido')
        .eq('user_id', user.id)
        .in('tipo', ['optimize', 'generar'])
        .not('contenido', 'like', '{%')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (!latestCV) {
        setCvOptimizado({ error: t('drawer.optimizeCvFirstError') })
        return
      }
      const res = await api.post('/api/cv/match', { cvId: latestCV.id, jobText: job.description })
      setCvOptimizado(res)
    } catch {
      setCvOptimizado({ error: t('drawer.generateCvError') })
    } finally {
      setGenerandoCV(false)
    }
  }

  const generarCartaHandler = async () => {
    if (!user) return
    setGenerandoCarta(true)
    setCarta(null)
    try {
      const { data: latestCV } = await supabase
        .from('cv_results')
        .select('id, contenido')
        .eq('user_id', user.id)
        .in('tipo', ['optimize', 'generar'])
        .not('contenido', 'like', '{%')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      const res = await api.post('/api/cv/carta', {
        empresa: job.company,
        cargo: job.title,
        descripcion: job.description,
        cvId: latestCV?.id || null,
      })
      setCarta(res.carta)
    } catch {
      setCarta('__error__')
    } finally {
      setGenerandoCarta(false)
    }
  }

  const copiar = (texto, setCopiado) => {
    navigator.clipboard.writeText(texto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const job = item.job_data || {}
  const check = item.check
  const notasLista = parseNotes(item.notas, item.updated_at || item.created_at)
  const contactosLista = parseContacts(item.contacto)

  const errorText = (code) => {
    if (code === 'nameRequired') return t('pipeline.card.validationNameRequired')
    if (code === 'invalidEmail') return t('pipeline.card.validationInvalidEmail')
    if (code === 'invalidPhone') return t('pipeline.card.validationInvalidPhone')
    return ''
  }

  const crearNotaHandler = async () => {
    const trimmed = nuevaNotaTexto.trim()
    if (!trimmed) return
    setGuardandoNota(true)
    const next = [createNote(trimmed), ...notasLista]
    await onGuardarNota(item, serializeNotes(next))
    setGuardandoNota(false)
    setNuevaNotaTexto('')
    setAgregandoNota(false)
  }

  const actualizarNotaHandler = async (noteId) => {
    const trimmed = editNotaTexto.trim()
    if (!trimmed) return
    setGuardandoNota(true)
    const next = updateNote(notasLista, noteId, trimmed)
    await onGuardarNota(item, serializeNotes(next))
    setGuardandoNota(false)
    setEditandoNotaId(null)
    setEditNotaTexto('')
  }

  const guardarContactoHandler = async () => {
    const { valid, errors } = validateContact(contactoForm)
    if (!valid) {
      setContactoErrors(errors)
      return
    }
    setGuardandoContacto(true)
    const next = editandoContactoId === 'new'
      ? [...contactosLista, createContact(contactoForm)]
      : updateContact(contactosLista, editandoContactoId, contactoForm)
    await onGuardarContacto(item, serializeContacts(next))
    setGuardandoContacto(false)
    setContactoErrors({})
    setEditandoContactoId(null)
  }

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Drawer panel */}
      <aside
        className={`
          fixed right-0 top-0 h-full w-full lg:w-[420px] bg-white shadow-2xl z-50
          transform transition-transform duration-300
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}
          overflow-y-auto
        `}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 p-5 flex items-center justify-between">
          <h2 className="font-bold text-lg truncate">{job.title || '—'}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 shrink-0"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-6">
          {/* Job details section */}
          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">{t('drawer.details')}</h3>
            <div className="space-y-1.5 text-sm">
              {job.company  && <p><span className="font-semibold text-gray-500">{t('drawer.company')}</span> {job.company}</p>}
              {job.location && <p><span className="font-semibold text-gray-500">{t('drawer.location')}</span> {job.location}</p>}
              {job.via      && <p><span className="font-semibold text-gray-500">{t('drawer.via')}</span> {job.via}</p>}
              {job.link && (
                <a href={job.link} target="_blank" rel="noopener noreferrer"
                  className="text-primary font-medium hover:underline text-sm block mt-1">
                  {t('drawer.viewJob')}
                </a>
              )}
            </div>

            {/* Descripción colapsable */}
            {(job.description || job.snippet) && (
              <div className="mt-3">
                <button
                  onClick={() => setVerDescripcion(v => !v)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-gray-700 transition-colors"
                >
                  <svg className={`w-3.5 h-3.5 transition-transform ${verDescripcion ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/>
                  </svg>
                  {verDescripcion ? t('drawer.hideDescription') : t('drawer.showDescription')}
                </button>
                {verDescripcion && (
                  <div className="mt-2 bg-gray-50 border border-gray-200 rounded-xl p-3 max-h-60 overflow-y-auto">
                    <p className="text-xs text-gray-600 whitespace-pre-wrap leading-relaxed">
                      {job.description || job.snippet}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Stage management */}
          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              {t('drawer.stage')}
            </h3>
            <BarraEtapas
              estadoActual={item.estado || 'Descubierto'}
              etapasFechas={item.etapas_fechas || {}}
              onCambiar={(nueva) => {
                onMover(item, nueva)
                onClose()
              }}
              perdida={item.estado === 'No avanzó'}
            />
          </section>

          {/* Match score if exists */}
          {check && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">{t('drawer.compatibility')}</h3>
              <div className="flex items-center gap-3">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center font-black text-lg shrink-0 ${
                  check.score >= 75 ? 'bg-green-100 text-green-700'
                  : check.score >= 50 ? 'bg-amber-100 text-amber-700'
                  : 'bg-red-100 text-red-600'
                }`}>
                  {check.score}%
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    {check.score >= 75 ? t('drawer.matchTop') : check.score >= 50 ? t('drawer.matchGood') : t('drawer.matchLow')}
                  </p>
                  {check.motivos?.length > 0 && (
                    <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{check.motivos[0]}</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Quick action: solo Preparar entrevista (Analizar CV vive en sección CV Adaptado abajo) */}
          <section>
            <button
              onClick={() => {
                sessionStorage.setItem('entrevista_prefill', JSON.stringify({
                  empresa: job.company,
                  cargo: job.title,
                  descripcion: job.description || job.snippet || '',
                  jobId: item.id
                }))
                onNavigate('/entrevista')
              }}
              className="w-full text-sm bg-blue-600 text-white font-semibold py-2.5 rounded-xl hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/>
              </svg>
              {t('drawer.prepareInterview')}
            </button>
          </section>

          {/* 3.3 — Optimizar CV para esta vacante */}
          {job.description && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                {t('drawer.tailoredCv')}
              </h3>
              {!cvOptimizado && (
                <button
                  onClick={optimizarCV}
                  disabled={generandoCV}
                  className="w-full text-sm border border-primary text-primary font-semibold py-2.5 rounded-lg hover:bg-primary/5 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {generandoCV
                    ? <><Spinner size={14} className="animate-spin" /> {t('drawer.adaptingCv')}</>
                    : t('drawer.optimizeCvForJob')}
                </button>
              )}
              {cvOptimizado?.error && (
                <p className="text-xs text-red-500">{cvOptimizado.error}</p>
              )}
              {cvOptimizado && !cvOptimizado.error && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-bold ${cvOptimizado.matchScore >= 75 ? 'text-emerald-600' : cvOptimizado.matchScore >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                      {t('drawer.matchLabel', { score: cvOptimizado.matchScore })}
                    </span>
                    <button onClick={() => setCvOptimizado(null)} className="text-xs text-gray-400 hover:text-gray-600">{t('drawer.close')}</button>
                  </div>
                  {cvOptimizado.changes?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-1.5">{t('drawer.changesMade')}</p>
                      <ul className="text-xs space-y-1 text-gray-600">
                        {cvOptimizado.changes.slice(0, 5).map((c, i) => (
                          <li key={i} className="flex items-start gap-1.5"><span className="text-emerald-500 shrink-0">✓</span>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="relative">
                    <pre className="text-[11px] text-gray-600 bg-gray-50 rounded-lg p-3 max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                      {cvOptimizado.tailoredCV}
                    </pre>
                    <button
                      onClick={() => copiar(cvOptimizado.tailoredCV, setCopiadoCV)}
                      className="absolute top-2 right-2 bg-white border border-gray-200 rounded px-2 py-1 text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
                    >
                      {copiadoCV ? <><Check size={11} className="text-emerald-500" /> {t('drawer.copied')}</> : <><Copy size={11} /> {t('drawer.copy')}</>}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 5.1 — Carta de presentación */}
          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
              {t('drawer.coverLetter')}
            </h3>
            {!carta && (
              <button
                onClick={generarCartaHandler}
                disabled={generandoCarta}
                className="w-full text-sm border border-violet-400 text-violet-600 font-semibold py-2.5 rounded-lg hover:bg-violet-50 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {generandoCarta
                  ? <><Spinner size={14} className="animate-spin" /> {t('drawer.generatingLetter')}</>
                  : t('drawer.generateLetterBtn')}
              </button>
            )}
            {carta === '__error__' && (
              <p className="text-xs text-red-500">{t('drawer.generateLetterError')}</p>
            )}
            {carta && carta !== '__error__' && (
              <div className="relative">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-xs font-semibold text-gray-500">{t('drawer.readyToCopy')}</p>
                  <button onClick={() => setCarta(null)} className="text-xs text-gray-400 hover:text-gray-600">{t('drawer.close')}</button>
                </div>
                <pre className="text-xs text-gray-700 bg-violet-50 rounded-lg p-3 max-h-64 overflow-y-auto whitespace-pre-wrap leading-relaxed border border-violet-100">
                  {carta}
                </pre>
                <button
                  onClick={() => copiar(carta, setCopiadoCarta)}
                  className="absolute top-8 right-2 bg-white border border-gray-200 rounded px-2 py-1 text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
                >
                  {copiadoCarta ? <><Check size={11} className="text-emerald-500" /> {t('drawer.copied')}</> : <><Copy size={11} /> {t('drawer.copy')}</>}
                </button>
              </div>
            )}
          </section>

          {/* Notes section (acumulativas, editables, sin borrado) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                {notasLista.length > 0 ? t('pipeline.card.notesCount', { count: notasLista.length }) : t('drawer.notes')}
              </h3>
              {!agregandoNota && (
                <button
                  type="button"
                  onClick={() => { setAgregandoNota(true); setEditandoNotaId(null) }}
                  className="text-xs font-semibold text-[#007A7D] hover:text-[#0B1F36] inline-flex items-center gap-1"
                >
                  <Plus size={13} weight="bold" /> {t('pipeline.card.addComment')}
                </button>
              )}
            </div>

            {agregandoNota && (
              <div className="space-y-2 bg-[#FAF9F6] border border-[#0B1F36]/12 rounded-xl p-3">
                <textarea
                  value={nuevaNotaTexto}
                  onChange={(e) => setNuevaNotaTexto(e.target.value)}
                  placeholder={t('pipeline.card.notesPlaceholder')}
                  rows={3}
                  className="w-full text-sm border border-gray-300 bg-white rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#00B4B8]"
                />
                <p className="text-[10.5px] text-gray-400">{t('pipeline.card.notesNoDeleteHint')}</p>
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => { setNuevaNotaTexto(''); setAgregandoNota(false) }}
                    className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5"
                  >
                    {t('drawer.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={crearNotaHandler}
                    disabled={guardandoNota || !nuevaNotaTexto.trim()}
                    className="text-xs font-semibold bg-[#0B1F36] text-white px-3 py-1.5 rounded-lg disabled:opacity-50"
                  >
                    {guardandoNota ? t('drawer.saving') : t('drawer.save')}
                  </button>
                </div>
              </div>
            )}

            {notasLista.length === 0 && !agregandoNota && (
              <button
                type="button"
                onClick={() => setAgregandoNota(true)}
                className="text-xs text-gray-400 hover:text-gray-700"
              >
                {t('drawer.addNotePlaceholder')}
              </button>
            )}

            <div className="space-y-2">
              {notasLista.map((n) => (
                <div key={n.id} className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-xl p-3 space-y-1.5">
                  {editandoNotaId === n.id ? (
                    <div className="space-y-2">
                      <textarea
                        value={editNotaTexto}
                        onChange={(e) => setEditNotaTexto(e.target.value)}
                        rows={3}
                        className="w-full text-sm border border-gray-300 bg-white rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#00B4B8]"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => { setEditandoNotaId(null); setEditNotaTexto('') }}
                          className="text-xs text-gray-500 px-2.5 py-1"
                        >
                          {t('drawer.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => actualizarNotaHandler(n.id)}
                          disabled={guardandoNota || !editNotaTexto.trim()}
                          className="text-xs font-semibold bg-[#0B1F36] text-white px-3 py-1 rounded-lg disabled:opacity-50"
                        >
                          {guardandoNota ? t('drawer.saving') : t('drawer.save')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-[#0B1F36] whitespace-pre-wrap">{n.text}</p>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-400">
                        <span className="truncate">
                          {n.createdAt ? formatDateTime(n.createdAt, i18n.language) : ''}
                          {n.updatedAt ? ` · ${t('pipeline.card.noteEdited', { date: formatDateTime(n.updatedAt, i18n.language) })}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => { setEditandoNotaId(n.id); setEditNotaTexto(n.text); setAgregandoNota(false) }}
                          className="font-semibold text-[#64748B] hover:text-[#0B1F36] inline-flex items-center gap-1 shrink-0"
                        >
                          <PencilSimple size={12} /> {t('pipeline.card.editNote')}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Contact section (múltiples contactos validados) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                {contactosLista.length > 0 ? t('pipeline.card.contactsCount', { count: contactosLista.length }) : t('drawer.contact')}
              </h3>
              {editandoContactoId === null && (
                <button
                  type="button"
                  onClick={() => {
                    setContactoForm({ nombre: '', cargo: '', empresa: job.company || '', email: '', telefono: '' })
                    setContactoErrors({})
                    setEditandoContactoId('new')
                  }}
                  className="text-xs font-semibold text-[#007A7D] hover:text-[#0B1F36] inline-flex items-center gap-1"
                >
                  <UserPlus size={13} weight="bold" /> {contactosLista.length > 0 ? t('pipeline.card.newContact') : t('pipeline.card.addContact')}
                </button>
              )}
            </div>

            {contactosLista.map((ct) => (
              <div key={ct.id} className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-xl p-3 flex items-start justify-between gap-2">
                <div className="text-xs space-y-0.5 min-w-0">
                  <p className="font-bold text-[#0B1F36] truncate">{ct.nombre}</p>
                  {(ct.cargo || ct.empresa) && (
                    <p className="text-[#4A5B6D] truncate">{[ct.cargo, ct.empresa].filter(Boolean).join(' · ')}</p>
                  )}
                  {ct.email && <p className="text-[#007A7D] truncate">{ct.email}</p>}
                  {ct.telefono && <p className="text-gray-500 tabular-nums truncate">{ct.telefono}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setContactoForm({
                      nombre: ct.nombre || '',
                      cargo: ct.cargo || '',
                      empresa: ct.empresa || '',
                      email: ct.email || '',
                      telefono: ct.telefono || '',
                    })
                    setContactoErrors({})
                    setEditandoContactoId(ct.id)
                  }}
                  className="text-[11px] font-semibold text-[#64748B] hover:text-[#0B1F36] inline-flex items-center gap-1 shrink-0"
                >
                  <PencilSimple size={12} /> {t('pipeline.card.editContact')}
                </button>
              </div>
            ))}

            {editandoContactoId !== null && (
              <div className="space-y-2 bg-[#FAF9F6] border border-[#0B1F36]/15 rounded-xl p-3">
                <div>
                  <input
                    type="text"
                    placeholder={t('pipeline.card.contactFullName')}
                    value={contactoForm.nombre}
                    onChange={(e) => {
                      setContactoForm({ ...contactoForm, nombre: e.target.value })
                      if (contactoErrors.nombre) setContactoErrors(er => ({ ...er, nombre: undefined }))
                    }}
                    className={`w-full text-sm border bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#00B4B8] ${contactoErrors.nombre ? 'border-red-400' : 'border-gray-300'}`}
                  />
                  {contactoErrors.nombre && <p className="text-[11px] text-red-600 mt-1">{errorText(contactoErrors.nombre)}</p>}
                </div>
                <input
                  type="text"
                  placeholder={t('pipeline.card.contactRole')}
                  value={contactoForm.cargo}
                  onChange={(e) => setContactoForm({ ...contactoForm, cargo: e.target.value })}
                  className="w-full text-sm border border-gray-300 bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]"
                />
                <input
                  type="text"
                  placeholder={t('pipeline.card.contactCompany')}
                  value={contactoForm.empresa}
                  onChange={(e) => setContactoForm({ ...contactoForm, empresa: e.target.value })}
                  className="w-full text-sm border border-gray-300 bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#00B4B8]"
                />
                <div>
                  <input
                    type="email"
                    placeholder={t('pipeline.card.contactEmail')}
                    value={contactoForm.email}
                    onChange={(e) => {
                      setContactoForm({ ...contactoForm, email: e.target.value })
                      if (contactoErrors.email) setContactoErrors(er => ({ ...er, email: undefined }))
                    }}
                    className={`w-full text-sm border bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#00B4B8] ${contactoErrors.email ? 'border-red-400' : 'border-gray-300'}`}
                  />
                  {contactoErrors.email && <p className="text-[11px] text-red-600 mt-1">{errorText(contactoErrors.email)}</p>}
                </div>
                <div>
                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder={t('pipeline.card.contactPhone')}
                    value={contactoForm.telefono}
                    onChange={(e) => {
                      setContactoForm({ ...contactoForm, telefono: e.target.value })
                      if (contactoErrors.telefono) setContactoErrors(er => ({ ...er, telefono: undefined }))
                    }}
                    className={`w-full text-sm border bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#00B4B8] ${contactoErrors.telefono ? 'border-red-400' : 'border-gray-300'}`}
                  />
                  {contactoErrors.telefono && <p className="text-[11px] text-red-600 mt-1">{errorText(contactoErrors.telefono)}</p>}
                </div>
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => { setEditandoContactoId(null); setContactoErrors({}) }}
                    className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5"
                  >
                    {t('drawer.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={guardarContactoHandler}
                    disabled={guardandoContacto}
                    className="text-xs font-semibold bg-[#0B1F36] text-white px-3 py-1.5 rounded-lg disabled:opacity-50"
                  >
                    {guardandoContacto ? t('drawer.saving') : t('drawer.save')}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Delete button */}
          <button
            onClick={() => {
              if (confirm(t('drawer.confirmDelete', { title: job.title }))) {
                onEliminar(item)
                onClose()
              }
            }}
            className="w-full text-sm text-red-600 border border-red-200 py-2.5 rounded-lg hover:bg-red-50 transition-colors font-medium"
          >
            {t('drawer.deleteJob')}
          </button>
        </div>
      </aside>
    </>
  )
}
