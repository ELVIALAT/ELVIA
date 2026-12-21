// features/dashboard/api.js
// Capa de datos del Dashboard (Centro de Control) y de MisMetricas: encapsula TODO
// acceso a Supabase que antes vivía inline en pages/Dashboard.jsx y pages/MisMetricas.jsx.
// Las páginas dejan de importar `supabase`; llaman a dashboardApi.* y se quedan solo con
// estado/efectos/UI. El sessionStorage/localStorage NO es data-layer y QUEDA en la página.
//
// FIDELIDAD (regla CLAUDE.md, migración 1:1 byte-fiel):
//   - Todas las fns devuelven la respuesta CRUDA de supabase ({data,error,...}) sin
//     transformar; el consumo (.data || [], filtros JS, etc.) vive en la página.
//   - RLS: las queries que NO tenían .eq('user_id') (getSavedJobsEstados) siguen SIN él
//     (dependen del JWT). NO se agrega, NO se cambia a service_role.
//   - single() vs maybeSingle() y el orden .order/.limit se preservan EXACTOS.
//   - getBienestarData aquí devuelve {data,error} completo (profiles.select('bienestar_data')
//     .single()) — shape DISTINTO al de wellbeing.getBienestarData: NO reusar.
import { supabase } from '../../services/authService'

export const dashboardApi = {
  /**
   * CVs del usuario para las métricas del Dashboard.
   * Quirk preexistente: selecciona 'tipo, metadata, created_at' SIN `contenido`, pero la
   * página luego filtra por `c.contenido?.trim()?.startsWith('{')` (siempre undefined aquí).
   * Se preserva tal cual — NO agregar `contenido` al select.
   * @param {string} userId
   * @returns {Promise<{ data: any[]|null, error: any }>} respuesta CRUDA de supabase.
   */
  getCvResults(userId) {
    return supabase.from('cv_results').select('tipo, metadata, created_at').eq('user_id', userId)
  },

  /**
   * Estados de las vacantes guardadas (pipeline) para el Dashboard.
   * SIN .eq('user_id'): la fila se aísla por RLS/JWT. No recibe argumento. NO agregar filtro.
   * @returns {Promise<{ data: any[]|null, error: any }>} respuesta CRUDA de supabase.
   */
  getSavedJobsEstados() {
    return supabase.from('saved_jobs').select('estado')
  },

  /**
   * Último código redimido por el usuario (para mostrar el plan/acceso vigente).
   * maybeSingle(): puede no haber ninguno.
   * @param {string} userId
   * @returns {Promise<{ data: any|null, error: any }>} respuesta CRUDA de supabase.
   */
  getUltimoCodigoRedimido(userId) {
    return supabase
      .from('code_redemptions')
      .select('plan_granted, redeemed_at, access_codes(code)')
      .eq('user_id', userId)
      .order('redeemed_at', { ascending: false })
      .limit(1)
      .maybeSingle()
  },

  /**
   * Datos de bienestar (check-ins + radar) del perfil, para el Dashboard.
   * single() — shape DISTINTO a wellbeing.getBienestarData; NO reusar esa fn.
   * @param {string} userId
   * @returns {Promise<{ data: { bienestar_data: any }|null, error: any }>} respuesta CRUDA.
   */
  getBienestarData(userId) {
    return supabase.from('profiles').select('bienestar_data').eq('id', userId).single()
  },

  /**
   * Tiempo activo acumulado y última actividad del usuario (costo $0, actualizado cada 5m).
   * @param {string} userId
   * @returns {Promise<{ data: { active_minutes_total: number, last_active_at: string|null }|null, error: any }>}
   */
  getProfileActivity(userId) {
    return supabase
      .from('profiles')
      .select('active_minutes_total, last_active_at')
      .eq('id', userId)
      .maybeSingle()
  },

  /**
   * Vacantes del usuario para MisMetricas (funnel de pipeline + actividad semanal).
   * @param {string} userId
   * @returns {Promise<{ data: any[]|null, error: any }>} respuesta CRUDA de supabase.
   */
  getMetricsJobs(userId) {
    return supabase.from('saved_jobs').select('estado, etapas_fechas, created_at').eq('user_id', userId)
  },

  /**
   * Análisis de match del usuario para MisMetricas (tendencia de score por semana).
   * Orden ascendente por created_at (lo espera el agrupado semanal de la página).
   * @param {string} userId
   * @returns {Promise<{ data: any[]|null, error: any }>} respuesta CRUDA de supabase.
   */
  getMetricsMatches(userId) {
    return supabase
      .from('cv_results')
      .select('metadata, created_at')
      .eq('tipo', 'match')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
  },
}
