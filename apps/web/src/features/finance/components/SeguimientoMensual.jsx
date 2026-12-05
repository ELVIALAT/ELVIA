// features/finance/components/SeguimientoMensual.jsx
// Control real mes a mes de Ingresos y Egresos (Fijos, Variables y Búsqueda),
// con precarga desde el presupuesto base y saldo restante actualizado de liquidación.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarBlank, CopySimple, Plus, Trash, CheckFat, TrendUp, TrendDown } from '@phosphor-icons/react'
import {
  normalizeFinanzas,
  calcularResumenFinanciero,
  calcularEvolucionMensual,
  crearMesDesdeBase,
  formatMoney,
  getMonedaSymbol,
  formatYearMonth,
  currentYearMonth,
} from '../calculos'

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function fmtYmLocale(ym, lang) {
  if (lang === 'en' && /^\d{4}-\d{2}$/.test(ym || '')) {
    const [y, m] = ym.split('-').map(Number)
    return `${EN_MONTHS[(m - 1) % 12]} ${y}`
  }
  return formatYearMonth(ym)
}

function MonthSection({ title, items, onUpdate, onAdd, onDelete, symbol, tone = 'slate' }) {
  const { t, i18n } = useTranslation('modules')
  const total = items.reduce((s, x) => s + (Number(x.monto) || 0), 0)
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-[#0B1F36]">{title}</h4>
        <span className={`text-xs font-extrabold ${tone === 'emerald' ? 'text-emerald-700' : 'text-slate-700'}`}>
          {symbol}{Math.round(total).toLocaleString(i18n.language === 'en' ? 'en-US' : 'es-MX')}
        </span>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2">
            <input
              type="text"
              value={item.nombre}
              onChange={(e) => onUpdate(item.id, 'nombre', e.target.value)}
              placeholder={t('finance.monthly.conceptPlaceholder')}
              className="flex-1 min-w-0 text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-none focus:border-[#14B8C4] focus:bg-white"
            />
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <span className="text-xs font-bold text-slate-400">{symbol}</span>
              <input
                type="number"
                min="0"
                step="any"
                value={item.monto === 0 ? '' : item.monto}
                placeholder="0"
                onChange={(e) => {
                  const v = e.target.value
                  onUpdate(item.id, 'monto', v === '' ? 0 : Math.max(0, Number(v) || 0))
                }}
                className="w-24 text-sm font-bold text-slate-800 bg-transparent focus:outline-none text-right"
              />
            </div>
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              aria-label={t('finance.monthly.deleteAria', { name: item.nombre })}
              className="p-1.5 text-slate-300 hover:text-rose-500 cursor-pointer"
            >
              <Trash size={14} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1F36] hover:text-[#14B8C4] cursor-pointer"
      >
        <Plus size={13} weight="bold" /> {t('finance.monthly.addButton')}
      </button>
    </div>
  )
}

export default function SeguimientoMensual({ finanzas, onSaveFinanzas, saving = false, justSaved = false }) {
  const { t, i18n } = useTranslation('modules')
  const fin = normalizeFinanzas(finanzas)
  const [selectedYm, setSelectedYm] = useState(() => {
    const keys = Object.keys(fin.meses || {}).sort()
    return keys[keys.length - 1] || currentYearMonth()
  })

  const activeMonth = fin.meses?.[selectedYm] || null
  const [draft, setDraft] = useState(() => activeMonth || crearMesDesdeBase(fin))

  const selectMonth = (ym) => {
    setSelectedYm(ym)
    setDraft(fin.meses?.[ym] ? JSON.parse(JSON.stringify(fin.meses[ym])) : crearMesDesdeBase(fin))
  }

  const symbol = getMonedaSymbol(fin.moneda)
  const resumenBase = calcularResumenFinanciero(fin)

  // Evolución simulada incluyendo el borrador del mes actual para feedback instantáneo
  const previewFinanzas = {
    ...fin,
    meses: { ...(fin.meses || {}), [selectedYm]: draft },
  }
  const evolucion = calcularEvolucionMensual(previewFinanzas)
  const currentStats = evolucion.historial.find((h) => h.ym === selectedYm)

  const updateList = (key, id, field, val) => {
    setDraft((prev) => ({
      ...prev,
      [key]: (prev[key] || []).map((x) => (x.id === id ? { ...x, [field]: val } : x)),
    }))
  }
  const addItem = (key) => {
    setDraft((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), { id: `${key}_${Date.now()}`, nombre: '', monto: 0 }],
    }))
  }
  const delItem = (key, id) => {
    setDraft((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((x) => x.id !== id),
    }))
  }

  const handleSaveMonth = () => {
    const nextFinanzas = {
      ...fin,
      meses: {
        ...(fin.meses || {}),
        [selectedYm]: { ...draft, updatedAt: new Date().toISOString() },
      },
    }
    onSaveFinanzas(nextFinanzas)
  }

  const savedMonths = Object.keys(fin.meses || {}).filter((k) => /^\d{4}-\d{2}$/.test(k)).sort()
  const ymLabel = fmtYmLocale(selectedYm, i18n.language)

  return (
    <div className="space-y-6">
      {/* Selector de mes + resumen de saldo restante */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <CalendarBlank size={20} weight="duotone" className="text-[#14B8C4]" />
            <label htmlFor="mes-selector" className="text-sm font-bold text-[#0B1F36]">{t('finance.monthly.monthLabel')}</label>
            <input
              id="mes-selector"
              type="month"
              value={selectedYm}
              onChange={(e) => { if (e.target.value) selectMonth(e.target.value) }}
              className="border border-slate-200 rounded-xl px-3 py-1.5 text-sm font-bold text-[#0B1F36] bg-slate-50 focus:outline-none focus:border-[#14B8C4]"
            />
          </div>

          <button
            type="button"
            onClick={() => setDraft(crearMesDesdeBase(fin))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <CopySimple size={14} weight="bold" /> {t('finance.monthly.preloadBase')}
          </button>
        </div>

        <div className="flex items-center gap-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('finance.monthly.remainingBalance')}</p>
            <p className="text-lg font-black text-[#0B1F36]">
              {formatMoney(evolucion.saldoRestanteActual, fin.moneda)}
            </p>
          </div>
          {evolucion.runwayActualizadoMeses !== null && (
            <div className="border-l border-slate-200 pl-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('finance.monthly.updatedRunway')}</p>
              <p className="text-lg font-black text-emerald-700">{t('finance.monthly.monthsValue', { count: evolucion.runwayActualizadoMeses })}</p>
            </div>
          )}
        </div>
      </div>

      {/* Chips de meses ya registrados */}
      {savedMonths.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">{t('finance.monthly.savedMonths')}</span>
          {savedMonths.map((ym) => (
            <button
              key={ym}
              type="button"
              onClick={() => selectMonth(ym)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                ym === selectedYm
                  ? 'bg-[#0B1F36] text-white border-[#0B1F36]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#14B8C4]'
              }`}
            >
              {fmtYmLocale(ym, i18n.language)}
            </button>
          ))}
        </div>
      )}

      {/* KPIs del mes seleccionado */}
      {currentStats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">{t('finance.monthly.kpiIncome', { month: ymLabel })}</p>
            <p className="text-xl font-black text-emerald-700 mt-1">+{formatMoney(currentStats.ingresos, fin.moneda)}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('finance.monthly.kpiOutflows')}</p>
            <p className="text-xl font-black text-[#0B1F36] mt-1">-{formatMoney(currentStats.egresos, fin.moneda)}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('finance.monthly.vsBudget', { amount: formatMoney(resumenBase.totalEgresosNormal, fin.moneda) })}{' '}
              <strong className={currentStats.variacionVsPresupuesto <= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                {currentStats.variacionVsPresupuesto <= 0 ? '' : '+'}{formatMoney(currentStats.variacionVsPresupuesto, fin.moneda)}
              </strong>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              {currentStats.balance >= 0 ? <TrendUp size={13} className="text-emerald-600" /> : <TrendDown size={13} className="text-rose-600" />}
              {t('finance.monthly.kpiBalance')}
            </p>
            <p className={`text-xl font-black mt-1 ${currentStats.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {currentStats.balance >= 0 ? '+' : '-'}{formatMoney(Math.abs(currentStats.balance), fin.moneda)}
            </p>
          </div>
        </div>
      )}

      {/* Formularios del mes */}
      <div className="grid lg:grid-cols-2 gap-4">
        <MonthSection
          title={t('finance.monthly.sections.income')}
          items={draft.ingresos || []}
          onUpdate={(id, f, v) => updateList('ingresos', id, f, v)}
          onAdd={() => addItem('ingresos')}
          onDelete={(id) => delItem('ingresos', id)}
          symbol={symbol}
          tone="emerald"
        />
        <MonthSection
          title={t('finance.monthly.sections.fixed')}
          items={draft.gastosFijos || []}
          onUpdate={(id, f, v) => updateList('gastosFijos', id, f, v)}
          onAdd={() => addItem('gastosFijos')}
          onDelete={(id) => delItem('gastosFijos', id)}
          symbol={symbol}
        />
        <MonthSection
          title={t('finance.monthly.sections.variable')}
          items={draft.gastosVariables || []}
          onUpdate={(id, f, v) => updateList('gastosVariables', id, f, v)}
          onAdd={() => addItem('gastosVariables')}
          onDelete={(id) => delItem('gastosVariables', id)}
          symbol={symbol}
        />
        <MonthSection
          title={t('finance.monthly.sections.search')}
          items={draft.gastosBusqueda || []}
          onUpdate={(id, f, v) => updateList('gastosBusqueda', id, f, v)}
          onAdd={() => addItem('gastosBusqueda')}
          onDelete={(id) => delItem('gastosBusqueda', id)}
          symbol={symbol}
        />
      </div>

      {/* Notas del mes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <label htmlFor="mes-notas" className="block text-xs font-bold text-slate-700 mb-1.5">
          {t('finance.monthly.notesLabel')}
        </label>
        <textarea
          id="mes-notas"
          rows={2}
          value={draft.notas || ''}
          onChange={(e) => setDraft((prev) => ({ ...prev, notas: e.target.value }))}
          placeholder={t('finance.monthly.notesPlaceholder')}
          className="w-full text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#14B8C4] focus:bg-white"
        />
      </div>

      {/* Tabla histórica */}
      {evolucion.historial.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              {t('finance.monthly.historyTitle')}
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500 border-b border-slate-100">
                  <th className="text-left px-4 py-2.5">{t('finance.monthly.columns.month')}</th>
                  <th className="text-right px-4 py-2.5">{t('finance.monthly.columns.income')}</th>
                  <th className="text-right px-4 py-2.5">{t('finance.monthly.columns.outflows')}</th>
                  <th className="text-right px-4 py-2.5">{t('finance.monthly.columns.balance')}</th>
                  <th className="text-right px-4 py-2.5">{t('finance.monthly.columns.remaining')}</th>
                </tr>
              </thead>
              <tbody>
                {evolucion.historial.map((h) => (
                  <tr key={h.ym} className={`border-b border-slate-100 ${h.ym === selectedYm ? 'bg-sky-50/40' : ''}`}>
                    <td className="px-4 py-2.5 font-bold text-[#0B1F36]">{fmtYmLocale(h.ym, i18n.language)}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-700 font-semibold">{formatMoney(h.ingresos, fin.moneda)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700">{formatMoney(h.egresos, fin.moneda)}</td>
                    <td className={`px-4 py-2.5 text-right font-bold ${h.balance >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {h.balance >= 0 ? '+' : '-'}{formatMoney(Math.abs(h.balance), fin.moneda)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-black text-[#0B1F36]">{formatMoney(h.saldoRestante, fin.moneda)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Botón guardar cierre del mes */}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveMonth}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition cursor-pointer disabled:opacity-60 ${
            justSaved ? 'bg-emerald-600 text-white' : 'bg-[#0B1F36] hover:bg-[#133256] text-white'
          }`}
        >
          {justSaved ? (
            <><CheckFat size={16} weight="fill" /> {t('finance.monthly.saved')}</>
          ) : saving ? (
            t('finance.monthly.saving')
          ) : (
            t('finance.monthly.saveMonth', { month: ymLabel })
          )}
        </button>
      </div>
    </div>
  )
}
