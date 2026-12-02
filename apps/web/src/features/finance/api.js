// features/finance/api.js
// Capa única de datos para Finanzas Personales (0 llamadas supabase.from(...) en páginas).
import { supabase } from '../../services/authService'
import { careerProjectApi } from '../career-project/api'
import { toLegacyRecursos } from './calculos'

export const financeApi = {
  /** Lee job_search_profile del usuario autenticado (protegido por RLS). */
  async getProfileFinanceData(userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('job_search_profile, pais, pais_prestaciones')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw error
    return data
  },

  /**
   * Guarda `finanzas` dentro de `profiles.job_search_profile` y mantiene sincronizado
   * `recursos` (gastos de búsqueda) para retrocompatibilidad con ReporteCompensacion.
   */
  async saveFinanzas(userId, currentJsp, finanzas) {
    const nextFinanzas = {
      ...finanzas,
      updatedAt: new Date().toISOString(),
    }
    const nextJsp = {
      ...(currentJsp || {}),
      finanzas: nextFinanzas,
      recursos: toLegacyRecursos(nextFinanzas),
    }
    const { error } = await supabase
      .from('profiles')
      .update({ job_search_profile: nextJsp })
      .eq('id', userId)
    if (error) throw error
    return nextJsp
  },

  /** Upsert del PDF de Finanzas Personales en Mis Documentos (`cv_results`). */
  upsertReporteFinanzasPDF(userId, { contenido, metadata }) {
    return careerProjectApi.upsertReportePDF(userId, {
      subtipo: 'reporte_finanzas',
      contenido,
      metadata,
    })
  },
}
