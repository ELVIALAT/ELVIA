// features/wellbeing/api.js
// Capa de datos del módulo Bienestar: encapsula el acceso a Supabase (columna
// `profiles.bienestar_data`) que antes vivía inline en pages/Bienestar.jsx.
//
// FIDELIDAD (regla CLAUDE.md, migración 1:1 byte-fiel): ambas fns devuelven la
// thenable CRUDA de supabase (sin await ni desestructurar), para que los callbacks
// .then(res => ...) / await de la página queden idénticos. El manejo de single()
// sin .catch (rechazo no-manejado deja perfil={} en silencio) se preserva tal cual.
import { supabase } from '../../services/authService'

export const wellbeingApi = {
  /**
   * Lee la columna `bienestar_data` del perfil (check-ins + radar de bienestar).
   * @param {string} userId
   * @returns {Promise<{ data: { bienestar_data: any }|null, error: any }>} respuesta CRUDA (single()).
   */
  getBienestarData(userId) {
    return supabase.from('profiles').select('bienestar_data').eq('id', userId).single()
  },

  /**
   * Persiste `bienestar_data`. El resultado se descarta en la página.
   * @param {string} userId
   * @param {any} bienestarData
   * @returns {Promise<{ data: any, error: any }>} respuesta CRUDA (update()).
   */
  saveBienestarData(userId, bienestarData) {
    return supabase.from('profiles').update({ bienestar_data: bienestarData }).eq('id', userId)
  },
}
