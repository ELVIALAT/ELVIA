// Servicio del módulo Competencias 2.0:
// - Instrumento ciego WEF 2027 por banda
// - Scoring determinístico + síntesis ligera en Claude Haiku con fallback
// - Persistencia aislada por RLS (auth.uid() = user_id) y sincronización de Power Skills verificadas
const {
  BAND_IDS,
  normalizeLocale,
  mapRoleLevelsToBand,
  getBandCatalog,
  getPublicInstrument,
  buildFallbackSynthesis,
} = require('./competencies.catalog');
const { scoreAssessment } = require('./competencies.scoring');
const { generarSintesisCompetencias } = require('../../platform/ai/tasks/competencies');
const {
  COMPETENCY_GUIDE_MAP,
  getCurrentIsoWeekKey,
  buildWeeklyAgenda,
} = require('./weeklyPlan.builder');

function hydrateAssessment(row, rawLocale = 'es') {
  if (!row) return null;
  const locale = normalizeLocale(rawLocale);
  const catalog = getBandCatalog(row.band);
  const compMap = new Map(catalog.competencies.map((c) => [c.id, c]));
  const rawScores = Array.isArray(row.scores) ? row.scores : [];
  const targetBand = row.target_band || null;
  const targetCatalog = targetBand ? getBandCatalog(targetBand) : null;
  const targetCompMap = targetCatalog ? new Map(targetCatalog.competencies.map((c) => [c.id, c])) : null;
  const fallback = buildFallbackSynthesis({
    band: row.band,
    targetBand,
    scores: rawScores,
    overallFitPct: Number(row.overall_fit_pct || 0),
    locale,
  });

  const aiSyn = row.ai_synthesis && typeof row.ai_synthesis === 'object' ? row.ai_synthesis : null;
  const useFallbackText = !aiSyn || normalizeLocale(row.locale) !== locale;

  const scores = rawScores.map((s) => {
    const def = compMap.get(s.id);
    const synComp = (!useFallbackText && aiSyn?.byCompetency?.[s.id]) || fallback.byCompetency[s.id] || {};
    return {
      ...s,
      name: def?.[locale]?.name || s.id,
      shortName: def?.[locale]?.shortName || s.id,
      definition: def?.[locale]?.definition || '',
      wefRef: def?.wefRef || s.wefRef || '',
      powerSkillTag: def?.powerSkillTag || s.powerSkillTag || '',
      interpretation: synComp.interpretation || def?.[locale]?.fallbackInterpretation || '',
      actions30Days: Array.isArray(synComp.actions30Days) ? synComp.actions30Days : (def?.[locale]?.fallbackActions30Days || []),
      starQuestions: Array.isArray(synComp.starQuestions) ? synComp.starQuestions : (def?.[locale]?.fallbackStarQuestions || []),
    };
  });

  const rawReadiness = row.target_readiness && typeof row.target_readiness === 'object' ? row.target_readiness : null;
  const hydratedReadiness = rawReadiness && targetCatalog
    ? {
        ...rawReadiness,
        targetBandMeta: targetCatalog.meta[locale],
        nextLevelNarrative: useFallbackText
          ? fallback.nextLevelNarrative
          : (aiSyn?.nextLevelNarrative || fallback.nextLevelNarrative),
        nextBandCompetencies: (Array.isArray(rawReadiness.nextBandCompetencies) ? rawReadiness.nextBandCompetencies : []).map((nc) => {
          const tDef = targetCompMap?.get(nc.id);
          return {
            ...nc,
            name: tDef?.[locale]?.name || nc.id,
            shortName: tDef?.[locale]?.shortName || nc.id,
            definition: tDef?.[locale]?.definition || '',
          };
        }),
      }
    : null;

  return {
    id: row.id,
    band: row.band,
    bandMeta: catalog.meta[locale],
    targetBand,
    targetBandMeta: targetCatalog ? targetCatalog.meta[locale] : null,
    targetReadiness: hydratedReadiness,
    instrumentVersion: row.instrument_version,
    locale: row.locale,
    displayLocale: locale,
    overallFitPct: Number(row.overall_fit_pct),
    humanCognitiveAvg: Number(row.human_cognitive_avg),
    aiDataAvg: Number(row.ai_data_avg),
    verifiedPowerSkills: Array.isArray(row.verified_power_skills) ? row.verified_power_skills : [],
    synthesisSource: row.synthesis_source,
    durationSeconds: row.duration_seconds ?? null,
    createdAt: row.created_at,
    executiveSummary: useFallbackText ? fallback.executiveSummary : (aiSyn.executiveSummary || fallback.executiveSummary),
    strengthsNarrative: useFallbackText ? fallback.strengthsNarrative : (aiSyn.strengthsNarrative || fallback.strengthsNarrative),
    plan30Days: useFallbackText ? fallback.plan30Days : (Array.isArray(aiSyn.plan30Days) ? aiSyn.plan30Days : fallback.plan30Days),
    scores,
  };
}

async function resolveUserBand(db, userId, requestedBand) {
  if (requestedBand && BAND_IDS.includes(requestedBand)) {
    return requestedBand;
  }
  const { data: profile } = await db
    .from('profiles')
    .select('job_search_profile')
    .eq('id', userId)
    .maybeSingle();

  const p = profile?.job_search_profile?.perfil || {};
  if (p.nivel_cargo_actual) {
    return mapRoleLevelsToBand([p.nivel_cargo_actual]);
  }
  return mapRoleLevelsToBand(p.niveles_cargo || []);
}

async function getInstrument(db, userId, { band, locale }) {
  const resolvedBand = await resolveUserBand(db, userId, band);
  return getPublicInstrument(resolvedBand, locale);
}

async function getLatest(db, userId, { locale }) {
  const { data: rows, error } = await db
    .from('competency_assessments')
    .select('id, user_id, band, target_band, target_readiness, instrument_version, locale, overall_fit_pct, human_cognitive_avg, ai_data_avg, scores, verified_power_skills, ai_synthesis, synthesis_source, duration_seconds, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) throw error;
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) {
    return { assessment: null, history: [] };
  }

  const normalizedLoc = normalizeLocale(locale);
  const latestRow = list[0];
  const previousRow = list.length >= 2 ? list[list.length - 1] : null;

  let actionProgress = [];
  try {
    const { data: progRows } = await db
      .from('competency_action_progress')
      .select('competency_id, action_key, completed, evidence_note, completed_at')
      .eq('user_id', userId)
      .eq('assessment_id', latestRow.id);
    if (Array.isArray(progRows)) actionProgress = progRows;
  } catch {
    actionProgress = [];
  }

  const createdMs = new Date(latestRow.created_at).getTime();
  const daysElapsed = Number.isFinite(createdMs)
    ? Math.max(0, Math.floor((Date.now() - createdMs) / 86400000))
    : 0;
  const daysUntilReassessment = Math.max(0, 30 - daysElapsed);

  return {
    assessment: hydrateAssessment(latestRow, normalizedLoc),
    previousAssessment: previousRow ? hydrateAssessment(previousRow, normalizedLoc) : null,
    actionProgress,
    guideMap: COMPETENCY_GUIDE_MAP,
    daysUntilReassessment,
    history: list.map((r) => ({
      id: r.id,
      band: r.band,
      bandLabel: getBandCatalog(r.band).meta[normalizedLoc].shortLabel,
      overallFitPct: Number(r.overall_fit_pct),
      humanCognitiveAvg: Number(r.human_cognitive_avg),
      aiDataAvg: Number(r.ai_data_avg),
      createdAt: r.created_at,
    })),
  };
}

async function upsertActionProgress(db, userId, payload) {
  const row = {
    user_id: userId,
    assessment_id: payload.assessmentId,
    competency_id: payload.competencyId,
    action_key: payload.actionKey,
    completed: Boolean(payload.completed),
    evidence_note: payload.evidenceNote != null ? String(payload.evidenceNote).slice(0, 400) : null,
    completed_at: payload.completed ? new Date().toISOString() : null,
  };

  const { data, error } = await db
    .from('competency_action_progress')
    .upsert(row, { onConflict: 'user_id,assessment_id,competency_id,action_key' })
    .select('competency_id, action_key, completed, evidence_note, completed_at')
    .single();

  if (error) throw error;
  return data;
}

async function getWeeklyPlan(db, userId, { locale = 'es', weekKey = null } = {}) {
  const normalizedLoc = normalizeLocale(locale);
  const resolvedWeek = weekKey || getCurrentIsoWeekKey();

  const { data: profileRow, error: profErr } = await db
    .from('profiles')
    .select('job_search_profile, weekly_digest_opt_out')
    .eq('id', userId)
    .maybeSingle();
  if (profErr) throw profErr;

  const { data: latestRows } = await db
    .from('competency_assessments')
    .select('id, user_id, band, target_band, target_readiness, instrument_version, locale, overall_fit_pct, human_cognitive_avg, ai_data_avg, scores, verified_power_skills, ai_synthesis, synthesis_source, duration_seconds, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1);

  const latestRow = Array.isArray(latestRows) && latestRows.length > 0 ? latestRows[0] : null;
  const hydrated = latestRow ? hydrateAssessment(latestRow, normalizedLoc) : null;

  let actionProgress = [];
  if (latestRow) {
    const { data: progRows } = await db
      .from('competency_action_progress')
      .select('competency_id, action_key, completed, evidence_note, completed_at')
      .eq('user_id', userId)
      .eq('assessment_id', latestRow.id);
    if (Array.isArray(progRows)) actionProgress = progRows;
  }

  const { data: checkins } = await db
    .from('weekly_plan_checkins')
    .select('slot_key, category, competency_id, completed, completed_at')
    .eq('user_id', userId)
    .eq('week_key', resolvedWeek);

  const scheduleBlocks = profileRow?.job_search_profile?.semana?.bloques || {};
  const agenda = buildWeeklyAgenda({
    scheduleBlocks,
    assessment: hydrated,
    actionProgress,
    checkins: Array.isArray(checkins) ? checkins : [],
    locale: normalizedLoc,
    weekKey: resolvedWeek,
  });

  return {
    ...agenda,
    assessmentId: hydrated?.id || null,
    weeklyDigestOptOut: Boolean(profileRow?.weekly_digest_opt_out),
  };
}

async function toggleWeeklyCheckin(db, userId, payload) {
  const row = {
    user_id: userId,
    week_key: payload.weekKey,
    slot_key: payload.slotKey,
    category: payload.category,
    competency_id: payload.competencyId || null,
    completed: Boolean(payload.completed),
    completed_at: payload.completed ? new Date().toISOString() : null,
  };

  const { data, error } = await db
    .from('weekly_plan_checkins')
    .upsert(row, { onConflict: 'user_id,week_key,slot_key' })
    .select('week_key, slot_key, category, competency_id, completed, completed_at')
    .single();

  if (error) throw error;
  return data;
}

async function updateDigestPreference(db, userId, optOut) {
  const { data, error } = await db
    .from('profiles')
    .update({ weekly_digest_opt_out: Boolean(optOut) })
    .eq('id', userId)
    .select('weekly_digest_opt_out')
    .single();
  if (error) throw error;
  return { weeklyDigestOptOut: Boolean(data?.weekly_digest_opt_out) };
}

async function submitAssessment(db, userId, payload, locale = 'es', ctx = {}) {
  const normalizedLoc = normalizeLocale(locale);
  const scoring = scoreAssessment({
    band: payload.band,
    targetBand: payload.targetBand || null,
    sjtAnswers: payload.sjtAnswers,
    ipsativeAnswers: payload.ipsativeAnswers,
    durationSeconds: payload.durationSeconds ?? null,
  });

  let synthesis;
  let synthesisSource = 'ai';
  try {
    synthesis = await generarSintesisCompetencias(
      {
        band: scoring.band,
        targetBand: scoring.targetBand,
        targetReadiness: scoring.targetReadiness,
        locale: normalizedLoc,
        targetRole: payload.targetRole || '',
        targetArea: payload.targetArea || '',
        scores: scoring.scores,
        overallFitPct: scoring.overallFitPct,
        humanCognitiveAvg: scoring.humanCognitiveAvg,
        aiDataAvg: scoring.aiDataAvg,
      },
      ctx
    );
  } catch (err) {
    console.warn('[competencies/submit] Fallback determinístico de síntesis:', err?.message || err);
    synthesis = buildFallbackSynthesis({
      band: scoring.band,
      targetBand: scoring.targetBand,
      scores: scoring.scores,
      overallFitPct: scoring.overallFitPct,
      locale: normalizedLoc,
    });
    synthesisSource = 'fallback';
  }

  const insertPayload = {
    user_id: userId,
    band: scoring.band,
    target_band: scoring.targetBand,
    target_readiness: scoring.targetReadiness,
    instrument_version: scoring.instrumentVersion,
    locale: normalizedLoc,
    overall_fit_pct: scoring.overallFitPct,
    human_cognitive_avg: scoring.humanCognitiveAvg,
    ai_data_avg: scoring.aiDataAvg,
    scores: scoring.scores,
    answers: {
      sjt: payload.sjtAnswers,
      ipsative: payload.ipsativeAnswers,
    },
    verified_power_skills: scoring.verifiedPowerSkills,
    ai_synthesis: synthesis,
    synthesis_source: synthesisSource,
    duration_seconds: scoring.responseQuality.durationSeconds,
  };

  const { data: inserted, error: insertError } = await db
    .from('competency_assessments')
    .insert(insertPayload)
    .select('id, user_id, band, target_band, target_readiness, instrument_version, locale, overall_fit_pct, human_cognitive_avg, ai_data_avg, scores, verified_power_skills, ai_synthesis, synthesis_source, duration_seconds, created_at')
    .single();

  if (insertError) throw insertError;

  // Sincronizar job_search_profile.autoconocimiento preservando hard_skills y otros pilares
  const { data: profileRow, error: profileErr } = await db
    .from('profiles')
    .select('job_search_profile')
    .eq('id', userId)
    .maybeSingle();

  if (profileErr) throw profileErr;

  const existingJsp = (profileRow?.job_search_profile && typeof profileRow.job_search_profile === 'object')
    ? profileRow.job_search_profile
    : {};
  const existingAuto = (existingJsp.autoconocimiento && typeof existingJsp.autoconocimiento === 'object')
    ? existingJsp.autoconocimiento
    : {};

  const syncedAutoconocimiento = {
    ...existingAuto,
    soft_skills: scoring.verifiedPowerSkills,
    competencias_v2: {
      assessment_id: inserted.id,
      band: scoring.band,
      target_band: scoring.targetBand,
      target_readiness_pct: scoring.targetReadiness?.readinessPct ?? null,
      instrument_version: scoring.instrumentVersion,
      overall_fit_pct: scoring.overallFitPct,
      human_cognitive_avg: scoring.humanCognitiveAvg,
      ai_data_avg: scoring.aiDataAvg,
      completed_at: inserted.created_at,
      scores: scoring.scores.map((s) => ({
        id: s.id,
        category: s.category,
        score: s.score,
        expected: s.expected,
        gap: s.gap,
        fitPct: s.fitPct,
        level: s.level,
      })),
      strengths: scoring.strengths,
      gaps: scoring.gaps,
    },
  };

  const nextJsp = {
    ...existingJsp,
    autoconocimiento: syncedAutoconocimiento,
  };

  const { error: updateErr } = await db
    .from('profiles')
    .update({ job_search_profile: nextJsp })
    .eq('id', userId);

  if (updateErr) throw updateErr;

  return {
    assessment: hydrateAssessment(inserted, normalizedLoc),
    syncedAutoconocimiento,
  };
}

module.exports = {
  getInstrument,
  getLatest,
  submitAssessment,
  hydrateAssessment,
  upsertActionProgress,
  getWeeklyPlan,
  toggleWeeklyCheckin,
  updateDigestPreference,
};
