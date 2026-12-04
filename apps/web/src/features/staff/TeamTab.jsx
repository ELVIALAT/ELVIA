import { useEffect, useRef, useState } from 'react'
import { toast } from 'react-hot-toast'
import { internalRoles, staffRequest } from './api'

const empty = { nombre: '', email: '', role: 'kam' }
const control = 'rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white'
const button = 'rounded-lg border border-indigo-400 px-3 py-2 text-sm disabled:opacity-50'

export default function TeamTab({ db, refreshSignal = 0, onRefreshingChange }) {
  const [form, setForm] = useState(empty)
  const [offset, setOffset] = useState(0)
  const [revision, refresh] = useState(0)
  const [rows, setRows] = useState(null)
  const [fetching, setFetching] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const prevSignal = useRef(refreshSignal)
  useEffect(() => {
    const manual = refreshSignal !== prevSignal.current
    prevSignal.current = refreshSignal
    const controller = new AbortController()
    setLoadError('')
    setFetching(true)
    onRefreshingChange?.(true)
    staffRequest(db, `team?offset=${offset}`, { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return
        setRows(data)
        if (manual) toast.success('Equipo actualizado')
      })
      .catch(error => {
        if (controller.signal.aborted) return
        setLoadError(error.message)
        if (manual) toast.error('No se pudo actualizar el equipo')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setFetching(false)
          onRefreshingChange?.(false)
        }
      })
    return () => {
      controller.abort()
      setFetching(false)
      onRefreshingChange?.(false)
    }
  }, [db, offset, revision, refreshSignal, onRefreshingChange])

  async function run(path, method, body) {
    setBusy(true)
    setNotice('')
    try {
      const data = await staffRequest(db, path, { method, body })
      setNotice(data.message || (method === 'POST' ? 'Correo de acceso enviado.' : 'Permisos actualizados.'))
      if (path === 'team') setForm(empty)
      refresh(value => value + 1)
    } catch (e) { setNotice(e.message) } finally { setBusy(false) }
  }
  return <section className="space-y-6">
    <h1 className="text-2xl font-bold">Equipo ELVIA</h1>
    <form className="space-y-4 rounded-xl bg-slate-800 p-5 text-white" onSubmit={event => {
      event.preventDefault()
      run('team', 'POST', form)
    }}>
      <h2 className="font-semibold text-white">Invitar al equipo</h2>
      <div className="flex flex-wrap items-end gap-4">
        <label className="grid gap-1">Nombre<input className={control} required maxLength={100} value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} /></label>
        <label className="grid gap-1">Correo interno<input className={control} type="email" required maxLength={255} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
        <label className="grid gap-1">Perfil<select className={control} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
          <option value="kam">KAM</option><option value="marketing">Marketing</option>
        </select></label>
        <button className={button} disabled={busy}>Enviar invitación</button>
      </div>
      <p className="text-sm text-slate-300">KAM accede al seguimiento de sus cuentas asignadas. Marketing accede al Marketing Hub y a la configuración SEO.</p>
    </form>
    {notice && <p role="status">{notice}</p>}
    {loadError ? <p role="alert">{loadError} <button className="underline" onClick={() => refresh(value => value + 1)}>Reintentar</button></p> : !rows ? <p role="status">Cargando equipo…</p> : <div className={`overflow-x-auto transition-opacity ${fetching ? 'opacity-60' : ''}`} aria-busy={fetching}>
      <table className="w-full text-left text-sm">
        <thead><tr>{['Persona', 'Perfil', 'Estado', 'Gestión'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(member => {
          const editable = ['kam', 'support', 'marketing'].includes(member.role)
          return <tr className="border-t" key={member.id}>
            <td className="p-3">{member.nombre}<br />{member.email}</td>
            <td className="p-3">{editable ? <select aria-label={`Perfil de ${member.nombre}`} className={control} disabled={busy} value={member.role}
              onChange={event => run(`team/${member.id}`, 'PATCH', { role: event.target.value })}>
              {member.role === 'support' && <option value="support">KAM (soporte)</option>}<option value="kam">KAM</option><option value="marketing">Marketing</option>
            </select> : internalRoles[member.role] || member.role}</td>
            <td className="p-3">{member.is_active ? 'Habilitado' : 'Desactivado'}</td>
            <td className="p-3">{editable && <div className="flex flex-wrap gap-2">
              <button disabled={busy} className={button} onClick={() => run(`team/${member.id}`, 'PATCH', { is_active: !member.is_active })}>
                {member.is_active ? 'Desactivar' : 'Habilitar'}</button>
              {member.is_active && <button disabled={busy} className={button} onClick={() => run(`team/${member.id}/invitation`, 'POST')}>Reenviar acceso</button>}
            </div>}</td>
          </tr>
        })}</tbody>
      </table>
      {rows.length === 0 && <p>Sin personas en esta página.</p>}
    </div>}
    <nav aria-label="Paginación del equipo" className="flex gap-4">
      {offset > 0 && <button className={button} disabled={busy} onClick={() => setOffset(offset - 50)}>Anterior</button>}
      {rows?.length === 50 && <button className={button} disabled={busy} onClick={() => setOffset(offset + 50)}>Siguiente</button>}
    </nav>
  </section>
}
