import { useState, useEffect, useRef } from 'react'
import { toast } from 'react-hot-toast'
import { contractRequest } from './api'

const numericFields = [
  ['seat_count', 'Cupos contratados', 0, 1000000],
  ['activation_calendar_days', 'Plazo de activación (días calendario)', 1, 365],
  ['license_days', 'Vigencia desde el alta (días)', 1, 3650],
]

export default function ContractEditor({ company, db, base, onSaved, refreshSignal = 0 }) {
  const [form, setForm] = useState(null)
  const dirtyRef = useRef(false)
  const [managers, setManagers] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const path = `admin/${company.id}`
  useEffect(() => {
    dirtyRef.current = false
  }, [path])
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const { data: { session } } = await db.auth.getSession()
      const options = { base, signal: controller.signal }
      const [contract, staff] = await Promise.all([
        contractRequest(path, session?.access_token, options),
        contractRequest('admin/responsables', session?.access_token, options),
      ])
      if (controller.signal.aborted) return
      setManagers(staff)
      setForm(prev => {
        if (dirtyRef.current && prev) return prev
        return {
          kam_id: contract?.kam_id || '', seat_count: contract?.seat_count ?? '',
          license_days: contract?.license_days ?? company.default_license_days ?? 90,
          activation_calendar_days: contract?.activation_calendar_days ?? 10,
          timezone: contract?.timezone || 'America/Mexico_City',
        }
      })
    }
    load().catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [db, base, path, company.default_license_days, refreshSignal])

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      await contractRequest(path, session?.access_token, { base, body: form })
      dirtyRef.current = false
      toast.success('Contrato guardado')
      await onSaved()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }
  const updateField = (patch) => {
    dirtyRef.current = true
    setForm(prev => ({ ...prev, ...patch }))
  }
  const inputClass = 'mt-1 block w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-white'
  return <section aria-label="Editar contrato" className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100">
    <h2 className="text-lg font-semibold text-white">Contrato de {company.name}</h2>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {!form && !error && <p role="status">Cargando contrato…</p>}
    {form && <form onSubmit={save} className="space-y-4">
      <label className="block">KAM responsable
        <select className={inputClass} required value={form.kam_id} onChange={e => updateField({ kam_id: e.target.value })}>
          <option value="">Selecciona un responsable</option>
          {managers.map(person => <option key={person.id} value={person.id}>{person.nombre || person.id}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        {numericFields.map(([key, label, min, max]) => <label key={key}>{label}
          <input className={inputClass} required type="number" min={min} max={max} value={form[key]}
            onChange={e => updateField({ [key]: e.target.value === '' ? '' : Number(e.target.value) })} />
        </label>)}
      </div>
      <label className="block">Zona horaria del contrato
        <input className={inputClass} required value={form.timezone} onChange={e => updateField({ timezone: e.target.value })} />
      </label>
      <p className="text-sm text-slate-300">Al guardar, las nuevas altas de esta empresa requieren una invitación de ELVIA.</p>
      <button disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2">{saving ? 'Guardando…' : 'Guardar contrato'}</button>
    </form>}
  </section>
}
