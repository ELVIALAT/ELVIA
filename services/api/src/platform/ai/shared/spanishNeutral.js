// Regla y sanitizador determinista de Español Neutro (tuteo estándar: "tú") para asistentes conversacionales.
// Evita voseo rioplatense/centroamericano ("vos", "podés", "tenés", "contás", "necesitás")
// y formas peninsulares ("vosotros", "podéis", "tenéis") sin alterar el pretérito de 1.ª persona ("elegí", "subí", "compartí").

const NEUTRAL_SPANISH_RULE =
  '\n\nREGLA ESTRICTA DE IDIOMA (ESPAÑOL NEUTRO): Cuando respondas en español, utiliza SIEMPRE español neutro con tuteo estándar ("tú": tienes, cuentas, necesitas, puedes, quieres, haz, revisa, comparte, ingresa). ' +
  'QUEDA ESTRICTAMENTE PROHIBIDO usar voseo ("vos", "podés", "tenés", "contás", "necesitás", "querés", "sabés", "hacés", "mirá", "fijate", "ingresá", "cargá", "enviá", o imperativos con voseo) y también "vosotros" ("podéis", "tenéis", "necesitáis").';

const NEUTRAL_ENGLISH_MARKER = 'STRICT LANGUAGE RULE (NEUTRAL INTERNATIONAL ENGLISH):';

const NEUTRAL_ENGLISH_RULE =
  `\n\n${NEUTRAL_ENGLISH_MARKER} Respond EXCLUSIVELY in clear, natural, neutral international corporate English (warm, executive, empathetic, and concise; standard US/international spelling). ` +
  'Even if earlier system instructions, user prompt templates, or reference guides are written in Spanish (including any instruction saying "en español"), write ALL user-facing prose, greetings, coaching feedback, explanations, labels, and fallback replies in English — NEVER reply in Spanish. ' +
  'When structured JSON output is requested, strictly preserve all exact JSON property names/keys, documented fixed enum literals (e.g., "excelente", "bueno", "mejorable", "ok", "atencion", "mejorar"), data types, URLs, anchors, and schema structure, translating only the free-form natural-language string values into English.';

// Diccionario cerrado de conjugaciones de voseo e imperativos inequívocos → español neutro ("tú").
// IMPORTANTE:
// - NO incluye verbos terminados en -í ("elegí", "subí", "compartí", "escribí"), ya que en español estándar
//   son pretérito indefinido de 1.ª persona singular ("yo elegí", "yo subí").
// - NO incluye palabras agudas estándar en -ás/-és ("estás", "más", "además", "serás", "podrás", "interés", "inglés").
const VOSEO_MAP = {
  'podés': 'puedes',
  'tenés': 'tienes',
  'contás': 'cuentas',
  'necesitás': 'necesitas',
  'querés': 'quieres',
  'sabés': 'sabes',
  'hacés': 'haces',
  'debés': 'debes',
  'venís': 'vienes',
  'decís': 'dices',
  'sentís': 'sientes',
  'preferís': 'prefieres',
  'pedís': 'pides',
  'seguís': 'sigues',
  'elegís': 'eliges',
  'abrís': 'abres',
  'subís': 'subes',
  'escribís': 'escribes',
  'compartís': 'compartes',
  'recibís': 'recibes',
  'incluís': 'incluyes',
  'obtenés': 'obtienes',
  'mantenés': 'mantienes',
  'conocés': 'conoces',
  'parecés': 'pareces',
  'ofrecés': 'ofreces',
  'buscás': 'buscas',
  'encontrás': 'encuentras',
  'lográs': 'logras',
  'llevás': 'llevas',
  'usás': 'usas',
  'trabajás': 'trabajas',
  'liderás': 'lideras',
  'gestionás': 'gestionas',
  'desarrollás': 'desarrollas',
  'aprovechás': 'aprovechas',
  'empezás': 'empiezas',
  'comenzás': 'comienzas',
  'pensás': 'piensas',
  'recordás': 'recuerdas',
  'deseás': 'deseas',
  'esperás': 'esperas',
  'considerás': 'consideras',
  'creés': 'crees',
  'traés': 'traes',
  'ponés': 'pones',
  'volvés': 'vuelves',
  'comprendés': 'comprendes',
  'entendés': 'entiendes',
  'aprendés': 'aprendes',
  'respondés': 'respondes',
  'crecés': 'creces',
  'avanzás': 'avanzas',
  'aportás': 'aportas',
  'presentás': 'presentas',
  'mostrás': 'muestras',
  'preparás': 'preparas',
  'practicás': 'practicas',
  'postulás': 'postulas',
  'aplicás': 'aplicas',
  'mirá': 'mira',
  'fijate': 'fíjate',
  'fijáte': 'fíjate',
  'asegurate': 'asegúrate',
  'ingresá': 'ingresa',
  'cargá': 'carga',
  'completá': 'completa',
  'descargá': 'descarga',
  'revisá': 'revisa',
  'hablá': 'habla',
  'usá': 'usa',
  'hacé': 'haz',
  'poné': 'pon',
  'tené': 'ten',
  'conocé': 'conoce',
  'mantené': 'mantén',
  'respondé': 'responde',
  'volvé': 'vuelve',
  'decime': 'dime',
  'contame': 'cuéntame',
  'enviá': 'envía',
  'agregá': 'agrega',
  'contactá': 'contacta',
  'solicitá': 'solicita',
  'consultá': 'consulta',
  'verificá': 'verifica',
  'actualizá': 'actualiza',
  'configurá': 'configura',
  'seleccioná': 'selecciona',
  'confirmá': 'confirma',
  'buscá': 'busca',
  'creá': 'crea',
  'destacá': 'destaca',
  'ejemplificá': 'ejemplifica',
  'enfatizá': 'enfatiza',
  'evaluá': 'evalúa',
  'evitá': 'evita',
  'explicá': 'explica',
  'explorá': 'explora',
  'formulá': 'formula',
  'generá': 'genera',
  'guardá': 'guarda',
  'identificá': 'identifica',
  'implementá': 'implementa',
  'incorporá': 'incorpora',
  'indicá': 'indica',
  'intentá': 'intenta',
  'lográ': 'logra',
  'mejorá': 'mejora',
  'mostrá': 'muestra',
  'optimizá': 'optimiza',
  'organizá': 'organiza',
  'participá': 'participa',
  'pensá': 'piensa',
  'personalizá': 'personaliza',
  'planificá': 'planifica',
  'practicá': 'practica',
  'preguntá': 'pregunta',
  'prepará': 'prepara',
  'priorizá': 'prioriza',
  'probá': 'prueba',
  'recordá': 'recuerda',
  'redactá': 'redacta',
  'reforzá': 'refuerza',
  'resaltá': 'resalta',
  'sumá': 'suma',
  'tomá': 'toma',
  'trabajá': 'trabaja',
  'utilizá': 'utiliza',
  'validá': 'valida',
  'valorá': 'valora',
  'podéis': 'pueden',
  'tenéis': 'tienen',
  'necesitáis': 'necesitan',
  'queréis': 'quieren',
  'sabéis': 'saben',
  'debéis': 'deben',
  'hacéis': 'hacen',
  'estáis': 'están',
  'sois': 'son',
};

const VOSEO_PATTERN = new RegExp(
  `(?<![\\p{L}])(${Object.keys(VOSEO_MAP).join('|')})(?![\\p{L}])`,
  'giu',
);

function matchCase(source, replacement) {
  if (!source) return replacement;
  if (source === source.toUpperCase() && source.length > 1) return replacement.toUpperCase();
  if (source[0] === source[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function sanitizeVoseo(text) {
  if (typeof text !== 'string' || !text) return text;
  let out = text.replace(VOSEO_PATTERN, (matched) => {
    const lower = matched.toLowerCase();
    const target = VOSEO_MAP[lower];
    return target ? matchCase(matched, target) : matched;
  });
  // Reemplazar "vos" pronominal precedido de preposición ("para vos", "con vos", "en vos") sin tocar siglas "VOS"
  out = out.replace(/(?<![\p{L}])(para|con|por|a|de|en)\s+(vos)(?![\p{L}])/giu, (full, prep, vosToken) => {
    if (vosToken === 'VOS') return full;
    const pLower = prep.toLowerCase();
    if (pLower === 'con') return matchCase(prep, 'contigo');
    return `${prep} ti`;
  });
  return out;
}

function appendNeutralSpanishSystem(system) {
  if (!system) return system;
  if (typeof system === 'string') {
    if (system.includes('REGLA ESTRICTA DE IDIOMA (ESPAÑOL NEUTRO)')) return system;
    return system + NEUTRAL_SPANISH_RULE;
  }
  if (Array.isArray(system)) {
    const alreadyPresent = system.some(
      (b) => typeof b?.text === 'string' && b.text.includes('REGLA ESTRICTA DE IDIOMA (ESPAÑOL NEUTRO)')
    );
    if (alreadyPresent) return system;
    return [...system, { type: 'text', text: NEUTRAL_SPANISH_RULE.trim() }];
  }
  return system;
}

function appendNeutralEnglishSystem(system) {
  if (!system) return NEUTRAL_ENGLISH_RULE.trim();
  if (typeof system === 'string') {
    if (system.includes(NEUTRAL_ENGLISH_MARKER)) return system;
    return system + NEUTRAL_ENGLISH_RULE;
  }
  if (Array.isArray(system)) {
    const alreadyPresent = system.some(
      (b) => typeof b?.text === 'string' && b.text.includes(NEUTRAL_ENGLISH_MARKER)
    );
    if (alreadyPresent) return system;
    return [...system, { type: 'text', text: NEUTRAL_ENGLISH_RULE.trim() }];
  }
  return system;
}

module.exports = {
  NEUTRAL_SPANISH_RULE,
  NEUTRAL_ENGLISH_RULE,
  sanitizeVoseo,
  appendNeutralSpanishSystem,
  appendNeutralEnglishSystem,
};
