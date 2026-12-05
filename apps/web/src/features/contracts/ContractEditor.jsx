import { useState, useEffect, useRef } from 'react'
import { Gift } from '@phosphor-icons/react'
import { toast } from 'react-hot-toast'
import { contractRequest } from './api'

const numericFields = [
  ['seat_count', 'Cupos contratados', 0, 1000000],
  ['activation_calendar_days', 'Plazo de activación (días calendario)', 1, 365],
  ['license_days', 'Vigencia desde el alta (días)', 1, 3650],
]

export default function ContractEditor({ company, db, base, onSaved, refreshSignal = 0 }) {
  const [form, setForm] = useState(null)
  const [bonusSeats, setBonusSeats] = useState(Number(company?.bonus_seats || 0))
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
      setManagers(Array.isArray(staff) ? staff : [])
      const resolvedBonus = Number(contract?.bonus_seats ?? company?.bonus_seats ?? 0)
      setBonusSeats(resolvedBonus)
      setForm((prev) => {
        if (dirtyRef.current && prev) return prev
        const rawTotalSeats = contract?.seat_count
        const baseSeats =
          rawTotalSeats === undefined || rawTotalSeats === null || rawTotalSeats === ''
            ? ''
            : Math.max(0, Number(rawTotalSeats) - resolvedBonus)
        return {
          kam_id: contract?.kam_id || '',
          seat_count: baseSeats,
          license_days: contract?.license_days ?? company.default_license_days ?? 90,
          activation_calendar_days: contract?.activation_calendar_days ?? 10,
          timezone: contract?.timezone || 'America/Mexico_City',
          contract_starts_on: contract?.contract_starts_on || '',
          contract_ends_on: contract?.contract_ends_on || '',
        }
      })
    }
    load().catch((e) => {
      if (!controller.signal.aborted) setError(e.message)
    })
    return () => controller.abort()
  }, [db, base, path, company.default_license_days, company?.bonus_seats, refreshSignal])

  async function save(event) {
    event.preventDefault()
    if (
      form?.contract_starts_on &&
      form?.contract_ends_on &&
      form.contract_ends_on < form.contract_starts_on
    ) {
      setError('La fecha de fin debe ser igual o posterior al inicio del contrato.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const { data: { session } } = await db.auth.getSession()
      const payload = {
        ...form,
        seat_count: Number(form.seat_count || 0) + bonusSeats,
        contract_starts_on: form.contract_starts_on || null,
        contract_ends_on: form.contract_ends_on || null,
      }
      await contractRequest(path, session?.access_token, { base, body: payload })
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
    setForm((prev) => ({ ...prev, ...patch }))
  }

  const inputClass = 'mt-1 block w-full rounded-lg border border-slate-600 bg-slate-900 p-2 text-white'

  return (
    <section
      aria-label="Editar contrato"
      className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Contrato de {company.name}</h2>
        {bonusSeats > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Gift size={14} weight="duotone" />
            Incluye +{bonusSeats} cupos de cortesía por Referidos HR
          </span>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-rose-300">
          {error}
        </p>
      )}
      {!form && !error && <p role="status">Cargando contrato…</p>}

      {form && (
        <form onSubmit={save} className="space-y-4">
          <label className="block">
            KAM responsable
            <select
              className={inputClass}
              required
              value={form.kam_id}
              onChange={(e) => updateField({ kam_id: e.target.value })}
            >
              <option value="">Selecciona un responsable</option>
              {managers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.nombre || person.id}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            {numericFields.map(([key, label, min, max]) => (
              <label key={key}>
                {label}
                <input
                  className={inputClass}
                  required
                  type="number"
                  min={min}
                  max={max}
                  value={form[key]}
                  onChange={(e) =>
                    updateField({ [key]: e.target.value === '' ? '' : Number(e.target.value) })
                  }
                />
              </label>
            ))}
          </div>

          {bonusSeats > 0 && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
              Total habilitado en el programa:{' '}
              <strong className="text-white">
                {Number(form.seat_count || 0) + bonusSeats} cupos
              </strong>{' '}
              ({Number(form.seat_count || 0)} contratados + {bonusSeats} de cortesía preservados al guardar).
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              Inicio de contrato
              <input
                type="date"
                className={inputClass}
                value={form.contract_starts_on}
                onChange={(e) => updateField({ contract_starts_on: e.target.value })}
              />
            </label>
            <label className="block">
              Fin de contrato
              <input
                type="date"
                className={inputClass}
                value={form.contract_ends_on}
                onChange={(e) => updateField({ contract_ends_on: e.target.value })}
              />
            </label>
          </div>

          <label className="block">
            Zona horaria del contrato
            <input
              className={inputClass}
              required
              value={form.timezone}
              onChange={(e) => updateField({ timezone: e.target.value })}
            />
          </label>

          <p className="text-sm text-slate-300">
            Al guardar, las nuevas altas de esta empresa requieren una invitación de ELVIA.
          </p>
          <button
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Guardando…' : 'Guardar contrato'}
          </button>
        </form>
      )}
    </section>
  )
}
