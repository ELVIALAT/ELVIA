import { useEffect, useRef, useState } from 'react'
import { programRequest } from './programApi'
import { generarPdf } from '../../utils/pdf'

export const programSections = [
  ['resumen', 'Resumen'],
  ['licencias', 'Licencias y activaciones'],
  ['adopcion', 'Uso y adopción'],
  ['satisfaccion', 'Satisfacción'],
  ['empleabilidad', 'Empleabilidad'],
  ['soporte', 'Soporte'],
]

const button = 'rounded-lg bg-teal-800 px-4 py-2 font-medium text-white transition hover:bg-teal-900 disabled:opacity-50'
const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none'
const card = 'rounded-xl border border-slate-200 bg-white p-5'

const HR_FEEDBACK_SNOOZE_KEY = 'elvia_hr_feedback_snooze'
const PARTICIPANT_FEEDBACK_SNOOZE_KEY = 'elvia_participant_feedback_snooze'
const SNOOZE_MS = 14 * 86400000

const SUGGESTED_QUESTIONS = [
  '¿Cómo va la adopción por módulo?',
  '¿Cuántas licencias disponibles tenemos?',
  '¿Qué áreas tienen mayor avance?',
]

const MODULE_METRICS = [
  ['autoconocimiento', 'Autoconocimiento', 'bg-teal-700'],
  ['cv', 'CV Ejecutivo Harvard', 'bg-indigo-600'],
  ['linkedin', 'LinkedIn® Pro', 'bg-sky-600'],
]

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
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={idx}>{block.text}</p>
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
  return state?.path === path && state.token === token && state.revision === revision ? state : {}
}

export function Feedback({ token, participant = false, onSaved }) {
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
      setStatus('Respuesta del mes guardada.')
      onSaved?.()
    } catch (err) {
      setStatus(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className={card + ' space-y-3 print:hidden'} onSubmit={submit}>
      <h3 className="font-semibold text-slate-900">Encuesta mensual del programa</h3>
      <label className="block text-sm text-slate-700">
        ¿Qué tan satisfecho estás con el acompañamiento de ELVIA?
        <select className={field + ' mt-1'} required value={score} onChange={(e) => setScore(e.target.value)}>
          <option value="">Elige una puntuación</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}{n === 1 ? ' · Muy insatisfecho' : n === 5 ? ' · Muy satisfecho' : ''}
            </option>
          ))}
        </select>
      </label>
      {participant && (
        <label className="block text-sm text-slate-700">
          Situación laboral (opcional)
          <select className={field + ' mt-1'} value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">Prefiero omitirla</option>
            <option value="searching">En búsqueda activa</option>
            <option value="placed">Me he recolocado</option>
            <option value="other">Otra situación</option>
          </select>
        </label>
      )}
      <button className={button} disabled={busy}>Guardar respuesta</button>
      {status && <p role="status" className="text-sm text-teal-800">{status}</p>}
    </form>
  )
}

export function PeriodicFeedbackPrompt({ token }) {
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
          <p className="font-medium">¡Gracias por compartir tu experiencia! Tu valoración nos ayuda a mejorar el acompañamiento de ELVIA.</p>
          <button type="button" onClick={() => setStatusData((prev) => ({ ...prev, submitted: true }))} className="text-xs font-semibold text-emerald-800 underline">
            Cerrar
          </button>
        </div>
      </aside>
    )
  }

  return (
    <aside aria-label="Encuesta breve de satisfacción" className="rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/80 via-white to-slate-50 p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">Tu opinión importa</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">¿Cómo ha sido tu experiencia con ELVIA hasta ahora?</p>
          <p className="mt-0.5 text-xs text-slate-600">Tu retroalimentación es confidencial y nos ayuda a fortalecer el programa.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!expanded && (
            <button type="button" onClick={() => setExpanded(true)} className={button + ' text-xs'}>
              Responder breve encuesta (30 s)
            </button>
          )}
          <button type="button" onClick={handleSnooze} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
            Recordarme en 14 días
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

export function SupportBox({ token, scope = 'hr', initial = '', onChange, onNavigateSupport }) {
  const [subject, setSubject] = useState(initial)
  const [id, setId] = useState(() => crypto.randomUUID())
  const [status, setStatus] = useState('')
  const [createdTicket, setCreatedTicket] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setCreatedTicket(null)
    try {
      const ticket = await programRequest(token, scope + '/tickets', { subject, id })
      setCreatedTicket(ticket)
      setStatus('Folio ' + ticket.id.slice(0, 8) + (ticket.notified_at ? ' · Aviso enviado a ELVIA.' : ' · Registrado. Aviso por correo pendiente.'))
      if (ticket.notified_at) {
        setSubject('')
        setId(crypto.randomUUID())
      }
      onChange?.()
    } catch (err) {
      setStatus(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Consulta para ELVIA
        <textarea
          required
          minLength={5}
          maxLength={1200}
          rows={3}
          className={field + ' mt-1'}
          value={subject}
          placeholder="Describe la consulta sin incluir datos de participantes."
          onChange={(e) => {
            setSubject(e.target.value)
            setId(crypto.randomUUID())
          }}
        />
      </label>
      <button className={button} disabled={busy}>Confirmar y avisar a ELVIA</button>
      {status && <p role="status" className="text-sm text-slate-700">{status}</p>}
      {createdTicket && onNavigateSupport && (
        <button
          type="button"
          onClick={onNavigateSupport}
          className="inline-flex items-center text-sm font-semibold text-teal-800 underline underline-offset-2 transition hover:text-teal-900"
        >
          Ir a la página de Soporte actualizada →
        </button>
      )}
    </form>
  )
}

export function ProgramAssistant({ token, onOpenSupport }) {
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
        role: m.from === 'Tú' ? 'user' : 'assistant',
        content: String(m.text || '').trim().slice(0, 1200),
      }))
      .filter((m) => m.content.length > 0)

    setQuestion('')
    setBusy(true)
    setMessages((prev) => [...prev, { from: 'Tú', text: trimmed }])
    try {
      const { reply } = await programRequest(token, 'hr/assistant', { question: trimmed, history })
      setMessages((prev) => [...prev, { from: 'ELVIA', text: reply }])
    } catch (err) {
      setMessages((prev) => [...prev, { from: 'ELVIA', text: err.message, isError: true }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {open && (
        <section
          aria-label="Asistente ELVIA"
          className="relative mb-3 flex h-[min(34rem,78vh)] w-[min(26rem,92vw)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center gap-3 bg-[#082c34] px-4 py-3.5 text-white">
            <div className="relative shrink-0">
              <img alt="" src="/Avatar-Elvia-HD.webp" className="h-10 w-10 rounded-full object-cover ring-2 ring-white/20" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#082c34]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold leading-tight text-white">ELVIA</h3>
              <p className="text-xs text-teal-100/90">Asesora del programa · En línea</p>
            </div>
            <button
              type="button"
              aria-label="Cerrar asistente"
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
                      Hola, soy ELVIA. Pregúntame sobre el avance de tus colaboradores, licencias disponibles o métricas por área.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pl-8">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      className="rounded-full border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-left text-xs font-medium text-teal-900 transition hover:border-teal-300 hover:bg-teal-100/70"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) =>
              m.from === 'Tú' ? (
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
                  Consultando los indicadores…
                </div>
              </div>
            )}
            <div ref={bottom} />
          </div>

          {ticket && (
            <div
              role="dialog"
              aria-label="Solicitud de soporte"
              className="absolute inset-0 z-10 flex flex-col bg-white/95 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                <h4 className="text-sm font-semibold text-slate-900">Solicitud de soporte directo</h4>
                <button
                  type="button"
                  onClick={() => setTicket(false)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70"
                >
                  Cerrar
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <SupportBox
                  token={token}
                  initial={messages.filter((m) => m.from === 'Tú').at(-1)?.text || ''}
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
                aria-label="Pregunta a ELVIA"
                className={field}
                value={question}
                maxLength={600}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Escribe tu pregunta sobre el programa..."
              />
              <button className={button + ' shrink-0 text-sm'} disabled={busy || question.trim().length < 2}>
                Enviar
              </button>
            </form>
            <div className="mt-2 text-center">
              <button
                type="button"
                onClick={() => setTicket(true)}
                className="text-[11px] text-slate-500 transition hover:text-teal-800 hover:underline"
              >
                ¿Necesitas apoyo directo del equipo ELVIA? Abrir solicitud de soporte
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
        ELVIA
      </button>
    </div>
  )
}

function Tickets({ token, scope, externalRevision = 0 }) {
  const [revision, refresh] = useState(0)
  const [offset, setOffset] = useState(0)
  const [error, setError] = useState('')
  const { data, error: loadError } = useLoad(token, scope + '/tickets?offset=' + offset, revision + externalRevision * 1000)

  async function update(id, status) {
    try {
      await programRequest(token, scope + '/tickets/' + id, { status }, 'PATCH')
      refresh((v) => v + 1)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Soporte</h2>
      {scope === 'hr' && <SupportBox token={token} onChange={() => refresh((v) => v + 1)} />}
      <p role="status">{error || loadError || (!data ? 'Cargando consultas…' : !data.length ? 'Sin consultas en esta página.' : '')}</p>
      {data?.map((t) => (
        <article key={t.id} className={card}>
          <b>Folio {t.id.slice(0, 8)}</b> · {({ open: 'Abierta', working: 'En atención', resolved: 'Resuelta' })[t.status]}
          <p className="mt-1">{t.subject}</p>
          <p className="mt-1 text-sm text-slate-500">
            Registro {new Date(t.created_at).toLocaleString('es-MX')}
            {t.attended_at ? ' · Atención ' + new Date(t.attended_at).toLocaleString('es-MX') : ''}
            {t.resolved_at ? ' · Resolución ' + new Date(t.resolved_at).toLocaleString('es-MX') : ''}
          </p>
          {scope !== 'hr' && t.status !== 'resolved' && (
            <button className={button + ' mt-3'} onClick={() => update(t.id, t.status === 'open' ? 'working' : 'resolved')}>
              {t.status === 'open' ? 'Atender' : 'Resolver'}
            </button>
          )}
        </article>
      ))}
      {offset > 0 && <button onClick={() => setOffset(offset - 50)}>Anterior</button>}{' '}
      {data?.length === 50 && <button onClick={() => setOffset(offset + 50)}>Siguiente</button>}
    </section>
  )
}

function SatisfactionCard({ title, entry }) {
  const hasResponses = Boolean(entry && Number(entry.responses) > 0)
  const score = hasResponses ? Number(entry.score || 0) : 0
  const filledStars = Math.round(score)

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        {hasResponses && (
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
            {entry.responses} {entry.responses === 1 ? 'respuesta' : 'respuestas'}
          </span>
        )}
      </div>
      {hasResponses ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{score.toFixed(1)}</span>
            <span className="text-sm font-medium text-slate-500">/ 5</span>
            <span className="ml-auto text-base tracking-wide text-amber-500" aria-label={`${score.toFixed(1)} de 5 estrellas`}>
              {[1, 2, 3, 4, 5].map((n) => (n <= filledStars ? '★' : '☆')).join('')}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-teal-700 transition-all" style={{ width: `${Math.min(100, (score / 5) * 100)}%` }} />
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">Aún no se registran respuestas en este período</p>
      )}
    </article>
  )
}

export function Report({ token, section, scope = 'hr', companyName = 'ELVIA', externalRevision = 0 }) {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [revision, refresh] = useState(0)
  const [selectedArea, setSelectedArea] = useState('all')
  const [exporting, setExporting] = useState(false)
  const [showHrFeedback, setShowHrFeedback] = useState(false)
  const [hrSnoozed, setHrSnoozed] = useState(() => isSnoozed(HR_FEEDBACK_SNOOZE_KEY))
  const reportRef = useRef(null)

  const { data, error } = useLoad(token, scope + '/report?period=' + month, revision + externalRevision * 1000)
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
        filename: 'Reporte-Seguimiento-ELVIA-' + month + '.pdf',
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

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h2 className="text-xl font-bold text-slate-900">
          {all ? 'Informe de implementación' : programSections.find(([k]) => k === section)?.[1]}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <span>Período</span>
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
                <span className="sr-only">Área o departamento</span>
                <select
                  aria-label="Filtrar por Área / Departamento"
                  value={activeArea}
                  onChange={(e) => setSelectedArea(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
                >
                  <option value="all">Todas las áreas</option>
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
                {exporting ? 'Generando PDF…' : 'Descargar reporte PDF'}
              </button>
            </>
          )}
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-red-700">{error}</p>
      ) : !data ? (
        <p role="status" className="text-sm text-slate-600">Cargando indicadores…</p>
      ) : (
        <>
          {showAdoption && (
            <div ref={reportRef} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">ELVIA · Reporte de Seguimiento</p>
                  <h3 className="mt-1 text-2xl font-bold text-slate-900">{companyName || 'ELVIA'}</h3>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <p><span className="font-semibold text-slate-800">Período:</span> {month}</p>
                  <p className="mt-1"><span className="font-semibold text-slate-800">Área:</span> {activeArea === 'all' ? 'Todas las áreas' : activeArea}</p>
                </div>
              </header>

              {all && (
                <article className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                  <h4 className="font-semibold text-slate-900">Operación del período</h4>
                  <p className="mt-1">{data.activated ?? 0} altas en el mes · {data.tickets ?? 0} consultas registradas.</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Al día de hoy: {summary.activated ?? 0} licencias activas · {summary.pending ?? 0} no activas · {summary.available ?? 0} disponibles · {summary.expired ?? 0} vencidas.
                  </p>
                </article>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">Tasa de activación</p>
                  <p className="mt-1.5 text-3xl font-bold text-teal-900">{activationRate}%</p>
                  <p className="mt-1 text-xs text-slate-500">{activatedCount} de {invitedBase} invitaciones</p>
                </article>
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">Licencias activas</p>
                  <p className="mt-1.5 text-3xl font-bold text-slate-900">{activatedCount}</p>
                  <p className="mt-1 text-xs text-slate-500">{summary.available ?? 0} disponibles</p>
                </article>
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">Participantes con módulos</p>
                  <p className="mt-1.5 text-3xl font-bold text-slate-900">{data.modules?.total ?? 0}</p>
                  <p className="mt-1 text-xs text-slate-500">Con avance registrado</p>
                </article>
                <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-medium text-slate-500">Operaciones de IA del mes</p>
                  <p className="mt-1.5 text-3xl font-bold text-slate-900">{data.ai ?? 0}</p>
                  <p className="mt-1 text-xs text-slate-500">Asistencia estratégica</p>
                </article>
              </div>

              <article className="space-y-4 rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-slate-900">Avance por módulo</h4>
                    <p className="text-xs text-slate-500">
                      {areaObj ? `Filtro activo: ${areaObj.area}` : 'Consolidado general de participantes activos'}
                    </p>
                  </div>
                  {areaObj && (
                    <button
                      type="button"
                      onClick={() => setSelectedArea('all')}
                      className="text-xs font-medium text-teal-800 underline print:hidden"
                    >
                      Ver todas las áreas
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {MODULE_METRICS.map(([key, name, barClass]) => {
                    const total = areaObj ? (areaObj.activated ?? 0) : (data.modules?.total ?? 0)
                    const count = areaObj ? (areaObj[key] ?? 0) : (data.modules?.[key] ?? 0)
                    const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <span className="font-medium text-slate-800">{name}</span>
                          <span className="text-xs text-slate-600">
                            <strong className="text-slate-900">{pct}%</strong> · {count} de {total} participantes activos
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </article>

              <article className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
                  <h4 className="font-semibold text-slate-900">Comparativo por Área / Departamento</h4>
                  <span className="text-xs text-slate-500 print:hidden">Haz clic en una fila para filtrar</span>
                </div>
                {areas.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                        <tr>
                          {['Área / Depto.', 'Invitados', 'Activos', 'Autoconocimiento', 'CV', 'LinkedIn® Pro'].map((col) => (
                            <th key={col} className="px-4 py-3 font-semibold">{col}</th>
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
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-5 py-4 text-sm text-slate-500">Aún no hay áreas registradas para este período.</p>
                )}
              </article>

              {all && (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <SatisfactionCard title="Participantes" entry={participant} />
                    <SatisfactionCard title="Equipo RR. HH." entry={hrFeedback} />
                  </div>
                  <article className={card}>
                    <h4 className="font-semibold text-slate-900">Empleabilidad reportada en la encuesta</h4>
                    {participant?.outcome_responses > 0 ? (
                      <p className="mt-2 text-sm text-slate-700">
                        {participant.searching} en búsqueda activa · {participant.placed} recolocaciones · Tasa de recolocación{' '}
                        {Math.round((100 * participant.placed) / participant.outcome_responses)}% sobre {participant.outcome_responses} respuestas del mes.
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-slate-500">Sin respuestas sobre situación laboral en este período.</p>
                    )}
                  </article>
                </>
              )}
            </div>
          )}

          {section === 'satisfaccion' && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <SatisfactionCard title="Participantes" entry={participant} />
                <SatisfactionCard title="Equipo RR. HH." entry={hrFeedback} />
              </div>

              {scope === 'hr' && !data.myFeedbackSubmitted && !hrSnoozed && (
                <aside className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">¿Cómo evalúas el acompañamiento de ELVIA este mes?</p>
                      <p className="text-xs text-slate-600">Tu valoración mensual es opcional y nos ayuda a mejorar el servicio.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!showHrFeedback && (
                        <button type="button" onClick={() => setShowHrFeedback(true)} className={button + ' text-xs'}>
                          Calificar acompañamiento de ELVIA
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSnoozeHr}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Ocultar por 14 días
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
            <article className={card}>
              <h3 className="font-semibold text-slate-900">Empleabilidad reportada en la encuesta</h3>
              {participant?.outcome_responses > 0 ? (
                <p className="mt-2 text-sm text-slate-700">
                  {participant.searching} en búsqueda activa · {participant.placed} recolocaciones · Tasa de recolocación{' '}
                  {Math.round((100 * participant.placed) / participant.outcome_responses)}% sobre {participant.outcome_responses} respuestas del mes.
                </p>
              ) : (
                <p className="mt-2 text-sm text-slate-500">Sin respuestas sobre situación laboral en este período.</p>
              )}
            </article>
          )}
        </>
      )}
    </section>
  )
}

export function KamFollowup({ token, account }) {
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
      setMessage('Acuerdo registrado.')
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <nav className="flex gap-4 print:hidden">
        {[['informe', 'Informe'], ['soporte', 'Soporte'], ['notas', 'Seguimiento interno']].map(([k, label]) => (
          <button className={tab === k ? 'font-bold underline' : ''} key={k} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </nav>
      {tab === 'notas' ? (
        <section className="space-y-3 print:hidden">
          <form className="space-y-2" onSubmit={save}>
            <label className="block text-sm font-medium">
              Acuerdo o siguiente acción
              <textarea className={field + ' mt-1'} required maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              Fecha compromiso <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="rounded border p-1" />
            </label>{' '}
            <button className={button}>Guardar</button>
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
