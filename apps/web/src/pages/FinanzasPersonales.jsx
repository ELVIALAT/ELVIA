// pages/FinanzasPersonales.jsx
// Módulo dedicado de Finanzas Personales (/finanzas):
// - Se habilita en el menú una vez completado el ejercicio inicial en Autoconocimiento.
// - Sincronizado en tiempo real con Autoconocimiento (job_search_profile.finanzas).
// - Incluye Diagnóstico & Colchón Base + Seguimiento Mensual (Ingresos y Egresos) + PDF en Mis Documentos.
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Wallet, CalendarBlank, ChartPieSlice, Lock, FilePdf, ArrowRight } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../context/ProfileContext'
import { financeApi } from '../features/finance/api'
import { normalizeFinanzas } from '../features/finance/calculos'
import EditorDiagnosticoFinanciero from '../features/finance/components/EditorDiagnosticoFinanciero'
import SeguimientoMensual from '../features/finance/components/SeguimientoMensual'
import { renderizarYGuardarReporteFinanzasPDF } from '../features/finance/components/ReporteFinanzasPDF'

export default function FinanzasPersonales() {
  const { user } = useAuth()
  const { perfil, jpData, jpLoaded, refreshJpData, finanzasDesbloqueadas } = useProfile()

  const [tab, setTab] = useState('mensual') // 'diagnostico' | 'mensual'
  const [finanzas, setFinanzas] = useState(null)
  const [saving, setSaving] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

  const pais = perfil?.pais_prestaciones || perfil?.pais || ''
  const nombreUsuario = perfil?.nombre || [perfil?.nombre1, perfil?.apellido1].filter(Boolean).join(' ') || 'Participante'

  useEffect(() => {
    document.title = 'Finanzas Personales · ELVIA'
  }, [])

  // Sincronizar con jpData cada vez que carga o cambia
  useEffect(() => {
    if (!jpLoaded) return
    const norm = normalizeFinanzas(jpData?.finanzas, jpData?.recursos, pais)
    setFinanzas(norm)
    // Si aún eligió optOut o no tiene meses, abrir en Diagnóstico primero
    if (norm.optOut || Object.keys(norm.meses || {}).length === 0) {
      setTab('diagnostico')
    }
  }, [jpLoaded, jpData, pais])

  const persistir = async (nextFinanzas) => {
    if (!user) return
    setSaving(true)
    try {
      const updatedJsp = await financeApi.saveFinanzas(user.id, jpData, nextFinanzas)
      // Mantener sincronizado sessionStorage de ProyectoLaboral para cero desfase entre vistas
      try { sessionStorage.setItem(`jsp_${user.id}`, JSON.stringify(updatedJsp)) } catch { /* noop */ }
      setFinanzas(updatedJsp.finanzas)
      await refreshJpData()

      if (!nextFinanzas.optOut) {
        await renderizarYGuardarReporteFinanzasPDF({
          userId: user.id,
          nombre: nombreUsuario,
          finanzas: updatedJsp.finanzas,
        })
      }

      setJustSaved(true)
      toast.success(
        nextFinanzas.optOut
          ? 'Preferencia guardada.'
          : 'Finanzas guardadas y Reporte ELVIA actualizado en Mis Documentos.',
        { duration: 3000 },
      )
      setTimeout(() => setJustSaved(false), 2500)
    } catch (e) {
      console.error('Error guardando finanzas:', e)
      toast.error('No pudimos guardar tus finanzas. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  if (!jpLoaded || !finanzas) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-9 h-9 border-2 border-slate-200 border-t-[#0B1F36] rounded-full animate-spin" />
      </div>
    )
  }

  // Guardia: si entra directo por URL antes de llenar la info inicial en Autoconocimiento
  if (!finanzasDesbloqueadas) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#0B1F36]/10 text-[#0B1F36] flex items-center justify-center mx-auto">
            <Lock size={28} weight="duotone" />
          </div>
          <h1 className="text-xl font-extrabold text-[#0B1F36]">Completa tu diagnóstico inicial en Autoconocimiento</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tu control mensual de <strong>Finanzas Personales</strong> se activa automáticamente en cuanto guardas la sección
            inicial dentro de <strong>Autoconocimiento</strong> (incluso si decides omitir tus cifras por privacidad).
          </p>
          <Link
            to="/proyecto-laboral"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0B1F36] text-white text-sm font-bold hover:opacity-90 transition"
          >
            Ir a Autoconocimiento <ArrowRight size={16} weight="bold" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header ejecutivo */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#14B8C4] mb-1">
            <Wallet size={14} weight="duotone" /> Control Patrimonial de Transición
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F36] tracking-tight">Finanzas Personales</h1>
          <p className="text-sm text-slate-600 mt-1">
            Actualiza tu colchón, lleva tu registro mensual de ingresos y egresos, y mantén sincronizado tu reporte en Mis Documentos.
          </p>
        </div>

        <Link
          to="/mis-cvs?tab=reportes"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0B1F36] hover:border-[#14B8C4] transition shrink-0 self-start sm:self-auto"
        >
          <FilePdf size={16} weight="duotone" className="text-[#14B8C4]" />
          Ver reporte en Mis Documentos
        </Link>
      </div>

      {/* Tabs: Diagnóstico Base vs Seguimiento Mensual */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200/80">
        <button
          type="button"
          onClick={() => setTab('diagnostico')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
            tab === 'diagnostico' ? 'bg-white text-[#0B1F36] shadow-sm' : 'text-slate-600 hover:text-[#0B1F36]'
          }`}
        >
          <ChartPieSlice size={16} weight="duotone" />
          Diagnóstico y Presupuesto Base
        </button>
        <button
          type="button"
          onClick={() => setTab('mensual')}
          disabled={finanzas.optOut}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            tab === 'mensual' ? 'bg-white text-[#0B1F36] shadow-sm' : 'text-slate-600 hover:text-[#0B1F36]'
          }`}
        >
          <CalendarBlank size={16} weight="duotone" />
          Seguimiento Mensual
        </button>
      </div>

      {tab === 'diagnostico' ? (
        <EditorDiagnosticoFinanciero
          value={finanzas}
          legacyRecursos={jpData?.recursos}
          pais={pais}
          onChange={setFinanzas}
          onSave={persistir}
          saving={saving}
          justSaved={justSaved}
          mode="standalone"
        />
      ) : (
        <SeguimientoMensual
          finanzas={finanzas}
          onSaveFinanzas={persistir}
          saving={saving}
          justSaved={justSaved}
        />
      )}
    </div>
  )
}
