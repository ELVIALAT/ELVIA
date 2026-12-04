// Regla y sanitizador determinista de Español Neutro (tuteo estándar: "tú") para asistentes conversacionales.
// Evita voseo rioplatense/centroamericano ("vos", "podés", "tenés", "contás", "necesitás")
// y formas peninsulares ("vosotros", "podéis", "tenéis") sin alterar el pretérito de 1.ª persona ("elegí", "subí", "compartí").

const NEUTRAL_SPANISH_RULE =
  '\n\nREGLA ESTRICTA DE IDIOMA (ESPAÑOL NEUTRO): Cuando respondas en español, utiliza SIEMPRE español neutro con tuteo estándar ("tú": tienes, cuentas, necesitas, puedes, quieres, haz, revisa, comparte, ingresa). ' +
  'QUEDA ESTRICTAMENTE PROHIBIDO usar voseo ("vos", "podés", "tenés", "contás", "necesitás", "querés", "sabés", "hacés", "mirá", "fijate", "ingresá", "cargá", "enviá", o imperativos con voseo) y también "vosotros" ("podéis", "tenéis", "necesitáis").';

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
  'mirá': 'mira',
  'fijate': 'fíjate',
  'ingresá': 'ingresa',
  'cargá': 'carga',
  'completá': 'completa',
  'descargá': 'descarga',
  'revisá': 'revisa',
  'hablá': 'habla',
  'usá': 'usa',
  'hacé': 'haz',
  'poné': 'pon',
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
  'podéis': 'pueden',
  'tenéis': 'tienen',
  'necesitáis': 'necesitan',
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

module.exports = {
  NEUTRAL_SPANISH_RULE,
  sanitizeVoseo,
  appendNeutralSpanishSystem,
};
