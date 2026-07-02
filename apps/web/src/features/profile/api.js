// features/profile/api.js
// Capa de datos del perfil (tabla `profiles`): encapsula las queries que vivían inline
// en pages/Perfil.jsx y context/ProfileContext.jsx.
//
// FIDELIDAD (regla CLAUDE.md, migración 1:1 byte-fiel): todas devuelven la thenable CRUDA
// de supabase para que el `const { data } = await` / `const { error } = await` / .then de
// cada consumidor queden idénticos. updateProfile es genérica (el caller arma el patch).
//
// SCOPE: solo DATOS. Las llamadas de AUTH (supabase.auth.getUser / onAuthStateChange) quedan
// INLINE en ProfileContext (lifecycle de suscripción); el context conserva su import de supabase.
import { supabase } from '../../services/authService'

export const profileApi = {
  /** Perfil completo del usuario. maybeSingle(). Devuelve {data,error} crudo. */
  getProfile(userId) {
    return supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  },
  /** Update genérico de columnas del perfil (el caller arma el patch). Cubre Perfil + ProfileContext. */
  updateProfile(userId, patch) {
    return supabase.from('profiles').update(patch).eq('id', userId)
  },
  /** job_search_profile del usuario. maybeSingle(). Devuelve {data,error} crudo. */
  getJobSearchProfile(userId) {
    return supabase.from('profiles').select('job_search_profile').eq('id', userId).maybeSingle()
  },
}
