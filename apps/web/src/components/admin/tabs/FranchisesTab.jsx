import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Storefront, Plus, Trash, ToggleLeft, ToggleRight, SealCheck, ArrowClockwise, UploadSimple } from '@phosphor-icons/react'
import {
  LATAM_US_COUNTRIES,
  FALLBACK_FX_RATES,
  resolveCountryFromText,
  convertCurrency,
  formatLocalCurrency,
} from '../../../features/entrepreneurship/franchiseGeo'

const SECTORS = ['Alimentos y Bebidas', 'Salud y Bienestar', 'Educación', 'Servicios B2B', 'Retail', 'Tecnología', 'Otros']

const EMPTY_FORM = {
  name: '',
  sector: 'Servicios B2B',
  country: 'MX',
  currency_code: 'MXN',
  city: '',
  customCity: '',
  investment_min_local: '',
  investment_max_local: '',
  estimated_roi_months: '',
  royalty_info: '',
  partner_name: 'Asociación Mexicana de Franquicias (AMF)',
  partner_verified: true,
  info_url: '',
  contact_email: '',
  summary: '',
  highlightsText: '',
  is_featured: false,
  is_active: true,
}

export default function FranchisesTab({ db, API_URL, theme }) {
  const isLight = theme === 'light'
  const [enabled, setEnabled] = useState(true)
  const [franchises, setFranchises] = useState([])
  const [fx, setFx] = useState({ base: 'USD', rates: FALLBACK_FX_RATES, source: 'fallback', updatedAt: null })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)

  const selectedCountryMeta = useMemo(
    () => resolveCountryFromText(form.country) || LATAM_US_COUNTRIES[0],
    [form.country]
  )

  const getToken = useCallback(async () => {
    const { data: { session } } = await db.auth.getSession()
    return session?.access_token || ''
  }, [db])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/franchises`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || data?.error || 'Error cargando franquicias')
      setEnabled(data.enabled !== false)
      setFranchises(data.franchises || [])
      if (data.fx?.rates) setFx(data.fx)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [API_URL, getToken])

  useEffect(() => { loadData() }, [loadData])

  const handleCountryChange = (nextCode) => {
    const meta = resolveCountryFromText(nextCode) || LATAM_US_COUNTRIES[0]
    setForm((prev) => ({
      ...prev,
      country: meta.code,
      currency_code: meta.currency,
      city: '',
      customCity: '',
    }))
  }

  const toggleGlobalKillSwitch = async () => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const token = await getToken()
      const next = !enabled
      const res = await fetch(`${API_URL}/api/admin/franchises-config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ enabled: next }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || data?.error || 'No se pudo actualizar el estado')
      setEnabled(Boolean(data.enabled))
      setNotice(data.enabled ? 'Módulo Franquicias activado globalmente.' : 'Módulo Franquicias desactivado globalmente.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const token = await getToken()
      const rawUrl = form.info_url.trim()
      const normalizedUrl = rawUrl
        ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`)
        : null
      const currency = form.currency_code || selectedCountryMeta.currency || 'USD'
      const minLocal = form.investment_min_local !== '' ? Number(form.investment_min_local) : null
      const maxLocal = form.investment_max_local !== '' ? Number(form.investment_max_local) : null
      const minUsd = minLocal != null ? convertCurrency(minLocal, currency, 'USD', fx?.rates) : null
      const maxUsd = maxLocal != null ? convertCurrency(maxLocal, currency, 'USD', fx?.rates) : null
      const resolvedCity = form.city === '__OTHER__'
        ? form.customCity.trim() || null
        : (form.city.trim() || null)

      const payload = {
        name: form.name.trim(),
        sector: form.sector,
        country: form.country || 'MX',
        currency_code: currency,
        city: resolvedCity,
        investment_min_local: minLocal,
        investment_max_local: maxLocal,
        investment_min_usd: minUsd,
        investment_max_usd: maxUsd,
        estimated_roi_months: form.estimated_roi_months !== '' ? Number(form.estimated_roi_months) : null,
        royalty_info: form.royalty_info.trim() || null,
        partner_name: form.partner_name.trim() || 'Asociación Mexicana de Franquicias (AMF)',
        partner_verified: Boolean(form.partner_verified),
        info_url: normalizedUrl,
        contact_email: form.contact_email.trim() || null,
        summary: form.summary.trim(),
        highlights: form.highlightsText.split('\n').map((l) => l.trim()).filter(Boolean),
        is_featured: Boolean(form.is_featured),
        is_active: Boolean(form.is_active),
      }
      const res = await fetch(`${API_URL}/api/admin/franchises`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || data?.error || 'Error creando franquicia')
      setForm(EMPTY_FORM)
      setShowForm(false)
      setNotice(`Franquicia "${data.franchise?.name}" creada correctamente.`)
      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (item) => {
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/franchises/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ is_active: !item.is_active }),
      })
      if (!res.ok) throw new Error('Error cambiando estado')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar la franquicia "${item.name}"?`)) return
    try {
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/franchises/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Error eliminando franquicia')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  // Importación rápida CSV (columnas opcionales de moneda local y ciudad compatibles)
  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const text = await file.text()
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      if (lines.length < 2) throw new Error('El CSV debe tener cabecera y al menos una fila.')
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())
      const items = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
        const obj = {}
        headers.forEach((h, i) => { obj[h] = cols[i] || '' })
        const countryCode = resolveCountryFromText(obj.country || obj.pais || 'MX')?.code || 'MX'
        const currencyCode = (obj.currency_code || obj.moneda || resolveCountryFromText(countryCode)?.currency || 'USD').toUpperCase()
        return {
          name: obj.name || obj.nombre,
          sector: obj.sector || 'Servicios B2B',
          country: countryCode,
          city: obj.city || obj.ciudad || null,
          currency_code: currencyCode,
          investment_min_local: obj.investment_min_local ? Number(obj.investment_min_local) : null,
          investment_max_local: obj.investment_max_local ? Number(obj.investment_max_local) : null,
          investment_min_usd: obj.investment_min_usd ? Number(obj.investment_min_usd) : null,
          investment_max_usd: obj.investment_max_usd ? Number(obj.investment_max_usd) : null,
          summary: obj.summary || obj.resumen || 'Franquicia verificada del catálogo de aliados.',
          info_url: obj.info_url || null,
          partner_name: obj.partner_name || 'Asociación Mexicana de Franquicias (AMF)',
          partner_verified: true,
          is_active: true,
        }
      }).filter((it) => it.name && it.summary.length >= 10)

      if (!items.length) throw new Error('No se encontraron filas válidas en el CSV.')
      const token = await getToken()
      const res = await fetch(`${API_URL}/api/admin/franchises/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ items }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || data?.error || 'Error importando CSV')
      setNotice(`Importadas ${data.imported} franquicias correctamente.`)
      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      e.target.value = ''
      setSaving(false)
    }
  }

  const cardClass = isLight
    ? 'bg-white border border-slate-200 text-slate-800'
    : 'bg-slate-900/70 border border-slate-800 text-slate-100'
  const inputClass = isLight
    ? 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800'
    : 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100'
  const labelClass = isLight
    ? 'block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1'
    : 'block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1'

  const previewMinUsd =
    form.investment_min_local !== '' && form.currency_code !== 'USD'
      ? convertCurrency(Number(form.investment_min_local), form.currency_code, 'USD', fx?.rates)
      : null
  const previewMaxUsd =
    form.investment_max_local !== '' && form.currency_code !== 'USD'
      ? convertCurrency(Number(form.investment_max_local), form.currency_code, 'USD', fx?.rates)
      : null

  return (
    <div className="space-y-6">
      {/* Header + Global Kill-Switch */}
      <div className={`rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${cardClass}`}>
        <div className="flex items-start gap-3">
          <div className="p-3 rounded-2xl bg-amber-500/15 text-amber-500">
            <Storefront size={24} weight="duotone" />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-tight">Catálogo de Franquicias (MVP · Alianza AMF)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Administra franquicias con moneda local LATAM/USA y conversión referencial diaria ({fx?.source || 'open.er-api.com'}).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={toggleGlobalKillSwitch}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider border transition-colors ${
              enabled
                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/25'
                : 'bg-rose-500/15 text-rose-500 border-rose-500/30 hover:bg-rose-500/25'
            }`}
          >
            {enabled ? <ToggleRight size={20} weight="fill" /> : <ToggleLeft size={20} weight="fill" />}
            {enabled ? 'Tab Franquicias Activo' : 'Tab Franquicias Desactivado'}
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 cursor-pointer">
            <UploadSimple size={16} weight="bold" />
            Importar CSV
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Plus size={16} weight="bold" />
            {showForm ? 'Cerrar formulario' : 'Nueva Franquicia'}
          </button>
        </div>
      </div>

      {error && <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs px-4 py-3 font-semibold">{error}</div>}
      {notice && <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs px-4 py-3 font-semibold">{notice}</div>}

      {/* Formulario crear franquicia */}
      {showForm && (
        <form onSubmit={handleCreate} className={`rounded-3xl p-6 space-y-4 ${cardClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black uppercase tracking-wider">Registrar Nueva Franquicia</h3>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-400">
              Moneda local activa: {form.currency_code}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Nombre de la franquicia *</label>
              <input required placeholder="Nombre de la franquicia *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </div>

            <div>
              <label className={labelClass}>Sector</label>
              <select aria-label="Sector de franquicia" value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className={inputClass}>
                {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div>
              <label className={labelClass}>País (LATAM y EE. UU.)</label>
              <select
                aria-label="País de franquicia"
                value={form.country}
                onChange={(e) => handleCountryChange(e.target.value)}
                className={inputClass}
              >
                {LATAM_US_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.currency})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Ciudad / Cobertura</label>
              <select
                aria-label="Ciudad de franquicia"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputClass}
              >
                <option value="">Cobertura nacional</option>
                {(selectedCountryMeta.cities || []).map((cityName) => (
                  <option key={cityName} value={cityName}>{cityName}</option>
                ))}
                <option value="__OTHER__">Otra ciudad...</option>
              </select>
              {form.city === '__OTHER__' && (
                <input
                  placeholder="Especifica la ciudad"
                  value={form.customCity}
                  onChange={(e) => setForm({ ...form, customCity: e.target.value })}
                  className={`${inputClass} mt-2`}
                />
              )}
            </div>

            <div>
              <label className={labelClass}>Inversión mínima ({form.currency_code})</label>
              <input
                type="number"
                min="0"
                placeholder={`Inversión mínima (${form.currency_code})`}
                value={form.investment_min_local}
                onChange={(e) => setForm({ ...form, investment_min_local: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Inversión máxima ({form.currency_code})</label>
              <input
                type="number"
                min="0"
                placeholder={`Inversión máxima (${form.currency_code})`}
                value={form.investment_max_local}
                onChange={(e) => setForm({ ...form, investment_max_local: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>ROI estimado (meses)</label>
              <input type="number" min="1" placeholder="ROI estimado (meses)" value={form.estimated_roi_months} onChange={(e) => setForm({ ...form, estimated_roi_months: e.target.value })} className={inputClass} />
            </div>

            <div>
              <label className={labelClass}>URL oficial (https://...)</label>
              <input placeholder="URL oficial (https://...)" value={form.info_url} onChange={(e) => setForm({ ...form, info_url: e.target.value })} className={inputClass} />
            </div>

            <div>
              <label className={labelClass}>Aliado / Asociación</label>
              <input placeholder="Aliado (ej. Asociación Mexicana de Franquicias)" value={form.partner_name} onChange={(e) => setForm({ ...form, partner_name: e.target.value })} className={inputClass} />
            </div>

            <div className="md:col-span-3">
              <label className={labelClass}>Regalías</label>
              <input placeholder="Regalías (ej. 5% ventas brutas)" value={form.royalty_info} onChange={(e) => setForm({ ...form, royalty_info: e.target.value })} className={inputClass} />
            </div>
          </div>

          {(previewMinUsd != null || previewMaxUsd != null) && (
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/20 px-3.5 py-2 text-[11px] text-indigo-400 font-semibold">
              Equivalencia referencial en USD ({fx?.source || 'open.er-api.com'}):{' '}
              {previewMinUsd != null ? formatLocalCurrency(previewMinUsd, 'USD') : '—'}
              {previewMaxUsd != null ? ` – ${formatLocalCurrency(previewMaxUsd, 'USD')}` : ''}
            </div>
          )}

          <textarea
            required
            rows={3}
            minLength={10}
            placeholder="Resumen ejecutivo del modelo de franquicia (mínimo 10 caracteres) *"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            className={inputClass}
          />
          <textarea
            rows={2}
            placeholder="Puntos clave (uno por línea, opcional)"
            value={form.highlightsText}
            onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
            className={inputClass}
          />
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.partner_verified} onChange={(e) => setForm({ ...form, partner_verified: e.target.checked })} />
              <span>Verificada por alianza (badge AMF)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              <span>Destacada</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-2xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar Franquicia'}
          </button>
        </form>
      )}

      {/* Listado */}
      <div className={`rounded-3xl p-6 ${cardClass}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">
            Franquicias registradas ({franchises.length})
          </h3>
          <button type="button" onClick={loadData} className="text-xs text-indigo-400 hover:underline inline-flex items-center gap-1">
            <ArrowClockwise size={14} /> Refrescar
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400 py-8 text-center">Cargando catálogo...</p>
        ) : franchises.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">
            Aún no hay franquicias cargadas. Los candidatos verán la guía educativa MVP mientras agregas el catálogo o apagas el tab arriba.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/40">
            {franchises.map((item) => {
              const currency = item.currency_code || resolveCountryFromText(item.country)?.currency || 'USD'
              const minLocal = item.investment_min_local ?? item.investment_min_usd
              const maxLocal = item.investment_max_local ?? item.investment_max_usd
              const localText = minLocal != null
                ? `${formatLocalCurrency(minLocal, currency)}${maxLocal != null ? ` – ${formatLocalCurrency(maxLocal, currency)}` : '+'}`
                : null
              const usdText =
                currency !== 'USD' && item.investment_min_usd != null
                  ? `≈ ${formatLocalCurrency(item.investment_min_usd, 'USD')}${item.investment_max_usd != null ? ` – ${formatLocalCurrency(item.investment_max_usd, 'USD')}` : ''}`
                  : null

              return (
                <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm">{item.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400 font-semibold">
                        {item.sector} · {item.country}{item.city ? ` · ${item.city}` : ''}
                      </span>
                      {localText && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 font-bold">
                          {localText}
                        </span>
                      )}
                      {usdText && (
                        <span className="text-[10px] text-slate-400 font-medium">{usdText}</span>
                      )}
                      {item.partner_verified && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold">
                          <SealCheck size={12} weight="fill" /> Verificada
                        </span>
                      )}
                      {!item.is_active && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 font-bold">Oculta</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1">{item.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold border border-slate-700 hover:bg-slate-800/50"
                    >
                      {item.is_active ? 'Ocultar' : 'Activar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label={`Eliminar ${item.name}`}
                      className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
