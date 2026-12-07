import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  ArrowClockwise,
  Buildings,
  CaretLeft,
  CaretRight,
  ChatCircleDots,
  CheckCircle,
  CircleNotch,
  Clock,
  EnvelopeSimple,
  Lifebuoy,
  LockKey,
  Sparkle,
  UserCircle,
  Warning,
  X,
} from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import AdminSkeleton from '../shared/AdminSkeleton'

const PAGE_SIZE = 50

const FILTERS = [
  { value: '',         label: 'Todas' },
  { value: 'open',     label: 'Abiertas' },
  { value: 'working',  label: 'En atención' },
  { value: 'resolved', label: 'Resueltas' },
]

const PRIORITY_OPTIONS = [
  { value: 'urgent', label: 'Urgente' },
  { value: 'high',   label: 'Alta' },
  { value: 'normal', label: 'Normal' },
  { value: 'low',    label: 'Baja' },
]

const CATEGORY_OPTIONS = [
  { value: 'operational_doubt',  label: 'Duda operativa' },
  { value: 'technical_issue',    label: 'Incidencia técnica' },
  { value: 'data_roster_change', label: 'Nómina / datos' },
  { value: 'billing_contract',   label: 'Contrato / facturación' },
  { value: 'general',            label: 'General' },
]

const STATUS_META = {
  open: {
    label: 'Abierta',
    badgeDark: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
    badgeLight: 'text-amber-800 bg-amber-50 border-amber-300',
  },
  working: {
    label: 'En atención',
    badgeDark: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30',
    badgeLight: 'text-indigo-800 bg-indigo-50 border-indigo-300',
  },
  resolved: {
    label: 'Resuelta',
    badgeDark: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
    badgeLight: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  },
}

const PRIORITY_META = {
  urgent: {
    label: 'Urgente',
    badgeDark: 'text-rose-300 bg-rose-500/15 border-rose-500/35',
    badgeLight: 'text-rose-800 bg-rose-50 border-rose-300',
  },
  high: {
    label: 'Alta',
    badgeDark: 'text-amber-300 bg-amber-500/15 border-amber-500/35',
    badgeLight: 'text-amber-800 bg-amber-50 border-amber-300',
  },
  normal: {
    label: 'Normal',
    badgeDark: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
    badgeLight: 'text-sky-800 bg-sky-50 border-sky-300',
  },
  low: {
    label: 'Baja',
    badgeDark: 'text-slate-300 bg-slate-800 border-slate-700',
    badgeLight: 'text-slate-700 bg-slate-100 border-slate-300',
  },
}

const SLA_META = {
  breached: {
    label: 'SLA vencido',
    badgeDark: 'text-rose-300 bg-rose-500/15 border-rose-500/35',
    badgeLight: 'text-rose-800 bg-rose-50 border-rose-300',
  },
  at_risk: {
    label: 'SLA en riesgo',
    badgeDark: 'text-amber-300 bg-amber-500/15 border-amber-500/35',
    badgeLight: 'text-amber-800 bg-amber-50 border-amber-300',
  },
  ok: {
    label: 'En SLA',
    badgeDark: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
    badgeLight: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  },
  on_track: {
    label: 'En SLA',
    badgeDark: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
    badgeLight: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  },
  met: {
    label: 'Cumplido',
    badgeDark: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
    badgeLight: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  },
  resolved_late: {
    label: 'Resuelto fuera de SLA',
    badgeDark: 'text-slate-300 bg-slate-800 border-slate-700',
    badgeLight: 'text-slate-700 bg-slate-100 border-slate-300',
  },
  missed: {
    label: 'Resuelto fuera de SLA',
    badgeDark: 'text-slate-300 bg-slate-800 border-slate-700',
    badgeLight: 'text-slate-700 bg-slate-100 border-slate-300',
  },
}

const CATEGORY_LABELS = Object.fromEntries(CATEGORY_OPTIONS.map((opt) => [opt.value, opt.label]))

const fmtDateTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function TicketBadges({ ticket, isLight }) {
  const statusInfo = STATUS_META[ticket.status] || {
    label: ticket.status || 'Desconocido',
    badgeDark: 'text-slate-300 bg-slate-800 border-slate-700',
    badgeLight: 'text-slate-700 bg-slate-100 border-slate-300',
  }
  const priorityInfo = PRIORITY_META[ticket.priority || 'normal'] || PRIORITY_META.normal
  const slaInfo = ticket.sla_state ? SLA_META[ticket.sla_state] : null
  const categoryLabel = CATEGORY_LABELS[ticket.category || 'general'] || CATEGORY_LABELS.general

  return (
    <>
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[11px] font-black uppercase tracking-wider ${
          isLight ? statusInfo.badgeLight : statusInfo.badgeDark
        }`}
      >
        {statusInfo.label}
      </span>

      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
          isLight
            ? 'bg-slate-100 border-slate-200 text-slate-700'
            : 'bg-slate-900 border-slate-700 text-slate-300'
        }`}
      >
        {categoryLabel}
      </span>

      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
          isLight ? priorityInfo.badgeLight : priorityInfo.badgeDark
        }`}
      >
        {priorityInfo.label}
      </span>

      {slaInfo && (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
            isLight ? slaInfo.badgeLight : slaInfo.badgeDark
          }`}
        >
          {slaInfo.label}
        </span>
      )}
    </>
  )
}

function HelpdeskDrawer({
  ticket,
  isLight,
  canManageSupport,
  canWriteInternalNote,
  agents,
  messages,
  messagesLoading,
  messagesError,
  updatingMeta,
  onClose,
  onUpdateTicketFields,
  onRetryMessages,
  onSendMessage,
  onRequestCopilot,
}) {
  const [composerMode, setComposerMode] = useState(canManageSupport ? 'external' : 'internal')
  const [composerText, setComposerText] = useState('')
  const [sending, setSending] = useState(false)
  const [copilotBusy, setCopilotBusy] = useState(false)

  useEffect(() => {
    setComposerMode(canManageSupport ? 'external' : 'internal')
    setComposerText('')
  }, [ticket.id, canManageSupport])

  const isInternal = !canManageSupport ? true : composerMode === 'internal'
  const folio = (ticket.id || '').slice(0, 8)
  const companyName = ticket.companies?.name || 'Empresa'

  async function handleCopilotClick() {
    if (!canManageSupport || copilotBusy) return
    setCopilotBusy(true)
    try {
      const draft = await onRequestCopilot(ticket.id)
      if (typeof draft === 'string' && draft.trim()) {
        setComposerText(draft)
      }
    } finally {
      setCopilotBusy(false)
    }
  }

  async function handleSubmitMessage(options) {
    const trimmed = composerText.trim()
    if (!trimmed || sending) return
    setSending(true)
    try {
      const ok = await onSendMessage(ticket.id, {
        body: trimmed,
        is_internal: options.is_internal,
        ...(options.next_status ? { next_status: options.next_status } : {}),
      })
      if (ok) {
        setComposerText('')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Detalle del ticket"
        className={`flex h-full w-full max-w-2xl flex-col border-l shadow-2xl ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#0f172a] border-slate-800 text-slate-100'
        }`}
      >
        {/* Drawer Header */}
        <div
          className={`flex items-start justify-between gap-4 border-b px-6 py-4 ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-[#111827]'
          }`}
        >
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black">{companyName}</span>
              <span
                className={`text-xs font-mono px-2 py-0.5 rounded-lg border ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-600'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                Folio #{folio}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <TicketBadges ticket={ticket} isLight={isLight} />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle del ticket"
            className={`rounded-xl p-2 transition-colors ${
              isLight
                ? 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Subject & Description */}
          <div
            className={`rounded-xl border p-4 space-y-2 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#111827] border-slate-800'
            }`}
          >
            <h2 className="text-sm font-bold leading-snug">{ticket.subject}</h2>
            {ticket.description && (
              <p className={`text-xs whitespace-pre-wrap break-words ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                {ticket.description}
              </p>
            )}
            <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              <span>
                Solicitante:{' '}
                <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>
                  {[ticket.requester_name, ticket.requester_email].filter(Boolean).join(' · ') || 'Responsable RR. HH. de la cuenta'}
                </strong>
              </span>
              <span>Registrada: {fmtDateTime(ticket.created_at)}</span>
            </div>
          </div>

          {/* Priority & Assignment controls */}
          {canManageSupport && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Prioridad
                </span>
                <select
                  aria-label="Prioridad del ticket"
                  disabled={updatingMeta}
                  value={ticket.priority || 'normal'}
                  onChange={(e) => onUpdateTicketFields(ticket, { priority: e.target.value })}
                  className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-800'
                      : 'bg-[#111827] border-slate-700 text-slate-100'
                  }`}
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  Analista asignado
                </span>
                <select
                  aria-label="Analista asignado"
                  disabled={updatingMeta}
                  value={ticket.assigned_to || ''}
                  onChange={(e) => onUpdateTicketFields(ticket, { assigned_to: e.target.value || null })}
                  className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-800'
                      : 'bg-[#111827] border-slate-700 text-slate-100'
                  }`}
                >
                  <option value="">Sin asignar</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.nombre || agent.email || agent.id}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {/* Conversation Thread */}
          <div className="space-y-3">
            <h3 className={`text-xs font-black uppercase tracking-widest ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              Hilo de conversación
            </h3>

            {messagesLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <CircleNotch size={14} className="animate-spin" />
                <span>Cargando mensajes…</span>
              </div>
            )}

            {messagesError && (
              <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 flex items-center justify-between gap-2 text-xs text-rose-400">
                <span>{messagesError}</span>
                <button
                  type="button"
                  onClick={() => onRetryMessages(ticket.id)}
                  className="font-bold underline"
                >
                  Reintentar
                </button>
              </div>
            )}

            {!messagesLoading && !messagesError && messages.length === 0 && (
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Aún no hay mensajes registrados en este ticket.
              </p>
            )}

            <div className="space-y-3">
              {messages.map((msg, idx) => {
                const isClient = msg.author_type === 'hr_requester'
                const isInternalMsg = !isClient && Boolean(msg.is_internal)

                if (isInternalMsg) {
                  return (
                    <div
                      key={msg.id || idx}
                      className={`rounded-xl border p-3.5 space-y-1.5 ${
                        isLight
                          ? 'bg-amber-50 border-amber-300 text-amber-950'
                          : 'bg-amber-500/10 border-amber-500/35 text-amber-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold">
                          <LockKey size={13} weight="bold" className="text-amber-500" />
                          {msg.author_label || 'Equipo ELVIA'}
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                              isLight
                                ? 'bg-amber-100 border-amber-300 text-amber-900'
                                : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                            }`}
                          >
                            Nota interna · Invisible para RR. HH.
                          </span>
                        </span>
                        <span className="opacity-75">{fmtDateTime(msg.created_at)}</span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap break-words">{msg.body}</p>
                    </div>
                  )
                }

                if (isClient) {
                  return (
                    <div
                      key={msg.id || idx}
                      className={`rounded-xl border p-3.5 space-y-1.5 ${
                        isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-900'
                          : 'bg-slate-900 border-slate-700 text-slate-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-indigo-400">
                          {msg.author_label || 'Equipo RR. HH.'}
                        </span>
                        <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>
                          {fmtDateTime(msg.created_at)}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap break-words">{msg.body}</p>
                    </div>
                  )
                }

                return (
                  <div
                    key={msg.id || idx}
                    className={`rounded-xl border p-3.5 space-y-1.5 ${
                      isLight
                        ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-slate-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-bold">
                        <span className={isLight ? 'text-emerald-800' : 'text-emerald-300'}>
                          {msg.author_label || 'Equipo de Soporte ELVIA'}
                        </span>
                        {msg.email_sent_at && (
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                              isLight
                                ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                : 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                            }`}
                          >
                            Enviado al cliente
                          </span>
                        )}
                      </span>
                      <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>
                        {fmtDateTime(msg.created_at)}
                      </span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.body}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Composer */}
        {(canManageSupport || canWriteInternalNote) && (
          <div
            className={`border-t px-6 py-4 space-y-3 ${
              isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-[#111827]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              {canManageSupport ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={!isInternal}
                    onClick={() => setComposerMode('external')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      !isInternal
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Respuesta al cliente (correo)
                  </button>
                  <button
                    type="button"
                    aria-pressed={isInternal}
                    onClick={() => setComposerMode('internal')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                      isInternal
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <LockKey size={13} weight="bold" />
                    Nota interna privada
                  </button>
                </div>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${
                    isLight
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                  }`}
                >
                  <LockKey size={13} weight="bold" />
                  Nota interna privada
                </span>
              )}

              {canManageSupport && !isInternal && (
                <button
                  type="button"
                  disabled={copilotBusy || sending}
                  onClick={handleCopilotClick}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all disabled:opacity-50 ${
                    isLight
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                      : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25'
                  }`}
                >
                  {copilotBusy ? <CircleNotch size={13} className="animate-spin" /> : <Sparkle size={13} weight="duotone" />}
                  Sugerir respuesta con IA
                </button>
              )}
            </div>

            {canManageSupport && !isInternal && (
              <p className={`text-[11px] font-medium ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Correo destinatario:{' '}
                <strong className={isLight ? 'text-slate-800' : 'text-slate-200'}>
                  {ticket.requester_email
                    ? [ticket.requester_name, ticket.requester_email].filter(Boolean).join(' · ')
                    : 'Se intentará enviar al responsable RR. HH. activo de la cuenta'}
                </strong>
              </p>
            )}

            <textarea
              aria-label="Mensaje del ticket"
              rows={3}
              maxLength={4000}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder={
                isInternal
                  ? 'Escribe una nota interna solo visible para el equipo de ELVIA…'
                  : 'Escribe la respuesta que se enviará por correo al equipo de RR. HH.…'
              }
              className={`w-full rounded-xl border p-3 text-sm focus:outline-none ${
                isLight
                  ? 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500'
                  : 'bg-slate-950 border-slate-700 text-slate-100 focus:border-indigo-500'
              }`}
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isInternal ? (
                <button
                  type="button"
                  disabled={sending || !composerText.trim()}
                  onClick={() => handleSubmitMessage({ is_internal: true })}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                >
                  {sending && <CircleNotch size={14} className="animate-spin" />}
                  Guardar nota interna
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={sending || !composerText.trim()}
                    onClick={() => handleSubmitMessage({ is_internal: false, next_status: 'working' })}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                  >
                    {sending && <CircleNotch size={14} className="animate-spin" />}
                    Enviar respuesta
                  </button>
                  <button
                    type="button"
                    disabled={sending || !composerText.trim()}
                    onClick={() => handleSubmitMessage({ is_internal: false, next_status: 'resolved' })}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                  >
                    {sending && <CircleNotch size={14} className="animate-spin" />}
                    Enviar y marcar resuelta
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}

const B2BSupportTab = ({ db, API_URL, theme, role, refreshSignal = 0, onRefreshingChange }) => {
  const isLight = theme === 'light'
  const canManageSupport = role === 'super_admin' || role === 'support'
  const canWriteInternalNote = canManageSupport || role === 'kam' || role === 'customer_success'

  const [tickets, setTickets] = useState([])
  const [summaryCounts, setSummaryCounts] = useState(null)
  const [agents, setAgents] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [assignedToFilter, setAssignedToFilter] = useState('')
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [fetchError, setFetchError] = useState('')

  const [selectedTicket, setSelectedTicket] = useState(null)
  const [threadMessages, setThreadMessages] = useState([])
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState('')

  const prevSignal = useRef(refreshSignal)

  const fetchSupportAgents = useCallback(async () => {
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/program/admin/support-agents`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      if (!res.ok) return
      const json = await res.json().catch(() => null)
      const list = Array.isArray(json) ? json : (Array.isArray(json?.agents) ? json.agents : [])
      setAgents(list)
    } catch {
      // Non-blocking: support agent filter still shows "Sin asignar"
    }
  }, [db, API_URL])

  const fetchSummaryCounts = useCallback(async (token) => {
    try {
      const accessToken = token || (await db.auth.getSession())?.data?.session?.access_token
      const res = await fetch(`${API_URL}/api/program/admin/tickets-summary`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      if (!res.ok) return
      const json = await res.json().catch(() => null)
      if (json && typeof json.openCount === 'number') {
        setSummaryCounts(json)
      }
    } catch {
      // Fallback silencioso al conteo de la página cargada
    }
  }, [db, API_URL])

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    onRefreshingChange?.(true)
    setFetchError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      fetchSummaryCounts(session?.access_token)
      const params = new URLSearchParams({ offset: String(offset) })
      if (statusFilter) params.set('status', statusFilter)
      if (priorityFilter) params.set('priority', priorityFilter)
      if (categoryFilter) params.set('category', categoryFilter)
      if (assignedToFilter) params.set('assignedTo', assignedToFilter)

      const res = await fetch(`${API_URL}/api/program/admin/tickets?${params.toString()}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudieron cargar las consultas B2B')
      }
      const list = Array.isArray(json) ? json : (Array.isArray(json?.tickets) ? json.tickets : [])
      setTickets(list)
      setSelectedTicket((prev) => {
        if (!prev) return null
        const fresh = list.find((item) => item.id === prev.id)
        return fresh ? { ...prev, ...fresh } : prev
      })
      return true
    } catch (err) {
      setFetchError(err.message || 'No se pudieron cargar las consultas B2B')
      return false
    } finally {
      setLoading(false)
      onRefreshingChange?.(false)
    }
  }, [db, API_URL, offset, statusFilter, priorityFilter, categoryFilter, assignedToFilter, onRefreshingChange])

  const fetchMessages = useCallback(async (ticketId) => {
    setThreadLoading(true)
    setThreadError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/program/admin/tickets/${ticketId}/messages`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo cargar el hilo de mensajes')
      }
      const list = Array.isArray(json) ? json : (Array.isArray(json?.messages) ? json.messages : [])
      setThreadMessages(list)
    } catch (err) {
      setThreadError(err.message || 'No se pudo cargar el hilo de mensajes')
    } finally {
      setThreadLoading(false)
    }
  }, [db, API_URL])

  useEffect(() => {
    fetchSupportAgents()
  }, [fetchSupportAgents])

  useEffect(() => {
    fetchTickets()
  }, [fetchTickets])

  useEffect(() => {
    if (refreshSignal === prevSignal.current) return
    prevSignal.current = refreshSignal
    fetchTickets().then((ok) => { if (ok) toast.success('Consultas actualizadas') })
  }, [refreshSignal, fetchTickets])

  useEffect(() => {
    if (!selectedTicket?.id) return
    fetchMessages(selectedTicket.id)
  }, [selectedTicket?.id, fetchMessages])

  const handleFilterChange = (nextStatus) => {
    if (nextStatus === statusFilter) return
    setOffset(0)
    setStatusFilter(nextStatus)
  }

  const patchTicket = async (ticket, patchBody, successMessage) => {
    setUpdatingId(ticket.id)
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/program/admin/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patchBody),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo actualizar la consulta')
      }

      const updated = json && json.id ? json : { ...ticket, ...patchBody }
      setTickets((prev) => {
        const mapped = prev.map((item) => (item.id === ticket.id ? { ...item, ...updated } : item))
        return statusFilter ? mapped.filter((item) => item.status === statusFilter) : mapped
      })
      setSelectedTicket((prev) => (prev && prev.id === ticket.id ? { ...prev, ...updated } : prev))
      fetchSummaryCounts(session?.access_token)
      if (successMessage) toast.success(successMessage)
      return true
    } catch (err) {
      toast.error(err.message || 'No se pudo actualizar la consulta')
      return false
    } finally {
      setUpdatingId(null)
    }
  }

  const handleUpdateStatus = (ticket, nextStatus) =>
    patchTicket(
      ticket,
      { status: nextStatus },
      nextStatus === 'working' ? 'Consulta marcada en atención' : 'Consulta marcada como resuelta'
    )

  const handleUpdateTicketFields = (ticket, fields) =>
    patchTicket(ticket, fields, 'Ticket actualizado')

  const handleRequestCopilot = async (ticketId) => {
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/program/admin/tickets/${ticketId}/copilot`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo generar la sugerencia con IA')
      }
      return json?.draft || ''
    } catch (err) {
      toast.error(err.message || 'No se pudo generar la sugerencia con IA')
      return ''
    }
  }

  const handleSendMessage = async (ticketId, payload) => {
    try {
      const { data: { session } } = await db.auth.getSession()
      const res = await fetch(`${API_URL}/api/program/admin/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudo enviar el mensaje')
      }

      const createdMsg = json?.message || (json?.id ? json : null)
      if (createdMsg) {
        setThreadMessages((prev) => [...prev, createdMsg])
      }
      if (json?.ticket) {
        setTickets((prev) => {
          const mapped = prev.map((item) => (item.id === ticketId ? { ...item, ...json.ticket } : item))
          return statusFilter ? mapped.filter((item) => item.status === statusFilter) : mapped
        })
        setSelectedTicket((prev) => (prev && prev.id === ticketId ? { ...prev, ...json.ticket } : prev))
      } else if (payload.next_status) {
        setTickets((prev) => {
          const mapped = prev.map((item) => (item.id === ticketId ? { ...item, status: payload.next_status } : item))
          return statusFilter ? mapped.filter((item) => item.status === statusFilter) : mapped
        })
        setSelectedTicket((prev) => (prev && prev.id === ticketId ? { ...prev, status: payload.next_status } : prev))
      }

      if (payload.is_internal) {
        toast.success('Nota interna guardada')
      } else {
        const delivered = Boolean(json?.emailSent ?? createdMsg?.email_sent_at)
        if (delivered) {
          toast.success(
            json?.emailRecipient
              ? `Respuesta enviada y correo entregado a ${json.emailRecipient}`
              : 'Respuesta enviada al cliente'
          )
        } else {
          toast('Respuesta guardada en el hilo (sin destinatario de correo disponible).', { icon: '⚠️', duration: 5000 })
        }
      }
      if (!payload.is_internal) fetchSummaryCounts()
      return true
    } catch (err) {
      toast.error(err.message || 'No se pudo enviar el mensaje')
      return false
    }
  }

  if (loading && tickets.length === 0 && !fetchError) {
    return <AdminSkeleton type="table" />
  }

  const openCount = summaryCounts?.openCount ?? tickets.filter((t) => t.status === 'open').length
  const workingCount = summaryCounts?.workingCount ?? tickets.filter((t) => t.status === 'working').length
  const slaRiskCount = summaryCounts?.slaRiskCount ?? tickets.filter((t) => t.sla_state === 'breached' || t.sla_state === 'at_risk').length
  const unassignedCount = summaryCounts?.unassignedCount ?? tickets.filter((t) => t.status !== 'resolved' && !t.assigned_to).length
  const unreadClientCount = tickets.filter((t) => t.has_unread_from_client).length
  const visibleTickets = onlyUnread ? tickets.filter((t) => t.has_unread_from_client) : tickets

  const kpiCards = [
    { label: 'Abiertas', value: openCount, tone: isLight ? 'text-amber-700' : 'text-amber-300' },
    { label: 'En atención', value: workingCount, tone: isLight ? 'text-indigo-700' : 'text-indigo-300' },
    { label: 'Con respuesta nueva', value: unreadClientCount, tone: isLight ? 'text-amber-700' : 'text-amber-300' },
    { label: 'SLA vencido / en riesgo', value: slaRiskCount, tone: isLight ? 'text-rose-700' : 'text-rose-300' },
    { label: 'Sin asignar', value: unassignedCount, tone: isLight ? 'text-slate-800' : 'text-slate-200' },
  ]

  const pageNumber = Math.floor(offset / PAGE_SIZE) + 1
  const hasPrev = offset > 0
  const hasNext = tickets.length === PAGE_SIZE

  return (
    <div className="max-w-7xl space-y-6 animate-fade-in">
      {/* Header */}
      <header
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border px-6 py-5 ${
          isLight
            ? 'bg-slate-900 border-slate-800 text-white'
            : 'bg-[#111827] border-slate-800 text-white'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
            <Lifebuoy size={26} weight="duotone" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter uppercase italic text-white">
              Soporte Corporativo (B2B)
            </h1>
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">
              Mesa de ayuda L2 y bandeja central de clientes RR. HH.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchTickets}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest transition-all"
        >
          <ArrowClockwise size={16} weight="bold" className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </header>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {kpiCards.map((item) => (
          <div
            key={item.label}
            className={`rounded-2xl border px-4 py-3.5 ${
              isLight
                ? 'bg-white border-slate-200 shadow-sm'
                : 'bg-[#111827] border-slate-800'
            }`}
          >
            <p className={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {item.label}
            </p>
            <p className={`mt-1 text-2xl font-black ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Rich Filters Row */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar consultas por estado">
            {FILTERS.map((f) => {
              const active = statusFilter === f.value && !onlyUnread
              return (
                <button
                  key={f.value || 'all'}
                  type="button"
                  onClick={() => {
                    setOnlyUnread(false)
                    handleFilterChange(f.value)
                  }}
                  aria-pressed={active}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-900/30'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        : 'bg-[#111827] border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setOnlyUnread((v) => !v)}
              aria-pressed={onlyUnread}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border transition-all cursor-pointer ${
                onlyUnread
                  ? 'bg-amber-600 border-amber-500 text-white shadow-lg shadow-amber-900/30'
                  : isLight
                    ? 'bg-white border-amber-200 text-amber-800 hover:bg-amber-50'
                    : 'bg-[#111827] border-amber-500/30 text-amber-300 hover:bg-amber-500/15'
              }`}
            >
              <ChatCircleDots size={14} weight="duotone" />
              Con mensaje nuevo ({unreadClientCount})
            </button>
          </div>

          <p className={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Mostrando {visibleTickets.length} {visibleTickets.length === 1 ? 'consulta' : 'consultas'} · Página {pageNumber}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            aria-label="Filtrar por prioridad"
            value={priorityFilter}
            onChange={(e) => {
              setOffset(0)
              setPriorityFilter(e.target.value)
            }}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isLight
                ? 'bg-white border-slate-200 text-slate-700'
                : 'bg-[#111827] border-slate-800 text-slate-200'
            }`}
          >
            <option value="">Todas las prioridades</option>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>

          <select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(e) => {
              setOffset(0)
              setCategoryFilter(e.target.value)
            }}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isLight
                ? 'bg-white border-slate-200 text-slate-700'
                : 'bg-[#111827] border-slate-800 text-slate-200'
            }`}
          >
            <option value="">Todas las categorías</option>
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>

          <select
            aria-label="Filtrar por analista"
            value={assignedToFilter}
            onChange={(e) => {
              setOffset(0)
              setAssignedToFilter(e.target.value)
            }}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none ${
              isLight
                ? 'bg-white border-slate-200 text-slate-700'
                : 'bg-[#111827] border-slate-800 text-slate-200'
            }`}
          >
            <option value="">Todos los analistas</option>
            <option value="unassigned">Sin asignar</option>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.nombre || agent.email || agent.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error */}
      {fetchError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-4 text-rose-300"
        >
          <div className="flex items-center gap-3">
            <Warning size={20} weight="duotone" className="text-rose-400 shrink-0" />
            <span className="text-sm font-semibold">{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={fetchTickets}
            className="px-4 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-bold uppercase tracking-wider text-rose-200 transition-colors"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Lista de tickets */}
      {!loading && visibleTickets.length === 0 && !fetchError ? (
        <div
          className={`rounded-2xl border p-12 text-center ${
            isLight
              ? 'bg-white border-slate-200 text-slate-500'
              : 'bg-[#111827] border-slate-800 text-slate-400'
          }`}
        >
          <Lifebuoy size={36} weight="duotone" className="mx-auto mb-3 text-indigo-400 opacity-70" />
          <h2 className={`text-base font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
            Sin consultas para este filtro
          </h2>
          <p className="text-sm mt-1">
            No se encontraron tickets B2B registrados con los filtros seleccionados.
          </p>
        </div>
      ) : (
        <div className="space-y-4" aria-busy={loading}>
          {visibleTickets.map((ticket) => {
            const companyName = ticket.companies?.name || 'Empresa'
            const companySlug = ticket.companies?.slug || ''
            const folio = (ticket.id || '').slice(0, 8)
            const isUpdating = updatingId === ticket.id
            const assigneeLabel = ticket.assigned_admin?.nombre || 'Sin asignar'
            const msgCount = Number(ticket.message_count || 0)

            return (
              <article
                key={ticket.id}
                className={`rounded-2xl border p-6 transition-colors ${
                  ticket.has_unread_from_client
                    ? isLight
                      ? 'bg-amber-50/40 border-amber-400 shadow-sm'
                      : 'bg-[#111827] border-amber-500/60'
                    : isLight
                      ? 'bg-white border-slate-200 text-slate-800 shadow-sm'
                      : 'bg-[#111827] border-slate-800 text-slate-100'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-3 flex-1 min-w-0">
                    {/* Metadata superior */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1.5">
                        <Buildings size={16} weight="duotone" className="text-indigo-400 shrink-0" />
                        <h3 className={`text-sm font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                          {companyName}
                        </h3>
                      </div>

                      {companySlug && (
                        <span
                          className={`text-xs font-mono px-2 py-0.5 rounded-lg border ${
                            isLight
                              ? 'bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {companySlug}
                        </span>
                      )}

                      <span
                        className={`text-xs font-mono px-2 py-0.5 rounded-lg border ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-500'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                        title={ticket.id}
                      >
                        Folio #{folio}
                      </span>

                      <TicketBadges ticket={ticket} isLight={isLight} />

                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                          isLight
                            ? 'bg-slate-50 border-slate-200 text-slate-600'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <UserCircle size={13} weight="duotone" />
                        {assigneeLabel}
                      </span>

                      {ticket.has_unread_from_client && (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-black ${
                            isLight
                              ? 'bg-amber-100 border-amber-300 text-amber-900'
                              : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                          Nuevo mensaje de RR. HH.
                        </span>
                      )}

                      {msgCount > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                            isLight
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                              : 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300'
                          }`}
                        >
                          <ChatCircleDots size={12} weight="duotone" />
                          Hilo ({msgCount})
                        </span>
                      )}
                    </div>

                    {/* Texto de la consulta */}
                    <p
                      className={`text-sm font-semibold leading-relaxed whitespace-pre-wrap break-words ${
                        isLight ? 'text-slate-800' : 'text-slate-100'
                      }`}
                    >
                      {ticket.subject}
                    </p>

                    {ticket.description && (
                      <p
                        className={`text-xs line-clamp-2 whitespace-pre-wrap break-words ${
                          isLight ? 'text-slate-600' : 'text-slate-300'
                        }`}
                      >
                        {ticket.description}
                      </p>
                    )}

                    <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      Solicitante:{' '}
                      <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>
                        {[ticket.requester_name, ticket.requester_email].filter(Boolean).join(' · ') || 'Responsable RR. HH. de la cuenta'}
                      </strong>
                    </p>

                    {/* Fechas y estado de notificación por correo */}
                    <div
                      className={`flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} weight="duotone" />
                        Registrada: <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>{fmtDateTime(ticket.created_at)}</strong>
                      </span>

                      {ticket.attended_at && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={14} weight="duotone" className="text-indigo-400" />
                          En atención: <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>{fmtDateTime(ticket.attended_at)}</strong>
                        </span>
                      )}

                      {ticket.resolved_at && (
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle size={14} weight="duotone" className="text-emerald-400" />
                          Resuelta: <strong className={isLight ? 'text-slate-700' : 'text-slate-200'}>{fmtDateTime(ticket.resolved_at)}</strong>
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border ${
                          ticket.notified_at
                            ? isLight
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                            : isLight
                              ? 'bg-slate-100 border-slate-200 text-slate-500'
                              : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        <EnvelopeSimple size={14} weight="duotone" />
                        {ticket.notified_at
                          ? `Correo enviado (${fmtDateTime(ticket.notified_at)})`
                          : 'Sin notificación por correo'}
                      </span>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedTicket(ticket)}
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs font-black uppercase tracking-wider transition-all ${
                        isLight
                          ? 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800'
                          : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                      }`}
                    >
                      <ChatCircleDots size={14} weight="duotone" />
                      Abrir mesa de ayuda
                    </button>

                    {canManageSupport && ticket.status !== 'resolved' && (
                      <>
                        {ticket.status === 'open' && (
                          <>
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleUpdateStatus(ticket, 'working')}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                            >
                              {isUpdating && <CircleNotch size={14} className="animate-spin" />}
                              Marcar en atención
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleUpdateStatus(ticket, 'resolved')}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                            >
                              {isUpdating && <CircleNotch size={14} className="animate-spin" />}
                              Resolver
                            </button>
                          </>
                        )}

                        {ticket.status === 'working' && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleUpdateStatus(ticket, 'resolved')}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider transition-all"
                          >
                            {isUpdating && <CircleNotch size={14} className="animate-spin" />}
                            Marcar resuelta
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Paginación */}
      <div
        className={`flex items-center justify-between gap-4 pt-2 border-t ${
          isLight ? 'border-slate-200' : 'border-slate-800'
        }`}
      >
        <button
          type="button"
          disabled={!hasPrev || loading}
          onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-[#111827] border-slate-800 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <CaretLeft size={14} weight="bold" />
          Anterior
        </button>

        <span className={`text-xs font-bold ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          Página {pageNumber}
        </span>

        <button
          type="button"
          disabled={!hasNext || loading}
          onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              : 'bg-[#111827] border-slate-800 text-slate-200 hover:bg-slate-800'
          }`}
        >
          Siguiente
          <CaretRight size={14} weight="bold" />
        </button>
      </div>

      {/* Helpdesk Detail Drawer */}
      {selectedTicket && (
        <HelpdeskDrawer
          ticket={selectedTicket}
          isLight={isLight}
          canManageSupport={canManageSupport}
          canWriteInternalNote={canWriteInternalNote}
          agents={agents}
          messages={threadMessages}
          messagesLoading={threadLoading}
          messagesError={threadError}
          updatingMeta={updatingId === selectedTicket.id}
          onClose={() => setSelectedTicket(null)}
          onUpdateTicketFields={handleUpdateTicketFields}
          onRetryMessages={fetchMessages}
          onSendMessage={handleSendMessage}
          onRequestCopilot={handleRequestCopilot}
        />
      )}
    </div>
  )
}

export default B2BSupportTab
