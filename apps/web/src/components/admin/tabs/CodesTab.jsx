import React, { useState, useEffect, useCallback } from 'react'
import { ArrowClockwise, CheckCircle, Coins, Plus, Tag } from '@phosphor-icons/react'
import KpiCard from '../shared/KpiCard'
import SectionHeading from '../shared/SectionHeading'
import Badge from '../shared/Badge'
import { toast } from 'react-hot-toast'
import { hasStaffPermission } from '../../../features/staff/permissions'

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

function defaultFmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}

function generarCodigo() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let r = ''
  for (let i = 0; i < 8; i++) r += chars[Math.floor(Math.random() * chars.length)]
  return r
}

const PLAN_THEMES = {
  semanal: 'emerald',
  mensual: 'blue',
  trimestral: 'amber',
}

const CodesTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  role = 'super_admin',
  fmtDate = defaultFmtDate,
  refreshSignal = 0,
}) => {
  const canManageCodes = hasStaffPermission(role, 'codes:manage')

  const [codigos, setCodigos] = useState([])
  const [redenidos, setRedimidos] = useState([])
  const [, setLoadingC] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    code: generarCodigo(),
    plan: 'mensual',
    max_uses: 1,
    expires_at: '',
    notes: '',
  })

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const fetchAll = useCallback(async () => {
    setLoadingC(true)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/codes`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(json?.error || 'No se pudieron consultar los códigos promocionales.')
      }
      setCodigos(Array.isArray(json?.codes) ? json.codes : [])
      setRedimidos(Array.isArray(json?.redemptions) ? json.redemptions : [])
    } catch (err) {
      toast.error(err?.message || 'Error cargando códigos promocionales')
    } finally {
      setLoadingC(false)
    }
  }, [API_URL, getToken])

  useEffect(() => {
    fetchAll()
  }, [fetchAll, refreshSignal])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!canManageCodes) return
    if (!form.code.trim()) {
      toast.error('Especifica un código de acceso')
      return
    }
    setSaving(true)
    const payload = {
      code: form.code.trim().toUpperCase(),
      plan: form.plan,
      max_uses: Math.max(1, parseInt(form.max_uses, 10) || 1),
      expires_at: form.expires_at || null,
      notes: form.notes || null,
    }
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/codes`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(json?.error || 'No se pudo crear el código')
      } else {
        toast.success(`Llave Maestra [${payload.code}] activada`)
        setShowForm(false)
        setForm({ code: generarCodigo(), plan: 'mensual', max_uses: 1, expires_at: '', notes: '' })
        fetchAll()
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo crear el código')
    } finally {
      setSaving(false)
    }
  }

  const handleDeactivate = async (id, code) => {
    if (!canManageCodes) return
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/codes/${encodeURIComponent(id)}/deactivate`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'No se pudo revocar el código')
      toast.success(`Código ${code || ''} revocado`.trim())
      fetchAll()
    } catch (err) {
      toast.error(err?.message || 'No se pudo revocar el código')
    }
  }

  const porPlan = redenidos.reduce((acc, r) => {
    const p = r.access_codes?.plan || r.plan_granted || 'N/A'
    acc[p] = (acc[p] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-10 animate-fade-in max-w-6xl">
      <SectionHeading
        title="Llaves Maestras"
        subtitle="Generación y canje de códigos de acceso premium"
        icon={Tag}
      >
        {canManageCodes && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="px-8 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-3 transition-all shadow-xl shadow-indigo-900/20"
          >
            <Plus size={16} weight="bold" /> Nuevo Código
          </button>
        )}
      </SectionHeading>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KpiCard label="Códigos activos" value={codigos.filter((c) => c.is_active).length} icon={Tag} color="blue" />
        <KpiCard label="Canjeados" value={redenidos.length} icon={CheckCircle} color="green" />
        <KpiCard label="Planes canjeados" value={Object.keys(porPlan).length} icon={Coins} color="amber" sub="Total por tipo" />
      </div>

      {canManageCodes && showForm && (
        <form onSubmit={handleCreate} className="bg-[#111827] rounded-[2.5rem] p-10 border border-indigo-500/20 shadow-2xl space-y-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/5 blur-[80px] rounded-full" />
          <h4 className="text-sm font-black text-white uppercase tracking-widest italic mb-2">Configurar nuevo acceso</h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">Código Promocional</label>
              <div className="flex gap-3">
                <input
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  maxLength={20}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-mono tracking-widest uppercase italic"
                />
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, code: generarCodigo() }))}
                  className="p-4 bg-slate-800 hover:bg-slate-700 text-indigo-400 rounded-2xl transition-all border border-slate-700"
                >
                  <ArrowClockwise size={20} weight="bold" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">Plan Destino</label>
              <select
                value={form.plan}
                onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-[11px] font-black uppercase text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 tracking-widest"
              >
                <option value="semanal">Semanal (7 días)</option>
                <option value="mensual">Mensual (30 días)</option>
                <option value="trimestral">Trimestral (90 días)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">Límite de Redenciones</label>
              <input
                type="number"
                min="1"
                max="9999"
                value={form.max_uses}
                onChange={(e) => setForm((f) => ({ ...f, max_uses: e.target.value }))}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-black italic"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">Vencimiento (Opcional)</label>
              <input
                type="date"
                value={form.expires_at}
                onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-black italic color-scheme-dark"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest italic ml-1">Notas Internas</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="EJ: CAMPAÑA LINKEDIN MARZO 2026"
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-4 text-[10px] font-black uppercase tracking-widest text-white placeholder:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 italic"
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="flex-1 py-4 rounded-2xl border border-slate-800 text-slate-400 text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 hover:text-white transition-all italic"
            >
              Abortar Misión
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-4 rounded-2xl bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest hover:bg-indigo-500 shadow-xl shadow-indigo-900/40 disabled:opacity-50 transition-all flex items-center justify-center gap-3 italic"
            >
              {saving ? <ArrowClockwise size={16} className="animate-spin" /> : <Plus size={16} weight="bold" />}
              {saving ? 'Procesando...' : 'Activar Código'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-[#111827] rounded-[2.5rem] border border-slate-800 overflow-hidden shadow-2xl">
        <table className="w-full text-left">
          <thead className="bg-slate-900/50 border-b border-slate-800">
            <tr>
              {['Código / Token', 'Plan Destino', 'Redenciones', 'Vencimiento', 'Estado', 'Notas', ...(canManageCodes ? ['Gestión'] : [])].map((h) => (
                <th key={h} className="px-8 py-5 text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {codigos.map((c) => (
              <tr key={c.id} className="hover:bg-slate-800/40 transition-colors group">
                <td className="px-8 py-6">
                  <span className="font-mono font-black text-white tracking-[0.2em] text-sm italic">{c.code}</span>
                </td>
                <td className="px-8 py-6">
                  <Badge color={PLAN_THEMES[c.plan] || 'gray'}>{c.plan}</Badge>
                </td>
                <td className="px-8 py-6">
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest">
                      <span className="text-white">{c.uses_count}</span>
                      <span className="text-slate-600">LÍM: {c.max_uses}</span>
                    </div>
                    <div className="h-1.5 w-16 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.min(100, ((c.uses_count || 0) / Math.max(1, c.max_uses || 1)) * 100)}%` }} />
                    </div>
                  </div>
                </td>
                <td className="px-8 py-6 text-[10px] text-slate-400 font-black uppercase tracking-widest italic">
                  {c.expires_at ? fmtDate(c.expires_at) : 'INFRECUENTE'}
                </td>
                <td className="px-8 py-6">
                  <div className={`flex items-center gap-1.5 ${c.is_active ? 'text-emerald-400' : 'text-slate-600'}`}>
                    <div className={`w-1.5 h-1.5 rounded-full ${c.is_active ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
                    <span className="text-[10px] font-black uppercase tracking-widest italic">{c.is_active ? 'Operativo' : 'Revocado'}</span>
                  </div>
                </td>
                <td className="px-8 py-6 text-[10px] text-slate-500 font-black uppercase tracking-widest italic max-w-[140px] truncate">{c.notes || '—'}</td>
                {canManageCodes && (
                  <td className="px-8 py-6">
                    {c.is_active && (
                      <button
                        onClick={() => handleDeactivate(c.id, c.code)}
                        className="text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-400 transition-colors border border-rose-500/20 hover:border-rose-500/50 px-3 py-1.5 rounded-xl bg-rose-500/5"
                      >
                        Baja
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default CodesTab
