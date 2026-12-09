// Catálogo unificado de Competencias 2.0 (WEF Future of Jobs Report 2027 · Caps. 3-5)
// 4 bandas mapeadas a NIVELES_CARGO con 7 competencias núcleo cada una (5 cognitivas/humanas + 2 AI & Data).
const ic = require('./catalog/ic');
const supervisor = require('./catalog/supervisor');
const manager = require('./catalog/manager');
const director = require('./catalog/director');

const BANDS = { ic, supervisor, manager, director };
const BAND_IDS = ['ic', 'supervisor', 'manager', 'director'];

const ROLE_TO_BAND = {
  'Asesor externo': 'ic',
  'Analista': 'ic',
  'Asistente': 'ic',
  'Jefe': 'supervisor',
  'Coordinador': 'supervisor',
  'Gerente': 'manager',
  'Director': 'director',
  'C-Level': 'director',
};

const BAND_PRIORITY = {
  director: 4,
  manager: 3,
  supervisor: 2,
  ic: 1,
};

function normalizeLocale(raw) {
  return String(raw || '').toLowerCase().startsWith('en') ? 'en' : 'es';
}

function mapRoleLevelsToBand(nivelesCargo = []) {
  const list = Array.isArray(nivelesCargo) ? nivelesCargo : [nivelesCargo];
  let bestBand = 'ic';
  let bestPriority = 0;

  for (const raw of list) {
    const key = String(raw || '').trim();
    const mapped = ROLE_TO_BAND[key];
    if (mapped && BAND_PRIORITY[mapped] > bestPriority) {
      bestBand = mapped;
      bestPriority = BAND_PRIORITY[mapped];
    }
  }
  return bestBand;
}

function getBandCatalog(band) {
  const catalog = BANDS[band];
  if (!catalog) {
    const err = new Error(`Banda de perfil no válida: ${band}`);
    err.status = 400;
    throw err;
  }
  return catalog;
}

function getPublicInstrument(band, rawLocale = 'es') {
  const locale = normalizeLocale(rawLocale);
  const catalog = getBandCatalog(band);

  const bands = BAND_IDS.map((id) => {
    const b = BANDS[id];
    const m = b.meta[locale];
    return {
      id: b.id,
      label: m.label,
      shortLabel: m.shortLabel,
      rolesHint: m.rolesHint,
      description: m.description,
      roleLevels: b.roleLevels,
    };
  });

  const competencies = catalog.competencies.map((c) => ({
    id: c.id,
    category: c.category,
    expected: c.expected,
    wefRef: c.wefRef,
    powerSkillTag: c.powerSkillTag,
    name: c[locale].name,
    shortName: c[locale].shortName,
    definition: c[locale].definition,
  }));

  // Payload ciego: sin weights ni competencyId expuestos al cliente durante el test.
  const sjt = catalog.sjt.map((item, idx) => ({
    id: item.id,
    index: idx + 1,
    scenario: item[locale].scenario,
    options: Object.entries(item[locale].options).map(([key, text]) => ({ key, text })),
  }));

  const ipsativeBlocks = catalog.ipsativeBlocks.map((block, idx) => ({
    id: block.id,
    index: idx + 1,
    items: block.items.map((it) => ({
      key: it.key,
      text: it[locale],
    })),
  }));

  return {
    band: catalog.id,
    instrumentVersion: catalog.instrumentVersion,
    locale,
    estimatedMinutes: '8–10',
    bandMeta: catalog.meta[locale],
    bands,
    competencies,
    sjt,
    ipsativeBlocks,
  };
}

function buildFallbackSynthesis({ band, targetBand = null, scores = [], overallFitPct = 0, locale: rawLocale = 'es' }) {
  const locale = normalizeLocale(rawLocale);
  const catalog = getBandCatalog(band);
  const compMap = new Map(catalog.competencies.map((c) => [c.id, c]));
  const hasJump = Boolean(targetBand && BANDS[targetBand] && BAND_PRIORITY[targetBand] > BAND_PRIORITY[band]);
  const targetCatalog = hasJump ? getBandCatalog(targetBand) : null;

  const sortedByGap = [...scores].sort((a, b) => a.gap - b.gap);
  const topStrengths = [...scores]
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 2)
    .map((s) => compMap.get(s.id)?.[locale]?.shortName || s.id);
  const topGaps = sortedByGap
    .filter((s) => s.gap < 0)
    .slice(0, 2)
    .map((s) => compMap.get(s.id)?.[locale]?.shortName || s.id);

  const byCompetency = {};
  for (const s of scores) {
    const def = compMap.get(s.id);
    if (!def) continue;
    const loc = def[locale];
    byCompetency[s.id] = {
      interpretation: loc.fallbackInterpretation,
      actions30Days: [...loc.fallbackActions30Days],
      starQuestions: [...loc.fallbackStarQuestions],
    };
  }

  const gapNamesEs = topGaps.length ? topGaps.join(' y ') : 'profundización de casos ejecutivos';
  const gapNamesEn = topGaps.length ? topGaps.join(' and ') : 'executive case articulation';
  const bandLabel = catalog.meta[locale].label;
  const targetLabel = targetCatalog ? targetCatalog.meta[locale].label : '';

  const nextLevelNarrative = hasJump
    ? (locale === 'en'
        ? `To bridge from ${bandLabel} to ${targetLabel}, focus interview stories and weekly deliverables on broader scope, cross-team trade-offs, and quantified impact aligned with ${targetLabel} expectations.`
        : `Para dar el salto de ${bandLabel} hacia ${targetLabel}, enfoca tus logros e historias STAR en decisiones de mayor alcance, impacto transversal y gobierno de indicadores propio de ${targetLabel}.`)
    : null;

  if (locale === 'en') {
    return {
      executiveSummary: `Your objective competency profile shows a ${overallFitPct}% fit against the ${bandLabel} benchmark (WEF 2027). Your most reliable anchors are ${topStrengths.join(' and ')}, while targeted 30-day practice in ${gapNamesEn} will strengthen your market readiness.`,
      strengthsNarrative: `Standout anchors include ${topStrengths.join(' and ')}. Lead your CV achievements and interview stories with quantified evidence in these dimensions.`,
      nextLevelNarrative,
      plan30Days: [
        { week: 1, focus: topGaps[0] || topStrengths[0], action: (byCompetency[sortedByGap[0]?.id]?.actions30Days?.[0]) || 'Document two quantified STAR stories tied to your highest-priority gap.' },
        { week: 2, focus: topGaps[1] || topStrengths[1], action: (byCompetency[sortedByGap[1]?.id]?.actions30Days?.[0]) || 'Apply structured decision and metric verification checks in your weekly deliverables.' },
        { week: 3, focus: 'AI & Data Readiness', action: 'Run one verified AI/data workflow practice case with human quality sign-off and clear business metrics.' },
        { week: 4, focus: 'Interview Simulation', action: 'Complete a targeted simulation in the Interview Simulator focusing on your top two gap questions using STAR.' },
      ],
      byCompetency,
    };
  }

  return {
    executiveSummary: `Tu perfil objetivo muestra un ajuste global de ${overallFitPct}% respecto al referente ${bandLabel} (WEF 2027). Tus pilares más sólidos son ${topStrengths.join(' y ')}, mientras que enfocar las próximas cuatro semanas en ${gapNamesEs} elevará tu competitividad en entrevistas.`,
    strengthsNarrative: `Destacas con mayor consistencia en ${topStrengths.join(' y ')}. Posiciona ejemplos cuantificables de estas competencias en tu CV y en las primeras preguntas de entrevista.`,
    nextLevelNarrative,
    plan30Days: [
      { week: 1, focus: topGaps[0] || topStrengths[0], action: (byCompetency[sortedByGap[0]?.id]?.actions30Days?.[0]) || 'Documenta dos historias STAR cuantificadas vinculadas a tu brecha prioritaria.' },
      { week: 2, focus: topGaps[1] || topStrengths[1], action: (byCompetency[sortedByGap[1]?.id]?.actions30Days?.[0]) || 'Aplica verificaciones explícitas de supuestos y métricas en un entregable real esta semana.' },
      { week: 3, focus: 'IA y Datos (WEF 2027)', action: 'Ejecuta un caso práctico de IA o análisis de datos con verificación humana de calidad, privacidad e impacto.' },
      { week: 4, focus: 'Simulación STAR', action: 'Practica en el Simulador de Entrevistas las preguntas STAR de tus dos brechas prioritarias para consolidar narrativa.' },
    ],
    byCompetency,
  };
}

module.exports = {
  BANDS,
  BAND_IDS,
  BAND_PRIORITY,
  ROLE_TO_BAND,
  normalizeLocale,
  mapRoleLevelsToBand,
  getBandCatalog,
  getPublicInstrument,
  buildFallbackSynthesis,
};
