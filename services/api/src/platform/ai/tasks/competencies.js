// Síntesis ejecutiva ligera de Competencias 2.0 en Claude Haiku (piiLock: true, neutralSpanish: true).
// Nunca altera puntajes ni brechas determinísticas; si el modelo falla o retorna JSON incompleto,
// fusiona con el fallback determinístico del catálogo.
const { complete } = require('../complete');
const { TASKS } = require('../policy');
const {
  getBandCatalog,
  buildFallbackSynthesis,
  normalizeLocale,
} = require('../../../modules/competencies/competencies.catalog');

function parseJsonObject(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No se encontró JSON válido en síntesis de competencias');
  return JSON.parse(match[0]);
}

function normalizeStringArray(arr, fallbackArr, expectedLen = 3) {
  const cleaned = Array.isArray(arr)
    ? arr.map((x) => String(x || '').trim()).filter(Boolean).slice(0, expectedLen)
    : [];
  if (cleaned.length >= expectedLen) return cleaned;
  const merged = [...cleaned];
  for (const fb of fallbackArr || []) {
    if (merged.length >= expectedLen) break;
    if (!merged.includes(fb)) merged.push(fb);
  }
  return merged;
}

function mergeWithFallback(parsed, fallback, scores) {
  const executiveSummary = String(parsed?.executiveSummary || '').trim() || fallback.executiveSummary;
  const strengthsNarrative = String(parsed?.strengthsNarrative || '').trim() || fallback.strengthsNarrative;

  const rawPlan = Array.isArray(parsed?.plan30Days) ? parsed.plan30Days : [];
  const plan30Days = [1, 2, 3, 4].map((weekNum, idx) => {
    const item = rawPlan.find((p) => Number(p?.week) === weekNum) || rawPlan[idx];
    const fb = fallback.plan30Days[idx];
    return {
      week: weekNum,
      focus: String(item?.focus || '').trim() || fb.focus,
      action: String(item?.action || '').trim() || fb.action,
    };
  });

  const byCompetency = {};
  for (const s of scores) {
    const fbComp = fallback.byCompetency[s.id];
    const aiComp = parsed?.byCompetency?.[s.id] || {};
    byCompetency[s.id] = {
      interpretation: String(aiComp.interpretation || '').trim() || fbComp.interpretation,
      actions30Days: normalizeStringArray(aiComp.actions30Days, fbComp.actions30Days, 3),
      starQuestions: normalizeStringArray(aiComp.starQuestions, fbComp.starQuestions, 3),
    };
  }

  return {
    executiveSummary,
    strengthsNarrative,
    nextLevelNarrative: String(parsed?.nextLevelNarrative || '').trim() || fallback.nextLevelNarrative || null,
    plan30Days,
    byCompetency,
  };
}

async function generarSintesisCompetencias(
  {
    band,
    targetBand = null,
    targetReadiness = null,
    locale: rawLocale = 'es',
    targetRole = '',
    targetArea = '',
    scores = [],
    overallFitPct = 0,
    humanCognitiveAvg = 0,
    aiDataAvg = 0,
  },
  ctx = {}
) {
  const locale = normalizeLocale(rawLocale);
  const catalog = getBandCatalog(band);
  const bandLabel = catalog.meta[locale].label;
  const targetCatalog = targetBand && targetReadiness ? getBandCatalog(targetBand) : null;
  const targetBandLabel = targetCatalog ? targetCatalog.meta[locale].label : null;
  const compMap = new Map(catalog.competencies.map((c) => [c.id, c]));

  const fallback = buildFallbackSynthesis({ band, targetBand, scores, overallFitPct, locale });

  const scoreSummaryLines = scores.map((s) => {
    const c = compMap.get(s.id);
    const label = c?.[locale]?.name || s.id;
    return `- ${s.id} (${label}): score=${s.score}/10, expected=${s.expected}/10, gap=${s.gap >= 0 ? '+' : ''}${s.gap}, level=${s.level}`;
  }).join('\n');

  const roleCtx = [targetRole, targetArea].filter(Boolean).join(' · ') || bandLabel;
  const targetJumpBlockEn = targetBandLabel && targetReadiness
    ? `\nCAREER JUMP CONTEXT: The candidate is currently evaluated at ${bandLabel} and targets ${targetBandLabel} (projected readiness: ${targetReadiness.readinessPct}%). Include "nextLevelNarrative": 2 crisp sentences explaining what evidence and leadership shifts they must prove to step up to ${targetBandLabel}.`
    : `\nSet "nextLevelNarrative": null.`;
  const targetJumpBlockEs = targetBandLabel && targetReadiness
    ? `\nCONTEXTO DE SALTO DE NIVEL: El candidato se evaluó en ${bandLabel} pero apunta a ${targetBandLabel} (preparación proyectada: ${targetReadiness.readinessPct}%). Incluye "nextLevelNarrative": 2 oraciones claras explicando qué evidencia y cambios de alcance debe demostrar en entrevistas para dar el salto a ${targetBandLabel}.`
    : `\nDeja "nextLevelNarrative": null.`;

  const prompt = locale === 'en'
    ? `You are a senior career strategist at ELVIA advising a candidate evaluated under the WEF Future of Jobs 2027 competency framework.
Candidate evaluated band (current role level): ${bandLabel}
Target profile context: ${roleCtx}
Overall fit: ${overallFitPct}% | Human/Cognitive avg: ${humanCognitiveAvg}/10 | AI & Data Readiness avg: ${aiDataAvg}/10${targetJumpBlockEn}

DETERMINISTIC SCORES (DO NOT CHANGE OR RECALCULATE NUMBERS):
${scoreSummaryLines}

Generate concise, actionable, executive-level coaching in neutral international corporate English.
Rules:
1. Return ONLY valid JSON (no markdown fences, no commentary).
2. Keep every field crisp so the full JSON stays compact and complete.
3. Never invent past employers, personal identifiers, emails, or URLs.
4. For EVERY competency ID listed above, provide:
   - "interpretation": 1-2 crisp sentences interpreting the score vs benchmark.
   - "actions30Days": exactly 3 practical 30-day development actions.
   - "starQuestions": exactly 3 STAR behavioral interview questions tailored to this competency and gap/strength.

Required JSON schema:
{
  "executiveSummary": "2-3 sentences summarizing fit and strategic focus.",
  "strengthsNarrative": "2 sentences explaining how to leverage top strengths in CV and interviews.",
  "nextLevelNarrative": "2 sentences if jumping to a higher band, otherwise null.",
  "plan30Days": [
    { "week": 1, "focus": "Short topic", "action": "Concrete weekly deliverable" },
    { "week": 2, "focus": "Short topic", "action": "Concrete weekly deliverable" },
    { "week": 3, "focus": "Short topic", "action": "Concrete weekly deliverable" },
    { "week": 4, "focus": "Short topic", "action": "Concrete weekly deliverable" }
  ],
  "byCompetency": {
    "<competencyId>": {
      "interpretation": "...",
      "actions30Days": ["...", "...", "..."],
      "starQuestions": ["...", "...", "..."]
    }
  }
}`
    : `Eres un estratega senior de transición laboral en ELVIA asesorando a un candidato evaluado bajo el marco WEF Future of Jobs 2027.
Banda evaluada (nivel actual): ${bandLabel}
Contexto de rol objetivo: ${roleCtx}
Ajuste global: ${overallFitPct}% | Promedio Humano/Cognitivo: ${humanCognitiveAvg}/10 | Promedio AI & Data Readiness: ${aiDataAvg}/10${targetJumpBlockEs}

PUNTAJES DETERMINÍSTICOS (NO ALTERES NI RECALCULES CIFRAS):
${scoreSummaryLines}

Genera coaching ejecutivo, concreto y cercano en español neutro de Hispanoamérica (tuteo "tú", cero voseo, cero "vosotros").
Reglas:
1. Responde ÚNICAMENTE con JSON válido (sin bloques markdown ni texto adicional).
2. Mantén cada campo conciso para garantizar un JSON completo y limpio.
3. No inventes empresas previas, nombres propios, correos ni URLs.
4. Para CADA competencia listada arriba incluye:
   - "interpretation": 1-2 oraciones claras interpretando su puntaje frente al valor esperado.
   - "actions30Days": exactamente 3 acciones concretas ejecutables en 30 días.
   - "starQuestions": exactamente 3 preguntas de entrevista conductual STAR adaptadas a esa competencia y su brecha/fortaleza.

Estructura JSON exacta:
{
  "executiveSummary": "2-3 oraciones resumiendo ajuste a banda y foco prioritario.",
  "strengthsNarrative": "2 oraciones sobre cómo capitalizar las principales fortalezas en CV y entrevistas.",
  "nextLevelNarrative": "2 oraciones si hay salto a banda objetivo superior, o null.",
  "plan30Days": [
    { "week": 1, "focus": "Tema corto", "action": "Acción concreta semanal" },
    { "week": 2, "focus": "Tema corto", "action": "Acción concreta semanal" },
    { "week": 3, "focus": "Tema corto", "action": "Acción concreta semanal" },
    { "week": 4, "focus": "Tema corto", "action": "Acción concreta semanal" }
  ],
  "byCompetency": {
    "<competencyId>": {
      "interpretation": "...",
      "actions30Days": ["...", "...", "..."],
      "starQuestions": ["...", "...", "..."]
    }
  }
}`;

  const rawText = await complete({
    task: TASKS.COMPETENCY_SYNTHESIS,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 1800,
    temperature: 0.3,
    tenant: ctx.tenant,
    locale,
  });

  const parsed = parseJsonObject(rawText);
  return mergeWithFallback(parsed, fallback, scores);
}

module.exports = {
  generarSintesisCompetencias,
  mergeWithFallback,
};
