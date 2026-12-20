// components/admin/tabs/SalaryGuidesTab.jsx — Administración del Compendio Salarial ELVIA e importador CSV.
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  DownloadSimple,
  UploadSimple,
  Plus,
  CheckCircle,
  Archive,
  SpinnerGap,
  WarningCircle,
  FloppyDisk,
} from '@phosphor-icons/react'
import { salaryGuideApi } from '../../../features/salary-guide/api'
import { parseSalaryCsv } from '../../../features/salary-guide/csvParser'

const STATUS_BADGE = {
  published: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  draft: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  archived: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
}

const DEFAULT_FX_JSON = JSON.stringify(
  { USD: 1, MXN: 18.5, COP: 4100, CLP: 950, PEN: 3.75, GTQ: 7.75, CRC: 515, PAB: 1, DOP: 60, ARS: 1050, EUR: 0.92 },
  null,
  2,
)

export default function SalaryGuidesTab({ theme = 'dark' }) {
  const isLight = theme === 'light'
  const cardCls = isLight
    ? 'bg-white border border-slate-200 text-slate-900'
    : 'bg-slate-900/70 border border-slate-800 text-slate-100'
  const inputCls = isLight
    ? 'bg-slate-50 border border-slate-300 text-slate-900 focus:border-teal-500'
    : 'bg-slate-950 border border-slate-700 text-slate-100 focus:border-teal-400'
  const mutedCls = isLight ? 'text-slate-500' : 'text-slate-400'

  const [editions, setEditions] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(null)

  // New draft edition form
  const [showCreate, setShowCreate] = useState(false)
  const [newEd, setNewEd] = useState({ code: '', title: '', year: '2026', internal_sources_note: '' })
  const [creating, setCreating] = useState(false)

  // Edit FX & methodology for selected edition
  const [fxText, setFxText] = useState(DEFAULT_FX_JSON)
  const [methEs, setMethEs] = useState('')
  const [methEn, setMethEn] = useState('')
  const [savingMeta, setSavingMeta] = useState(false)

  // CSV importer state
  const [importMode, setImportMode] = useState('append')
  const [parsedRows, setParsedRows] = useState([])
  const [parseError, setParseError] = useState(null)
  const [serverErrors, setServerErrors] = useState([])
  const [importing, setImporting] = useState(false)

  const selectedEdition = editions.find((e) => e.id === selectedId) || null

  const loadEditions = useCallback(async () => {
    setLoading(true)
    const res = await salaryGuideApi.listEditions()
    if (res.ok && Array.isArray(res.data)) {
      setEditions(res.data)
      setSelectedId((prev) => prev || res.data[0]?.id || null)
    } else {
      toast.error(res.error || 'No se pudieron cargar las ediciones salariales.')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadEditions()
  }, [loadEditions])

  useEffect(() => {
    if (!selectedEdition) return
    setFxText(JSON.stringify(selectedEdition.fx_rates || { USD: 1, MXN: 18.5 }, null, 2))
    setMethEs(selectedEdition.methodology_note_es || '')
    setMethEn(selectedEdition.methodology_note_en || '')
    setServerErrors([])
  }, [selectedEdition])

  const handleCreateEdition = async (e) => {
    e.preventDefault()
    if (!newEd.code.trim() || !newEd.title.trim()) {
      toast.error('Completa código y título de la edición.')
      return
    }
    setCreating(true)
    const res = await salaryGuideApi.createEdition({
      code: newEd.code.trim().toLowerCase(),
      title: newEd.title.trim(),
      year: Number(newEd.year) || 2026,
      internal_sources_note: newEd.internal_sources_note.trim() || null,
    })
    setCreating(false)
    if (!res.ok) {
      toast.error(res.error || 'No se pudo crear la edición.')
      return
    }
    toast.success('Edición borrador creada.')
    setShowCreate(false)
    setNewEd({ code: '', title: '', year: '2026', internal_sources_note: '' })
    await loadEditions()
    if (res.data?.id) setSelectedId(res.data.id)
  }

  const handleSaveMeta = async () => {
    if (!selectedEdition) return
    let fxParsed
    try {
      fxParsed = JSON.parse(fxText)
    } catch {
      toast.error('El JSON de tasas FX no es válido.')
      return
    }
    setSavingMeta(true)
    const res = await salaryGuideApi.updateEdition(selectedEdition.id, {
      fx_rates: fxParsed,
      methodology_note_es: methEs || null,
      methodology_note_en: methEn || null,
    })
    setSavingMeta(false)
    if (!res.ok) {
      toast.error(res.error || 'No se pudieron guardar los cambios.')
      return
    }
    toast.success('Configuración actualizada.')
    await loadEditions()
  }

  const handleStatusChange = async (edition, status) => {
    const res = await salaryGuideApi.updateEdition(edition.id, { status })
    if (!res.ok) {
      toast.error(res.error || 'No se pudo cambiar el estado.')
      return
    }
    toast.success(status === 'published' ? 'Edición publicada correctamente.' : 'Edición archivada.')
    await loadEditions()
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setServerErrors([])
    const text = await file.text()
    const { rows, error } = parseSalaryCsv(text)
    if (error) {
      setParseError(error)
      setParsedRows([])
      return
    }
    setParseError(null)
    setParsedRows(rows)
  }

  const handleImport = async () => {
    if (!selectedEdition || parsedRows.length === 0) return
    setImporting(true)
    setServerErrors([])
    const res = await salaryGuideApi.importBenchmarks(selectedEdition.id, {
      mode: importMode,
      rows: parsedRows,
    })
    setImporting(false)
    if (!res.ok) {
      if (Array.isArray(res.data?.errors) && res.data.errors.length > 0) {
        setServerErrors(res.data.errors)
      }
      toast.error(res.error || res.data?.message || 'Error al importar bandas.')
      return
    }
    toast.success(`${res.data?.imported || 0} bandas salariales importadas.`)
    setParsedRows([])
    await loadEditions()
  }

  const handleDownloadTemplate = async () => {
    try {
      await salaryGuideApi.downloadTemplateCsv()
    } catch {
      toast.error('No se pudo descargar la plantilla CSV.')
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Guías Salariales (Compendio ELVIA)</h2>
          <p className={`text-xs mt-1 ${mutedCls}`}>
            Gestiona ediciones anuales, tasas referenciales USD y carga CSV de bandas P25 / P50 / P75 sin tocar código.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold border cursor-pointer ${cardCls}`}
          >
            <DownloadSimple size={15} />
            Plantilla CSV
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Plus size={15} weight="bold" />
            Nueva edición
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={handleCreateEdition} className={`rounded-2xl p-5 space-y-4 ${cardCls}`}>
          <div className="text-sm font-bold">Crear edición borrador</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Código (ej. 2026-latam-v2)"
              value={newEd.code}
              onChange={(e) => setNewEd((f) => ({ ...f, code: e.target.value }))}
              className={`rounded-xl px-3 py-2 text-sm focus:outline-none ${inputCls}`}
            />
            <input
              type="text"
              placeholder="Título público"
              value={newEd.title}
              onChange={(e) => setNewEd((f) => ({ ...f, title: e.target.value }))}
              className={`rounded-xl px-3 py-2 text-sm focus:outline-none ${inputCls}`}
            />
            <input
              type="number"
              min="2024"
              max="2100"
              value={newEd.year}
              onChange={(e) => setNewEd((f) => ({ ...f, year: e.target.value }))}
              className={`rounded-xl px-3 py-2 text-sm focus:outline-none ${inputCls}`}
            />
          </div>
          <input
            type="text"
            placeholder="Nota interna de fuentes (solo visible para Admin)"
            value={newEd.internal_sources_note}
            onChange={(e) => setNewEd((f) => ({ ...f, internal_sources_note: e.target.value }))}
            className={`w-full rounded-xl px-3 py-2 text-sm focus:outline-none ${inputCls}`}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className={`rounded-xl px-4 py-2 text-xs font-semibold border cursor-pointer ${cardCls}`}>
              Cancelar
            </button>
            <button type="submit" disabled={creating} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50">
              {creating && <SpinnerGap size={14} className="animate-spin" />}
              Crear borrador
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 text-center">
          <SpinnerGap size={26} className="mx-auto animate-spin text-teal-500" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Editions list */}
          <div className="lg:col-span-4 space-y-2.5">
            {editions.length === 0 ? (
              <div className={`rounded-2xl p-6 text-center text-xs ${cardCls} ${mutedCls}`}>
                No hay ediciones aún. Crea la primera o aplica la migración SQL.
              </div>
            ) : (
              editions.map((ed) => {
                const active = ed.id === selectedId
                return (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => setSelectedId(ed.id)}
                    className={`w-full text-left rounded-2xl p-4 transition-all cursor-pointer ${cardCls} ${active ? 'ring-2 ring-teal-500' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">{ed.title}</div>
                        <div className={`text-[11px] mt-0.5 ${mutedCls}`}>{ed.code} · {ed.year}</div>
                      </div>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[ed.status] || ''}`}>
                        {ed.status}
                      </span>
                    </div>
                    <div className={`mt-2 text-xs ${mutedCls}`}>
                      <strong>{ed.benchmark_count || 0}</strong> bandas salariales
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {/* Selected edition detail + CSV importer */}
          <div className="lg:col-span-8 space-y-5">
            {selectedEdition && (
              <>
                <div className={`rounded-2xl p-5 space-y-4 ${cardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">{selectedEdition.title}</h3>
                      <p className={`text-xs ${mutedCls}`}>
                        Código: {selectedEdition.code} · Bandas: {selectedEdition.benchmark_count || 0}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {selectedEdition.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedEdition, 'published')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                        >
                          <CheckCircle size={15} weight="bold" />
                          Publicar
                        </button>
                      )}
                      {selectedEdition.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedEdition, 'archived')}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border cursor-pointer ${cardCls}`}
                        >
                          <Archive size={15} />
                          Archivar
                        </button>
                      )}
                    </div>
                  </div>

                  {/* CSV Import */}
                  <div className="border-t border-slate-700/30 pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-teal-500">
                        Importar bandas desde CSV
                      </div>
                      <select
                        value={importMode}
                        onChange={(e) => setImportMode(e.target.value)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs focus:outline-none ${inputCls}`}
                      >
                        <option value="append">Agregar / Actualizar</option>
                        <option value="replace">Reemplazar toda la edición</option>
                      </select>
                    </div>

                    <label className={`flex items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-xs font-semibold cursor-pointer transition-colors ${isLight ? 'border-slate-300 hover:border-teal-500 bg-slate-50' : 'border-slate-700 hover:border-teal-400 bg-slate-950/50'}`}>
                      <UploadSimple size={18} className="text-teal-500" />
                      <span>Seleccionar archivo .csv (UTF-8, plantilla ELVIA)</span>
                      <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
                    </label>

                    {parseError && (
                      <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-400 flex items-center gap-2">
                        <WarningCircle size={16} />
                        {parseError}
                      </div>
                    )}

                    {parsedRows.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span>Vista previa: <strong>{parsedRows.length}</strong> filas detectadas (mostrando primeras 5)</span>
                          <button
                            type="button"
                            onClick={handleImport}
                            disabled={importing}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {importing && <SpinnerGap size={14} className="animate-spin" />}
                            Importar {parsedRows.length} filas
                          </button>
                        </div>
                        <div className="overflow-x-auto rounded-xl border border-slate-700/30">
                          <table className="w-full text-[11px]">
                            <thead className={isLight ? 'bg-slate-100' : 'bg-slate-800'}>
                              <tr>
                                <th className="p-2 text-left">País</th>
                                <th className="p-2 text-left">Área</th>
                                <th className="p-2 text-left">Puesto</th>
                                <th className="p-2 text-left">P25 / P50 / P75</th>
                              </tr>
                            </thead>
                            <tbody>
                              {parsedRows.slice(0, 5).map((r, i) => (
                                <tr key={i} className="border-t border-slate-700/20">
                                  <td className="p-2">{r.country_code} ({r.currency})</td>
                                  <td className="p-2">{r.functional_area}</td>
                                  <td className="p-2 font-medium">{r.role_title_es}</td>
                                  <td className="p-2 tabular-nums">{r.p25} / {r.p50} / {r.p75}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {serverErrors.length > 0 && (
                      <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 space-y-1 text-xs text-rose-400">
                        <div className="font-bold">Errores de validación ({serverErrors.length}):</div>
                        {serverErrors.slice(0, 10).map((err, i) => (
                          <div key={i}>Fila {err.row} ({err.role}): {err.message}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* FX & Methodology Editor */}
                <div className={`rounded-2xl p-5 space-y-3 ${cardCls}`}>
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold uppercase tracking-wider text-teal-500">
                      Tasas de referencia USD y notas metodológicas
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveMeta}
                      disabled={savingMeta}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {savingMeta ? <SpinnerGap size={14} className="animate-spin" /> : <FloppyDisk size={14} />}
                      Guardar notas y FX
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className={mutedCls}>Nota metodológica (ES)</span>
                      <textarea
                        rows={3}
                        value={methEs}
                        onChange={(e) => setMethEs(e.target.value)}
                        className={`w-full rounded-xl p-2.5 text-xs focus:outline-none ${inputCls}`}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className={mutedCls}>Methodology note (EN)</span>
                      <textarea
                        rows={3}
                        value={methEn}
                        onChange={(e) => setMethEn(e.target.value)}
                        className={`w-full rounded-xl p-2.5 text-xs focus:outline-none ${inputCls}`}
                      />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className={mutedCls}>fx_rates JSON (unidades por 1 USD)</span>
                    <textarea
                      rows={4}
                      value={fxText}
                      onChange={(e) => setFxText(e.target.value)}
                      className={`w-full rounded-xl p-2.5 font-mono text-[11px] focus:outline-none ${inputCls}`}
                    />
                  </label>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
