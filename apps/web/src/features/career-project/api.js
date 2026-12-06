// features/career-project/api.js
// Capa de datos del Gerente de Búsqueda / Career Project: encapsula TODO acceso a
// Supabase que antes vivía inline en los componentes. Los componentes ya NO importan
// `supabase` directamente; llaman a careerProjectApi.* y se quedan solo con lógica UI.
//
// Piloto del patrón features/<x>/api.js iniciado en features/cv/api.js.
// El mock de Supabase va en el nivel de módulo (authService) — igual que en cv/api.test.js.
import { supabase } from '../../services/authService'

const pendientes = new Map()

export const careerProjectApi = {
  generarInfografia(userId) {
    if (pendientes.has(userId)) return pendientes.get(userId)
    const solicitud = (async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user?.id !== userId) throw new Error('Tu sesión ha expirado.')
      const rawUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3001').trim().replace(/\/+$/, '')
      const apiUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`
      const res = await fetch(`${apiUrl}/api/cv/infografia-proyecto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` }
      })
      const respData = await res.json()
      if (!res.ok) throw new Error(respData.error || 'Error al generar infografía')
      return respData
    })().finally(() => pendientes.delete(userId))
    pendientes.set(userId, solicitud)
    return solicitud
  },
  /**
   * Comprueba si el usuario ya tiene un CV de tipo 'original' guardado en cv_results.
   * Usado en PilarMiPerfil para saber si habilitar la descarga del CV original.
   *
   * @param {string} userId
   * @returns {Promise<boolean>} true si existe al menos una fila, false si no.
   */
  async tieneCV(userId) {
    const { data } = await supabase
      .from('cv_results')
      .select('id')
      .eq('user_id', userId)
      .eq('tipo', 'original')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    return data !== null && data !== undefined
  },

  /**
   * Obtiene el id del CV original más reciente del usuario, o null si no existe.
   * Usado en PilarMiPerfil para pasar el id correcto a descargarCV.
   *
   * @param {string} userId
   * @returns {Promise<string|null>}
   */
  async getCVOriginalId(userId) {
    const { data } = await supabase
      .from('cv_results')
      .select('id')
      .eq('user_id', userId)
      .eq('tipo', 'original')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    return data?.id ?? null
  },

  /**
   * Obtiene el access_token de la sesión activa de Supabase Auth.
   * Usado en PilarOfertaDeValor para autorizar llamadas al backend.
   *
   * @returns {Promise<string|null>} El access_token si hay sesión, null en caso contrario.
   */
  async getAccessToken() {
    const { data: { session } } = await supabase.auth.getSession()
    return session?.access_token ?? null
  },

  // ── ProyectoLaboral (deuda #2: data-layer) ────────────────────────────────
  /** ¿Ya existe la infografía del proyecto? Filtro JSONB metadata->>subtipo. */
  getInfografiaProyectoExistente(userId) {
    return supabase
      .from('cv_results')
      .select('id')
      .eq('user_id', userId)
      .eq('tipo', 'optimize')
      .filter('metadata->>subtipo', 'eq', 'infografia_proyecto')
      .limit(1)
  },
  /** Upsert de un reporte PDF por subtipo (read-modify-write; el PDF/base64 se genera en la página). */
  async upsertReportePDF(userId, { subtipo, contenido, metadata }) {
    const { data: existing } = await supabase.from('cv_results').select('id')
      .eq('user_id', userId).filter('metadata->>subtipo', 'eq', subtipo).limit(1)
    const existingId = existing?.[0]?.id
    if (existingId) {
      return supabase.from('cv_results').update({ contenido, metadata }).eq('id', existingId)
    }
    return supabase.from('cv_results').insert({ user_id: userId, tipo: 'optimize', contenido, metadata })
  },
  /** job_search_profile del perfil. Devuelve {data,error} (el caller hace if(error) throw). */
  getJobSearchProfile(userId) {
    return supabase.from('profiles').select('job_search_profile').eq('id', userId).maybeSingle()
  },
  /** Update genérico de columnas del perfil (el caller arma el objeto). */
  updatePerfilColumnas(userId, updates) {
    return supabase.from('profiles').update(updates).eq('id', userId)
  },
  /** Guarda job_search_profile. THENABLE CRUDA (el caller usa .then/.catch; NO await). */
  saveJobSearchProfile(userId, jsp) {
    return supabase.from('profiles').update({ job_search_profile: jsp }).eq('id', userId)
  },
  /** Obtiene contenido y metadata de un reporte laboral por id en cv_results. */
  getReporteLaboral(reportId) {
    return supabase
      .from('cv_results')
      .select('contenido, metadata')
      .eq('id', reportId)
      .single()
  },
}
