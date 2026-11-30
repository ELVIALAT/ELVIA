// Tasks de IA para el módulo Emprendimiento (Consultoría IA + Oferta de Valor Fractional).
// Ambas tareas llevan CV y Autoconocimiento del candidato → piiLock: true (100% Anthropic Claude).
const { complete } = require('../complete');
const { TASKS } = require('../policy');
const { sanitizarContactoAlucinado } = require('../shared/pii');

function parseJsonObject(text) {
  const cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('No se pudo parsear la respuesta estructurada de IA');
  return JSON.parse(match[0]);
}

function buildContextSummary({ perfil = {}, cvText = '', extraNote = '' }) {
  const lines = [];
  if (perfil.cargo_objetivo || perfil.nombre_cargo) lines.push(`Cargo/Rol principal: ${perfil.nombre_cargo || perfil.cargo_objetivo}`);
  if (perfil.nivel_cargo) lines.push(`Nivel de cargo: ${perfil.nivel_cargo}`);
  if (perfil.experiencia_anios != null) lines.push(`Años de experiencia: ${perfil.experiencia_anios}`);
  if (perfil.pais || perfil.ciudad) lines.push(`Ubicación: ${[perfil.ciudad, perfil.pais].filter(Boolean).join(', ')}`);
  if (perfil.moneda) lines.push(`Moneda preferida: ${perfil.moneda}`);
  if (Array.isArray(perfil.areas) && perfil.areas.length) lines.push(`Áreas funcionales: ${perfil.areas.join(', ')}`);
  if (Array.isArray(perfil.industrias) && perfil.industrias.length) lines.push(`Industrias: ${perfil.industrias.join(', ')}`);
  if (Array.isArray(perfil.hard_skills) && perfil.hard_skills.length) lines.push(`Hard Skills: ${perfil.hard_skills.join(', ')}`);
  if (Array.isArray(perfil.soft_skills) && perfil.soft_skills.length) lines.push(`Power Skills: ${perfil.soft_skills.join(', ')}`);
  if (perfil.oferta_valor) lines.push(`Oferta de valor actual: ${String(perfil.oferta_valor).slice(0, 600)}`);
  if (perfil.ikigai_bueno) lines.push(`Fortalezas (Ikigai): ${String(perfil.ikigai_bueno).slice(0, 350)}`);
  if (perfil.ikigai_pagar) lines.push(`Valor monetizable (Ikigai): ${String(perfil.ikigai_pagar).slice(0, 350)}`);
  if (extraNote) lines.push(`Enfoque adicional solicitado por el usuario: ${String(extraNote).slice(0, 500)}`);
  if (cvText) lines.push(`\nExtracto del CV del candidato:\n${String(cvText).slice(0, 4500)}`);
  return lines.join('\n');
}

// ── 1. Consultoría con IA: 2–3 líneas de consultoría + mini business plan ────
async function generarPlanConsultoria({ perfil = {}, cvText = '', enfoque = '' }, ctx = {}) {
  const contexto = buildContextSummary({ perfil, cvText, extraNote: enfoque });

  const prompt = `Eres un consultor senior de transición ejecutiva y desarrollo de negocios de ELVIA® para Hispanoamérica (LATAM y USA Hispano).
Con base en el perfil real y CV del candidato, diseña exactamente 3 líneas de consultoría independiente altamente monetizables y un mini plan de negocio accionable para cada una.

DATOS REALES DEL CANDIDATO:
${contexto || 'Perfil ejecutivo en transición laboral en LATAM.'}

REGLAS ESTRICTAS:
1. NO inventes certificaciones, clientes previos, correos, teléfonos ni URLs que no estén en el texto del candidato.
2. Sé concreto, aterrizado a mercados de LATAM / USA Hispano, empático pero profesional.
3. En precios/tarifas aclara siempre que son rangos orientativos de mercado en USD o moneda local del candidato.
4. Mantén cada campo conciso (máximo 2 oraciones claras por campo) para garantizar un JSON completo y bien formado.
5. Responde ÚNICAMENTE con JSON válido (sin markdown, sin texto fuera del JSON) con esta estructura exacta:
{
  "resumen_posicionamiento": "3 líneas claras posicionando al candidato como consultor independiente.",
  "temas": [
    {
      "titulo": "Nombre concreto del servicio de consultoría",
      "nicho_industria": "Industria o segmento específico",
      "problema_critico": "Dolor real y costoso que resuelve en las empresas",
      "cliente_ideal_icp": "Tamaño de empresa y cargo decisor (ej. Director de Operaciones en empresas medianas)",
      "entregables_clave": ["Entregable 1", "Entregable 2", "Entregable 3"],
      "modelo_pricing": "Rango orientativo (ej. proyecto cerrado, retainer mensual o tarifa por hora)",
      "plan_30_60_90": {
        "dias_30": "Hitos concretos días 1-30",
        "dias_60": "Hitos concretos días 31-60",
        "dias_90": "Hitos concretos días 61-90"
      },
      "validacion_sin_inversion": ["Acción 1 esta semana", "Acción 2 esta semana", "Acción 3 esta semana"]
    }
  ]
}`;

  const rawText = await complete({
    task: TASKS.ENTREPRENEURSHIP_CONSULTING,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 4096,
    temperature: 0.4,
    tenant: ctx.tenant,
  });

  const { cv: sanitized } = sanitizarContactoAlucinado(rawText, cvText || '', perfil);
  const parsed = parseJsonObject(sanitized);
  if (!Array.isArray(parsed.temas) || parsed.temas.length === 0) {
    throw new Error('La respuesta de consultoría no incluye temas válidos');
  }
  return {
    resumen_posicionamiento: String(parsed.resumen_posicionamiento || ''),
    temas: parsed.temas.slice(0, 3),
    generado_en: new Date().toISOString(),
  };
}

// ── 2. Oferta de Valor Fractional con IA ─────────────────────────────────────
async function generarOfertaFractional({ perfil = {}, cvText = '', rolObjetivo = '' }, ctx = {}) {
  const contexto = buildContextSummary({ perfil, cvText, extraNote: rolObjetivo ? `Rol Fractional objetivo: ${rolObjetivo}` : '' });

  const prompt = `Eres un asesor ejecutivo de ELVIA® especializado en posicionamiento de Ejecutivos Fractional (C-Level, VP, Dirección y Especialistas Senior) en LATAM y USA Hispano.
Con base en el perfil real y CV del candidato, redacta una Oferta de Valor Fractional lista para presentar a CEOs, fundadores y consejos directivos.

DATOS REALES DEL CANDIDATO:
${contexto || 'Perfil senior en transición ejecutiva.'}

REGLAS ESTRICTAS:
1. NO inventes experiencia, logros cuantitativos ficticios, correos, teléfonos ni URLs que no estén en el texto del candidato.
2. Usa español neutro ejecutivo, claro y directo.
3. Incluye una nota breve de que el checklist legal/fiscal es orientativo y no constituye asesoría legal o contable.
4. Responde ÚNICAMENTE con JSON válido (sin markdown, sin texto fuera del JSON) con esta estructura exacta:
{
  "titular_fractional": "Ej. Fractional COO / Director de Operaciones para scale-ups y medianas empresas",
  "propuesta_valor": "Propuesta ejecutiva clara en 1 párrafo para juntas directivas y CEOs.",
  "paquetes": [
    {
      "nombre": "Asesoría Estratégica (8h/mes)",
      "dedicacion": "8 horas / mes",
      "ideal_para": "Empresas que necesitan acompañamiento directivo puntual",
      "alcance": ["Punto 1", "Punto 2", "Punto 3"],
      "kpis_esperados": ["KPI 1", "KPI 2"]
    },
    {
      "nombre": "Dirección Fractional Parcial (20h/mes)",
      "dedicacion": "20 horas / mes",
      "ideal_para": "Empresas en crecimiento que requieren liderazgo ejecutivo continuo",
      "alcance": ["Punto 1", "Punto 2", "Punto 3"],
      "kpis_esperados": ["KPI 1", "KPI 2"]
    },
    {
      "nombre": "Liderazgo de Transformación / Interino (40h/mes)",
      "dedicacion": "40 horas / mes",
      "ideal_para": "Empresas en reestructura, expansión o transición crítica",
      "alcance": ["Punto 1", "Punto 2", "Punto 3"],
      "kpis_esperados": ["KPI 1", "KPI 2"]
    }
  ],
  "pitch_60s": "Discurso de 60 segundos en primera persona listo para reuniones ejecutivas.",
  "mensaje_linkedin": "Plantilla corta de prospección para LinkedIn® (máximo 90 palabras, sin placeholders de datos inventados).",
  "checklist_legal_fiscal": [
    "Definir régimen de facturación de servicios profesionales en tu país (nota: consulta con un contador local).",
    "Preparar plantilla base de contrato de prestación de servicios con alcance, entregables y honorarios.",
    "Incluir acuerdo de confidencialidad (NDA) y cláusula de propiedad intelectual."
  ]
}`;

  const rawText = await complete({
    task: TASKS.ENTREPRENEURSHIP_FRACTIONAL,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 3500,
    temperature: 0.4,
    tenant: ctx.tenant,
  });

  const { cv: sanitized } = sanitizarContactoAlucinado(rawText, cvText || '', perfil);
  const parsed = parseJsonObject(sanitized);
  if (!parsed.titular_fractional || !Array.isArray(parsed.paquetes)) {
    throw new Error('La respuesta Fractional no incluye estructura válida');
  }
  return {
    titular_fractional: String(parsed.titular_fractional),
    propuesta_valor: String(parsed.propuesta_valor || ''),
    paquetes: parsed.paquetes.slice(0, 3),
    pitch_60s: String(parsed.pitch_60s || ''),
    mensaje_linkedin: String(parsed.mensaje_linkedin || ''),
    checklist_legal_fiscal: Array.isArray(parsed.checklist_legal_fiscal) ? parsed.checklist_legal_fiscal : [],
    generado_en: new Date().toISOString(),
  };
}

module.exports = { generarPlanConsultoria, generarOfertaFractional };
