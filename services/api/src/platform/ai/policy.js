// Tabla de política de routing de IA — fuente única de verdad de qué provider/modelo
// atiende cada tarea y qué tareas están bloqueadas a Claude por PII.
//
// Estrategia de aterrizaje = HÍBRIDO POR PII:
//   - piiLock:true  → SIEMPRE Claude (CV crudo / extracción de contacto). Nunca DeepSeek, ni por config.
//   - piiLock:false → provider configurable (DeepSeek hoy = comportamiento actual de prod).
//
// claudeModel = tier a usar CUANDO corre en Claude ('sonnet' premium | 'haiku' extracción/chat).
//
// CÓMO FLIPEAR el bulk no-PII a Claude (sin tocar código):
//   - Global:    AI_NONPII_PROVIDER=claude  (OBLIGATORIO en producción B2B / clientes enterprise
//                con cláusulas de subprocesadores o SCCs, para operar 100% sobre Anthropic Claude
//                con cero egreso hacia DeepSeek).
//   - Por tarea: agregar `provider: 'claude'` a la fila correspondiente.

const MODELS = {
  sonnet: process.env.CLAUDE_MODEL || 'claude-sonnet-4-6',
  haiku: process.env.CLAUDE_MODEL_FAST || 'claude-haiku-4-5-20251001',
};
const MODEL_DEEPSEEK = process.env.DEEPSEEK_MODEL || 'deepseek-v4-flash'; // deepseek-chat deprecado 2026-07-24
const NONPII_PROVIDER = process.env.AI_NONPII_PROVIDER || 'deepseek';

const TASKS = {
  HR_ASSISTANT: 'hr.assistant',
  HR_EXIT_PULSE_SYNTHESIS: 'hr.exitPulseSynthesis',
  SUPPORT_L1_TRIAGE: 'support.l1Triage',
  SUPPORT_L2_COPILOT: 'support.l2Copilot',
  MARKETING_CONTENT_FACTORY: 'marketing.contentFactory',
  MARKETING_CREATIVE_DIRECTOR: 'marketing.creativeDirector',
  CV_OPTIMIZE: 'cv.optimize',
  CV_MATCH: 'cv.match',
  CV_CARTA: 'cv.carta',
  CV_RESUMEN_OPTIMIZAR: 'cv.resumen.optimizar',
  CV_RESUMEN_FUSIONAR: 'cv.resumen.fusionar',
  CV_DESCRIPCION_EXP: 'cv.descripcionExp',
  CV_CORREGIR_PROYECTO: 'cv.corregirProyecto',
  CV_INFOGRAFIA: 'cv.infografia',
  CV_EXTRACT_PROFILE: 'cv.extractProfile',
  INTERVIEW_PREGUNTAS: 'interview.preguntas',
  INTERVIEW_EVALUAR: 'interview.evaluar',
  INTERVIEW_ENTORNO: 'interview.entorno',
  LINKEDIN_ANALIZAR: 'linkedin.analizar',
  LINKEDIN_EXTRAER: 'linkedin.extraer',
  MENTOR_CHAT: 'mentor.chat',
  JOBS_COMPAT: 'jobs.compatibility',
  JOBS_CLEAN: 'jobs.cleanDescription',
  JOBS_FILTER: 'jobs.filterRelevance',
  ENTREPRENEURSHIP_CONSULTING: 'entrepreneurship.consultingPlan',
  ENTREPRENEURSHIP_FRACTIONAL: 'entrepreneurship.fractionalOffer',
  COMPETENCY_SYNTHESIS: 'competency.synthesis',
  IKIGAI_SYNTHESIS: 'ikigai.synthesis',
  SALARY_NEGOTIATION_BRIEF: 'salary.negotiationBrief',
  GUARDIAN_ERROR_TRIAGE: 'guardian.errorTriage',
};

// piiLock=true → Claude-lock (privacidad). claudeModel = tier en Claude.
const POLICY = {
  [TASKS.HR_ASSISTANT]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  [TASKS.HR_EXIT_PULSE_SYNTHESIS]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  [TASKS.SUPPORT_L1_TRIAGE]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  [TASKS.SUPPORT_L2_COPILOT]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  [TASKS.MARKETING_CONTENT_FACTORY]: { claudeModel: 'sonnet', piiLock: true, neutralSpanish: true },
  [TASKS.MARKETING_CREATIVE_DIRECTOR]: { claudeModel: 'sonnet', piiLock: true, neutralSpanish: true },
  // ── PREMIUM con PII (CV crudo) → Sonnet, Claude-lock ──────────────────────
  [TASKS.CV_OPTIMIZE]:          { claudeModel: 'sonnet', piiLock: true },
  [TASKS.CV_MATCH]:             { claudeModel: 'sonnet', piiLock: true },
  [TASKS.CV_CARTA]:             { claudeModel: 'sonnet', piiLock: true },
  // ── EXTRACCIÓN con PII (CV crudo / extrae contacto) → Haiku, Claude-lock ──
  [TASKS.CV_INFOGRAFIA]:        { claudeModel: 'haiku',  piiLock: true },
  [TASKS.CV_EXTRACT_PROFILE]:   { claudeModel: 'haiku',  piiLock: true },
  [TASKS.LINKEDIN_EXTRAER]:     { claudeModel: 'haiku',  piiLock: true },
  [TASKS.INTERVIEW_PREGUNTAS]:  { claudeModel: 'haiku',  piiLock: true }, // lleva cv_base (CV crudo)
  [TASKS.INTERVIEW_EVALUAR]:    { claudeModel: 'sonnet', piiLock: true }, // lleva cv_base para coaching basado en CV
  [TASKS.INTERVIEW_ENTORNO]:    { claudeModel: 'haiku',  piiLock: true }, // fotograma efímero de cámara (opt-in, sin persistencia)
  // ── PREMIUM sin PII → Sonnet (tier objetivo), DeepSeek en aterrizaje ──────
  [TASKS.CV_RESUMEN_OPTIMIZAR]: { claudeModel: 'sonnet', piiLock: false },
  [TASKS.CV_RESUMEN_FUSIONAR]:  { claudeModel: 'sonnet', piiLock: false },
  [TASKS.LINKEDIN_ANALIZAR]:    { claudeModel: 'sonnet', piiLock: false },
  // ── BULK / CHAT sin PII → Haiku (tier objetivo), DeepSeek en aterrizaje ───
  [TASKS.CV_DESCRIPCION_EXP]:   { claudeModel: 'haiku',  piiLock: false },
  [TASKS.CV_CORREGIR_PROYECTO]: { claudeModel: 'haiku',  piiLock: true },
  [TASKS.MENTOR_CHAT]:          { claudeModel: 'haiku',  piiLock: false, neutralSpanish: true },
  // ── Jobs (búsqueda/compatibilidad de vacantes) ───────────────────────────
  [TASKS.JOBS_COMPAT]:          { claudeModel: 'haiku',  piiLock: true },  // cvText = PII → Claude Haiku
  [TASKS.JOBS_CLEAN]:           { claudeModel: 'haiku',  piiLock: false }, // limpia HTML público scrapeado
  [TASKS.JOBS_FILTER]:          { claudeModel: 'haiku',  piiLock: false }, // filtra índices por relevancia
  // ── Emprendimiento (lleva CV y Autoconocimiento → PII-lock a Claude Sonnet) ─
  [TASKS.ENTREPRENEURSHIP_CONSULTING]: { claudeModel: 'sonnet', piiLock: true },
  [TASKS.ENTREPRENEURSHIP_FRACTIONAL]: { claudeModel: 'sonnet', piiLock: true },
  // ── Competencias 2.0 (síntesis ligera con perfil objetivo → Haiku, PII-lock) ─
  [TASKS.COMPETENCY_SYNTHESIS]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  // ── Ikigai 2.0 (síntesis reflexiva y rutas WEF 2027 → Haiku, PII-lock) ──────
  [TASKS.IKIGAI_SYNTHESIS]:     { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  // ── Guía Salarial (estrategia de negociación sobre cifras ya calculadas → Haiku, PII-lock) ─
  [TASKS.SALARY_NEGOTIATION_BRIEF]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
  // ── Guardián L1.5 (diagnóstico técnico de errores redactados sin PII → Haiku, tope $1/mes) ─
  [TASKS.GUARDIAN_ERROR_TRIAGE]: { claudeModel: 'haiku', piiLock: true, neutralSpanish: true },
};

const ELIGIBLE_VOLUME_TASKS = new Set([
  TASKS.HR_EXIT_PULSE_SYNTHESIS,
  TASKS.MENTOR_CHAT,
  TASKS.SUPPORT_L1_TRIAGE,
  TASKS.SUPPORT_L2_COPILOT,
  TASKS.MARKETING_CONTENT_FACTORY,
  TASKS.MARKETING_CREATIVE_DIRECTOR,
  TASKS.JOBS_CLEAN,
  TASKS.JOBS_FILTER,
  TASKS.HR_ASSISTANT,
]);

// Resuelve provider + modelo para una tarea. Aplica el lock de PII de forma estructural:
// una tarea piiLock jamás puede salir a un provider que no sea Claude, ni por env ni por tabla.
function resolve(task) {
  const p = POLICY[task];
  if (!p) throw new Error(`[ai] task desconocida: ${task}`);
  const provider = p.piiLock ? 'claude' : (p.provider || NONPII_PROVIDER);
  const model = provider === 'claude' ? MODELS[p.claudeModel] : MODEL_DEEPSEEK;
  return { provider, model, piiLock: !!p.piiLock, neutralSpanish: !!p.neutralSpanish };
}

module.exports = { TASKS, POLICY, MODELS, MODEL_DEEPSEEK, ELIGIBLE_VOLUME_TASKS, resolve };
