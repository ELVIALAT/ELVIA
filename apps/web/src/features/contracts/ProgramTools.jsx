import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { programRequest } from './programApi'
import { generarPdf } from '../../utils/pdf'
import { useLocale } from '../../context/LocaleStore'
import '../../i18n'

export const programSections = [
  ['resumen', 'Resumen'],
  ['licencias', 'Licencias y activaciones'],
  ['adopcion', 'Uso y adopción'],
  ['satisfaccion', 'Satisfacción'],
  ['indicador', 'Indicador ELVIA'],
  ['empleabilidad', 'Empleabilidad'],
  ['soporte', 'Soporte'],
]

const button = 'rounded-lg bg-teal-800 px-4 py-2 font-medium text-white transition hover:bg-teal-900 disabled:opacity-50'
const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none'
const card = 'rounded-xl border border-slate-200 bg-white p-5'

const HR_FEEDBACK_SNOOZE_KEY = 'elvia_hr_feedback_snooze'
const PARTICIPANT_FEEDBACK_SNOOZE_KEY = 'elvia_participant_feedback_snooze'
const SNOOZE_MS = 14 * 86400000

const SUGGESTED_QUESTION_KEYS = ['adoption', 'availableLicenses', 'topAreas']

const MODULE_METRICS = [
  ['autoconocimiento', 'bg-teal-700', '#0f766e'],
  ['brechas_plan', 'bg-sky-600', '#0284c7'],
  ['cv', 'bg-indigo-600', '#4f46e5'],
  ['linkedin', 'bg-cyan-700', '#0e7490'],
  ['entrevista', 'bg-violet-600', '#7c3aed'],
  ['vacantes_pipeline', 'bg-emerald-600', '#059669'],
  ['finanzas_salario', 'bg-amber-600', '#d97706'],
  ['bienestar_emprendimiento', 'bg-teal-600', '#0d9488'],
]
const CORE_MODULE_KEYS = ['autoconocimiento', 'cv', 'linkedin']

function isSnoozed(key) {
  try {
    const raw = localStorage.getItem(key)
    const until = Number(raw)
    return Number.isFinite(until) && until > Date.now()
  } catch {
    return false
  }
}

function setSnooze(key) {
  try {
    localStorage.setItem(key, String(Date.now() + SNOOZE_MS))
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function cleanReply(text) {
  return String(text || '')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^---+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function renderInlineMarkdown(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={idx} className="font-semibold text-slate-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  )
}

function renderReplyContent(text) {
  const cleaned = cleanReply(text)
  if (!cleaned) return null
  const lines = cleaned.split('\n')
  const blocks = []
  let listItems = []

  const flushList = () => {
    if (!listItems.length) return
    blocks.push({ type: 'list', items: listItems })
    listItems = []
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushList()
      continue
    }
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/)
    if (bulletMatch) {
      listItems.push(bulletMatch[1])
    } else {
      flushList()
      blocks.push({ type: 'p', text: line })
    }
  }
  flushList()

  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed">
      {blocks.map((block, idx) =>
        block.type === 'list' ? (
          <ul key={idx} className="list-disc space-y-1 pl-4">
            {block.items.map((item, j) => (
              <li key={j}>{renderInlineMarkdown(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={idx}>{renderInlineMarkdown(block.text)}</p>
        )
      )}
    </div>
  )
}

function useLoad(token, path, revision) {
  const [state, setState] = useState(null)
  useEffect(() => {
    let live = true
    programRequest(token, path)
      .then((data) => live && setState({ data, path, token, revision }))
      .catch((e) => live && setState({ error: e.message, path, token, revision }))
    return () => { live = false }
  }, [token, path, revision])
  return state?.path === path && state.token === token ? state : {}
}

export function Feedback({ token, participant = false, onSaved }) {
  const { t } = useTranslation('hrPortal')
  const [score, setScore] = useState('')
  const [outcome, setOutcome] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await programRequest(token, (participant ? 'participant' : 'hr') + '/feedback', {
        score: Number(score),
        outcome: outcome || null,
      })
      setStatus(t('feedback.savedStatus'))
      onSaved?.()
    } catch (err) {
      setStatus(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={card + ' space-y-3 print:hidden'} onSubmit={submit}>
      <h3 className="font-semibold text-slate-900">{t('feedback.title')}</h3>
      <label className="block text-sm text-slate-700">
        {t('feedback.satisfactionQuestion')}
        <select className={field + ' mt-1'} required value={score} onChange={(e) => setScore(e.target.value)}>
          <option value="">{t('feedback.chooseScore')}</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}{n === 1 ? t('feedback.scoreVeryLow') : n === 5 ? t('feedback.scoreVeryHigh') : ''}
            </option>
          ))}
        </select>
      </label>
      {participant && (
        <label className="block text-sm text-slate-700">
          {t('feedback.outcomeLabel')}
          <select className={field + ' mt-1'} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">{t('feedback.outcomeSkip')}</option>
            <option value="searching">{t('feedback.outcomeSearching')}</option>
            <option value="placed">{t('feedback.outcomePlaced')}</option>
            <option value="other">{t('feedback.outcomeOther')}</option>
          </select>
        </label>
      )}
      <button className={button} disabled={busy}>{t('feedback.submit')}</button>
      {status && <p role="status" className="text-sm text-teal-800">{status}</p>}
    </form>
  )
}

export function PeriodicFeedbackPrompt({ token }) {
  const { t } = useTranslation('hrPortal')
  const [snoozed, setSnoozed] = useState(() => isSnoozed(PARTICIPANT_FEEDBACK_SNOOZE_KEY))
  const [statusData, setStatusData] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!token || snoozed) return
    let live = true
    programRequest(token, 'participant/feedback/status')
      .then((res) => { if (live) setStatusData(res) })
      .catch(() => {})
    return () => { live = false }
  }, [token, snoozed])

  if (snoozed || !statusData?.eligible || statusData?.submitted || (statusData.daysActive ?? 0) < 5) {
    return null
  }

  function handleSnooze() {
    setSnooze(PARTICIPANT_FEEDBACK_SNOOZE_KEY)
    setSnoozed(true)
  }

  if (submitted) {
    return (
      <aside className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">{t('feedback.promptThankYou')}</p>
          <button type="button" onClick={() => setStatusData((prev) => ({ ...prev, submitted: true }))} className="text-xs font-semibold text-emerald-800 underline">
            {t('common.close')}
          </button>
        </div>
      </aside>
    )
  }

  return (
    <aside aria-label={t('feedback.promptAria')} className="rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{t('feedback.promptEyebrow')}</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">{t('feedback.promptTitle')}</p>
          <p className="mt-0.5 text-xs text-slate-600">{t('feedback.promptSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!expanded && (
            <button type="button" onClick={() => setExpanded(true)} className={button + ' text-xs'}>
              {t('feedback.promptCta')}
            </button>
          )}
          <button type="button" onClick={handleSnooze} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
            {t('feedback.promptSnooze')}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-4">
          <Feedback participant token={token} onSaved={() => setSubmitted(true)} />
        </div>
      )}
    </aside>
  )
}

const SUPPORT_CATEGORIES = [
  'operational_doubt',
  'technical_issue',
  'data_roster_change',
  'billing_contract',
]

const PRIORITY_BADGE_CLASS = {
  urgent: 'border-rose-200 bg-rose-50 text-rose-800',
  high: 'border-amber-200 bg-amber-50 text-amber-800',
  normal: 'border-sky-200 bg-sky-50 text-sky-800',
  low: 'border-slate-200 bg-slate-100 text-slate-700',
}

export function SupportBox({ token, scope = 'hr', initial = '', onChange, onNavigateSupport }) {
  const { t } = useTranslation('hrPortal')
  const [category, setCategory] = useState('operational_doubt')
  const [subject, setSubject] = useState(initial)
  const [description, setDescription] = useState('')
  const [triageBusy, setTriageBusy] = useState(false)
  const [triageResult, setTriageResult] = useState(null)
  const [escalated, setEscalated] = useState(false)
  const [id, setId] = useState(() => crypto.randomUUID())
  const [status, setStatus] = useState('')
  const [createdTicket, setCreatedTicket] = useState(null)
  const [busy, setBusy] = useState(false)

  async function askAiTriage() {
    if (scope !== 'hr' || subject.trim().length < 5 || triageBusy) return
    setTriageBusy(true)
    setStatus('')
    try {
      const payload = {
        category,
        subject: subject.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      }
      const res = await programRequest(token, 'hr/support/triage', payload)
      setTriageResult(res)
    } catch (err) {
      setStatus(err.message)
    } finally {
      setTriageBusy(false)
    }
  }

  async function createTicket() {
    const trimmedSubject = subject.trim()
    if (trimmedSubject.length < 5 || busy) return
    setBusy(true)
    setCreatedTicket(null)
    try {
      const payload = {
        id,
        subject: trimmedSubject,
        category,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(triageResult ? { ai_triage_attempted: true } : {}),
      }
      const ticket = await programRequest(token, scope + '/tickets', payload)
      setCreatedTicket(ticket)
      const folio = ticket.id.slice(0, 8)
      setStatus(ticket.notified_at ? t('support.folioSent', { folio }) : t('support.folioPending', { folio }))
      if (ticket.notified_at) {
        setSubject('')
        setDescription('')
        setTriageResult(null)
        setEscalated(false)
        setId(crypto.randomUUID())
      }
      onChange?.()
    } catch (err) {
      setStatus(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function submit(e) {
    e.preventDefault()
    await createTicket()
  }

  function handleResolvedWithAi() {
    setCategory('operational_doubt')
    setSubject('')
    setDescription('')
    setTriageResult(null)
    setEscalated(false)
    setCreatedTicket(null)
    setId(crypto.randomUUID())
    setStatus(t('support.resolvedToast'))
  }

  function handleEscalateToTeam() {
    setEscalated(true)
    createTicket()
  }

  const canAskAi = scope === 'hr' && subject.trim().length >= 5 && !triageBusy && !busy

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        {t('support.categoryLabel')}
        <select
          className={field + ' mt-1'}
          value={category}
          onChange={(e) => {
            setCategory(e.target.value)
            setTriageResult(null)
            setEscalated(false)
          }}
        >
          {SUPPORT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {t(`support.categories.${cat}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-medium text-slate-700">
        {t('support.label')}
        <textarea
          required
          minLength={5}
          maxLength={1200}
          rows={3}
          className={field + ' mt-1'}
          value={subject}
          placeholder={t('support.placeholder')}
          onChange={(e) => {
            setSubject(e.target.value)
            setId(crypto.randomUUID())
          }}
        />
      </label>

      <label className="block text-sm font-medium text-slate-700">
        {t('support.descriptionLabel')}
        <textarea
          maxLength={4000}
          rows={2}
          className={field + ' mt-1'}
          value={description}
          placeholder={t('support.descriptionPlaceholder')}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      {scope === 'hr' && category === 'operational_doubt' && !triageResult && !escalated && (
        <p className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
          {t('support.operationalHint')}
        </p>
      )}

      {scope === 'hr' && triageResult && (
        <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-teal-950">{t('support.aiTriageTitle')}</h4>
            {triageResult.recommendedPriority && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  PRIORITY_BADGE_CLASS[triageResult.recommendedPriority] || PRIORITY_BADGE_CLASS.normal
                }`}
              >
                {t('support.priorityLabel')}: {t(`support.priorities.${triageResult.recommendedPriority}`, { defaultValue: triageResult.recommendedPriority })}
              </span>
            )}
          </div>
          {renderReplyContent(triageResult.answer)}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleResolvedWithAi}
              className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              {t('support.resolvedWithAi')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleEscalateToTeam}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {t('support.escalateToTeam')}
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {scope === 'hr' && (
          <button
            type="button"
            onClick={askAiTriage}
            disabled={!canAskAi}
            className="rounded-lg border border-teal-700 bg-teal-50 px-4 py-2 text-sm font-medium text-teal-900 transition hover:bg-teal-100 disabled:opacity-50"
          >
            {triageBusy ? t('support.askingAi') : t('support.askAiFirst')}
          </button>
        )}
        <button type="submit" className={button} disabled={busy || triageBusy}>
          {t('support.submit')}
        </button>
      </div>

      {status && <p role="status" className="text-sm text-slate-700">{status}</p>}
      {createdTicket && onNavigateSupport && (
        <button
          type="button"
          onClick={onNavigateSupport}
          className="inline-flex items-center text-sm font-semibold text-teal-800 underline underline-offset-2 transition hover:text-teal-900"
        >
          {t('support.goToSupportPage')}
        </button>
      )}
    </form>
  )
}

export function ProgramAssistant({ token, onOpenSupport, onAiSuccess }) {
  const { t } = useTranslation('hrPortal')
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [ticket, setTicket] = useState(false)
  const bottom = useRef(null)

  useEffect(() => {
    if (open) bottom.current?.scrollIntoView?.({ block: 'nearest' })
  }, [messages, busy, open])

  async function ask(text) {
    const trimmed = text.trim()
    if (trimmed.length < 2 || busy) return
    const history = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({
        role: m.from === 'user' ? 'user' : 'assistant',
        content: String(m.text || '').trim().slice(0, 1200),
      }))
      .filter((m) => m.content.length > 0)

    setQuestion('')
    setBusy(true)
    setMessages((prev) => [...prev, { from: 'user', text: trimmed }])
    try {
      const { reply } = await programRequest(token, 'hr/assistant', { question: trimmed, history })
      setMessages((prev) => [...prev, { from: 'assistant', text: reply }])
      onAiSuccess?.()
    } catch (err) {
      setMessages((prev) => [...prev, { from: 'assistant', text: err.message, isError: true }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-40 print:hidden">
      {open && (
        <section
          aria-label={t('assistant.ariaLabel')}
          className="relative mb-3 flex h-[min(34rem,78vh)] w-[min(26rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center gap-3 bg-[#082c34] px-4 py-3.5 text-white">
            <div className="relative shrink-0">
              <img alt="" src="/Avatar-Elvia-HD.webp" className="h-10 w-10 rounded-full object-cover ring-2 ring-white/20" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#082c34]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold leading-tight text-white">{t('assistant.title')}</h3>
              <p className="text-xs text-teal-100/90">{t('assistant.subtitle')}</p>
            </div>
            <button
              type="button"
              aria-label={t('assistant.closeAria')}
              className="ml-auto flex h-8 w-8 items-center justify-center rounded-full text-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-white p-4 text-sm" aria-live="polite">
            {!messages.length && (
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <img alt="" src="/Avatar-Elvia-HD.webp" className="mt-0.5 h-6 w-6 shrink-0 rounded-full object-cover" />
                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm bg-slate-100 px-3.5 py-2.5 text-slate-800">
                    <p className="text-[13.5px] leading-relaxed">
                      {t('assistant.greeting')}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pl-8">
                  {SUGGESTED_QUESTION_KEYS.map((qKey) => {
                    const qText = t(`assistant.suggestedQuestions.${qKey}`)
                    return (
                      <button
                        key={qKey}
                        type="button"
                        onClick={() => ask(qText)}
                        className="rounded-full border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-left text-xs font-medium text-teal-900 transition hover:border-teal-300 hover:bg-teal-100/70"
                      >
                        {qText}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {messages.map((m, i) =>
              m.from === 'user' ? (
                <div key={i} className="flex justify-end">
                  <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#082c34] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-white shadow-sm">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex items-start gap-2">
                  <img alt="" src="/Avatar-Elvia-HD.webp" className="mt-0.5 h-6 w-6 shrink-0 rounded-full object-cover" />
                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm bg-slate-100 px-3.5 py-2.5 text-slate-800">
                    {renderReplyContent(m.text)}
                  </div>
                </div>
              )
            )}

            {busy && (
              <div className="flex items-start gap-2">
                <img alt="" src="/Avatar-Elvia-HD.webp" className="mt-0.5 h-6 w-6 shrink-0 rounded-full object-cover" />
                <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-3.5 py-2.5 text-xs text-slate-500">
                  {t('assistant.thinking')}
                </div>
              </div>
            )}
            <div ref={bottom} />
          </div>

          {ticket && (
            <div
              role="dialog"
              aria-label={t('assistant.ticketDialogAria')}
              className="absolute inset-0 z-10 flex flex-col bg-white/95 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                <h4 className="text-sm font-semibold text-slate-900">{t('assistant.ticketDialogTitle')}</h4>
                <button
                  type="button"
                  onClick={() => setTicket(false)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70"
                >
                  {t('common.close')}
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <SupportBox
                  token={token}
                  initial={messages.filter((m) => m.from === 'user').at(-1)?.text || ''}
                  onNavigateSupport={() => { setTicket(false); setOpen(false); onOpenSupport?.() }}
                />
              </div>
            </div>
          )}

          <div className="border-t border-slate-200 bg-slate-50/70 px-3 pb-2.5 pt-3">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                ask(question)
              }}
            >
              <input
                aria-label={t('assistant.inputAria')}
                className={field}
                value={question}
                maxLength={600}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t('assistant.inputPlaceholder')}
              />
              <button className={button + ' shrink-0 text-sm'} disabled={busy || question.trim().length < 2}>
                {t('assistant.send')}
              </button>
            </form>
            <div className="mt-2 text-center">
              <button
                type="button"
                onClick={() => setTicket(true)}
                className="text-[11px] text-slate-500 transition hover:text-teal-800 hover:underline"
              >
                {t('assistant.openSupportCta')}
              </button>
            </div>
          </div>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="ml-auto flex items-center gap-2 rounded-full bg-[#082c34] px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:bg-teal-900"
      >
        <img src="/Avatar-Elvia-HD.webp" alt="" className="h-8 w-8 rounded-full object-cover" />
        {t('brand.elvia')}
      </button>
    </div>
  )
}

function HrTicketThread({ token, ticketId, dateLocale, onReplySent, onThreadOpened }) {
  const { t } = useTranslation('hrPortal')
  const [expanded, setExpanded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState(null)
  const [threadError, setThreadError] = useState('')
  const [replyBody, setReplyBody] = useState('')
  const [sending, setSending] = useState(false)

  async function toggleThread() {
    const next = !expanded
    setExpanded(next)
    if (next) {
      onThreadOpened?.(ticketId)
    }
    if (next && messages === null && !loading) {
      setLoading(true)
      setThreadError('')
      try {
        const res = await programRequest(token, 'hr/tickets/' + ticketId + '/messages')
        const list = Array.isArray(res) ? res : (Array.isArray(res?.messages) ? res.messages : [])
        setMessages(list)
      } catch (err) {
        setThreadError(err.message)
      } finally {
        setLoading(false)
      }
    }
  }

  async function handleSendReply(e) {
    e.preventDefault()
    const trimmed = replyBody.trim()
    if (!trimmed || sending) return
    setSending(true)
    setThreadError('')
    try {
      const res = await programRequest(token, 'hr/tickets/' + ticketId + '/messages', { body: trimmed })
      const created = res?.message || res
      if (created) {
        setMessages((prev) => [...(prev || []), created])
      }
      setReplyBody('')
      onReplySent?.()
    } catch (err) {
      setThreadError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <button
        type="button"
        onClick={toggleThread}
        aria-expanded={expanded}
        className="text-xs font-semibold text-teal-800 underline underline-offset-2 transition hover:text-teal-900"
      >
        {expanded ? t('support.hideThread') : t('support.viewThread')}
      </button>

      {expanded && (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          {loading && <p className="text-xs text-slate-500">{t('support.threadLoading')}</p>}
          {threadError && <p role="alert" className="text-xs text-red-700">{threadError}</p>}

          {!loading && Array.isArray(messages) && messages.length === 0 && (
            <p className="text-xs text-slate-600">{t('support.threadEmpty')}</p>
          )}

          {!loading && Array.isArray(messages) && messages.length > 0 && (
            <div className="space-y-2.5">
              {messages.map((msg, idx) => {
                const isHr = msg.author_type === 'hr_requester'
                const author = msg.author_label || (isHr ? t('support.authorHr') : t('support.authorElvia'))
                return (
                  <div
                    key={msg.id || idx}
                    className={`rounded-lg border px-3 py-2.5 text-sm ${
                      isHr
                        ? 'border-slate-200 bg-white text-slate-800'
                        : 'border-teal-200 bg-teal-50/70 text-slate-900'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{author}</span>
                      {msg.created_at && (
                        <span>{new Date(msg.created_at).toLocaleString(dateLocale)}</span>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{msg.body}</p>
                  </div>
                )
              })}
            </div>
          )}

          <form onSubmit={handleSendReply} className="space-y-2 pt-1">
            <label className="block text-xs font-medium text-slate-700">
              {t('support.replyLabel')}
              <textarea
                required
                minLength={2}
                maxLength={4000}
                rows={2}
                value={replyBody}
                placeholder={t('support.replyPlaceholder')}
                onChange={(e) => setReplyBody(e.target.value)}
                className={field + ' mt-1'}
              />
            </label>
            <button
              type="submit"
              disabled={sending || !replyBody.trim()}
              className={button + ' text-xs'}
            >
              {sending ? t('support.sendingReply') : t('support.sendReply')}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

export function Tickets({ token, scope, externalRevision = 0 }) {
  const { t } = useTranslation('hrPortal')
  const { locale } = useLocale()
  const dateLocale = locale === 'en' ? 'en-US' : 'es-MX'
  const [revision, refresh] = useState(0)
  const [offset, setOffset] = useState(0)
  const [activeTab, setActiveTab] = useState('all')
  const [seenRevision, setSeenRevision] = useState(0)
  const [error, setError] = useState('')
  const { data, error: loadError } = useLoad(token, scope + '/tickets?offset=' + offset, `${revision}:${externalRevision}`)

  const isTicketUnread = (ticketItem) => {
    if (!ticketItem?.has_unread_from_staff) return false
    const marker = ticketItem.last_message_at || '1'
    try {
      return localStorage.getItem(`elvia_hr_ticket_seen_${ticketItem.id}`) !== marker
    } catch {
      return true
    }
  }

  const markTicketSeen = (ticketItem) => {
    const marker = ticketItem.last_message_at || '1'
    try {
      localStorage.setItem(`elvia_hr_ticket_seen_${ticketItem.id}`, marker)
    } catch {
      // Silenciar almacenamiento restringido
    }
    setSeenRevision((v) => v + 1)
  }

  async function update(id, status) {
    try {
      await programRequest(token, scope + '/tickets/' + id, { status }, 'PATCH')
      refresh((v) => v + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  const allTickets = Array.isArray(data) ? data : []
  const isRepliedTicket = (item) =>
    item.status === 'working' || (item.status !== 'resolved' && Number(item.message_count || 0) > 0)
  const openTickets = allTickets.filter((item) => item.status === 'open' && Number(item.message_count || 0) === 0)
  const repliedTickets = allTickets.filter(isRepliedTicket)
  const closedTickets = allTickets.filter((item) => item.status === 'resolved')
  const visibleTickets =
    activeTab === 'open'
      ? openTickets
      : activeTab === 'replied'
        ? repliedTickets
        : activeTab === 'closed'
          ? closedTickets
          : allTickets

  void seenRevision
  const unreadStaffCount = allTickets.filter(isTicketUnread).length
  const tabItems = [
    { id: 'all', label: t('support.tabs.all'), count: allTickets.length },
    { id: 'open', label: t('support.tabs.open'), count: openTickets.length },
    { id: 'replied', label: t('support.tabs.replied'), count: repliedTickets.length },
    { id: 'closed', label: t('support.tabs.closed'), count: closedTickets.length },
  ]

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t('support.title')}</h2>
      </div>
      {scope === 'hr' && <SupportBox token={token} onChange={() => refresh((v) => v + 1)} />}

      {unreadStaffCount > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          <span>{t('support.unreadBanner', { count: unreadStaffCount })}</span>
        </div>
      )}

      {data && allTickets.length > 0 && (
        <div role="tablist" aria-label={t('support.title')} className="flex flex-wrap gap-2">
          {tabItems.map((tabItem) => {
            const selected = activeTab === tabItem.id
            return (
              <button
                key={tabItem.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tabItem.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  selected
                    ? 'border-teal-800 bg-teal-800 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{tabItem.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    selected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tabItem.count}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <p role="status">
        {error ||
          loadError ||
          (!data
            ? t('support.loading')
            : !allTickets.length
              ? t('support.empty')
              : !visibleTickets.length
                ? t('support.emptyTab')
                : '')}
      </p>

      {visibleTickets.map((ticketItem) => {
        const categoryKey = ticketItem.category || 'general'
        const priorityKey = ticketItem.priority || 'normal'
        const msgCount = Number(ticketItem.message_count || 0)
        const unread = isTicketUnread(ticketItem)
        return (
          <article
            key={ticketItem.id}
            className={`${card} ${unread ? 'border-amber-400 bg-amber-50/30' : ''}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <b>{t('support.ticketFolio', { folio: ticketItem.id.slice(0, 8) })}</b>
              <span>· {t(`support.ticketStatus.${ticketItem.status}`, { defaultValue: ticketItem.status })}</span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {t(`support.categories.${categoryKey}`, { defaultValue: categoryKey })}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  PRIORITY_BADGE_CLASS[priorityKey] || PRIORITY_BADGE_CLASS.normal
                }`}
              >
                {t(`support.priorities.${priorityKey}`, { defaultValue: priorityKey })}
              </span>
              {unread && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  {t('support.newStaffReplyBadge')}
                </span>
              )}
              {msgCount > 0 && (
                <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
                  {t('support.threadCount', { count: msgCount })}
                </span>
              )}
            </div>
            <p className="mt-2 font-medium text-slate-900">{ticketItem.subject}</p>
            {ticketItem.description && (
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{ticketItem.description}</p>
            )}
            <p className="mt-2 text-sm text-slate-500">
              {t('support.createdAt', { date: new Date(ticketItem.created_at).toLocaleString(dateLocale) })}
              {ticketItem.attended_at ? t('support.attendedAt', { date: new Date(ticketItem.attended_at).toLocaleString(dateLocale) }) : ''}
              {ticketItem.resolved_at ? t('support.resolvedAt', { date: new Date(ticketItem.resolved_at).toLocaleString(dateLocale) }) : ''}
            </p>
            {scope === 'hr' && (
              <HrTicketThread
                token={token}
                ticketId={ticketItem.id}
                dateLocale={dateLocale}
                onThreadOpened={() => markTicketSeen(ticketItem)}
                onReplySent={() => refresh((v) => v + 1)}
              />
            )}
            {scope !== 'hr' && ticketItem.status !== 'resolved' && (
              <button className={button + ' mt-3'} onClick={() => update(ticketItem.id, ticketItem.status === 'open' ? 'working' : 'resolved')}>
                {ticketItem.status === 'open' ? t('support.attendAction') : t('support.resolveAction')}
              </button>
            )}
          </article>
        )
      })}
      {offset > 0 && <button onClick={() => setOffset(offset - 50)}>{t('common.previous')}</button>}{' '}
      {data?.length === 50 && <button onClick={() => setOffset(offset + 50)}>{t('common.next')}</button>}
    </section>
  )
}

function SatisfactionCard({ title, entry }) {
  const { t } = useTranslation('hrPortal')
  const hasResponses = Boolean(entry && Number(entry.responses) > 0)
  const score = hasResponses ? Number(entry.score || 0) : 0
  const filledStars = Math.round(score)

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        {hasResponses && (
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
            {t('report.satisfaction.response', { count: entry.responses })}
          </span>
        )}
      </div>
      {hasResponses ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{score.toFixed(1)}</span>
            <span className="text-sm font-medium text-slate-500">/ 5</span>
            <span className="ml-auto text-base tracking-wide text-amber-500" aria-label={t('report.satisfaction.starsAria', { score: score.toFixed(1) })}>
              {[1, 2, 3, 4, 5].map((n) => (n <= filledStars ? '★' : '☆')).join('')}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-teal-700 transition-all" style={{ width: `${Math.min(100, (score / 5) * 100)}%` }} />
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">{t('report.satisfaction.empty')}</p>
      )}
    </article>
  )
}

function EmployabilityDashboard({ participant, placementsSummary }) {
  const { t } = useTranslation('hrPortal')
  const [highlightOutcome, setHighlightOutcome] = useState(null)
  const ps = placementsSummary || {}
  const responses = Number(participant?.outcome_responses ?? 0)
  const searching = Number(participant?.searching ?? 0)
  const surveyPlaced = Number(participant?.placed ?? 0)
  const totalRegisteredPlaced = Number(ps.totalPlaced ?? 0)
  const rate = responses > 0 ? Math.round((100 * surveyPlaced) / responses) : null
  const avgDays = Number.isFinite(Number(ps.avgDaysInProgram)) && ps.avgDaysInProgram !== null
    ? Number(ps.avgDaysInProgram)
    : null

  const byOutcome = ps.byOutcome || {}
  const outcomes = [
    { key: 'employment', count: Number(byOutcome.employment ?? 0), barClass: 'bg-teal-600', dotClass: 'bg-teal-600' },
    { key: 'consulting', count: Number(byOutcome.consulting ?? 0), barClass: 'bg-indigo-600', dotClass: 'bg-indigo-600' },
    { key: 'entrepreneurship', count: Number(byOutcome.entrepreneurship ?? 0), barClass: 'bg-amber-500', dotClass: 'bg-amber-500' },
  ]
  const outcomeTotal = outcomes.reduce((acc, o) => acc + o.count, 0)

  const byModality = ps.byModality || {}
  const modalities = [
    { key: 'remote', count: Number(byModality.remote ?? 0), color: '#0d9488', dotClass: 'bg-teal-600' },
    { key: 'hybrid', count: Number(byModality.hybrid ?? 0), color: '#4f46e5', dotClass: 'bg-indigo-600' },
    { key: 'onsite', count: Number(byModality.onsite ?? 0), color: '#f59e0b', dotClass: 'bg-amber-500' },
  ]
  const modalityTotal = modalities.reduce((acc, m) => acc + m.count, 0)

  const byArea = Array.isArray(ps.byArea) ? ps.byArea : []
  const maxAreaPlaced = Math.max(1, ...byArea.map((a) => Number(a.count || 0)))

  const destinationCompanies = Array.isArray(ps.destinationCompanies) ? ps.destinationCompanies : []
  const optInCount = Number(ps.optInCompaniesCount ?? destinationCompanies.reduce((s, c) => s + Number(c.count || 0), 0))
  const maxDestCount = Math.max(1, ...destinationCompanies.map((c) => Number(c.count || 0)))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t('report.employability.title')}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{t('report.employability.subtitle')}</p>
        </div>
      </div>

      {/* 4 KPI cards claros */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">{t('report.employability.kpiResponses')}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{responses}</p>
          <p className="mt-1 text-xs text-slate-500">{t('report.employability.kpiResponsesHint')}</p>
        </article>
        <article className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
          <p className="text-xs font-medium text-amber-900">{t('report.employability.kpiSearching')}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-amber-950">{searching}</p>
          <p className="mt-1 text-xs text-amber-800">{t('report.employability.kpiSearchingHint')}</p>
        </article>
        <article className="rounded-2xl border border-teal-200 bg-teal-50/40 p-5 shadow-sm">
          <p className="text-xs font-medium text-teal-900">{t('report.employability.kpiPlaced')}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-teal-950">{responses > 0 ? surveyPlaced : totalRegisteredPlaced}</p>
          <p className="mt-1 text-xs text-teal-800">
            {rate !== null
              ? t('report.employability.kpiPlacedRate', { rate })
              : t('report.employability.kpiPlacedRegistered', { count: totalRegisteredPlaced })}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">{t('report.employability.kpiAvgDays')}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {avgDays !== null ? t('report.employability.daysUnit', { count: avgDays }) : t('common.dash')}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t('report.employability.kpiAvgDaysHint')}</p>
        </article>
      </div>

      {/* Desglose por Tipo de salida y Modalidad */}
      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="font-semibold text-slate-900">{t('report.employability.outcomeTitle')}</h4>
          {outcomeTotal > 0 ? (
            <div className="mt-4 space-y-3">
              {outcomes.map(({ key, count, barClass, dotClass }) => {
                const pct = Math.round((count / outcomeTotal) * 100)
                const active = highlightOutcome === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setHighlightOutcome((prev) => (prev === key ? null : key))}
                    className={`block w-full rounded-lg p-2 text-left transition ${active ? 'bg-slate-100 ring-1 ring-slate-300' : 'hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                        <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} />
                        {t(`report.employability.outcomes.${key}`)}
                      </span>
                      <span className="text-xs tabular-nums text-slate-600">
                        <strong className="text-slate-900">{count}</strong> · {pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">{t('report.employability.noBreakdownData')}</p>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h4 className="font-semibold text-slate-900">{t('report.employability.modalityTitle')}</h4>
          {modalityTotal > 0 ? (
            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <div className="relative h-32 w-32 shrink-0">
                <svg viewBox="0 0 120 120" className="h-full w-full" role="img" aria-label={t('report.employability.modalityTitle')}>
                  <circle cx="60" cy="60" r="44" fill="none" stroke="#f1f5f9" strokeWidth="16" />
                  {(() => {
                    const circ = 2 * Math.PI * 44
                    let acc = 0
                    return modalities.map((m) => {
                      if (!m.count) return null
                      const dash = (m.count / modalityTotal) * circ
                      const off = -acc
                      acc += dash
                      return (
                        <circle
                          key={m.key}
                          cx="60"
                          cy="60"
                          r="44"
                          fill="none"
                          stroke={m.color}
                          strokeWidth="16"
                          strokeDasharray={`${dash} ${circ - dash}`}
                          strokeDashoffset={off}
                          transform="rotate(-90 60 60)"
                        />
                      )
                    })
                  })()}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-bold tabular-nums text-slate-900">{modalityTotal}</span>
                  <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{t('report.employability.kpiPlaced')}</span>
                </div>
              </div>
              <ul className="w-full space-y-2.5 text-sm">
                {modalities.map((m) => {
                  const pct = Math.round((m.count / modalityTotal) * 100)
                  return (
                    <li key={m.key} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className={`h-2.5 w-2.5 rounded-full ${m.dotClass}`} />
                        {t(`report.employability.modalities.${m.key}`)}
                      </span>
                      <span className="text-xs tabular-nums text-slate-600">
                        <strong className="text-slate-900">{m.count}</strong> · {pct}%
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">{t('report.employability.noBreakdownData')}</p>
          )}
        </article>
      </div>

      {/* Recolocaciones por área + Empresas destino anónimas opt-in */}
      <div className="grid gap-4 lg:grid-cols-2">
        {byArea.length > 0 && (
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h4 className="font-semibold text-slate-900">{t('report.employability.byAreaTitle')}</h4>
            <div className="mt-4 space-y-3">
              {byArea.map((entry) => {
                const widthPct = Math.round((Number(entry.count || 0) / maxAreaPlaced) * 100)
                return (
                  <div key={entry.area} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800">{entry.area}</span>
                      <span className="text-xs font-semibold tabular-nums text-teal-800">{entry.count}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-teal-600" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </article>
        )}

        <article className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${byArea.length === 0 ? 'lg:col-span-2' : ''}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="font-semibold text-slate-900">{t('report.employability.destinationCompanies.title')}</h4>
              <p className="mt-0.5 text-xs text-slate-500">{t('report.employability.destinationCompanies.subtitle')}</p>
            </div>
            {optInCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                {t('report.employability.destinationCompanies.optInBadge', { count: optInCount })}
              </span>
            )}
          </div>

          {destinationCompanies.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {destinationCompanies.map((company) => {
                const pct = Math.round((Number(company.count || 0) / maxDestCount) * 100)
                return (
                  <div key={company.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800">{company.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                        {t('report.employability.destinationCompanies.participantsCount', { count: company.count })}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#082c34]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">{t('report.employability.destinationCompanies.empty')}</p>
          )}

          <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
            {t('report.employability.destinationCompanies.privacyNote')}
          </p>
        </article>
      </div>
    </div>
  )
}

export function Report({ token, section, scope = 'hr', companyName = 'ELVIA', externalRevision = 0 }) {
  const { t } = useTranslation('hrPortal')
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [revision, refresh] = useState(0)
  const [selectedArea, setSelectedArea] = useState('all')
  const [selectedModules, setSelectedModules] = useState(() => MODULE_METRICS.map(([key]) => key))
  const [chartMode, setChartMode] = useState('bars')
  const [exporting, setExporting] = useState(false)
  const [showHrFeedback, setShowHrFeedback] = useState(false)
  const [hrSnoozed, setHrSnoozed] = useState(() => isSnoozed(HR_FEEDBACK_SNOOZE_KEY))
  const reportRef = useRef(null)

  const { data, error } = useLoad(token, scope + '/report?period=' + month, `${revision}:${externalRevision}`)
  if (section === 'soporte') return <Tickets token={token} scope={scope} externalRevision={externalRevision} />

  const all = section === 'informe'
  const showAdoption = all || section === 'adopcion'
  const feedbackList = data?.feedback || []
  const participant = feedbackList.find((f) => f.audience === 'participant')
  const hrFeedback = feedbackList.find((f) => f.audience === 'hr')
  const areas = data?.byArea || []
  const activeArea = selectedArea !== 'all' && areas.some((r) => r.area === selectedArea) ? selectedArea : 'all'
  const areaObj = activeArea === 'all' ? null : areas.find((r) => r.area === activeArea)

  const summary = data?.summary || {}
  const activatedCount = summary.activated ?? 0
  const pendingCount = summary.pending ?? 0
  const invitedBase = activatedCount + pendingCount
  const activationRate = invitedBase > 0 ? Math.round((activatedCount / invitedBase) * 100) : 0

  async function handleDownloadPdf() {
    if (!reportRef.current || exporting) return
    setExporting(true)
    try {
      await generarPdf(reportRef.current, {
        filename: t('report.pdfFilenamePrefix') + month + '.pdf',
        margin: 8,
      })
    } finally {
      setExporting(false)
    }
  }

  function handleSnoozeHr() {
    setSnooze(HR_FEEDBACK_SNOOZE_KEY)
    setHrSnoozed(true)
    setShowHrFeedback(false)
  }

  const toggleModule = (key) => {
    setSelectedModules((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key]
    )
  }

  const areaColumns = ['area', 'invited', 'active', 'selfDiscovery', 'cv', 'linkedin', 'placed']

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h2 className="text-xl font-bold text-slate-900">
          {all ? t('sections.informe') : t(`sections.${section}`)}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <span>{t('report.periodLabel')}</span>
            <input
              required
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            />
          </label>
          {showAdoption && data && (
            <>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <span className="sr-only">{t('report.areaLabelSr')}</span>
                <select
                  aria-label={t('report.areaFilterAria')}
                  value={activeArea}
                  onChange={(e) => setSelectedArea(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
                >
                  <option value="all">{t('report.allAreas')}</option>
                  {areas.map((row) => (
                    <option key={row.area} value={row.area}>{row.area}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={exporting}
                className={button + ' text-sm'}
              >
                {exporting ? t('report.generatingPdf') : t('report.downloadPdf')}
              </button>
            </>
          )}
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-700">{error}</p>
      ) : !data ? (
        <p role="status" className="text-sm text-slate-600">{t('report.loadingMetrics')}</p>
      ) : (
        <>
          {showAdoption && (
            <div ref={reportRef} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{t('report.headerEyebrow')}</p>
                  <h3 className="mt-1 text-2xl font-bold text-slate-900">{companyName || t('brand.elvia')}</h3>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <p><span className="font-semibold text-slate-800">{t('report.headerPeriod')}</span> {month}</p>
                  <p className="mt-1"><span className="font-semibold text-slate-800">{t('report.headerArea')}</span> {activeArea === 'all' ? t('report.allAreas') : activeArea}</p>
                </div>
              </header>

              {all && (
                <article className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                  <h4 className="font-semibold text-slate-900">{t('report.periodOperations.title')}</h4>
                  <p className="mt-1">{t('report.periodOperations.summary', { activated: data.activated ?? 0, tickets: data.tickets ?? 0 })}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {t('report.periodOperations.today', {
                      activated: summary.activated ?? 0,
                      pending: summary.pending ?? 0,
                      available: summary.available ?? 0,
                      expired: summary.expired ?? 0,
                    })}
                  </p>
                </article>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">{t('report.kpi.activationRate')}</p>
                  <p className="mt-1.5 text-3xl font-bold text-teal-900">{activationRate}%</p>
                  <p className="mt-1 text-xs text-slate-500">{t('report.kpi.invitationsRatio', { activated: activatedCount, total: invitedBase })}</p>
                </article>
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">{t('report.kpi.activeLicenses')}</p>
                  <p className="mt-1.5 text-3xl font-bold text-slate-900">{activatedCount}</p>
                  <p className="mt-1 text-xs text-slate-500">{t('report.kpi.availableCount', { count: summary.available ?? 0 })}</p>
                </article>
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">{t('report.kpi.participantsWithModules')}</p>
                  <p className="mt-1.5 text-3xl font-bold text-slate-900">{data.modules?.total ?? 0}</p>
                  <p className="mt-1 text-xs text-slate-500">{t('report.kpi.withRecordedProgress')}</p>
                </article>
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">{t('report.kpi.aiOperations')}</p>
                  <p className="mt-1.5 text-3xl font-bold text-slate-900">{data.ai ?? 0}</p>
                  <p className="mt-1 text-xs text-slate-500">{t('report.kpi.strategicGuidance')}</p>
                </article>
              </div>

              <article className="space-y-4 rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-slate-900">{t('report.moduleProgress.title')}</h4>
                    <p className="text-xs text-slate-500">
                      {areaObj ? t('report.moduleProgress.activeFilter', { area: areaObj.area }) : t('report.moduleProgress.allActiveSummary')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setChartMode('bars')}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${chartMode === 'bars' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                      >
                        {t('report.moduleProgress.viewBars')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartMode('columns')}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${chartMode === 'columns' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                      >
                        {t('report.moduleProgress.viewColumns')}
                      </button>
                    </div>
                    {areaObj && (
                      <button
                        type="button"
                        onClick={() => setSelectedArea('all')}
                        className="text-xs font-medium text-teal-800 underline"
                      >
                        {t('report.moduleProgress.viewAllAreas')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Chips dinámicos de macro-módulos */}
                <div className="space-y-2 print:hidden">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedModules(MODULE_METRICS.map(([key]) => key))}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {t('report.moduleProgress.selectAll')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedModules(CORE_MODULE_KEYS)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {t('report.moduleProgress.selectCore')}
                    </button>
                    <span className="text-[11px] text-slate-500">{t('report.moduleProgress.privacyBadge')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MODULE_METRICS.map(([key]) => {
                      const active = selectedModules.includes(key)
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleModule(key)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                          }`}
                        >
                          {t(`modules.${key}`)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {(() => {
                  const macroGlobal = data.macroModules || data.modules || {}
                  const macroArea = areaObj ? (areaObj.macroModules || areaObj) : null
                  const visibleMetrics = MODULE_METRICS.filter(([key]) => selectedModules.includes(key))
                  const total = areaObj ? (areaObj.activated ?? 0) : (macroGlobal.total ?? data.modules?.total ?? 0)

                  if (!visibleMetrics.length) {
                    return <p className="text-sm text-slate-500">{t('report.moduleProgress.emptySelection')}</p>
                  }

                  if (chartMode === 'columns') {
                    return (
                      <div className="overflow-x-auto pt-2">
                        <div className="flex min-w-[520px] items-end justify-around gap-3 rounded-xl bg-slate-50/70 px-4 pb-4 pt-6">
                          {visibleMetrics.map(([key, , hexColor]) => {
                            const count = areaObj ? Number(macroArea?.[key] ?? 0) : Number(macroGlobal?.[key] ?? 0)
                            const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0
                            return (
                              <div key={key} className="flex w-20 flex-col items-center gap-2 text-center">
                                <span className="text-xs font-bold tabular-nums text-slate-900">{pct}%</span>
                                <div className="flex h-36 w-10 items-end overflow-hidden rounded-t-lg bg-slate-200/70">
                                  <div
                                    className="w-full rounded-t-lg transition-all duration-500"
                                    style={{ height: `${Math.max(pct, count > 0 ? 4 : 0)}%`, backgroundColor: hexColor }}
                                  />
                                </div>
                                <span className="text-[11px] font-medium leading-tight text-slate-700">{t(`modules.${key}`)}</span>
                                <span className="text-[10px] tabular-nums text-slate-500">{count}/{total}</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  }

                  return (
                    <div className="space-y-4">
                      {visibleMetrics.map(([key, barClass]) => {
                        const count = areaObj ? Number(macroArea?.[key] ?? 0) : Number(macroGlobal?.[key] ?? 0)
                        const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0
                        return (
                          <div key={key} className="space-y-1.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                              <span className="font-medium text-slate-800">{t(`modules.${key}`)}</span>
                              <span className="text-xs tabular-nums text-slate-600">
                                <strong className="text-slate-900">{pct}%</strong> · {t('report.moduleProgress.ofActiveParticipants', { count, total })}
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div className={`h-full rounded-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })()}
              </article>

              <article className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
                  <h4 className="font-semibold text-slate-900">{t('report.areaComparison.title')}</h4>
                  <span className="text-xs text-slate-500 print:hidden">{t('report.areaComparison.hint')}</span>
                </div>
                {areas.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                        <tr>
                          {areaColumns.map((col) => (
                            <th key={col} className="px-4 py-3 font-semibold">{t(`report.areaComparison.columns.${col}`)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {areas.map((row) => {
                          const selected = activeArea === row.area
                          return (
                            <tr
                              key={row.area}
                              onClick={() => setSelectedArea((prev) => (prev === row.area ? 'all' : row.area))}
                              className={`cursor-pointer transition hover:bg-teal-50/50 ${selected ? 'bg-teal-50/90 font-medium text-teal-950' : 'text-slate-700'}`}
                            >
                              <td className="px-4 py-3 font-medium text-slate-900">{row.area}</td>
                              <td className="px-4 py-3">{row.invited}</td>
                              <td className="px-4 py-3">{row.activated}</td>
                              <td className="px-4 py-3">{row.autoconocimiento}</td>
                              <td className="px-4 py-3">{row.cv}</td>
                              <td className="px-4 py-3">{row.linkedin}</td>
                              <td className="px-4 py-3 whitespace-nowrap font-semibold text-teal-800 tabular-nums">
                                {Number(row.placed ?? 0)}
                                {row.activated > 0 && Number(row.placed ?? 0) > 0 && (
                                  <span className="ml-1 text-xs font-normal text-slate-500">
                                    ({Math.round((100 * Number(row.placed)) / row.activated)}%)
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-5 py-4 text-sm text-slate-500">{t('report.areaComparison.empty')}</p>
                )}
              </article>

              {all && (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <SatisfactionCard title={t('report.satisfaction.participantsTitle')} entry={participant} />
                    <SatisfactionCard title={t('report.satisfaction.hrTeamTitle')} entry={hrFeedback} />
                  </div>
                  <EmployabilityDashboard participant={participant} placementsSummary={data.placementsSummary} />
                </>
              )}
            </div>
          )}

          {section === 'satisfaccion' && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <SatisfactionCard title={t('report.satisfaction.participantsTitle')} entry={participant} />
                <SatisfactionCard title={t('report.satisfaction.hrTeamTitle')} entry={hrFeedback} />
              </div>

              {scope === 'hr' && !data.myFeedbackSubmitted && !hrSnoozed && (
                <aside className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{t('feedback.hrBannerTitle')}</p>
                      <p className="text-xs text-slate-600">{t('feedback.hrBannerSubtitle')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!showHrFeedback && (
                        <button type="button" onClick={() => setShowHrFeedback(true)} className={button + ' text-xs'}>
                          {t('feedback.hrBannerCta')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSnoozeHr}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {t('feedback.hrBannerSnooze')}
                      </button>
                    </div>
                  </div>
                  {showHrFeedback && (
                    <div className="mt-4">
                      <Feedback
                        token={token}
                        onSaved={() => {
                          setShowHrFeedback(false)
                          refresh((v) => v + 1)
                        }}
                      />
                    </div>
                  )}
                </aside>
              )}
            </div>
          )}

          {section === 'empleabilidad' && (
            <EmployabilityDashboard participant={participant} placementsSummary={data.placementsSummary} />
          )}
        </>
      )}
    </section>
  )
}

export function KamFollowup({ token, account }) {
  const { t } = useTranslation('hrPortal')
  const [tab, setTab] = useState('informe')
  const [note, setNote] = useState('')
  const [due, setDue] = useState('')
  const [revision, refresh] = useState(0)
  const [message, setMessage] = useState('')
  const scope = 'kam/' + account.company_id
  const { data: notes, error } = useLoad(token, scope + '/notes', revision)

  async function save(e) {
    e.preventDefault()
    try {
      await programRequest(token, scope + '/notes', { note, due_on: due || null })
      setNote('')
      setDue('')
      refresh((v) => v + 1)
      setMessage(t('kam.noteSaved'))
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <nav className="flex gap-4 print:hidden">
        {[['informe', t('kam.tabs.report')], ['soporte', t('kam.tabs.support')], ['notas', t('kam.tabs.notes')]].map(([k, label]) => (
          <button className={tab === k ? 'font-bold underline' : ''} key={k} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </nav>
      {tab === 'notas' ? (
        <section className="space-y-3 print:hidden">
          <form className="space-y-2" onSubmit={save}>
            <label className="block text-sm font-medium">
              {t('kam.noteLabel')}
              <textarea className={field + ' mt-1'} required maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {t('kam.dueDateLabel')} <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="rounded border p-1" />
            </label>{' '}
            <button className={button}>{t('common.save')}</button>
          </form>
          <p role="status">{error || message}</p>
          {notes?.map((n) => (
            <p key={n.id} className={card}>{n.note} {n.due_on && ' · ' + n.due_on}</p>
          ))}
        </section>
      ) : (
        <Report token={token} scope={scope} section={tab} companyName={account.companies?.name} />
      )}
    </div>
  )
}
