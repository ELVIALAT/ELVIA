// mfaEmail.repository — acceso a public.mfa_email_otp (solo service_role).
const { supabaseAdmin } = require('../../lib/supabase')

const T = 'mfa_email_otp'

const fail = (error) => { if (error) throw new Error(error.code || 'mfa_email_db_error') }

const repo = {
  async countSince(userId, sessionId, sinceIso) {
    const { count, error } = await supabaseAdmin
      .from(T).select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('session_id', sessionId).gte('created_at', sinceIso)
    fail(error)
    return count || 0
  },

  async insert(row) {
    const { error } = await supabaseAdmin.from(T).insert(row)
    fail(error)
  },

  async remove(id) {
    const { error } = await supabaseAdmin.from(T).delete().eq('id', id)
    fail(error)
  },

  // Último desafío NO verificado de esta sesión.
  async latestPending(userId, sessionId) {
    const { data, error } = await supabaseAdmin
      .from(T).select('id, code_hash, attempts, expires_at')
      .eq('user_id', userId).eq('session_id', sessionId).is('verified_at', null)
      .order('created_at', { ascending: false }).limit(1)
    fail(error)
    return data?.[0] || null
  },

  // Incremento condicional (compare-and-set): true solo si nadie más lo cambió antes.
  async bumpAttempts(id, currentAttempts) {
    const { data, error } = await supabaseAdmin
      .from(T).update({ attempts: currentAttempts + 1 })
      .eq('id', id).eq('attempts', currentAttempts).select('id')
    fail(error)
    return Array.isArray(data) && data.length === 1
  },

  async markVerified(id, iso) {
    const { error } = await supabaseAdmin.from(T).update({ verified_at: iso }).eq('id', id)
    fail(error)
  },

  async latestVerified(userId, sessionId) {
    const { data, error } = await supabaseAdmin
      .from(T).select('verified_at')
      .eq('user_id', userId).eq('session_id', sessionId).not('verified_at', 'is', null)
      .order('verified_at', { ascending: false }).limit(1)
    fail(error)
    return data?.[0] || null
  },

  async companyName(companyId) {
    if (!companyId) return ''
    const { data } = await supabaseAdmin.from('companies').select('name').eq('id', companyId).maybeSingle()
    return data?.name || ''
  },
}

module.exports = repo
