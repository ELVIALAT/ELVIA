// features/finance/components/EditorDiagnosticoFinanciero.jsx
// Formulario compartido de Finanzas Personales (usado en Autoconocimiento y en /finanzas).
// Incluye disclaimer de privacidad con opt-out sin bloqueo, colchón inicial, P&L mensual,
// gastos de búsqueda integrados, Runway Normal/Austeridad y Capital Invertible Seguro.
import { useState } from 'react'
import {
  ShieldCheck, Lock, Plus, Trash, CheckFat, Wallet, TrendDown,
  RocketLaunch, EyeSlash, ArrowCounterClockwise, FilePdf, Briefcase,
} from '@phosphor-icons/react'
import { MONEDAS_LIST } from '../../career-project/constants'
import {
  normalizeFinanzas,
  calcularResumenFinanciero,
  formatMoney,
  getMonedaSymbol,
} from '../calculos'

const SEMAFORO_UI = {
  positivo:  { label: 'Flujo positivo',  cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  solido:    { label: 'Posición sólida', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  atencion:  { label: 'Zona de enfoque', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  alerta:    { label: 'Alerta temprana', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  sin_datos: { label: 'Completa tus cifras', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
}

function MoneyInput({ value, onChange, symbol, placeholder = '0', ariaLabel }) {
  return (
    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-[#14B8C4] focus-within:bg-white transition-colors">
      <span className="text-xs font-bold text-slate-400">{symbol}</span>
      <input
        type="number"
        min="0"
        step="any"
        aria-label={ariaLabel}
        value={value === 0 ? '' : value}
        placeholder={placeholder}
        onChange={(e) => {
          const raw = e.target.value
          if (raw === '') { onChange(0); return }
          const n = Number(raw)
          if (Number.isFinite(n) && n >= 0) onChange(n)
        }}
        className="w-24 sm:w-28 text-sm font-bold text-slate-800 bg-transparent focus:outline-none text-right"
      />
    </div>
  )
}

function LineItemsBlock({ title, subtitle, badge, items, onUpdate, onAdd, onDelete, symbol, tone = 'slate' }) {
  const toneBorder = tone === 'emerald' ? 'border-emerald-200/80' : tone === 'amber' ? 'border-amber-200/80' : 'border-slate-200'
  return (
    <div className={`bg-white rounded-2xl border ${toneBorder} p-5 space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-[#0B1F36]">{title}</h4>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        {badge && (
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 shrink-0">
            {badge}
          </span>
        )}
      </div>

      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2.5">
            <input
              type="text"
              value={item.nombre}
              onChange={(e) => onUpdate(item.id, 'nombre', e.target.value)}
              placeholder="Concepto..."
              className="flex-1 min-w-0 text-sm text-slate-800 bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-[#14B8C4] focus:bg-white"
            />
            <MoneyInput
              value={item.monto}
              onChange={(v) => onUpdate(item.id, 'monto', v)}
              symbol={symbol}
              ariaLabel={`Monto ${item.nombre || 'concepto'}`}
            />
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              aria-label={`Eliminar ${item.nombre || 'concepto'}`}
              className="p-2 text-slate-300 hover:text-rose-500 transition-colors cursor-pointer"
            >
              <Trash size={15} />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F36] hover:text-[#14B8C4] transition-colors pt-1 cursor-pointer"
      >
        <Plus size={14} weight="bold" /> Agregar concepto
      </button>
    </div>
  )
}

export default function EditorDiagnosticoFinanciero({
  value,
  legacyRecursos,
  pais = '',
  onChange,
  onSave,
  saving = false,
  justSaved = false,
  mode = 'autoconocimiento', // 'autoconocimiento' | 'standalone'
}) {
  const fin = normalizeFinanzas(value, legacyRecursos, pais)
  const [confirmOptOut, setConfirmOptOut] = useState(false)

  const resumen = calcularResumenFinanciero(fin)
  const symbol = getMonedaSymbol(fin.moneda)
  const sem = SEMAFORO_UI[resumen.semaforo] || SEMAFORO_UI.sin_datos

  const patch = (updates) => onChange({ ...fin, ...updates })

  const updateList = (key, id, field, val) => {
    patch({ [key]: fin[key].map((x) => (x.id === id ? { ...x, [field]: val } : x)) })
  }
  const addItem = (key, extra = {}) => {
    patch({ [key]: [...fin[key], { id: `${key}_${Date.now()}`, nombre: '', monto: 0, ...extra }] })
  }
  const delItem = (key, id) => {
    patch({ [key]: fin[key].filter((x) => x.id !== id) })
  }

  const handleSaveData = () => {
    onSave({ ...fin, optOut: false, completado: true })
  }

  const handleOptOut = () => {
    setConfirmOptOut(false)
    onSave({ ...fin, optOut: true, completado: true })
  }

  // Vista cuando el usuario eligió no registrar finanzas
  if (fin.optOut) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <EyeSlash size={24} weight="duotone" />
        </div>
        <h3 className="text-lg font-bold text-[#0B1F36]">Elegiste omitir tus finanzas personales por ahora</h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Esta sección está marcada como completada para no bloquear tu avance. Cuando quieras calcular tu runway de liquidación,
          organizar tus gastos mensuales o conocer tu capital seguro para emprender, puedes activarla aquí mismo.
        </p>
        <button
          type="button"
          onClick={() => patch({ optOut: false })}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1F36] text-white text-sm font-bold hover:opacity-90 transition cursor-pointer"
        >
          <ArrowCounterClockwise size={16} weight="bold" />
          Activar Finanzas Personales
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 1. Disclaimer de Privacidad y Confidencialidad (Opt-in / Opt-out) */}
      <div className="rounded-2xl bg-[#0B1F36] text-white p-5 sm:p-6 space-y-3 border border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#14B8C4]/20 text-[#5eead4] flex items-center justify-center shrink-0">
            <ShieldCheck size={22} weight="duotone" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white" style={{ color: '#ffffff' }}>
                Información 100% confidencial y opcional
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-[#5eead4]">
                <Lock size={10} weight="bold" /> Solo tú puedes verla
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-1.5">
              Este ejercicio es exclusivamente para darte claridad financiera durante tu transición.
              <strong className="text-white"> Ninguna empresa, equipo de RRHH ni universidad tiene acceso a tus cifras.</strong>{' '}
              Si prefieres no ingresar datos financieros, puedes omitir esta sección sin afectar tu avance en ELVIA.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            <label htmlFor="fin-moneda" className="text-xs font-semibold text-slate-300">Moneda:</label>
            <select
              id="fin-moneda"
              value={fin.moneda}
              onChange={(e) => patch({ moneda: e.target.value })}
              className="bg-white/10 border border-white/20 rounded-lg px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:border-[#14B8C4]"
            >
              {MONEDAS_LIST.map((m) => (
                <option key={m.code} value={m.code} className="text-slate-900">
                  {m.code} ({m.symbol}) — {m.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setConfirmOptOut(true)}
            className="text-xs font-semibold text-slate-300 hover:text-white underline cursor-pointer"
          >
            Prefiero no registrar mis finanzas por ahora
          </button>
        </div>
      </div>

      {/* 2. Colchón Inicial (Liquidación + Ahorros) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#14B8C4]/15 text-[#0B1F36] flex items-center justify-center">
            <Wallet size={20} weight="duotone" />
          </span>
          <div>
            <h4 className="text-sm font-bold text-[#0B1F36]">1. Tu colchón inicial de transición</h4>
            <p className="text-xs text-slate-500">Dinero líquido disponible hoy para sostener tu transición sin presiones.</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <label className="block text-xs font-bold text-slate-700">Liquidación / Finiquito neto recibido</label>
            <p className="text-[11px] text-slate-500">Monto libre de impuestos que recibiste o estimas recibir.</p>
            <MoneyInput
              value={fin.liquidacionNeta}
              onChange={(v) => patch({ liquidacionNeta: v })}
              symbol={symbol}
              ariaLabel="Liquidación neta"
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
            <label className="block text-xs font-bold text-slate-700">Otros ahorros líquidos disponibles</label>
            <p className="text-[11px] text-slate-500">Ahorros de libre disposición que podrías usar si los necesitaras.</p>
            <MoneyInput
              value={fin.ahorrosLiquidos}
              onChange={(v) => patch({ ahorrosLiquidos: v })}
              symbol={symbol}
              ariaLabel="Ahorros líquidos disponibles"
            />
          </div>
        </div>
      </div>

      {/* 3. P&L Mensual Base: Ingresos + Fijos + Variables + Búsqueda */}
      <div className="space-y-4">
        <LineItemsBlock
          title="2. Ingresos mensuales actuales (opcional)"
          subtitle="Si hoy no tienes ingresos recurrentes, déjalo en 0 para calcular tu runway puro con liquidación."
          badge={`Total: ${formatMoney(resumen.totalIngresos, fin.moneda)}`}
          items={fin.ingresos}
          onUpdate={(id, f, v) => updateList('ingresos', id, f, v)}
          onAdd={() => addItem('ingresos')}
          onDelete={(id) => delItem('ingresos', id)}
          symbol={symbol}
          tone="emerald"
        />

        <LineItemsBlock
          title="3. Gastos fijos esenciales (mensuales)"
          subtitle="Lo indispensable para tu estabilidad y la de tu familia. Sirve de base para tu escenario de austeridad y reserva."
          badge={`Total: ${formatMoney(resumen.totalFijos, fin.moneda)}`}
          items={fin.gastosFijos}
          onUpdate={(id, f, v) => updateList('gastosFijos', id, f, v)}
          onAdd={() => addItem('gastosFijos')}
          onDelete={(id) => delItem('gastosFijos', id)}
          symbol={symbol}
        />

        <LineItemsBlock
          title="4. Gastos variables / discrecionales (mensuales)"
          subtitle="Rubros que podrías reducir temporalmente si activas un plan de austeridad para ganar meses extra."
          badge={`Total: ${formatMoney(resumen.totalVariables, fin.moneda)}`}
          items={fin.gastosVariables}
          onUpdate={(id, f, v) => updateList('gastosVariables', id, f, v)}
          onAdd={() => addItem('gastosVariables')}
          onDelete={(id) => delItem('gastosVariables', id)}
          symbol={symbol}
          tone="amber"
        />

        {/* Gastos de Búsqueda Laboral integrados */}
        <div className="bg-white rounded-2xl border border-sky-200/80 p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                <Briefcase size={18} weight="duotone" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-[#0B1F36]">5. Gastos de tu búsqueda laboral (integrados al P&amp;L)</h4>
                <p className="text-xs text-slate-500 mt-0.5">Activa los que realmente usas o pagarás cada mes; se suman automáticamente a tu presupuesto total.</p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 shrink-0">
              {formatMoney(resumen.totalBusqueda, fin.moneda)}
            </span>
          </div>

          <div className="space-y-2">
            {fin.gastosBusqueda.map((g) => (
              <div
                key={g.id}
                className={`flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-xl border transition-colors ${
                  g.activo ? 'bg-sky-50/50 border-sky-200' : 'bg-slate-50/50 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={g.activo}
                  onClick={() => updateList('gastosBusqueda', g.id, 'activo', !g.activo)}
                  className={`w-10 rounded-full relative shrink-0 transition-colors cursor-pointer ${g.activo ? 'bg-[#14B8C4]' : 'bg-slate-300'}`}
                  style={{ height: 22 }}
                >
                  <span className={`absolute top-[3px] w-4 h-4 bg-white rounded-full shadow transition-all ${g.activo ? 'right-[3px]' : 'left-[3px]'}`} />
                </button>
                <div className="flex-1 min-w-[160px]">
                  <input
                    type="text"
                    value={g.nombre}
                    onChange={(e) => updateList('gastosBusqueda', g.id, 'nombre', e.target.value)}
                    placeholder="Recurso o gasto de búsqueda..."
                    className="w-full text-sm font-semibold text-slate-800 bg-transparent focus:outline-none"
                  />
                  {g.descripcion && <p className="text-[11px] text-slate-500">{g.descripcion}</p>}
                </div>
                <div className={g.activo ? '' : 'opacity-50 pointer-events-none'}>
                  <MoneyInput
                    value={g.activo ? g.monto : 0}
                    onChange={(v) => updateList('gastosBusqueda', g.id, 'monto', v)}
                    symbol={symbol}
                    ariaLabel={`Costo mensual ${g.nombre}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => delItem('gastosBusqueda', g.id)}
                  aria-label={`Eliminar ${g.nombre}`}
                  className="p-1.5 text-slate-300 hover:text-rose-500 cursor-pointer"
                >
                  <Trash size={14} />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => addItem('gastosBusqueda', { activo: true, descripcion: '' })}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F36] hover:text-[#14B8C4] transition-colors pt-1 cursor-pointer"
          >
            <Plus size={14} weight="bold" /> Agregar gasto de búsqueda
          </button>
        </div>
      </div>

      {/* 4. Tablero de Claridad Financiera en Tiempo Real (Runway + Emprendimiento) */}
      <div className="rounded-2xl bg-[#F5F8FC] border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#14B8C4]">Tu Diagnóstico en Tiempo Real</p>
            <h4 className="text-lg font-extrabold text-[#0B1F36]">Runway y Proyección Patrimonial</h4>
          </div>
          <span className={`text-xs font-bold px-3 py-1 rounded-full border ${sem.cls}`}>
            {sem.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Colchón total</p>
            <p className="text-xl font-black text-[#0B1F36] mt-1">{formatMoney(resumen.colchonTotal, fin.moneda)}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{fin.moneda} disponibles</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Egreso mensual total</p>
            <p className="text-xl font-black text-slate-800 mt-1">{formatMoney(resumen.totalEgresosNormal, fin.moneda)}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Balance: {resumen.balanceMensual >= 0 ? '+' : '-'}{formatMoney(Math.abs(resumen.balanceMensual), fin.moneda)}/mes
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Runway (Normal)</p>
            <p className="text-xl font-black text-[#0B1F36] mt-1">
              {resumen.flujoPositivoNormal
                ? 'Flujo positivo'
                : (resumen.runwayNormalMeses !== null ? `${resumen.runwayNormalMeses} meses` : '—')}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Sin nuevos ingresos</p>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
              <TrendDown size={13} weight="bold" /> Runway (Austeridad)
            </p>
            <p className="text-xl font-black text-emerald-700 mt-1">
              {resumen.flujoPositivoAusteridad
                ? 'Flujo positivo'
                : (resumen.runwayAusteridadMeses !== null ? `${resumen.runwayAusteridadMeses} meses` : '—')}
            </p>
            <p className="text-[11px] text-emerald-700/80 mt-0.5">
              {resumen.mesesExtraAusteridad > 0 ? `+${resumen.mesesExtraAusteridad} meses recortando variables` : 'Solo fijos + búsqueda'}
            </p>
          </div>
        </div>

        {/* Puente a Emprendimiento */}
        <div className="bg-white rounded-xl border border-teal-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <RocketLaunch size={20} weight="duotone" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
                Capital Invertible Seguro (si decides emprender)
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Protegiendo una reserva intocable de{' '}
                <select
                  aria-label="Meses de reserva intocable"
                  value={fin.mesesReservaEmprendimiento}
                  onChange={(e) => patch({ mesesReservaEmprendimiento: Number(e.target.value) })}
                  className="font-bold text-[#0B1F36] bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5 mx-0.5"
                >
                  {[3, 6, 9, 12].map((m) => <option key={m} value={m}>{m} meses</option>)}
                </select>{' '}
                de gastos esenciales ({formatMoney(resumen.reservaSeguridad, fin.moneda)}), este es tu capital máximo seguro para evaluar proyectos o franquicias.
              </p>
            </div>
          </div>
          <div className="sm:text-right shrink-0">
            <p className="text-2xl font-black text-[#0B1F36]">{formatMoney(resumen.capitalInvertibleSeguro, fin.moneda)}</p>
            <p className="text-[11px] text-slate-500">{fin.moneda} libres sobre reserva</p>
          </div>
        </div>
      </div>

      {/* Botón guardar + generar reporte ELVIA */}
      <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <FilePdf size={16} weight="duotone" className="text-[#14B8C4] shrink-0" />
          Al guardar se actualiza tu <strong>Reporte de Finanzas Personales</strong> en <strong>Mis Documentos</strong>
          {mode === 'autoconocimiento' && ' y se habilita el acceso mensual en el menú.'}
        </p>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveData}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:opacity-60 ${
            justSaved ? 'bg-emerald-600 text-white' : 'bg-[#0B1F36] hover:bg-[#133256] text-white'
          }`}
        >
          {justSaved ? (
            <><CheckFat size={16} weight="fill" /> Guardado</>
          ) : saving ? (
            'Guardando y generando reporte...'
          ) : (
            'Guardar y generar reporte ELVIA'
          )}
        </button>
      </div>

      {/* Modal confirmación opt-out */}
      {confirmOptOut && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setConfirmOptOut(false) }}
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0B1F36]">¿Omitir Finanzas Personales por ahora?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Respetamos totalmente tu privacidad. Esta sección quedará marcada como completada para no bloquear tu avance,
              y podrás activarla cuando quieras desde el menú <strong>Finanzas Personales</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOptOut(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleOptOut}
                className="px-4 py-2 rounded-xl bg-[#0B1F36] text-white text-sm font-bold hover:opacity-90 cursor-pointer"
              >
                Sí, omitir por ahora
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
