// Síntesis ejecutiva ligera de Ikigai 2.0 en Claude Haiku (piiLock: true, neutralSpanish: true).
// Nunca altera puntajes MaxDiff ni el Talent Stack determinístico; si el modelo falla o retorna JSON incompleto,
// fusiona de manera segura con buildFallbackIkigaiSynthesis.
const { complete } = require('../complete');
const { TASKS } = require('../policy');
const {
  normalizeLocale,
  getArchetypeMeta,
  buildFallbackIkigaiSynthesis,
} = require('../../../modules/assessments/ikigai.catalog');

function parseJsonObject(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No se encontró JSON válido en síntesis de Ikigai 2.0');
  return JSON.parse(match[0]);
}

function mergeIkigaiSynthesis(parsed, fallback) {
  const keys = ['ikigai_amas', 'ikigai_bueno', 'ikigai_necesita', 'ikigai_pagar'];
  const quadrantDrafts = {};
  const triggerQuestions = {};

  for (const k of keys) {
    const rawDraft = String(parsed?.quadrantDrafts?.[k] || '').trim();
    quadrantDrafts[k] = rawDraft.length >= 60 ? rawDraft : fallback.quadrantDrafts[k];
    const rawTrigger = String(parsed?.triggerQuestions?.[k] || '').trim();
    triggerQuestions[k] = rawTrigger.length >= 20 ? rawTrigger : fallback.triggerQuestions[k];
  }

  const rawRoutes = Array.isArray(parsed?.careerRoutes) ? parsed.careerRoutes : [];
  const careerRoutes = fallback.careerRoutes.map((fbRoute) => {
    const found = rawRoutes.find((r) => r?.type === fbRoute.type);
    return {
      type: fbRoute.type,
      affinityPct: fbRoute.affinityPct,
      title: String(found?.title || '').trim() || fbRoute.title,
      rationale: String(found?.rationale || '').trim() || fbRoute.rationale,
      nextAction: String(found?.nextAction || '').trim() || fbRoute.nextAction,
    };
  });

  return {
    executiveInsight: String(parsed?.executiveInsight || '').trim() || fallback.executiveInsight,
    quadrantDrafts,
    triggerQuestions,
    careerRoutes,
  };
}

async function generarSintesisIkigai(
  {
    pillarScores = {},
    intersections = {},
    archetype = 'strategic_architect',
    topSignalsByPillar = {},
    talentStack = {},
    pathAffinities = {},
    userProfileContext = {},
    locale: rawLocale = 'es',
  },
  ctx = {}
) {
  const locale = normalizeLocale(rawLocale);
  const arch = getArchetypeMeta(archetype, locale);
  const fallback = buildFallbackIkigaiSynthesis({
    pillarScores,
    intersections,
    archetypeId: arch.id,
    topSignalsByPillar,
    talentStack,
    pathAffinities,
    locale,
  });

  const clustersText = (talentStack?.clusters || [])
    .map((c) => `${c.id}: ${c.score}% (${(c.topTraits || []).join(', ')})`)
    .join(' | ');

  const roleCtx = [
    ...(Array.isArray(userProfileContext?.niveles_cargo) ? userProfileContext.niveles_cargo : []),
    ...(Array.isArray(userProfileContext?.areas) ? userProfileContext.areas : []),
  ]
    .filter(Boolean)
    .slice(0, 6)
    .join(', ') || (locale === 'en' ? 'Senior / Mid-level professional' : 'Profesional en transición');

  const compStrengths = (talentStack?.verifiedCompetencyStrengths || []).slice(0, 4).join(', ');

  const prompt = locale === 'en'
    ? `You are ELVIA's executive career strategist helping a professional transform their MaxDiff Ikigai 2.0 results into an authentic first-person reflection (not replacing their critical thinking).
Profile context (industries/roles): ${roleCtx}
Verified competency strengths (if any): ${compStrengths || 'not yet evaluated'}
Archetype: ${arch.name} — ${arch.tagline}
Deterministic Pillar Scores (0-100): Love=${pillarScores.love}, GoodAt=${pillarScores.good}, WorldNeeds=${pillarScores.need}, PaidFor=${pillarScores.paid}, IkigaiIndex=${pillarScores.ikigaiIndex}
Intersections: Passion=${intersections.passion}, Mission=${intersections.mission}, Profession=${intersections.profession}, Vocation=${intersections.vocation}
WEF 2027 Talent Stack: ${clustersText}
Top MaxDiff signals chosen most often:
- Love: ${(topSignalsByPillar.love || []).join('; ')}
- GoodAt: ${(topSignalsByPillar.good || []).join('; ')}
- WorldNeeds: ${(topSignalsByPillar.need || []).join('; ')}
- PaidFor: ${(topSignalsByPillar.paid || []).join('; ')}
Path affinities (%): corporate=${pathAffinities.corporate}, consulting=${pathAffinities.consulting}, entrepreneurship=${pathAffinities.entrepreneurship}

Rules:
1. Return ONLY valid JSON (no markdown fences, no commentary).
2. Write in crisp, empathetic, neutral executive English. Never invent employers, names, emails, or URLs.
3. Each draft in "quadrantDrafts" must be written in FIRST PERSON ("I ..."), 140-240 characters, editable as a starting point.
4. Each "triggerQuestions" entry must be 1 sharp coaching question prompting deeper personal reflection.
5. Provide 3 concrete careerRoutes (types: "corporate", "consulting", "entrepreneurship").

Required JSON schema:
{
  "executiveInsight": "2 sentences synthesizing their archetype and WEF 2027 Talent Stack.",
  "quadrantDrafts": {
    "ikigai_amas": "...",
    "ikigai_bueno": "...",
    "ikigai_necesita": "...",
    "ikigai_pagar": "..."
  },
  "triggerQuestions": {
    "ikigai_amas": "...",
    "ikigai_bueno": "...",
    "ikigai_necesita": "...",
    "ikigai_pagar": "..."
  },
  "careerRoutes": [
    { "type": "corporate", "title": "...", "rationale": "...", "nextAction": "..." },
    { "type": "consulting", "title": "...", "rationale": "...", "nextAction": "..." },
    { "type": "entrepreneurship", "title": "...", "rationale": "...", "nextAction": "..." }
  ]
}`
    : `Eres el estratega de transición laboral de ELVIA ayudando a un profesional a convertir su test MaxDiff Ikigai 2.0 en una reflexión personal auténtica (sin sustituir su criterio propio).
Contexto de perfil (niveles/áreas): ${roleCtx}
Fortalezas verificadas en Competencias 2.0: ${compStrengths || 'aún sin evaluar'}
Arquetipo asignado: ${arch.name} — ${arch.tagline}
Puntajes determinísticos (0-100): Amas=${pillarScores.love}, Destacas=${pillarScores.good}, MundoNecesita=${pillarScores.need}, PaganBien=${pillarScores.paid}, Índice=${pillarScores.ikigaiIndex}
Intersecciones: Pasión=${intersections.passion}, Misión=${intersections.mission}, Profesión=${intersections.profession}, Vocación=${intersections.vocation}
Talent Stack WEF 2027: ${clustersText}
Señales MaxDiff elegidas como "Más conmigo":
- Lo que amas: ${(topSignalsByPillar.love || []).join('; ')}
- En lo que destacas: ${(topSignalsByPillar.good || []).join('; ')}
- Lo que el mundo necesita: ${(topSignalsByPillar.need || []).join('; ')}
- Por lo que te pagan: ${(topSignalsByPillar.paid || []).join('; ')}
Afinidad de rutas (%): empleo corporativo=${pathAffinities.corporate}, consultoría=${pathAffinities.consulting}, emprendimiento=${pathAffinities.entrepreneurship}

Reglas:
1. Responde ÚNICAMENTE con JSON válido (sin markdown ni texto extra).
2. Usa español neutro de Hispanoamérica (tuteo "tú", cero voseo, cero "vosotros"). Nunca inventes empresas, nombres, correos ni URLs.
3. Cada borrador en "quadrantDrafts" debe estar en PRIMERA PERSONA (140-240 caracteres) listo para editar y personalizar.
4. Cada pregunta en "triggerQuestions" debe ser 1 pregunta detonadora profunda para que cuestione y haga suyo su Ikigai.
5. Incluye las 3 rutas en "careerRoutes" (types: "corporate", "consulting", "entrepreneurship").

Estructura JSON exacta:
{
  "executiveInsight": "2 oraciones integrando arquetipo y Talent Stack WEF 2027.",
  "quadrantDrafts": {
    "ikigai_amas": "...",
    "ikigai_bueno": "...",
    "ikigai_necesita": "...",
    "ikigai_pagar": "..."
  },
  "triggerQuestions": {
    "ikigai_amas": "...",
    "ikigai_bueno": "...",
    "ikigai_necesita": "...",
    "ikigai_pagar": "..."
  },
  "careerRoutes": [
    { "type": "corporate", "title": "...", "rationale": "...", "nextAction": "..." },
    { "type": "consulting", "title": "...", "rationale": "...", "nextAction": "..." },
    { "type": "entrepreneurship", "title": "...", "rationale": "...", "nextAction": "..." }
  ]
}`;

  const rawText = await complete({
    task: TASKS.IKIGAI_SYNTHESIS,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 1400,
    temperature: 0.35,
    tenant: ctx.tenant,
    locale,
  });

  const parsed = parseJsonObject(rawText);
  return mergeIkigaiSynthesis(parsed, fallback);
}

module.exports = {
  generarSintesisIkigai,
  mergeIkigaiSynthesis,
};
