import React, { useState, useEffect, useCallback } from 'react'
import {
  ArrowClockwise,
  CheckCircle,
  Clock,
  Coins,
  Gift,
  Handshake,
  Plus,
  Tag,
  Trophy,
} from '@phosphor-icons/react'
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

const REFERRAL_STATUS_META = {
  active: { label: 'Activo', color: 'blue' },
  pending_approval: { label: 'Pendiente de Acreditar', color: 'amber' },
  rewarded: { label: 'Recompensado', color: 'green' },
  revoked: { label: 'Revocado', color: 'red' },
}

const INITIAL_REFERRAL_FORM = {
  referrer_company_id: '',
  referrer_contact_name: '',
  referrer_contact_email: '',
  bonus_seats: 5,
  referred_company_id: '',
  code: '',
  notes: '',
}

const CodesTab = ({
  db,
  API_URL = DEFAULT_API_URL,
  role = 'super_admin',
  fmtDate = defaultFmtDate,
  refreshSignal = 0,
}) => {
  const canManageCodes = hasStaffPermission(role, 'codes:manage')
  const canApproveReferrals = hasStaffPermission(role, 'companies:manage_all')

  const [activeSection, setActiveSection] = useState('promos') // 'promos' | 'referrals'

  // Promo codes state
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

  // HR Referrals state
  const [referrals, setReferrals] = useState([])
  const [companies, setCompanies] = useState([])
  const [loadingRef, setLoadingRef] = useState(false)
  const [showRefForm, setShowRefForm] = useState(false)
  const [savingRef, setSavingRef] = useState(false)
  const [refForm, setRefForm] = useState(INITIAL_REFERRAL_FORM)
  const [linkDrafts, setLinkDrafts] = useState({})
  const [busyRefId, setBusyRefId] = useState(null)
  const [confirmApproveRef, setConfirmApproveRef] = useState(null)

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

  const fetchReferralsAndCompanies = useCallback(async () => {
    setLoadingRef(true)
    try {
      const token = await getToken()
      const [refRes, compRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/referrals`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/admin/companies`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }),
      ])
      const refJson = await refRes.json().catch(() => null)
      if (!refRes.ok) {
        throw new Error(refJson?.error || 'No se pudieron consultar los referidos HR.')
      }
      setReferrals(Array.isArray(refJson?.referrals) ? refJson.referrals : [])

      if (compRes.ok) {
        const compJson = await compRes.json().catch(() => null)
        setCompanies(Array.isArray(compJson) ? compJson : (compJson?.companies || []))
      }
    } catch (err) {
      toast.error(err?.message || 'Error cargando referidos HR')
    } finally {
      setLoadingRef(false)
    }
  }, [API_URL, getToken])

  useEffect(() => {
    fetchAll()
  }, [fetchAll, refreshSignal])

  useEffect(() => {
    if (activeSection === 'referrals') {
      fetchReferralsAndCompanies()
    }
  }, [activeSection, fetchReferralsAndCompanies, refreshSignal])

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

  const handleCreateReferral = async (e) => {
    e.preventDefault()
    if (!canManageCodes) return
    if (!refForm.referrer_company_id || !refForm.referrer_contact_name.trim()) {
      toast.error('Selecciona la empresa referente e indica el nombre del líder HR')
      return
    }
    setSavingRef(true)
    try {
      const token = await getToken()
      const payload = {
        referrer_company_id: refForm.referrer_company_id,
        referrer_contact_name: refForm.referrer_contact_name.trim(),
        referrer_contact_email: refForm.referrer_contact_email.trim() || null,
        bonus_seats: Math.max(1, Math.min(500, Number(refForm.bonus_seats) || 5)),
        referred_company_id: refForm.referred_company_id || null,
        code: refForm.code.trim().toUpperCase() || undefined,
        notes: refForm.notes.trim() || null,
      }
      const res = await fetch(`${API_URL}/api/admin/referrals`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'No se pudo crear el código HR Champion')
      toast.success(`Código ${json?.referral?.code || ''} registrado`.trim())
      setRefForm(INITIAL_REFERRAL_FORM)
      setShowRefForm(false)
      fetchReferralsAndCompanies()
    } catch (err) {
      toast.error(err?.message || 'Error creando código de referido')
    } finally {
      setSavingRef(false)
    }
  }

  const handlePatchReferral = async (id, patch, successMsg) => {
    if (!canManageCodes) return
    setBusyRefId(id)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/referrals/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patch),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'No se pudo actualizar el referido')
      toast.success(successMsg)
      fetchReferralsAndCompanies()
    } catch (err) {
      toast.error(err?.message || 'No se pudo actualizar el referido')
    } finally {
      setBusyRefId(null)
    }
  }

  const handleApproveReferral = async (refRow) => {
    if (!canApproveReferrals) return
    setBusyRefId(refRow.id)
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/referrals/${encodeURIComponent(refRow.id)}/approve`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'No se pudo acreditar el referido')
      toast.success(
        json?.emailSent
          ? `+${refRow.bonus_seats} cupos acreditados y correo de agradecimiento enviado`
          : `+${refRow.bonus_seats} cupos acreditados al contrato referente`
      )
      setConfirmApproveRef(null)
      fetchReferralsAndCompanies()
    } catch (err) {
      toast.error(err?.message || 'Error acreditando cupos de referido')
    } finally {
      setBusyRefId(null)
    }
  }

  const porPlan = redenidos.reduce((acc, r) => {
    const p = r.access_codes?.plan || r.plan_granted || 'N/A'
    acc[p] = (acc[p] || 0) + 1
    return acc
  }, {})

  const activeReferralsCount = referrals.filter((r) => r.status === 'active').length
  const pendingApprovalCount = referrals.filter((r) => r.status === 'pending_approval').length
  const rewardedReferrals = referrals.filter((r) => r.status === 'rewarded')
  const totalBonusSeatsGranted = rewardedReferrals.reduce((acc, r) => acc + Number(r.bonus_seats || 0), 0)

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl">
      {/* Segmented Switcher */}
      <div className="inline-flex flex-wrap gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-1.5">
        <button
          type="button"
          onClick={() => setActiveSection('promos')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeSection === 'promos'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Tag size={15} weight={activeSection === 'promos' ? 'duotone' : 'bold'} />
          Códigos Promocionales
        </button>
        <button
          type="button"
          onClick={() => setActiveSection('referrals')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeSection === 'referrals'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Handshake size={15} weight={activeSection === 'referrals' ? 'duotone' : 'bold'} />
          Referidos HR (B2B)
        </button>
      </div>

      {activeSection === 'promos' ? (
        <div className="space-y-10">
          <SectionHeading
            title="Llaves Maestras"
            subtitle="Generación y canje de códigos de acceso premium"
            icon={Tag}
          >
            {canManageCodes && (
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="px-8 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-3 transition-all shadow-xl shadow-indigo-900/20 cursor-pointer"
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
                      className="p-4 bg-slate-800 hover:bg-slate-700 text-indigo-400 rounded-2xl transition-all border border-slate-700 cursor-pointer"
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
                  className="flex-1 py-4 rounded-2xl border border-slate-800 text-slate-400 text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 hover:text-white transition-all italic cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-4 rounded-2xl bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest hover:bg-indigo-500 shadow-xl shadow-indigo-900/40 disabled:opacity-50 transition-all flex items-center justify-center gap-3 italic cursor-pointer"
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
                      {c.expires_at ? fmtDate(c.expires_at) : 'Sin vencimiento'}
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
                            type="button"
                            onClick={() => handleDeactivate(c.id, c.code)}
                            className="text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-400 transition-colors border border-rose-500/20 hover:border-rose-500/50 px-3 py-1.5 rounded-xl bg-rose-500/5 cursor-pointer"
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
      ) : (
        <div className="space-y-8">
          <SectionHeading
            title="HR Champions · Referidos B2B"
            subtitle="Códigos de recomendación para líderes HR con acreditación atómica de cupos gratis"
            icon={Trophy}
          >
            {canManageCodes && (
              <button
                type="button"
                onClick={() => setShowRefForm((v) => !v)}
                className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shadow-xl shadow-indigo-900/20 cursor-pointer"
              >
                <Plus size={16} weight="bold" /> + Nuevo Código HR Champion
              </button>
            )}
          </SectionHeading>

          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <KpiCard label="Códigos HR Activos" value={activeReferralsCount} icon={Handshake} color="blue" />
            <KpiCard label="Pendientes de Acreditar" value={pendingApprovalCount} icon={Clock} color="amber" />
            <KpiCard label="Referidos Recompensados" value={rewardedReferrals.length} icon={CheckCircle} color="green" />
            <KpiCard label="Cupos Gratis Otorgados" value={totalBonusSeatsGranted} icon={Gift} color="purple" />
          </div>

          {canManageCodes && showRefForm && (
            <form onSubmit={handleCreateReferral} className="bg-[#111827] rounded-3xl p-8 border border-indigo-500/20 shadow-2xl space-y-5">
              <h4 className="text-sm font-black text-white uppercase tracking-widest">Nuevo Código HR Champion</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Empresa Referente *</span>
                  <select
                    required
                    value={refForm.referrer_company_id}
                    onChange={(e) => setRefForm((f) => ({ ...f, referrer_company_id: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                  >
                    <option value="">Selecciona empresa referente</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Nombre Líder HR *</span>
                  <input
                    type="text"
                    required
                    value={refForm.referrer_contact_name}
                    onChange={(e) => setRefForm((f) => ({ ...f, referrer_contact_name: e.target.value }))}
                    placeholder="Ej: Sofía Mendoza"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Correo Líder HR (opcional)</span>
                  <input
                    type="email"
                    value={refForm.referrer_contact_email}
                    onChange={(e) => setRefForm((f) => ({ ...f, referrer_contact_email: e.target.value }))}
                    placeholder="sofia@empresa.com"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Cupos de Recompensa</span>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    required
                    value={refForm.bonus_seats}
                    onChange={(e) => setRefForm((f) => ({ ...f, bonus_seats: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Empresa Referida (opcional)</span>
                  <select
                    value={refForm.referred_company_id}
                    onChange={(e) => setRefForm((f) => ({ ...f, referred_company_id: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                  >
                    <option value="">Pendiente de vincular</option>
                    {companies
                      .filter((c) => c.id !== refForm.referrer_company_id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Notas</span>
                  <input
                    type="text"
                    value={refForm.notes}
                    onChange={(e) => setRefForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Contexto del referido..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRefForm(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRef}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 text-xs font-black uppercase tracking-wider disabled:opacity-50 cursor-pointer"
                >
                  {savingRef ? 'Guardando…' : 'Crear Referido'}
                </button>
              </div>
            </form>
          )}

          {confirmApproveRef && canApproveReferrals && (
            <div
              role="alertdialog"
              aria-modal="true"
              aria-label="Confirmar acreditación de referido HR"
              className="rounded-3xl border border-emerald-500/40 bg-emerald-950/30 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-black uppercase tracking-wider text-emerald-300">
                    Confirmar acreditación de +{confirmApproveRef.bonus_seats} cupos ({confirmApproveRef.code})
                  </h4>
                  <p className="text-xs text-slate-200">
                    Se sumarán <strong className="text-white">+{confirmApproveRef.bonus_seats} cupos</strong> al contrato de{' '}
                    <strong className="text-white">{confirmApproveRef.referrer?.name || confirmApproveRef.referrer_company_id}</strong>{' '}
                    por la vinculación de{' '}
                    <strong className="text-white">{confirmApproveRef.referred?.name || confirmApproveRef.referred_company_id}</strong>.
                  </p>
                  <p className="text-xs text-emerald-200">
                    {confirmApproveRef.referrer_contact_email ? (
                      <>
                        Destinatario del correo de agradecimiento:{' '}
                        <strong className="font-mono text-white">{confirmApproveRef.referrer_contact_email}</strong>{' '}
                        ({confirmApproveRef.referrer_contact_name})
                      </>
                    ) : (
                      <>Sin correo electrónico registrado para {confirmApproveRef.referrer_contact_name} (no se enviará email).</>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyRefId === confirmApproveRef.id}
                    onClick={() => setConfirmApproveRef(null)}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={busyRefId === confirmApproveRef.id}
                    onClick={() => handleApproveReferral(confirmApproveRef)}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-white disabled:opacity-50 cursor-pointer"
                  >
                    {busyRefId === confirmApproveRef.id ? 'Acreditando…' : 'Confirmar acreditación'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Referrals Table */}
          <div className="bg-[#111827] rounded-3xl border border-slate-800 overflow-x-auto shadow-2xl">
            <table className="w-full text-left">
              <thead className="bg-slate-900/60 border-b border-slate-800">
                <tr>
                  {['Código', 'Empresa Referente', 'Líder HR', 'Cupos Bonus', 'Empresa Referida', 'Estado', 'Gestión'].map((h) => (
                    <th key={h} className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {loadingRef && referrals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-400">Cargando referidos HR…</td>
                  </tr>
                ) : referrals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-400">Aún no hay códigos de referidos B2B registrados.</td>
                  </tr>
                ) : (
                  referrals.map((r) => {
                    const meta = REFERRAL_STATUS_META[r.status] || { label: r.status, color: 'gray' }
                    const canApproveRow =
                      canApproveReferrals &&
                      (r.status === 'pending_approval' || (r.status === 'active' && Boolean(r.referred_company_id)))
                    const draftCompanyId = linkDrafts[r.id] ?? ''
                    const isBusy = busyRefId === r.id

                    return (
                      <tr key={r.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-4 font-mono text-sm font-black text-white whitespace-nowrap">{r.code}</td>
                        <td className="px-6 py-4 text-xs font-semibold text-slate-200">{r.referrer?.name || r.referrer_company_id}</td>
                        <td className="px-6 py-4">
                          <p className="text-xs font-semibold text-white">{r.referrer_contact_name}</p>
                          {r.referrer_contact_email && (
                            <p className="text-[11px] text-slate-400">{r.referrer_contact_email}</p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                            +{r.bonus_seats}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {r.referred?.name ? (
                            <span className="text-xs font-semibold text-indigo-300">{r.referred.name}</span>
                          ) : canManageCodes && r.status === 'active' ? (
                            <div className="flex items-center gap-2">
                              <select
                                aria-label={`Vincular empresa referida para ${r.code}`}
                                value={draftCompanyId}
                                onChange={(e) => setLinkDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
                              >
                                <option value="">Seleccionar empresa</option>
                                {companies
                                  .filter((c) => c.id !== r.referrer_company_id)
                                  .map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                disabled={!draftCompanyId || isBusy}
                                onClick={() =>
                                  handlePatchReferral(
                                    r.id,
                                    { referred_company_id: draftCompanyId },
                                    'Empresa referida vinculada (pendiente de acreditación)'
                                  )
                                }
                                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-semibold text-indigo-300 disabled:opacity-40 cursor-pointer"
                              >
                                Vincular
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500">Sin vincular</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <Badge color={meta.color}>{meta.label}</Badge>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {canApproveRow && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmApproveRef(r)}
                                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                Aprobar y Acreditar +{r.bonus_seats} Cupos
                              </button>
                            )}
                            {canManageCodes && (r.status === 'active' || r.status === 'pending_approval') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handlePatchReferral(r.id, { status: 'revoked' }, 'Referido revocado')
                                }
                                className="rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 disabled:opacity-50 cursor-pointer"
                              >
                                Revocar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default CodesTab
