import { useCallback, useEffect, useRef, useState } from 'react'
import { contractRequest } from './api'
import { downloadParticipantsTemplate, parseParticipants } from './participantCsv'

const primary = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
const secondary = 'rounded-lg border border-slate-600 px-3 py-2 text-sm disabled:opacity-50'
const input = 'mt-1 block w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-white'
const empty = { email: '', nombre: '', apellido: '', area: '' }
const date = value => value ? new Date(value).toLocaleDateString('es-MX') : '—'

function status(row) {
  if (row.status === 'revoked') return 'Revocada'
  if (row.activated_at) {
    return row.license_expires_at && Date.parse(row.license_expires_at) <= Date.now() ? 'Vencida' : 'Activa'
  }
  if (row.invitation_sent_at) return row.reassignable ? 'No activa · reasignable' : 'No activa'
  if (row.delivery_status === 'failed') return 'Error de envío'
  if (row.delivery_status === 'queued') return 'Envío pendiente'
  return 'Sin envío confirmado'
}

export default function ParticipantOperations({ company, db, base, onChange, refreshSignal = 0 }) {
  const [mode, setMode] = useState(null)
  const [target, setTarget] = useState(null)
  const [person, setPerson] = useState(empty)
  const [preview, setPreview] = useState(null)
  const [issues, setIssues] = useState([])
  const [results, setResults] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [offset, setOffset] = useState(0)
  const [page, setPage] = useState(null)
  const [fetchingList, setFetchingList] = useState(false)
  const [listError, setListError] = useState('')
  const [revision, setRevision] = useState(0)
  const outbound = useRef(false)
  const section = useRef(null)
  const api = useCallback(async (suffix, options = {}) => {
    const { data: { session } } = await db.auth.getSession()
    return contractRequest(`admin/${company.id}/${suffix}`, session?.access_token, { base, ...options })
  }, [db, base, company.id])

  useEffect(() => {
    const controller = new AbortController()
    setListError('')
    setFetchingList(true)
    api(`licenses?offset=${offset}`, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setPage(data) })
      .catch(e => { if (!controller.signal.aborted) setListError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setFetchingList(false) })
    return () => {
      controller.abort()
      setFetchingList(false)
    }
  }, [api, revision, offset, refreshSignal])

  function choose(next, row = null) {
    setMode(next)
    setTarget(row)
    setPerson(empty)
    setPreview(null)
    setIssues([])
    setResults([])
    setError('')
    section.current?.scrollIntoView({ block: 'nearest' })
  }

  async function review(rows, fileIssues = []) {
    const eligible = [], errors = [...fileIssues]
    for (let i = 0; i < rows.length; i += 25) {
      const group = rows.slice(i, i + 25)
      const existing = await api('preview', { method: 'POST', body: { emails: group.map(r => r.email) } })
      const byEmail = new Map(existing.map(r => [r.email.toLowerCase(), r]))
      for (const row of group) {
        const match = byEmail.get(row.email)
        if (match && (!match.retry || mode === 'reassign')) errors.push(`${row.email} ya figura en esta empresa.`)
        else eligible.push({ ...row, retry: Boolean(match?.retry), selected: true })
      }
    }
    setPreview(eligible)
    setIssues(errors)
  }

  async function prepare(source) {
    setBusy(true)
    setError('')
    setPreview(null)
    try {
      if (mode === 'csv') {
        if (!source || source.size > 256 * 1024) throw new Error('El archivo debe tener como máximo 256 KB.')
        const parsed = parseParticipants(await source.text())
        await review(parsed.rows, parsed.issues)
      } else {
        await review([{
          ...person,
          email: person.email.trim().toLowerCase(),
          nombre: person.nombre.trim(),
          apellido: person.apellido.trim(),
          area: (person.area || '').trim(),
        }])
      }
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function submit() {
    if (outbound.current) return
    outbound.current = true
    setBusy(true)
    setError('')
    setResults([])
    try {
      if (mode === 'release') {
        await api(`licenses/${target.id}/release`, { method: 'POST' })
        setResults([{ email: target.email, message: 'Cupo liberado' }])
      } else {
        const selected = preview.filter(r => r.selected).map(({ email, nombre, apellido, area }) => ({ email, nombre, apellido, area: area || '' }))
        for (let i = 0; i < selected.length; i += 25) {
          const batch = selected.slice(i, i + 25)
          const response = mode === 'reassign'
            ? await api(`licenses/${target.id}/reassign`, { method: 'POST', body: batch[0] })
            : await api('licenses', { method: 'POST', body: { rows: batch } })
          setResults(prev => [...prev, ...response.results])
          const completed = new Set(batch.map(r => r.email))
          setPreview(prev => prev.filter(r => !completed.has(r.email)))
        }
      }
      setMode(null)
      setPreview(null)
    } catch (e) { setError(e.message) }
    finally {
      setRevision(n => n + 1)
      await onChange()
      setBusy(false)
      outbound.current = false
    }
  }

  const selected = (preview || []).filter(r => r.selected)
  const required = mode === 'reassign' ? 0 : selected.filter(r => !r.retry).length
  return <section ref={section} className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100">
    <h2 className="text-lg font-semibold text-white">Participantes de {company.name}</h2>
    <div className="flex flex-wrap items-center gap-3">
      <button disabled={busy} className={primary} onClick={() => choose('manual')}>Agregar participante</button>
      <button disabled={busy} className={secondary} onClick={() => choose('csv')}>Cargar CSV</button>
      <span className="text-sm">{company.available} cupos disponibles</span>
    </div>
    {mode && <div className="space-y-3 rounded-lg border border-slate-600 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">{{ manual: 'Invitación individual', csv: 'Carga masiva', reassign: 'Reasignar invitación', release: 'Liberar cupo' }[mode]}</h3>
        <button disabled={busy} className="underline" onClick={() => choose(null)}>Cancelar</button>
      </div>
      {mode === 'release' && <><p>Se cancelará la invitación a {target.email} y el cupo volverá a estar disponible.</p>
        <button disabled={busy} className={primary} onClick={submit}>Confirmar liberación</button></>}
      {mode === 'csv' && <div className="space-y-3">
        <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-950 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-white">Guía de formato CSV</p>
              <p className="text-xs text-slate-400">Usa la plantilla oficial para evitar problemas de codificación en Excel.</p>
            </div>
            <button
              type="button"
              onClick={downloadParticipantsTemplate}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Descargar plantilla para Excel (.csv)
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-300">
                  <th className="py-1.5 pr-3 font-semibold">correo_personal (obligatorio)</th>
                  <th className="py-1.5 pr-3 font-semibold">nombre (obligatorio)</th>
                  <th className="py-1.5 pr-3 font-semibold">apellido (obligatorio)</th>
                  <th className="py-1.5 font-semibold">area (opcional)</th>
                </tr>
              </thead>
              <tbody>
                <tr className="text-slate-300">
                  <td className="py-1.5 pr-3 font-mono">camila.valenzuela@empresa-ejemplo.org</td>
                  <td className="py-1.5 pr-3">Camila</td>
                  <td className="py-1.5 pr-3">Valenzuela</td>
                  <td className="py-1.5">Operaciones</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400">
            Fila de ejemplo ilustrativa (se omite automáticamente si permanece en el archivo).
          </p>
        </div>
        <label className="block text-sm">Archivo con correo personal, nombre y apellido obligatorios (área opcional)
          <input className={input} disabled={busy} type="file" accept=".csv,text/csv" onChange={e => { if (e.target.files[0]) prepare(e.target.files[0]) }} /></label>
      </div>}
      {(mode === 'manual' || mode === 'reassign') && <form className="space-y-3" onSubmit={e => { e.preventDefault(); prepare() }}>
        {target && <p>La invitación de {target.email} se reemplazará al confirmar el nuevo correo.</p>}
        <div className="grid gap-3 md:grid-cols-4">
          {[['email', 'Correo personal *', true], ['nombre', 'Nombre *', true], ['apellido', 'Apellido *', true], ['area', 'Área / Departamento (opcional)', false]].map(([key, label, isRequired]) =>
            <label key={key} className="text-sm">{label}<input className={input} type={key === 'email' ? 'email' : 'text'}
              required={isRequired} maxLength={key === 'email' ? 254 : key === 'area' ? 100 : 80} disabled={busy}
              value={person[key]} onChange={e => { setPerson({ ...person, [key]: e.target.value }); setPreview(null); setIssues([]) }} /></label>)}
        </div>
        <button className={secondary} disabled={busy}>Revisar invitación</button>
      </form>}
      {preview && <div className="space-y-3">
        <p className="text-sm">{selected.length} seleccionados · {required} cupos nuevos requeridos</p>
        <div className="max-h-56 space-y-1 overflow-auto">{preview.map(row =>
          <label key={row.email} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={row.selected} disabled={busy} onChange={() => setPreview(list => list.map(r => r.email === row.email ? { ...r, selected: !r.selected } : r))} />
            {row.nombre} {row.apellido} · {row.email}{row.area ? ' · ' + row.area : ''} {row.retry && '(reintento)'}
          </label>)}</div>
        {required > company.available && <p className="text-amber-200">Selecciona menos participantes o amplía los cupos del contrato.</p>}
        <button className={primary} disabled={busy || !selected.length || required > company.available} onClick={submit}>
          {mode === 'reassign' ? 'Confirmar reasignación y envío' : 'Confirmar envío de invitaciones'}</button>
      </div>}
      {busy && <p role="status">Procesando…</p>}
      {issues.length > 0 && <details open><summary>{issues.length} filas excluidas</summary>
        <ul className="max-h-32 overflow-auto text-sm text-amber-200">{issues.map((v, i) => <li key={i}>{v}</li>)}</ul></details>}
    </div>}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {results.length > 0 && <div role="status" className="max-h-48 overflow-auto">
      <h3 className="font-semibold text-white">Resultado de la operación</h3>
      {results.map((r, i) => <p key={i} className="text-sm">{r.email} · {r.message || ({ sent: 'Invitación enviada por correo (queda como No activa hasta que la persona complete su alta)', already_sent: 'Ya enviada', error: 'Error de envío' })[r.status]}</p>)}
    </div>}
    <h3 className="font-semibold text-white">Seguimiento de invitaciones</h3>
    {listError ? <p role="alert">{listError}</p> : !page ? <p role="status">Cargando invitaciones…</p> :
      <div className={`overflow-x-auto transition-opacity ${fetchingList ? 'opacity-60' : ''}`} aria-busy={fetchingList}><table className="w-full text-left text-sm">
        <thead><tr>{['Participante', 'Área', 'Estado', 'Envío', 'Límite para activar', 'Vencimiento', 'Acciones'].map(l => <th key={l} className="py-2 pr-3">{l}</th>)}</tr></thead>
        <tbody>{page.rows.map(row => <tr key={row.id} className="border-t border-slate-700">
          <td className="py-2 pr-3">
            {(row.nombre || row.apellido) && <div className="font-medium text-white">{[row.nombre, row.apellido].filter(Boolean).join(' ')}</div>}
            <div className="text-xs text-slate-300">{row.email}</div>
          </td>
          <td className="pr-3">{row.area || '—'}</td><td className="pr-3">{status(row)}</td><td className="pr-3">{date(row.invitation_sent_at)}</td>
          <td className="pr-3">{date(row.activation_deadline)}</td><td className="pr-3">{date(row.license_expires_at)}</td>
          <td>{row.reassignable && <div className="flex gap-2">
            <button disabled={busy} className="underline" onClick={() => choose('reassign', row)}>Reasignar</button>
            <button disabled={busy} className="underline" onClick={() => choose('release', row)}>Liberar</button>
          </div>}
          {row.delivery_status === 'failed' && !row.activated_at && row.status !== 'revoked' && <button disabled={busy} className="underline"
            onClick={() => { choose('manual'); setPerson({ email: row.email, nombre: row.nombre || '', apellido: row.apellido || '', area: row.area || '' }) }}>Reintentar envío</button>}</td>
        </tr>)}</tbody></table>{!page.rows.length && <p className="py-4">Sin participantes en esta página.</p>}</div>}
    <nav aria-label="Páginas de participantes" className="flex gap-4 text-sm">
      {offset > 0 && <button disabled={busy} onClick={() => setOffset(Math.max(0, offset - 50))}>Anterior</button>}
      {page?.nextOffset != null && <button disabled={busy} onClick={() => setOffset(page.nextOffset)}>Siguiente</button>}
    </nav>
  </section>
}
