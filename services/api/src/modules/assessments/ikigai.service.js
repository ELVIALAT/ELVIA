// Servicio de Ikigai 2.0 (MaxDiff 24 pantallas + Venn + Talent Stack WEF 2027 + síntesis Claude Haiku)
// Aislamiento estricto: opera vía req.supabase (RLS auth.uid() = user_id); cero exposición a HR.
const {
  normalizeLocale,
  getPublicIkigaiInstrument,
  getArchetypeMeta,
  buildFallbackIkigaiSynthesis,
  CLUSTER_META,
  INTERSECTION_META,
} = require('./ikigai.catalog');
const { scoreIkigaiMaxDiff } = require('./ikigai.scoring');
const { generarSintesisIkigai } = require('../../platform/ai/tasks/ikigai');

function getQuestions(rawLocale = 'es') {
  return getPublicIkigaiInstrument(rawLocale);
}

function hydrateRow(row, rawLocale = 'es') {
  if (!row) return null;
  const locale = normalizeLocale(rawLocale);
  const pillarScores = row.pillar_scores_json || {};
  const intersections = row.intersections_json || {};
  const rawStack = row.talent_stack_json || {};
  const rawDraft = row.draft_reflections_json || {};
  const archetypeMeta = getArchetypeMeta(row.archetype, locale);

  const sameLocale = normalizeLocale(row.locale) === locale;
  const fallback = buildFallbackIkigaiSynthesis({
    pillarScores,
    intersections,
    archetypeId: row.archetype,
    topSignalsByPillar: rawDraft.topSignalsByPillar || {},
    talentStack: rawStack,
    pathAffinities: rawDraft.pathAffinities || {},
    locale,
  });

  const clusters = Array.isArray(rawStack.clusters)
    ? rawStack.clusters.map((c) => ({
        ...c,
        label: CLUSTER_META[c.id]?.[locale]?.label || c.label || c.id,
        shortLabel: CLUSTER_META[c.id]?.[locale]?.shortLabel || c.shortLabel || c.id,
      }))
    : [];

  return {
    id: row.id,
    instrumentVersion: row.instrument_version,
    locale: row.locale,
    displayLocale: locale,
    pillarScores,
    intersections,
    intersectionLabels: Object.fromEntries(
      Object.entries(INTERSECTION_META).map(([k, v]) => [k, v[locale]])
    ),
    archetype: row.archetype,
    archetypeMeta,
    talentStack: {
      ...rawStack,
      clusters,
    },
    pathAffinities: rawDraft.pathAffinities || {},
    executiveInsight: sameLocale && rawDraft.executiveInsight ? rawDraft.executiveInsight : fallback.executiveInsight,
    quadrantDrafts: sameLocale && rawDraft.quadrantDrafts ? rawDraft.quadrantDrafts : fallback.quadrantDrafts,
    triggerQuestions: sameLocale && rawDraft.triggerQuestions ? rawDraft.triggerQuestions : fallback.triggerQuestions,
    careerRoutes: sameLocale && Array.isArray(rawDraft.careerRoutes) ? rawDraft.careerRoutes : fallback.careerRoutes,
    synthesisSource: row.synthesis_source || 'fallback',
    durationSeconds: row.duration_seconds ?? null,
    createdAt: row.created_at,
  };
}

async function getLatest(db, userId, { locale = 'es' } = {}) {
  const normalizedLoc = normalizeLocale(locale);
  const { data: row, error } = await db
    .from('ikigai_assessments')
    .select(
      'id, user_id, instrument_version, locale, pillar_scores_json, intersections_json, archetype, talent_stack_json, draft_reflections_json, synthesis_source, duration_seconds, created_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return {
    assessment: hydrateRow(row, normalizedLoc),
  };
}

async function submitAssessment(db, userId, payload, rawLocale = 'es', ctx = {}) {
  const locale = normalizeLocale(payload?.locale || rawLocale);

  // 1. Leer en paralelo perfil del usuario (para company_id y contexto sin PII) y último competency_assessments
  const [{ data: profileRow, error: profErr }, { data: compRow }] = await Promise.all([
    db.from('profiles').select('company_id, job_search_profile').eq('id', userId).maybeSingle(),
    db
      .from('competency_assessments')
      .select('id, band, overall_fit_pct, human_cognitive_avg, ai_data_avg, verified_power_skills, scores')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (profErr) throw profErr;

  const currentJsp =
    profileRow?.job_search_profile && typeof profileRow.job_search_profile === 'object'
      ? profileRow.job_search_profile
      : {};
  const userProfileContext = currentJsp.perfil || {};

  // 2. Scoring MaxDiff 100% determinístico ($0 IA) con cruce automático de Competencias 2.0
  const scored = scoreIkigaiMaxDiff({
    answers: payload.answers,
    competencyAssessment: compRow || null,
    locale,
  });

  // 3. Síntesis ligera en Claude Haiku (piiLock: true, neutralSpanish: true) con fallback determinístico
  const fallback = buildFallbackIkigaiSynthesis({
    pillarScores: scored.pillarScores,
    intersections: scored.intersections,
    archetypeId: scored.archetype,
    topSignalsByPillar: scored.topSignalsByPillar,
    talentStack: scored.talentStack,
    pathAffinities: scored.pathAffinities,
    locale,
  });

  let synthesis = fallback;
  let synthesisSource = 'fallback';
  try {
    synthesis = await generarSintesisIkigai(
      {
        pillarScores: scored.pillarScores,
        intersections: scored.intersections,
        archetype: scored.archetype,
        topSignalsByPillar: scored.topSignalsByPillar,
        talentStack: scored.talentStack,
        pathAffinities: scored.pathAffinities,
        userProfileContext,
        locale,
      },
      ctx
    );
    synthesisSource = 'claude_haiku';
  } catch (err) {
    console.warn('[ikigai/submit] Síntesis IA no disponible, usando fallback determinístico:', err?.message || err);
    synthesis = fallback;
    synthesisSource = 'fallback';
  }

  const draftPayload = {
    executiveInsight: synthesis.executiveInsight,
    quadrantDrafts: synthesis.quadrantDrafts,
    triggerQuestions: synthesis.triggerQuestions,
    careerRoutes: synthesis.careerRoutes,
    pathAffinities: scored.pathAffinities,
    topSignalsByPillar: scored.topSignalsByPillar,
  };

  // 4. Insertar en public.ikigai_assessments vía RLS del usuario autenticado
  const { data: inserted, error: insertErr } = await db
    .from('ikigai_assessments')
    .insert({
      user_id: userId,
      company_id: profileRow?.company_id || null,
      instrument_version: scored.instrumentVersion,
      locale,
      answers_json: payload.answers,
      pillar_scores_json: scored.pillarScores,
      intersections_json: scored.intersections,
      archetype: scored.archetype,
      talent_stack_json: scored.talentStack,
      draft_reflections_json: draftPayload,
      synthesis_source: synthesisSource,
      duration_seconds: payload.durationSeconds ?? null,
    })
    .select(
      'id, user_id, instrument_version, locale, pillar_scores_json, intersections_json, archetype, talent_stack_json, draft_reflections_json, synthesis_source, duration_seconds, created_at'
    )
    .single();

  if (insertErr) throw insertErr;

  // 5. Sincronizar resumen compacto en profiles.job_search_profile.oferta SIN sobrescribir reflexiones manuales
  const prevOferta =
    currentJsp.oferta && typeof currentJsp.oferta === 'object' ? currentJsp.oferta : {};
  const ikigaiSummary = {
    assessment_id: inserted.id,
    completed_at: inserted.created_at,
    archetype: scored.archetype,
    archetype_name: scored.archetypeMeta.name,
    archetype_tagline: scored.archetypeMeta.tagline,
    pillar_scores: scored.pillarScores,
    intersections: scored.intersections,
    talent_stack: {
      clusters: (scored.talentStack?.clusters || []).map((c) => ({
        id: c.id,
        label: c.label,
        shortLabel: c.shortLabel,
        score: c.score,
      })),
      crossReferencedWithCompetencies: Boolean(scored.talentStack?.crossReferencedWithCompetencies),
    },
    path_affinities: scored.pathAffinities,
    trigger_questions: synthesis.triggerQuestions,
    career_routes: synthesis.careerRoutes,
  };

  const nextJsp = {
    ...currentJsp,
    oferta: {
      ...prevOferta,
      ikigai_v2: ikigaiSummary,
    },
  };

  const { error: syncErr } = await db
    .from('profiles')
    .update({ job_search_profile: nextJsp })
    .eq('id', userId);
  if (syncErr) {
    console.warn('[ikigai/submit] No se pudo sincronizar oferta.ikigai_v2:', syncErr.message);
  }

  return {
    assessment: hydrateRow(inserted, locale),
    ikigaiSummary,
  };
}

module.exports = {
  getQuestions,
  getLatest,
  submitAssessment,
  hydrateRow,
};
