// Motor de scoring 100% determinístico para Competencias 2.0.
// Combina Juicio Situacional (70% peso) + Elección Forzada Ipsativa (30% peso)
// sobre 7 competencias por banda (5 humanas/cognitivas + 2 AI & Data Readiness).
const { BANDS, BAND_PRIORITY, getBandCatalog } = require('./competencies.catalog');

function round1(num) {
  return Math.round(num * 10) / 10;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function classifyLevel(gap) {
  if (gap >= 0.5) return 'strength';
  if (gap >= -0.5) return 'aligned';
  if (gap >= -1.5) return 'developing';
  return 'priority_gap';
}

function computeTargetReadiness({ currentBand, targetBand = null, scores = [] }) {
  if (!targetBand || !BANDS[targetBand] || BAND_PRIORITY[targetBand] <= BAND_PRIORITY[currentBand]) {
    return null;
  }
  const bandDelta = BAND_PRIORITY[targetBand] - BAND_PRIORITY[currentBand];
  const projectedScores = scores.map((s) => {
    const projectedExpected = Math.min(9.2, round1(s.expected + 0.5 * bandDelta));
    const projectedGap = round1(s.score - projectedExpected);
    const projectedFitPct = Math.min(100, Math.round((s.score / projectedExpected) * 100));
    return {
      id: s.id,
      score: s.score,
      projectedExpected,
      projectedGap,
      projectedFitPct,
    };
  });

  const readinessPct = Math.round(
    projectedScores.reduce((acc, s) => acc + s.projectedFitPct, 0) / Math.max(projectedScores.length, 1)
  );
  const priorityBridgeIds = [...projectedScores]
    .sort((a, b) => a.projectedGap - b.projectedGap)
    .filter((s) => s.projectedGap < 0)
    .slice(0, 3)
    .map((s) => s.id);

  const targetCat = BANDS[targetBand];
  const nextBandCompetencies = targetCat.competencies.map((c) => ({
    id: c.id,
    category: c.category,
    expected: c.expected,
    wefRef: c.wefRef,
  }));

  return {
    targetBand,
    bandDelta,
    readinessPct,
    projectedScores,
    priorityBridgeIds,
    nextBandCompetencies,
  };
}

function scoreAssessment({ band, targetBand = null, sjtAnswers = {}, ipsativeAnswers = {}, durationSeconds = null }) {
  const catalog = getBandCatalog(band);

  if (!sjtAnswers || typeof sjtAnswers !== 'object' || Array.isArray(sjtAnswers)) {
    const err = new Error('Las respuestas de juicio situacional son obligatorias.');
    err.status = 400;
    throw err;
  }
  if (!ipsativeAnswers || typeof ipsativeAnswers !== 'object' || Array.isArray(ipsativeAnswers)) {
    const err = new Error('Las respuestas de elección forzada son obligatorias.');
    err.status = 400;
    throw err;
  }

  // 1. Validar y acumular SJT (2 ítems por competencia)
  const sjtWeightsByComp = new Map();
  for (const item of catalog.sjt) {
    const chosen = sjtAnswers[item.id];
    const weight = chosen != null ? item.weights[chosen] : undefined;
    if (typeof weight !== 'number') {
      const err = new Error(`Respuesta inválida o faltante en el escenario ${item.id}.`);
      err.status = 400;
      throw err;
    }
    const list = sjtWeightsByComp.get(item.competencyId) || [];
    list.push(weight);
    sjtWeightsByComp.set(item.competencyId, list);
  }

  // 2. Validar y acumular Bloques Ipsativos (7 bloques BIBD, cada competencia aparece 4 veces)
  const ipsRawByComp = new Map();
  for (const comp of catalog.competencies) {
    ipsRawByComp.set(comp.id, 0);
  }

  for (const block of catalog.ipsativeBlocks) {
    const ans = ipsativeAnswers[block.id];
    if (!ans || typeof ans !== 'object') {
      const err = new Error(`Falta completar el bloque ${block.id}.`);
      err.status = 400;
      throw err;
    }
    const { most, least } = ans;
    const validKeys = new Set(block.items.map((i) => i.key));
    if (!validKeys.has(most) || !validKeys.has(least) || most === least) {
      const err = new Error(`Selección inválida en el bloque ${block.id}: elige dos opciones distintas.`);
      err.status = 400;
      throw err;
    }
    const mostItem = block.items.find((i) => i.key === most);
    const leastItem = block.items.find((i) => i.key === least);
    ipsRawByComp.set(mostItem.competencyId, (ipsRawByComp.get(mostItem.competencyId) || 0) + 1);
    ipsRawByComp.set(leastItem.competencyId, (ipsRawByComp.get(leastItem.competencyId) || 0) - 1);
  }

  // 3. Calcular métricas por competencia
  const scores = catalog.competencies.map((comp) => {
    const weights = sjtWeightsByComp.get(comp.id) || [];
    const avgWeight = weights.reduce((acc, w) => acc + w, 0) / Math.max(weights.length, 1);
    const sjtScore = avgWeight * 10; // 2.5 - 10.0

    const ipsRaw = ipsRawByComp.get(comp.id) || 0; // -4 .. +4
    const ipsativeScore = clamp(6.5 + (ipsRaw / 4) * 3.5, 0, 10);

    const score = round1(0.70 * sjtScore + 0.30 * ipsativeScore);
    const gap = round1(score - comp.expected);
    const fitPct = Math.min(100, Math.round((score / comp.expected) * 100));
    const level = classifyLevel(gap);

    return {
      id: comp.id,
      category: comp.category,
      wefRef: comp.wefRef,
      powerSkillTag: comp.powerSkillTag,
      sjtScore: round1(sjtScore),
      ipsativeScore: round1(ipsativeScore),
      ipsativeRaw: ipsRaw,
      score,
      expected: comp.expected,
      gap,
      fitPct,
      level,
    };
  });

  // 4. Agregados globales
  const overallFitPct = Math.round(
    scores.reduce((acc, s) => acc + s.fitPct, 0) / Math.max(scores.length, 1)
  );

  const humanScores = scores.filter((s) => s.category === 'cognitive_human');
  const aiScores = scores.filter((s) => s.category === 'ai_data');

  const humanCognitiveAvg = round1(
    humanScores.reduce((acc, s) => acc + s.score, 0) / Math.max(humanScores.length, 1)
  );
  const aiDataAvg = round1(
    aiScores.reduce((acc, s) => acc + s.score, 0) / Math.max(aiScores.length, 1)
  );

  const byGapDesc = [...scores].sort((a, b) => b.gap - a.gap || b.score - a.score);
  const byGapAsc = [...scores].sort((a, b) => a.gap - b.gap || a.score - b.score);

  let strengths = byGapDesc.filter((s) => s.level === 'strength').map((s) => s.id);
  if (strengths.length === 0) {
    strengths = byGapDesc.slice(0, 2).map((s) => s.id);
  }

  const gaps = byGapAsc.filter((s) => s.gap < 0).map((s) => s.id);

  // Power Skills verificadas (deduplicadas, min 3 - max 6)
  const verifiedSet = new Set();
  for (const s of byGapDesc) {
    if (s.level === 'strength' || s.level === 'aligned' || verifiedSet.size < 4) {
      verifiedSet.add(s.powerSkillTag);
    }
    if (verifiedSet.size >= 6) break;
  }
  const verifiedPowerSkills = Array.from(verifiedSet).slice(0, 6);

  const parsedDuration = typeof durationSeconds === 'number' && Number.isFinite(durationSeconds)
    ? Math.max(0, Math.round(durationSeconds))
    : null;

  const targetReadiness = computeTargetReadiness({
    currentBand: catalog.id,
    targetBand,
    scores,
  });

  return {
    band: catalog.id,
    targetBand: targetReadiness ? targetBand : null,
    targetReadiness,
    instrumentVersion: catalog.instrumentVersion,
    scores,
    overallFitPct,
    humanCognitiveAvg,
    aiDataAvg,
    strengths,
    gaps,
    verifiedPowerSkills,
    responseQuality: {
      fastCompletion: Boolean(parsedDuration !== null && parsedDuration < 90),
      durationSeconds: parsedDuration,
    },
  };
}

module.exports = {
  scoreAssessment,
  computeTargetReadiness,
  classifyLevel,
};
