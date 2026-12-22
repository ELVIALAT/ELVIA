import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { jobsApi } from '../features/jobs/api'
import FeatureLocked from '../components/common/FeatureLocked'
import HelpBadge from '../components/common/HelpBadge'
import DetalleVacanteDrawer from '../components/common/DetalleVacanteDrawer'
import { Kanban, Headphones, Trash, Trophy, Plus, PencilSimple, UserPlus } from '@phosphor-icons/react'
import BarraEtapas, { ETAPAS, ETAPA_PERDIDA, colorEtapa, formatFechaCorta, getStageLabel } from '../components/pipeline/BarraEtapas'
import {
  parseNotes,
  serializeNotes,
  createNote,
  updateNote,
  formatNotesForCsv,
  parseContacts,
  serializeContacts,
  createContact,
  updateContact,
  validateContact,
  formatContactsForCsv,
  formatDateTime,
} from '../features/pipeline/pipelineData'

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
  const notasLista = parseNotes(item.notas, item.updated_at || item.created_at)
  const contactosLista = parseContacts(item.contacto)

  const [agregandoNota, setAgregandoNota] = useState(false)
  const [nuevaNotaTexto, setNuevaNotaTexto] = useState('')
  const [editandoNotaId, setEditandoNotaId] = useState(null)
  const [editNotaTexto, setEditNotaTexto] = useState('')
  const [guardando, setGuardando] = useState(false)

  const [editandoContactoId, setEditandoContactoId] = useState(null) // 'new' | contact.id | null
  const [contactoForm, setContactoForm] = useState({ nombre: '', cargo: '', empresa: '', email: '', telefono: '' })
  const [contactoErrors, setContactoErrors] = useState({})
  const [guardandoContacto, setGuardandoContacto] = useState(false)
  const [mostrarMenu, setMostrarMenu] = useState(false)

  const errorText = (code) => {
    if (code === 'nameRequired') return t('pipeline.card.validationNameRequired')
    if (code === 'invalidEmail') return t('pipeline.card.validationInvalidEmail')
    if (code === 'invalidPhone') return t('pipeline.card.validationInvalidPhone')
    return ''
  }

  const crearNotaHandler = async () => {
    const trimmed = nuevaNotaTexto.trim()
    if (!trimmed) return
    setGuardando(true)
    const next = [createNote(trimmed), ...notasLista]
    await onGuardarNota(item, serializeNotes(next))
    setGuardando(false)
    setNuevaNotaTexto('')
    setAgregandoNota(false)
  }

  const actualizarNotaHandler = async (noteId) => {
    const trimmed = editNotaTexto.trim()
    if (!trimmed) return
    setGuardando(true)
    const next = updateNote(notasLista, noteId, trimmed)
    await onGuardarNota(item, serializeNotes(next))
    setGuardando(false)
    setEditandoNotaId(null)
    setEditNotaTexto('')
  }

  const abrirNuevoContacto = () => {
    setContactoForm({ nombre: '', cargo: '', empresa: job.company || '', email: '', telefono: '' })
    setContactoErrors({})
    setEditandoContactoId('new')
  }

  const abrirEditarContacto = (ct) => {
    setContactoForm({
      nombre: ct.nombre || '',
      cargo: ct.cargo || '',
      empresa: ct.empresa || '',
      email: ct.email || '',
      telefono: ct.telefono || '',
    })
    setContactoErrors({})
    setEditandoContactoId(ct.id)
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

      {/* Notas acumulativas (editables, sin eliminar) y múltiples contactos validados */}
      <div className="mt-4 pt-4 border-t border-gray-100 space-y-4">
        {/* Notas */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              {notasLista.length > 0 ? t('pipeline.card.notesCount', { count: notasLista.length }) : t('drawer.notes')}
            </span>
            {!agregandoNota && (
              <button
                type="button"
                onClick={() => { setAgregandoNota(true); setEditandoNotaId(null) }}
                className="text-xs font-semibold text-[#007A7D] hover:text-[#0B1F36] inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg hover:bg-[#EBF8F8] transition-colors cursor-pointer"
              >
                <Plus size={13} weight="bold" /> {t('pipeline.card.addComment')}
              </button>
            )}
          </div>

          {agregandoNota && (
            <div className="space-y-2 bg-[#FAF9F6] border border-[#0B1F36]/12 rounded-xl p-3">
              <textarea
                value={nuevaNotaTexto}
                onChange={e => setNuevaNotaTexto(e.target.value)}
                placeholder={t('pipeline.card.notesPlaceholder')}
                rows={3}
                className="w-full text-sm border border-gray-300 bg-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#00B4B8] resize-none"
                autoFocus
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10.5px] text-gray-400">{t('pipeline.card.notesNoDeleteHint')}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setNuevaNotaTexto(''); setAgregandoNota(false) }}
                    className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 min-h-[34px]"
                  >
                    {t('pipeline.card.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={crearNotaHandler}
                    disabled={guardando || !nuevaNotaTexto.trim()}
                    className="text-xs font-semibold bg-[#0B1F36] text-white rounded-lg px-3.5 py-1.5 hover:bg-[#133252] disabled:opacity-50 transition-colors min-h-[34px]"
                  >
                    {guardando ? t('pipeline.card.saving') : t('pipeline.card.saveNote')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {notasLista.length > 0 && (
            <div className="space-y-2">
              {notasLista.map((n) => (
                <div key={n.id} className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-xl p-3 space-y-1.5">
                  {editandoNotaId === n.id ? (
                    <div className="space-y-2">
                      <textarea
                        value={editNotaTexto}
                        onChange={e => setEditNotaTexto(e.target.value)}
                        rows={3}
                        className="w-full text-sm border border-gray-300 bg-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#00B4B8] resize-none"
                        autoFocus
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => { setEditandoNotaId(null); setEditNotaTexto('') }}
                          className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 min-h-[32px]"
                        >
                          {t('pipeline.card.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => actualizarNotaHandler(n.id)}
                          disabled={guardando || !editNotaTexto.trim()}
                          className="text-xs font-semibold bg-[#0B1F36] text-white rounded-lg px-3 py-1.5 disabled:opacity-50 min-h-[32px]"
                        >
                          {guardando ? t('pipeline.card.saving') : t('pipeline.card.save')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-[#0B1F36] whitespace-pre-wrap leading-relaxed">{n.text}</p>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-400">
                        <div className="flex flex-wrap items-center gap-x-2">
                          {n.createdAt && <span>{formatDateTime(n.createdAt, i18n.language)}</span>}
                          {n.updatedAt && (
                            <span className="italic text-[#007A7D]">
                              · {t('pipeline.card.noteEdited', { date: formatDateTime(n.updatedAt, i18n.language) })}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => { setEditandoNotaId(n.id); setEditNotaTexto(n.text); setAgregandoNota(false) }}
                          className="text-[11px] font-semibold text-[#64748B] hover:text-[#0B1F36] inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white cursor-pointer shrink-0"
                        >
                          <PencilSimple size={12} /> {t('pipeline.card.editNote')}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Contactos múltiples validados */}
        <div className="space-y-2 pt-2 border-t border-gray-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              {contactosLista.length > 0 ? t('pipeline.card.contactsCount', { count: contactosLista.length }) : t('drawer.contact')}
            </span>
            {editandoContactoId === null && (
              <button
                type="button"
                onClick={abrirNuevoContacto}
                className="text-xs font-semibold text-[#007A7D] hover:text-[#0B1F36] inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg hover:bg-[#EBF8F8] transition-colors cursor-pointer"
              >
                <UserPlus size={13} weight="bold" /> {contactosLista.length > 0 ? t('pipeline.card.newContact') : t('pipeline.card.addContact')}
              </button>
            )}
          </div>

          {contactosLista.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {contactosLista.map((ct) => (
                <div key={ct.id} className="bg-[#FAF9F6] border border-[#0B1F36]/10 rounded-xl p-3 flex items-start justify-between gap-2">
                  <div className="min-w-0 text-xs space-y-0.5">
                    <p className="font-bold text-[#0B1F36] truncate">{ct.nombre}</p>
                    {(ct.cargo || ct.empresa) && (
                      <p className="text-[#4A5B6D] truncate">
                        {[ct.cargo, ct.empresa].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {ct.email && <p className="text-[#007A7D] truncate">{ct.email}</p>}
                    {ct.telefono && <p className="text-gray-500 tabular-nums truncate">{ct.telefono}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => abrirEditarContacto(ct)}
                    className="text-[11px] font-semibold text-[#64748B] hover:text-[#0B1F36] inline-flex items-center gap-1 px-1.5 py-1 rounded hover:bg-white cursor-pointer shrink-0"
                  >
                    <PencilSimple size={12} /> {t('pipeline.card.editContact')}
                  </button>
                </div>
              ))}
            </div>
          )}

          {editandoContactoId !== null && (
            <div className="p-3 bg-[#FAF9F6] rounded-xl border border-[#0B1F36]/15 space-y-2.5">
              <p className="text-xs font-bold text-[#0B1F36] uppercase tracking-wide">
                {t('pipeline.card.contactInfoTitle')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <input
                    value={contactoForm.nombre}
                    onChange={e => {
                      setContactoForm(c => ({ ...c, nombre: e.target.value }))
                      if (contactoErrors.nombre) setContactoErrors(er => ({ ...er, nombre: undefined }))
                    }}
                    placeholder={t('pipeline.card.contactFullName')}
                    className={`w-full text-xs border bg-white rounded-lg px-3 py-2 min-h-[38px] focus:outline-none focus:ring-1 focus:ring-[#00B4B8] ${contactoErrors.nombre ? 'border-red-400' : 'border-gray-200'}`}
                  />
                  {contactoErrors.nombre && <p className="text-[11px] text-red-600 mt-1">{errorText(contactoErrors.nombre)}</p>}
                </div>
                <input
                  value={contactoForm.cargo}
                  onChange={e => setContactoForm(c => ({ ...c, cargo: e.target.value }))}
                  placeholder={t('pipeline.card.contactRole')}
                  className="text-xs border border-gray-200 bg-white rounded-lg px-3 py-2 min-h-[38px] focus:outline-none focus:ring-1 focus:ring-[#00B4B8]"
                />
                <input
                  value={contactoForm.empresa}
                  onChange={e => setContactoForm(c => ({ ...c, empresa: e.target.value }))}
                  placeholder={t('pipeline.card.contactCompany')}
                  className="text-xs border border-gray-200 bg-white rounded-lg px-3 py-2 min-h-[38px] focus:outline-none focus:ring-1 focus:ring-[#00B4B8]"
                />
                <div>
                  <input
                    value={contactoForm.email}
                    onChange={e => {
                      setContactoForm(c => ({ ...c, email: e.target.value }))
                      if (contactoErrors.email) setContactoErrors(er => ({ ...er, email: undefined }))
                    }}
                    placeholder={t('pipeline.card.contactEmail')}
                    type="email"
                    className={`w-full text-xs border bg-white rounded-lg px-3 py-2 min-h-[38px] focus:outline-none focus:ring-1 focus:ring-[#00B4B8] ${contactoErrors.email ? 'border-red-400' : 'border-gray-200'}`}
                  />
                  {contactoErrors.email && <p className="text-[11px] text-red-600 mt-1">{errorText(contactoErrors.email)}</p>}
                </div>
                <div>
                  <input
                    value={contactoForm.telefono}
                    onChange={e => {
                      setContactoForm(c => ({ ...c, telefono: e.target.value }))
                      if (contactoErrors.telefono) setContactoErrors(er => ({ ...er, telefono: undefined }))
                    }}
                    placeholder={t('pipeline.card.contactPhone')}
                    type="tel"
                    inputMode="tel"
                    className={`w-full text-xs border bg-white rounded-lg px-3 py-2 min-h-[38px] focus:outline-none focus:ring-1 focus:ring-[#00B4B8] ${contactoErrors.telefono ? 'border-red-400' : 'border-gray-200'}`}
                  />
                  {contactoErrors.telefono && <p className="text-[11px] text-red-600 mt-1">{errorText(contactoErrors.telefono)}</p>}
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => { setEditandoContactoId(null); setContactoErrors({}) }}
                  className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 min-h-[34px]"
                >
                  {t('pipeline.card.cancel')}
                </button>
                <button
                  type="button"
                  onClick={guardarContactoHandler}
                  disabled={guardandoContacto}
                  className="text-xs font-semibold bg-[#0B1F36] text-white rounded-lg px-3.5 py-1.5 hover:bg-[#133252] disabled:opacity-50 transition-colors min-h-[34px]"
                >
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
    t('pipeline.csvHeaders.contactRole'),
    t('pipeline.csvHeaders.contactCompany'),
    t('pipeline.csvHeaders.contactEmail'),
    t('pipeline.csvHeaders.contactPhone'),
  ]
  const rows = vacantes.map(v => {
    const job = v.job_data || {}
    const ef  = v.etapas_fechas || {}
    const ct  = formatContactsForCsv(v.contacto)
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
      formatNotesForCsv(v.notas, lang),
      ct.names,
      ct.roles,
      ct.companies,
      ct.emails,
      ct.phones,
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

  const STAGE_PROGRESS_RANK = {
    'Ofertado': 4,
    'En entrevistas': 3,
    'Pruebas/Assessment': 2,
    'Apliqué': 1,
    'Descubierto': 0,
    [ETAPA_PERDIDA]: -1,
  }
  const sortByProgress = (list) => [...list].sort((a, b) => {
    const rankA = STAGE_PROGRESS_RANK[a.estado || 'Descubierto'] ?? 0
    const rankB = STAGE_PROGRESS_RANK[b.estado || 'Descubierto'] ?? 0
    if (rankB !== rankA) return rankB - rankA
    const dateA = new Date(a.updated_at || a.created_at || 0).getTime()
    const dateB = new Date(b.updated_at || b.created_at || 0).getTime()
    return dateB - dateA
  })

  const visibles = sortByProgress(
    filtroPerdidas
      ? perdidas
      : filtroEtapa
        ? activas.filter(v => (v.estado || 'Descubierto') === filtroEtapa)
        : activas
  )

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
