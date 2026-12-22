// features/jobs/api.js
// Capa de datos del dominio Jobs (Pipeline, MisVacantes, JobMatches, CVvsJob):
// encapsula el acceso a Supabase (saved_jobs, job_checks, cv_results, profiles) que
// antes vivía inline en esas páginas.
//
// FIDELIDAD (regla CLAUDE.md, migración 1:1 byte-fiel): todas las fns devuelven la
// thenable CRUDA de supabase (sin await ni desestructurar) para que los .then/await/
// destructuring y el manejo de error de cada página queden IDÉNTICOS.
//   - RLS: getSavedJobsLiked NO lleva .eq('user_id') (aísla por JWT); NO agregarlo.
//   - Escritores multi-tenant (insertSavedJob/upsertJobCheck) preservan company_id || null.
//   - getVacantesYChecks devuelve el Promise.all (2 queries); la página destructura y
//     loguea el error con su mensaje propio (Pipeline vs MisVacantes difieren).
//   - OJO colisión de nombre: jobsApi.getVacantesYChecks es DISTINTA de la de entrevista.
import { supabase } from '../../services/authService'

export const jobsApi = {
  // ── saved_jobs + job_checks (Pipeline / MisVacantes) ──────────────────────
  /** Promise.all([saved_jobs.*, job_checks(job_key,score,motivos,job_data,created_at)]) del usuario. La página destructura. */
  getVacantesYChecks(userId) {
    return Promise.all([
      supabase.from('saved_jobs').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('job_checks').select('id, job_key, score, motivos, job_data, created_at').eq('user_id', userId),
    ])
  },
  /** Cambia estado + etapas_fechas de una vacante. */
  moverEtapa(id, { estado, etapas_fechas }) {
    return supabase.from('saved_jobs').update({ estado, etapas_fechas }).eq('id', id)
  },
  /** Elimina una vacante (Pipeline + MisVacantes). */
  eliminarVacante(id) {
    return supabase.from('saved_jobs').delete().eq('id', id)
  },
  /** Guarda notas de una vacante. */
  guardarNota(id, notas) {
    return supabase.from('saved_jobs').update({ notas }).eq('id', id)
  },
  /** Guarda el contacto de una vacante. */
  guardarContacto(id, contacto) {
    return supabase.from('saved_jobs').update({ contacto }).eq('id', id)
  },
  /** Alterna el liked de una vacante por id (MisVacantes). */
  toggleLike(id, liked) {
    return supabase.from('saved_jobs').update({ liked }).eq('id', id)
  },

  // ── cv_results (selectores de CV para comparar/base) ──────────────────────
  /** CVs para comparar en MisVacantes (optimize/match/generar, sin JSON crudo). */
  getCvsParaComparar(userId) {
    return supabase.from('cv_results')
      .select('id, contenido, tipo, created_at')
      .eq('user_id', userId)
      .in('tipo', ['optimize', 'match', 'generar'])
      .not('contenido', 'like', '{%')
      .order('created_at', { ascending: false })
      .limit(10)
  },
  /** CVs base para JobMatches (optimize/generar/original; el filtro de subtipos se aplica en UI para soportar CVs JSON). */
  getCvsBase(userId) {
    return supabase.from('cv_results')
      .select('id, contenido, tipo, metadata, created_at')
      .eq('user_id', userId)
      .in('tipo', ['optimize', 'generar', 'original'])
      .order('created_at', { ascending: false })
      .limit(30)
  },
  /** CVs optimizados/generados históricos para CVvsJob (sin limit). */
  getCvsOptimizados(userId) {
    return supabase.from('cv_results')
      .select('id, metadata, created_at')
      .eq('user_id', userId)
      .in('tipo', ['optimize', 'generar'])
      .not('contenido', 'like', '{%')
      .order('created_at', { ascending: false })
  },
  /** Historial de análisis de match para CVvsJob. */
  getHistorialMatch(userId) {
    return supabase.from('cv_results')
      .select('id, metadata, created_at')
      .eq('user_id', userId)
      .eq('tipo', 'match')
      .order('created_at', { ascending: false })
      .limit(10)
  },
  /** Contenido de un CV por id (CVvsJob; dedup L249 + L442). */
  getContenidoCv(id) {
    return supabase.from('cv_results').select('contenido').eq('id', id).single()
  },

  // ── profiles ──────────────────────────────────────────────────────────────
  /** Nombre del usuario para el encabezado (CVvsJob). */
  getNombrePerfil(userId) {
    return supabase.from('profiles').select('nombre1, apellido1').eq('id', userId).single()
  },
  /** job_search_profile para el Perfilador de JobMatches (la página mantiene su .catch). */
  getJobSearchProfileJobs(userId) {
    return supabase.from('profiles').select('job_search_profile').eq('id', userId).maybeSingle()
  },

  // ── likes / autosave (JobMatches) ─────────────────────────────────────────
  /** Vacantes guardadas (job_key + liked) del usuario. SIN .eq user_id (RLS). Sin argumento. */
  getSavedJobsLiked() {
    return supabase.from('saved_jobs').select('job_key, liked')
  },
  /** Quita el like de una vacante por job_key (JobMatches). */
  unlikeJob(userId, key) {
    return supabase.from('saved_jobs').update({ liked: false }).eq('job_key', key).eq('user_id', userId)
  },
  /** Da like (upsert liked:true) a una vacante (JobMatches). */
  likeJob({ userId, key, jobData }) {
    return supabase.from('saved_jobs').upsert(
      { user_id: userId, job_key: key, job_data: jobData, liked: true },
      { onConflict: 'user_id,job_key' },
    )
  },
  /** Auto-guarda una vacante sin sobreescribir el liked o etapa existente (JobMatches / CVvsJob). */
  autoSaveJob({ userId, companyId, key, jobData, estado }) {
    const payload = { user_id: userId, job_key: key, job_data: jobData, liked: false }
    if (companyId) payload.company_id = companyId
    if (estado) payload.estado = estado
    return supabase.from('saved_jobs').upsert(
      payload,
      { onConflict: 'user_id,job_key', ignoreDuplicates: true },
    )
  },

  // ── escritores multi-tenant (CVvsJob: guardar en pipeline) ────────────────
  /** Inserta una vacante en el pipeline (preserva company_id || null). Devuelve .select('id'). */
  insertSavedJob({ userId, companyId, jobKey, jobData, estado, notas }) {
    return supabase.from('saved_jobs')
      .insert({ user_id: userId, company_id: companyId || null, job_key: jobKey, job_data: jobData, estado, notas })
      .select('id')
  },
  /** Upsert del score en job_checks (preserva company_id || null y job_data para evitar huérfanas). */
  upsertJobCheck({ jobKey, userId, companyId, score, motivos, jobData }) {
    const payload = { job_key: jobKey, user_id: userId, company_id: companyId || null, score, motivos }
    if (jobData) payload.job_data = jobData
    return supabase.from('job_checks').upsert(payload)
  },
}
