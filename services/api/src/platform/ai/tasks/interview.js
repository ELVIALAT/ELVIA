// Tasks de entrevista.
// - generarPreguntasEntrevista: lleva cv_base (CV crudo) → PII-lock a Claude Haiku.
// - evaluarEntrevista: lleva cv_base para sugerir logros reales del CV → PII-lock a Claude Sonnet.
// - analizarEntornoEntrevista: evalúa 1 fotograma efímero (opt-in, sin almacenamiento) → PII-lock a Claude Haiku Vision.
const { complete } = require('../complete');
const { TASKS } = require('../policy');

// ── Genera preguntas de entrevista (EXTRACCIÓN/GEN, PII-lock por cv_base) ────
async function generarPreguntasEntrevista({ empresa, cargo, entrevistador, descripcion, numPreguntas, cv_base }, ctx = {}) {
  const tecnicas = Math.ceil(numPreguntas * 0.5);
  const soft = numPreguntas - tecnicas;

  const cvSection = cv_base
    ? `\nCV del candidato (úsalo para personalizar las preguntas a su experiencia real):\n${cv_base.substring(0, 3000)}\n`
    : '';

  const prompt = `Eres un experto en procesos de selección en LATAM. Genera exactamente ${numPreguntas} preguntas de entrevista para el siguiente perfil:

Empresa: ${empresa}
Cargo: ${cargo}
Tipo de entrevistador: ${entrevistador}
Descripción de la vacante: ${descripcion || 'No proporcionada'}${cvSection}

DISTRIBUCIÓN OBLIGATORIA:
- ${tecnicas} preguntas técnicas (conocimientos, experiencia, habilidades del cargo)
- ${soft} preguntas de soft skills (liderazgo, trabajo en equipo, manejo de conflictos, etc.)

REGLAS:
- Las preguntas deben ser abiertas (no sí/no)
- Adapta la dificultad al nivel del cargo
- Si el entrevistador es Headhunter, enfócate más en logros y propuesta de valor
- Si es HR, incluye preguntas de cultura y motivación
- Si es Hiring Manager, enfócate en habilidades técnicas y casos prácticos
- Las preguntas deben ser en español

Responde ÚNICAMENTE con un JSON array con este formato exacto (sin texto extra):
[
  { "id": 1, "pregunta": "...", "tipo": "tecnica" },
  { "id": 2, "pregunta": "...", "tipo": "soft" }
]`;

  const text = await complete({
    task: TASKS.INTERVIEW_PREGUNTAS,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 1500,
    tenant: ctx.tenant,
  });

  const jsonMatch = text.trim().match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('No se pudo parsear las preguntas');
  return JSON.parse(jsonMatch[0]);
}

// ── Evalúa las respuestas de la entrevista (PREMIUM + coaching conectado al CV, PII-lock) ──
async function evaluarEntrevista({ empresa, cargo, entrevistador, preguntas, respuestas, feedbackPorPregunta, cv_base }, ctx = {}) {
  const pares = preguntas.map((p, i) => {
    const tipo = typeof p === 'object' && p?.tipo ? p.tipo : 'general';
    const texto = typeof p === 'string' ? p : (p?.pregunta || '');
    return `P${i + 1} [${tipo}]: ${texto}\nR: ${respuestas[i] || '(sin respuesta)'}`;
  }).join('\n\n');

  const tieneCv = Boolean(cv_base && String(cv_base).trim().length > 20);
  const cvSection = tieneCv
    ? `\nCV REAL DEL CANDIDATO (úsalo SOLO para el campo "referencia_cv" de cada pregunta; cita únicamente empresas, roles, proyectos o logros que aparezcan literalmente aquí — jamás inventes datos ni métricas):\n${String(cv_base).trim().substring(0, 3500)}\n`
    : '';

  const esPreguntaUnica = feedbackPorPregunta && preguntas.length === 1;
  const reglaReferenciaCv = tieneCv
    ? 'En "referencia_cv" indica en 1-2 oraciones concretas qué experiencia, rol, proyecto o logro real de su CV podría haber usado como ejemplo STAR para responder mucho mejor esta pregunta (o qué métrica adicional de su CV elevaría la respuesta). Cita solo hechos reales del CV proporcionado.'
    : 'Como no se proporcionó CV, deja "referencia_cv": "".';

  if (esPreguntaUnica) {
    const p0 = preguntas[0];
    const textoP0 = typeof p0 === 'string' ? p0 : (p0?.pregunta || '');
    const promptUnica = `Eres un experto evaluador de entrevistas ejecutivas en LATAM. Evalúa de forma concisa, empática y accionable esta única respuesta de entrevista:

Cargo: ${cargo} en ${empresa}
Tipo de entrevistador: ${entrevistador}${cvSection}

PREGUNTA Y RESPUESTA:
${pares}

REGLAS:
- Califica del 1 al 5 según profundidad, estructura (ej. STAR), métricas y pertinencia al cargo.
- Da un comentario claro y constructivo en 2-3 oraciones.
- ${reglaReferenciaCv}

Responde ÚNICAMENTE con este JSON válido (sin texto adicional ni markdown):
{
  "detalle": [
    {
      "id": 1,
      "pregunta": ${JSON.stringify(textoP0)},
      "calificacion": <1-5>,
      "comentario": "<feedback específico y constructivo en 2-3 oraciones>",
      "referencia_cv": "<experiencia o logro real de su CV que debió mencionar aquí, o cadena vacía si no hubo CV>"
    }
  ]
}`;

    const textUnica = await complete({
      task: TASKS.INTERVIEW_EVALUAR,
      messages: [{ role: 'user', content: promptUnica }],
      maxTokens: 1200,
      tenant: ctx.tenant,
    });

    const cleanedUnica = textUnica.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    const matchUnica = cleanedUnica.match(/\{[\s\S]*\}/);
    if (!matchUnica) throw new Error('No se pudo parsear el feedback de la pregunta');
    return JSON.parse(matchUnica[0]);
  }

  const prompt = `Eres un experto evaluador de entrevistas ejecutivas en LATAM. Evalúa con rigor empático y accionable las respuestas de esta entrevista:

Cargo: ${cargo} en ${empresa}
Tipo de entrevistador: ${entrevistador}${cvSection}

PREGUNTAS Y RESPUESTAS:
${pares}

Evalúa las respuestas en estas 4 áreas:
- SECCIÓN 1: PRESENTACIÓN PERSONAL (¿El candidato se presentó bien? ¿Comunicó con claridad?)
- SECCIÓN 2: CASOS Y LOGROS (¿Usó ejemplos concretos y métricas? ¿Demostró impacto?)
- SECCIÓN 3: HABILIDADES TÉCNICAS (¿Demostró competencias para el cargo? ¿Profundidad técnica?)
- SECCIÓN 4: CIERRE Y PREGUNTAS (¿Cerró bien la entrevista? ¿Hizo preguntas inteligentes?)

REGLA PARA "detalle":
- Incluye 1 elemento en "detalle" por cada pregunta evaluada (en el mismo orden).
- ${reglaReferenciaCv}

Responde ÚNICAMENTE con este JSON válido (sin texto adicional ni markdown):
{
  "puntuacion": <0-100>,
  "resumen": "<párrafo de 2-3 oraciones con evaluación general>",
  "secciones": [
    {
      "titulo": "Presentación Personal",
      "puntuacion": <0-10>,
      "feedback": "<feedback específico de 2-3 oraciones>",
      "fortalezas": ["<fortaleza 1>", "<fortaleza 2>"],
      "areas_mejora": ["<mejora 1>", "<mejora 2>"]
    },
    {
      "titulo": "Casos y Logros",
      "puntuacion": <0-10>,
      "feedback": "<feedback>",
      "fortalezas": [],
      "areas_mejora": []
    },
    {
      "titulo": "Habilidades Técnicas",
      "puntuacion": <0-10>,
      "feedback": "<feedback>",
      "fortalezas": [],
      "areas_mejora": []
    },
    {
      "titulo": "Cierre y Preguntas",
      "puntuacion": <0-10>,
      "feedback": "<feedback>",
      "fortalezas": [],
      "areas_mejora": []
    }
  ],
  "recomendaciones": ["<recomendación práctica 1>", "<recomendación 2>", "<recomendación 3>"],
  "detalle": [
    {
      "id": <número>,
      "pregunta": "<pregunta>",
      "calificacion": <1-5>,
      "comentario": "<feedback específico y constructivo>",
      "referencia_cv": "<experiencia o logro específico de su CV que debió mencionar aquí, o cadena vacía si no hubo CV>"
    }
  ]
}`;

  const text = await complete({
    task: TASKS.INTERVIEW_EVALUAR,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 4500,
    tenant: ctx.tenant,
  });

  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No se pudo parsear la evaluación');
  return JSON.parse(jsonMatch[0]);
}

// ── Evalúa entorno de videollamada (fondo, iluminación, encuadre) sobre 1 frame efímero ──
async function analizarEntornoEntrevista({ imageBase64, mediaType = 'image/jpeg', metricasLocales = null }, ctx = {}) {
  const contextoSensores = metricasLocales
    ? `\nLecturas técnicas del dispositivo del candidato:\n- Ruido ambiental estimado: ${metricasLocales.estadoRuido || 'no medido'} (${metricasLocales.nivelRuidoDb ?? 'N/D'} dBFS)\n- Iluminación estimada: ${metricasLocales.estadoLuz || 'no medida'} (brillo ${metricasLocales.brillo ?? 'N/D'}/255, contraluz: ${metricasLocales.contraluz ? 'sí' : 'no'})\n`
    : '';

  const systemPrompt =
    'Eres un coach empático de entrevistas por videollamada en ELVIA® para LATAM. ' +
    'Tu tarea es evaluar ÚNICAMENTE condiciones técnicas del entorno de videollamada: fondo visible, iluminación, encuadre de cámara y (si hay lectura) ruido ambiental. ' +
    'PROHIBIDO comentar sobre apariencia física, rasgos personales, edad, género, etnia o peso. ' +
    'Sé breve, práctico, respetuoso y constructivo en español neutro.';

  const userPrompt = `Analiza este fotograma de prueba antes de una entrevista virtual y da recomendaciones concretas para proyectar presencia ejecutiva.${contextoSensores}

Responde ÚNICAMENTE con este JSON válido (sin texto adicional):
{
  "estado_general": "excelente" | "bueno" | "mejorable",
  "resumen": "<1 oración empática resumiendo cómo se ve el entorno de videollamada>",
  "items": [
    { "categoria": "Fondo", "estado": "ok" | "atencion" | "mejorar", "sugerencia": "<observación concreta sobre el fondo y si conviene desenfoque/fondo virtual o acomodar algo>" },
    { "categoria": "Iluminación", "estado": "ok" | "atencion" | "mejorar", "sugerencia": "<observación sobre luz frontal, sombras o contraluz>" },
    { "categoria": "Encuadre", "estado": "ok" | "atencion" | "mejorar", "sugerencia": "<observación sobre altura de cámara, distancia y centrado>" }
  ]
}`;

  const text = await complete({
    task: TASKS.INTERVIEW_ENTORNO,
    system: systemPrompt,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: mediaType,
              data: imageBase64,
            },
          },
          { type: 'text', text: userPrompt },
        ],
      },
    ],
    maxTokens: 550,
    temperature: 0.2,
    tenant: ctx.tenant,
  });

  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No se pudo parsear el análisis de entorno');
  return normalizeEnvironmentAnalysis(JSON.parse(jsonMatch[0]));
}

const ESTADO_GENERAL_MAP = {
  excelente: 'excelente',
  excellent: 'excelente',
  great: 'excelente',
  optimal: 'excelente',
  bueno: 'bueno',
  good: 'bueno',
  mejorable: 'mejorable',
  improvable: 'mejorable',
  needs_improvement: 'mejorable',
  'needs improvement': 'mejorable',
  fair: 'mejorable',
  poor: 'mejorable',
};

const ITEM_ESTADO_MAP = {
  ok: 'ok',
  good: 'ok',
  excellent: 'ok',
  atencion: 'atencion',
  attention: 'atencion',
  warning: 'atencion',
  fair: 'atencion',
  caution: 'atencion',
  mejorar: 'mejorar',
  improve: 'mejorar',
  fix: 'mejorar',
  needs_improvement: 'mejorar',
  'needs improvement': 'mejorar',
  poor: 'mejorar',
};

function stripAccentsLower(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeEnvironmentAnalysis(parsed) {
  if (!parsed || typeof parsed !== 'object') return parsed;
  const normalizedGeneral = ESTADO_GENERAL_MAP[stripAccentsLower(parsed.estado_general)];
  const estado_general = normalizedGeneral || parsed.estado_general || 'bueno';
  const items = Array.isArray(parsed.items)
    ? parsed.items.map((item) => {
        if (!item || typeof item !== 'object') return item;
        const normalizedItem = ITEM_ESTADO_MAP[stripAccentsLower(item.estado)];
        return {
          ...item,
          estado: normalizedItem || item.estado || 'ok',
        };
      })
    : parsed.items;
  return { ...parsed, estado_general, items };
}

module.exports = { generarPreguntasEntrevista, evaluarEntrevista, analizarEntornoEntrevista };
