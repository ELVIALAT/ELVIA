// Motor de scoring 100% determinístico ($0 IA) para Ikigai 2.0 (MaxDiff Best-Worst Scaling).
// Cruza automáticamente fortalezas verificadas de competency_assessments cuando existen.
const {
  INSTRUMENT_VERSION,
  PILLAR_IDS,
  CLUSTER_IDS,
  PATH_IDS,
  CLUSTER_META,
  MAXDIFF_SCREENS,
  normalizeLocale,
  getArchetypeMeta,
} = require('./ikigai.catalog');
const { getBandCatalog } = require('../competencies/competencies.catalog');

const SCREEN_MAP = new Map(MAXDIFF_SCREENS.map((s) => [s.id, s]));

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function validateAndIndexAnswers(answers) {
  if (!Array.isArray(answers) || answers.length !== MAXDIFF_SCREENS.length) {
    const err = new Error(`Se requieren exactamente ${MAXDIFF_SCREENS.length} pantallas respondidas.`);
    err.status = 400;
    throw err;
  }

  const seenScreens = new Set();
  const normalized = [];

  for (const ans of answers) {
    const screenId = String(ans?.screenId || '');
    const mostOptionId = String(ans?.mostOptionId || '');
    const leastOptionId = String(ans?.leastOptionId || '');
    const screen = SCREEN_MAP.get(screenId);

    if (!screen) {
      const err = new Error(`Pantalla desconocida: ${screenId}`);
      err.status = 400;
      throw err;
    }
    if (seenScreens.has(screenId)) {
      const err = new Error(`Pantalla duplicada: ${screenId}`);
      err.status = 400;
      throw err;
    }
    if (!mostOptionId || !leastOptionId || mostOptionId === leastOptionId) {
      const err = new Error(`Debes seleccionar opciones distintas en ${screenId}.`);
      err.status = 400;
      throw err;
    }

    const optMap = new Map(screen.options.map((o) => [o.id, o]));
    const mostOpt = optMap.get(mostOptionId);
    const leastOpt = optMap.get(leastOptionId);
    if (!mostOpt || !leastOpt) {
      const err = new Error(`Opciones inválidas para la pantalla ${screenId}.`);
      err.status = 400;
      throw err;
    }

    seenScreens.add(screenId);
    normalized.push({ screen, mostOpt, leastOpt });
  }

  return normalized;
}

function extractCompetencyBridge(competencyAssessment, locale) {
  if (!competencyAssessment || typeof competencyAssessment !== 'object') {
    return {
      linked: false,
      assessmentId: null,
      band: null,
      overallFitPct: null,
      humanCognitiveAvg: null,
      aiDataAvg: null,
      verifiedStrengths: [],
    };
  }

  const rawScores = Array.isArray(competencyAssessment.scores) ? competencyAssessment.scores : [];
  let compNameMap = new Map();
  try {
    if (competencyAssessment.band) {
      const cat = getBandCatalog(competencyAssessment.band);
      compNameMap = new Map(cat.competencies.map((c) => [c.id, c[locale]?.name || c.id]));
    }
  } catch {
    compNameMap = new Map();
  }

  const sorted = [...rawScores].sort((a, b) => {
    const gapA = Number(a?.score || 0) - Number(a?.expected || 0);
    const gapB = Number(b?.score || 0) - Number(b?.expected || 0);
    if (gapB !== gapA) return gapB - gapA;
    return Number(b?.score || 0) - Number(a?.score || 0);
  });

  const verifiedStrengths = sorted
    .slice(0, 3)
    .map((s) => compNameMap.get(s.id) || s.powerSkillTag || s.id)
    .filter(Boolean);

  return {
    linked: true,
    assessmentId: competencyAssessment.id || null,
    band: competencyAssessment.band || null,
    overallFitPct: competencyAssessment.overall_fit_pct != null ? Number(competencyAssessment.overall_fit_pct) : null,
    humanCognitiveAvg: competencyAssessment.human_cognitive_avg != null ? Number(competencyAssessment.human_cognitive_avg) : null,
    aiDataAvg: competencyAssessment.ai_data_avg != null ? Number(competencyAssessment.ai_data_avg) : null,
    verifiedStrengths,
  };
}

function selectArchetype({ clustersSorted, pathAffinities, intersections, pillarScores }) {
  const c1 = clustersSorted[0]?.id || 'business';
  const c2 = clustersSorted[1]?.id || 'human';
  const topPath = [...PATH_IDS].sort((a, b) => (pathAffinities[b] || 0) - (pathAffinities[a] || 0))[0];
  const topInter = ['passion', 'mission', 'profession', 'vocation'].sort(
    (a, b) => (intersections[b] || 0) - (intersections[a] || 0)
  )[0];

  if (c1 === 'ai_data' && c2 === 'human') return 'human_translator';
  if (c1 === 'ai_data') return 'ai_catalyst';
  if (c1 === 'human' && (topPath === 'consulting' || topInter === 'profession')) return 'advisory_solver';
  if (c1 === 'human') return 'people_multiplier';
  if (c1 === 'business' && topPath === 'entrepreneurship' && (topInter === 'mission' || topInter === 'vocation')) {
    return 'impact_builder';
  }
  if (c1 === 'business' && topPath === 'entrepreneurship') return 'venture_creator';
  if (c1 === 'business' && topPath === 'corporate' && pillarScores.good >= pillarScores.love) {
    return 'operational_scaler';
  }
  return 'strategic_architect';
}

function scoreIkigaiMaxDiff({ answers, competencyAssessment = null, locale: rawLocale = 'es' }) {
  const locale = normalizeLocale(rawLocale);
  const items = validateAndIndexAnswers(answers);
  const compBridge = extractCompetencyBridge(competencyAssessment, locale);

  // Contar elegibilidad de cada cluster y ruta en el instrumento
  const eligibleClusterScreens = { human: 0, ai_data: 0, business: 0 };
  const eligiblePathScreens = { corporate: 0, consulting: 0, entrepreneurship: 0 };
  for (const s of MAXDIFF_SCREENS) {
    const cSet = new Set(s.options.map((o) => o.cluster));
    const pSet = new Set(s.options.map((o) => o.pathAffinity));
    for (const c of cSet) eligibleClusterScreens[c] = (eligibleClusterScreens[c] || 0) + 1;
    for (const p of pSet) eligiblePathScreens[p] = (eligiblePathScreens[p] || 0) + 1;
  }

  const netCluster = { human: 0, ai_data: 0, business: 0 };
  const netPath = { corporate: 0, consulting: 0, entrepreneurship: 0 };
  const clusterTraits = { human: new Map(), ai_data: new Map(), business: new Map() };
  const byPillar = {
    love: [],
    good: [],
    need: [],
    paid: [],
  };

  for (const { screen, mostOpt, leastOpt } of items) {
    netCluster[mostOpt.cluster] += 1;
    netCluster[leastOpt.cluster] -= 1;

    netPath[mostOpt.pathAffinity] += 1;
    netPath[leastOpt.pathAffinity] -= 1;

    const mostTag = mostOpt.traitTag?.[locale] || mostOpt.traitTag?.es || mostOpt.id;
    clusterTraits[mostOpt.cluster].set(mostTag, (clusterTraits[mostOpt.cluster].get(mostTag) || 0) + 1);

    byPillar[screen.pillar].push({ mostOpt, leastOpt });
  }

  // Talent Stack WEF 2027 (Cap. 4): 3 clusters normalizados 0–100 + cruce opcional con Competencias 2.0
  const rawClusterScores = {};
  for (const cid of CLUSTER_IDS) {
    const maxPossible = Math.max(1, eligibleClusterScreens[cid] || 18);
    const maxDiffScore = clamp(Math.round(56 + (netCluster[cid] / maxPossible) * 42), 24, 96);
    if (cid === 'human' && compBridge.humanCognitiveAvg != null) {
      const compNorm = clamp(Math.round(compBridge.humanCognitiveAvg * 10), 25, 98);
      rawClusterScores[cid] = Math.round(maxDiffScore * 0.75 + compNorm * 0.25);
    } else if (cid === 'ai_data' && compBridge.aiDataAvg != null) {
      const compNorm = clamp(Math.round(compBridge.aiDataAvg * 10), 25, 98);
      rawClusterScores[cid] = Math.round(maxDiffScore * 0.75 + compNorm * 0.25);
    } else {
      rawClusterScores[cid] = maxDiffScore;
    }
  }

  const clustersSorted = CLUSTER_IDS.map((cid) => {
    const topTraits = [...clusterTraits[cid].entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([tag]) => tag);
    return {
      id: cid,
      label: CLUSTER_META[cid][locale].label,
      shortLabel: CLUSTER_META[cid][locale].shortLabel,
      score: rawClusterScores[cid],
      netDelta: netCluster[cid],
      topTraits,
    };
  }).sort((a, b) => b.score - a.score);

  // Puntajes por pilar (0–100): foco de preferencias dentro del bloque + resonancia con clusters dominantes
  const pillarScores = {};
  const topSignalsByPillar = {};
  const normClusterWeight = {};
  for (const cid of CLUSTER_IDS) {
    normClusterWeight[cid] = (rawClusterScores[cid] - 50) / 50;
  }

  for (const pid of PILLAR_IDS) {
    const blockItems = byPillar[pid];
    const clusterCounts = { human: 0, ai_data: 0, business: 0 };
    let alignedDot = 0;
    const signals = [];

    for (const { mostOpt, leastOpt } of blockItems) {
      clusterCounts[mostOpt.cluster] += 1;
      alignedDot += normClusterWeight[mostOpt.cluster] - normClusterWeight[leastOpt.cluster];
      signals.push(mostOpt.traitTag?.[locale] || mostOpt.traitTag?.es || mostOpt.id);
    }

    const total = Math.max(1, blockItems.length);
    const herfindahl = CLUSTER_IDS.reduce((acc, cid) => {
      const share = clusterCounts[cid] / total;
      return acc + share * share;
    }, 0);
    const focusPct = Math.round(((herfindahl - 0.3333) / 0.6667) * 26);
    const alignmentPct = Math.round((alignedDot / total) * 22);

    let score = clamp(58 + focusPct + alignmentPct, 42, 95);
    if (pid === 'good' && compBridge.overallFitPct != null) {
      score = clamp(Math.round(score * 0.75 + compBridge.overallFitPct * 0.25), 42, 98);
    }

    pillarScores[pid] = score;
    topSignalsByPillar[pid] = signals.slice(0, 3);
  }

  const intersections = {
    passion: Math.round((pillarScores.love + pillarScores.good) / 2),
    mission: Math.round((pillarScores.love + pillarScores.need) / 2),
    profession: Math.round((pillarScores.good + pillarScores.paid) / 2),
    vocation: Math.round((pillarScores.need + pillarScores.paid) / 2),
  };

  const ikigaiIndex = Math.round(
    (pillarScores.love + pillarScores.good + pillarScores.need + pillarScores.paid) / 4
  );
  pillarScores.ikigaiIndex = ikigaiIndex;

  const pathAffinities = {};
  for (const pathId of PATH_IDS) {
    const maxPossible = Math.max(1, eligiblePathScreens[pathId] || 18);
    pathAffinities[pathId] = clamp(Math.round(54 + (netPath[pathId] / maxPossible) * 44), 25, 96);
  }

  const archetypeId = selectArchetype({
    clustersSorted,
    pathAffinities,
    intersections,
    pillarScores,
  });

  const talentStack = {
    frameworkRef: 'WEF Future of Jobs Report 2027 · Cap. 4',
    clusters: clustersSorted,
    crossReferencedWithCompetencies: compBridge.linked,
    competencyAssessmentId: compBridge.assessmentId,
    competencyBand: compBridge.band,
    competencyFitPct: compBridge.overallFitPct,
    verifiedCompetencyStrengths: compBridge.verifiedStrengths,
  };

  return {
    instrumentVersion: INSTRUMENT_VERSION,
    locale,
    pillarScores,
    intersections,
    archetype: archetypeId,
    archetypeMeta: getArchetypeMeta(archetypeId, locale),
    talentStack,
    pathAffinities,
    topSignalsByPillar,
  };
}

module.exports = {
  scoreIkigaiMaxDiff,
  validateAndIndexAnswers,
};
