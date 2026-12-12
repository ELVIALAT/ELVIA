// Catálogo versionado de Ikigai 2.0 (MaxDiff Best-Worst Scaling · 24 pantallas + 8 arquetipos + Talent Stack WEF 2027 Cap. 4)
// Fuente única de verdad bilingüe (es/en) con español neutro ("tú", cero voseo) y fallback determinístico ($0 IA).

const INSTRUMENT_VERSION = 'ikigai_maxdiff_v2_2027';

const PILLAR_IDS = ['love', 'good', 'need', 'paid'];

const PILLAR_TO_OFFER_KEY = {
  love: 'ikigai_amas',
  good: 'ikigai_bueno',
  need: 'ikigai_necesita',
  paid: 'ikigai_pagar',
};

const CLUSTER_IDS = ['human', 'ai_data', 'business'];
const PATH_IDS = ['corporate', 'consulting', 'entrepreneurship'];

function normalizeLocale(raw) {
  return String(raw || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
}

const BLOCK_META = {
  love: {
    id: 'love',
    order: 1,
    offerKey: 'ikigai_amas',
    es: {
      title: 'Lo que amas',
      shortTitle: 'Amas',
      subtitle: 'Energizadores y estilos laborales que te mantienen en flujo.',
    },
    en: {
      title: 'What you love',
      shortTitle: 'Love',
      subtitle: 'Work styles and energizers that keep you in natural flow.',
    },
  },
  good: {
    id: 'good',
    order: 2,
    offerKey: 'ikigai_bueno',
    es: {
      title: 'En lo que destacas',
      shortTitle: 'Destacas',
      subtitle: 'Talentos naturales y capacidades donde generas ventaja real.',
    },
    en: {
      title: 'What you excel at',
      shortTitle: 'Good at',
      subtitle: 'Natural strengths and capabilities where you consistently outperform.',
    },
  },
  need: {
    id: 'need',
    order: 3,
    offerKey: 'ikigai_necesita',
    es: {
      title: 'Lo que el mundo necesita',
      shortTitle: 'Mercado',
      subtitle: 'Problemas urgentes de negocio e industria donde quieres dejar huella.',
    },
    en: {
      title: 'What the world needs',
      shortTitle: 'World needs',
      subtitle: 'Urgent business and industry challenges where you want to create impact.',
    },
  },
  paid: {
    id: 'paid',
    order: 4,
    offerKey: 'ikigai_pagar',
    es: {
      title: 'Por lo que te pagan bien',
      shortTitle: 'Valor',
      subtitle: 'Modelos económicos, cultura y vehículos donde tu propuesta captura alto valor.',
    },
    en: {
      title: 'What you can be paid for',
      shortTitle: 'Paid for',
      subtitle: 'Economic models, culture, and vehicles where your value is rewarded.',
    },
  },
};

const CLUSTER_META = {
  human: {
    id: 'human',
    es: { label: 'Liderazgo Humano y Colaboración', shortLabel: 'Humano' },
    en: { label: 'Human Leadership & Collaboration', shortLabel: 'Human' },
  },
  ai_data: {
    id: 'ai_data',
    es: { label: 'IA, Datos y Pensamiento Analítico', shortLabel: 'IA y Datos' },
    en: { label: 'AI, Data & Analytical Fluency', shortLabel: 'AI & Data' },
  },
  business: {
    id: 'business',
    es: { label: 'Visión de Negocio y Ejecución', shortLabel: 'Negocio' },
    en: { label: 'Business Acumen & Execution', shortLabel: 'Business' },
  },
};

const INTERSECTION_META = {
  passion: {
    id: 'passion',
    pillars: ['love', 'good'],
    es: { label: 'Pasión', formula: 'Lo que amas + En lo que destacas' },
    en: { label: 'Passion', formula: 'What you love + What you excel at' },
  },
  mission: {
    id: 'mission',
    pillars: ['love', 'need'],
    es: { label: 'Misión', formula: 'Lo que amas + Lo que el mundo necesita' },
    en: { label: 'Mission', formula: 'What you love + What the world needs' },
  },
  profession: {
    id: 'profession',
    pillars: ['good', 'paid'],
    es: { label: 'Profesión', formula: 'En lo que destacas + Por lo que te pagan' },
    en: { label: 'Profession', formula: 'What you excel at + What you get paid for' },
  },
  vocation: {
    id: 'vocation',
    pillars: ['need', 'paid'],
    es: { label: 'Vocación', formula: 'Lo que el mundo necesita + Por lo que te pagan' },
    en: { label: 'Vocation', formula: 'What the world needs + What you get paid for' },
  },
};

// Banco versionado: 24 pantallas MaxDiff = 4 bloques × 6 grids de 4 opciones.
// Cada opción balancea los 3 clusters WEF 2027 (human, ai_data, business) y 3 rutas (corporate, consulting, entrepreneurship).
const MAXDIFF_SCREENS = [
  // ── BLOQUE 1: LO QUE AMAS (love_1..6) ───────────────────────────────────────
  {
    id: 'love_1',
    index: 1,
    pillar: 'love',
    prompt: {
      es: 'En tu semana ideal, ¿qué tipo de actividad te da más energía y cuál te desgasta más?',
      en: 'In your ideal workweek, which activity energizes you most and which drains you most?',
    },
    options: [
      {
        id: 'love_1_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'diseñar estrategias de crecimiento', en: 'designing growth strategies' },
        es: 'Diseñar la hoja de ruta estratégica de un área o unidad de negocio completa.',
        en: 'Designing the strategic roadmap for an entire business unit or department.',
      },
      {
        id: 'love_1_b',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'mentorear y desbloquear personas', en: 'mentoring and unlocking people' },
        es: 'Acompañar a líderes y equipos para destrabar conversaciones difíciles y crecer.',
        en: 'Coaching leaders and teams to unblock tough conversations and accelerate growth.',
      },
      {
        id: 'love_1_c',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'automatizar y modelar con IA', en: 'automating and modeling with AI' },
        es: 'Explorar herramientas de IA y datos para simplificar procesos complejos.',
        en: 'Exploring AI and data tools to streamline complex workflows.',
      },
      {
        id: 'love_1_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'construir iniciativas desde cero', en: 'building initiatives from scratch' },
        es: 'Lanzar un proyecto o servicio nuevo desde cero con total autonomía creativa.',
        en: 'Launching a new service or venture from scratch with full creative ownership.',
      },
    ],
  },
  {
    id: 'love_2',
    index: 2,
    pillar: 'love',
    prompt: {
      es: 'Cuando trabajas en un reto exigente, ¿qué entorno disfrutas más vs. menos?',
      en: 'When tackling a demanding challenge, which environment do you enjoy most vs. least?',
    },
    options: [
      {
        id: 'love_2_a',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'colaboración multidisciplinaria', en: 'cross-functional collaboration' },
        es: 'Coordinar mesas multidisciplinarias donde todos construyen una meta compartida.',
        en: 'Coordinating cross-functional teams rallied around a shared goal.',
      },
      {
        id: 'love_2_b',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'investigación profunda con métricas', en: 'deep metric-driven analysis' },
        es: 'Sumergirte en datos e indicadores hasta encontrar patrones que nadie había visto.',
        en: 'Diving deep into data and metrics to uncover patterns others missed.',
      },
      {
        id: 'love_2_c',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'variedad de clientes y casos', en: 'client and case variety' },
        es: 'Resolver casos distintos cada trimestre asesorando a múltiples organizaciones.',
        en: 'Solving fresh business cases every quarter across multiple organizations.',
      },
      {
        id: 'love_2_d',
        cluster: 'human',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'cultura propia y propósito cercano', en: 'purpose-driven self-built culture' },
        es: 'Construir una comunidad o equipo propio con valores definidos por ti.',
        en: 'Building your own team or community shaped by your personal values.',
      },
    ],
  },
  {
    id: 'love_3',
    index: 3,
    pillar: 'love',
    prompt: {
      es: '¿Qué tema investigarías por pura curiosidad aunque no fuera parte de tu puesto?',
      en: 'Which topic would you explore out of pure curiosity even outside your job scope?',
    },
    options: [
      {
        id: 'love_3_a',
        cluster: 'ai_data',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'productos digitales e IA aplicada', en: 'digital products and applied AI' },
        es: 'Cómo crear soluciones digitales o automatizaciones inteligentes para nichos concretos.',
        en: 'How to build smart digital solutions or AI automations for specific niches.',
      },
      {
        id: 'love_3_b',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'psicología organizacional y cultura', en: 'organizational psychology and culture' },
        es: 'Por qué ciertos equipos alcanzan alto desempeño sin quemarse y otros no.',
        en: 'Why certain teams sustain high performance without burnout while others stall.',
      },
      {
        id: 'love_3_c',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'modelos competitivos de industria', en: 'competitive industry models' },
        es: 'Cómo reconfiguran las empresas líderes sus márgenes, alianzas y cadenas de valor.',
        en: 'How market leaders reshape margins, partnerships, and value chains.',
      },
      {
        id: 'love_3_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'modelos de negocio independientes', en: 'independent business models' },
        es: 'Modelos de negocio escalables, franquicias o servicios B2B con flujo recurrente.',
        en: 'Scalable business models, franchises, or recurring-revenue B2B services.',
      },
    ],
  },
  {
    id: 'love_4',
    index: 4,
    pillar: 'love',
    prompt: {
      es: 'Al terminar un día intenso de trabajo, ¿qué logro te deja mayor satisfacción?',
      en: 'At the end of an intense workday, which achievement brings you the deepest satisfaction?',
    },
    options: [
      {
        id: 'love_4_a',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'alinear personas hacia un acuerdo', en: 'aligning stakeholders to agreement' },
        es: 'Haber logrado consenso entre áreas con intereses opuestos.',
        en: 'Achieving alignment across departments that started with competing priorities.',
      },
      {
        id: 'love_4_b',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'decisiones respaldadas en evidencia', en: 'evidence-backed decisions' },
        es: 'Haber convertido información dispersa en un tablero claro que destrabó una decisión.',
        en: 'Turning scattered data into a crisp decision dashboard that resolved a bottleneck.',
      },
      {
        id: 'love_4_c',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'claridad estratégica para terceros', en: 'executive clarity for clients' },
        es: 'Que un cliente o directivo te diga: "ahora veo el problema con total claridad".',
        en: 'Hearing an executive or client say: "now I see the path forward clearly".',
      },
      {
        id: 'love_4_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'ver ventas o tracción propia', en: 'generating direct market traction' },
        es: 'Cerrar un trato o validar que el mercado paga por una idea impulsada por ti.',
        en: 'Closing a deal or proving customers willingly pay for an offer you built.',
      },
    ],
  },
  {
    id: 'love_5',
    index: 5,
    pillar: 'love',
    prompt: {
      es: '¿Qué ritmo y estilo de trabajo te hace sentir en tu elemento?',
      en: 'Which pace and working rhythm makes you feel most in your element?',
    },
    options: [
      {
        id: 'love_5_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'metas trimestrales de gran escala', en: 'large-scale quarterly objectives' },
        es: 'Operar dentro de metas claras de mediano plazo con recursos institucionales sólidos.',
        en: 'Operating toward clear quarterly goals backed by strong institutional resources.',
      },
      {
        id: 'love_5_b',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'experimentación ágil con tecnología', en: 'agile tech experimentation' },
        es: 'Probar flujos nuevos, iterar rápido con IA y medir resultados semana a semana.',
        en: 'Testing new workflows, iterating rapidly with AI, and measuring weekly gains.',
      },
      {
        id: 'love_5_c',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'construcción de relaciones de largo plazo', en: 'long-term relationship building' },
        es: 'Cultivar relaciones de confianza duraderas con equipos, socios y clientes clave.',
        en: 'Nurturing long-term trust with teams, partners, and key accounts.',
      },
      {
        id: 'love_5_d',
        cluster: 'ai_data',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'autonomía operativa y enfoque digital', en: 'digital-first operational autonomy' },
        es: 'Trabajar con agenda flexible apalancada en sistemas digitales automatizados.',
        en: 'Working on a flexible schedule powered by automated digital systems.',
      },
    ],
  },
  {
    id: 'love_6',
    index: 6,
    pillar: 'love',
    prompt: {
      es: 'Si pudieras elegir el hilo conductor de tus próximos 3 años, ¿qué prefieres más vs. menos?',
      en: 'If you chose the core theme of your next 3 years, what fits you most vs. least?',
    },
    options: [
      {
        id: 'love_6_a',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'enseñar y elevar capacidades', en: 'teaching and elevating talent' },
        es: 'Formar y elevar las capacidades de otros profesionales frente al cambio.',
        en: 'Training and elevating fellow professionals through industry transformation.',
      },
      {
        id: 'love_6_b',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'modernización tecnológica de procesos', en: 'tech-enabled process modernization' },
        es: 'Modernizar cómo trabaja una organización incorporando analítica e IA ética.',
        en: 'Modernizing how an organization operates by embedding analytics and ethical AI.',
      },
      {
        id: 'love_6_c',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'liderar resultados de negocio P&L', en: 'owning P&L business outcomes' },
        es: 'Asumir mayor responsabilidad directiva sobre ingresos, rentabilidad y expansión.',
        en: 'Taking greater executive accountability for revenue, margins, and expansion.',
      },
      {
        id: 'love_6_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'construir patrimonio independiente', en: 'building independent equity' },
        es: 'Construir un activo o práctica profesional propia que no dependa de un solo empleador.',
        en: 'Building an independent business asset or practice not tied to one employer.',
      },
    ],
  },

  // ── BLOQUE 2: EN LO QUE DESTACAS (good_1..6) ─────────────────────────────────
  {
    id: 'good_1',
    index: 7,
    pillar: 'good',
    prompt: {
      es: 'Cuando alguien te pide ayuda con urgencia, ¿para qué talento te buscan primero?',
      en: 'When colleagues need urgent help, which natural strength do they rely on first?',
    },
    options: [
      {
        id: 'good_1_a',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'mediar y generar acuerdos difíciles', en: 'mediating tough stakeholder agreements' },
        es: 'Poner orden en conversaciones tensas y lograr que las partes salgan alineadas.',
        en: 'Bringing calm to tense discussions so opposing stakeholders align quickly.',
      },
      {
        id: 'good_1_b',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'estructurar datos y diagnósticos precisos', en: 'structuring crisp data diagnostics' },
        es: 'Bajar un problema confuso a cifras, causas raíz y opciones comparables.',
        en: 'Breaking messy problems into metrics, root causes, and clear trade-offs.',
      },
      {
        id: 'good_1_c',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'detectar palancas de alto impacto', en: 'spotting high-leverage business moves' },
        es: 'Identificar en minutos qué mueve realmente la aguja financiera o operativa.',
        en: 'Spotting within minutes which lever truly moves financial or operational outcomes.',
      },
      {
        id: 'good_1_d',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'traducir tecnología a lenguaje directivo', en: 'translating tech into executive terms' },
        es: 'Explicar conceptos técnicos o de IA de forma clara para que Dirección decida.',
        en: 'Explaining technical or AI concepts clearly so senior leaders can decide.',
      },
    ],
  },
  {
    id: 'good_2',
    index: 8,
    pillar: 'good',
    prompt: {
      es: '¿Qué elogio profesional recibes con mayor frecuencia frente a tus pares?',
      en: 'Which compliment do you hear most frequently compared to peers?',
    },
    options: [
      {
        id: 'good_2_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'ejecución impecable bajo presión', en: 'flawless execution under pressure' },
        es: 'Que entregas resultados confiables incluso cuando cambian las prioridades a mitad del camino.',
        en: 'Delivering reliable outcomes even when priorities shift mid-flight.',
      },
      {
        id: 'good_2_b',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'escucha estratégica y credibilidad', en: 'strategic listening and credibility' },
        es: 'Que haces las preguntas exactas que destapan lo que el cliente o equipo no veía.',
        en: 'Asking the exact questions that reveal blind spots the team had overlooked.',
      },
      {
        id: 'good_2_c',
        cluster: 'ai_data',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'adopción rápida de herramientas digitales', en: 'rapid mastery of digital tools' },
        es: 'Que dominas nuevas plataformas e IA en días y enseñas al resto cómo usarlas.',
        en: 'Mastering new digital tools and AI in days and showing others how to apply them.',
      },
      {
        id: 'good_2_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'iniciativa comercial y empuje propio', en: 'commercial drive and resourcefulness' },
        es: 'Que encuentras caminos prácticos para abrir puertas y generar negocio donde otros se frenan.',
        en: 'Finding practical ways to open doors and win deals where others stall.',
      },
    ],
  },
  {
    id: 'good_3',
    index: 9,
    pillar: 'good',
    prompt: {
      es: 'En un proyecto complejo de 90 días, ¿qué rol desempeñas con mayor naturalidad?',
      en: 'In a complex 90-day initiative, which role comes most naturally to you?',
    },
    options: [
      {
        id: 'good_3_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'arquitectura de procesos y gobierno', en: 'process architecture and governance' },
        es: 'Definir hitos, responsables, riesgos y métricas para que el proyecto no pierda rumbo.',
        en: 'Setting milestones, owners, risk controls, and KPIs so execution stays on track.',
      },
      {
        id: 'good_3_b',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'liderazgo cercano y motivación de equipo', en: 'hands-on team leadership' },
        es: 'Sostener la moral, claridad y coordinación diaria de las personas involucradas.',
        en: 'Sustaining morale, clarity, and daily alignment across everyone involved.',
      },
      {
        id: 'good_3_c',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'automatización y análisis de eficiencia', en: 'automation and efficiency analytics' },
        es: 'Eliminar trabajo manual repetitivo mediante datos, plantillas e IA aplicada.',
        en: 'Eliminating repetitive manual work through data, templates, and applied AI.',
      },
      {
        id: 'good_3_d',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'síntesis ejecutiva y storytelling', en: 'executive synthesis and storytelling' },
        es: 'Convertir avances técnicos en una historia convincente para Comité o clientes.',
        en: 'Turning complex updates into a persuasive narrative for boards or clients.',
      },
    ],
  },
  {
    id: 'good_4',
    index: 10,
    pillar: 'good',
    prompt: {
      es: 'Frente a una crisis operativa o caída de resultados, ¿cuál es tu ventaja competitiva?',
      en: 'During an operational crisis or performance dip, what is your sharpest edge?',
    },
    options: [
      {
        id: 'good_4_a',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'diagnóstico cuantitativo veloz', en: 'rapid quantitative triage' },
        es: 'Aislar la variable crítica con datos antes de aplicar remedios a ciegas.',
        en: 'Isolating the critical variable with hard data before jumping to fixes.',
      },
      {
        id: 'good_4_b',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'renegociación y pivote pragmático', en: 'pragmatic pivoting and negotiation' },
        es: 'Rediseñar la oferta o renegociar términos rápido para proteger caja y clientes.',
        en: 'Reshaping the offer or renegotiating terms quickly to protect cash and clients.',
      },
      {
        id: 'good_4_c',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'temple emocional y comunicación transparente', en: 'composure and transparent leadership' },
        es: 'Transmitir serenidad, dar dirección clara y evitar parálisis en el equipo.',
        en: 'Projecting calm, setting crisp priorities, and keeping teams out of panic.',
      },
      {
        id: 'good_4_d',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'priorización implacable 80/20', en: 'ruthless 80/20 prioritization' },
        es: 'Cortar lo accesorio y enfocar al equipo en las 3 acciones que salvan el trimestre.',
        en: 'Cutting noise and focusing the team on the three actions that save the quarter.',
      },
    ],
  },
  {
    id: 'good_5',
    index: 11,
    pillar: 'good',
    prompt: {
      es: '¿Qué capacidad tuya suele sorprender más a quienes apenas te conocen profesionalmente?',
      en: 'Which capability most surprises people who are new to working with you?',
    },
    options: [
      {
        id: 'good_5_a',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'criterio analítico unido a sentido práctico', en: 'analytical rigor with business sense' },
        es: 'Tu facilidad para unir criterio analítico/IA con sentido práctico de negocio.',
        en: 'Your ability to blend analytical/AI rigor with pragmatic business judgment.',
      },
      {
        id: 'good_5_b',
        cluster: 'human',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'influencia comercial genuina', en: 'authentic relationship-led persuasion' },
        es: 'Tu capacidad para construir confianza rápida con desconocidos y abrir oportunidades.',
        en: 'Your knack for building instant trust with strangers and opening new doors.',
      },
      {
        id: 'good_5_c',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'estructurar propuestas de valor claras', en: 'framing clear value propositions' },
        es: 'Cómo ordenas ideas dispersas en una propuesta clara, viable y rentable.',
        en: 'How cleanly you turn scattered ideas into a viable, profitable proposal.',
      },
      {
        id: 'good_5_d',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'adaptabilidad cultural y empatía ejecutiva', en: 'cultural agility and executive empathy' },
        es: 'Tu rapidez para leer códigos culturales y adaptar tu mensaje a cada audiencia.',
        en: 'Your speed at reading organizational dynamics and tailoring your message.',
      },
    ],
  },
  {
    id: 'good_6',
    index: 12,
    pillar: 'good',
    prompt: {
      es: 'Si hoy tuvieras que demostrar tu mayor fortaleza en 15 minutos, ¿qué harías mejor?',
      en: 'If you had 15 minutes to prove your top strength today, what would you nail best?',
    },
    options: [
      {
        id: 'good_6_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'defender un caso de negocio ante Comité', en: 'defending a business case to leadership' },
        es: 'Presentar un caso de negocio con retorno, riesgos y plan de ejecución.',
        en: 'Presenting a business case with ROI, risks, and a sharp execution plan.',
      },
      {
        id: 'good_6_b',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'auditar un flujo y detectar cuellos de botella', en: 'auditing workflows for bottlenecks' },
        es: 'Auditar un proceso real y mostrar dónde los datos o la IA ahorran 30% de tiempo.',
        en: 'Auditing a real workflow and showing where data or AI saves 30% of cycle time.',
      },
      {
        id: 'good_6_c',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'facilitar una sesión de alineación directiva', en: 'facilitating executive alignment' },
        es: 'Facilitar una sesión difícil para que dos áreas acuerden prioridades reales.',
        en: 'Facilitating a tough session so two teams commit to shared priorities.',
      },
      {
        id: 'good_6_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'vender una solución a un cliente escéptico', en: 'pitching a solution to a skeptical buyer' },
        es: 'Escuchar a un cliente escéptico y diseñar en vivo una oferta que quiera comprar.',
        en: 'Listening to a skeptical buyer and shaping an offer they want to buy on the spot.',
      },
    ],
  },

  // ── BLOQUE 3: LO QUE EL MUNDO NECESITA (need_1..6) ──────────────────────────
  {
    id: 'need_1',
    index: 13,
    pillar: 'need',
    prompt: {
      es: '¿Qué problema urgente en las empresas de hoy te motiva más ayudar a resolver?',
      en: 'Which urgent challenge in today’s organizations motivates you most to solve?',
    },
    options: [
      {
        id: 'need_1_a',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'adopción responsable y rentable de IA', en: 'responsible, ROI-driven AI adoption' },
        es: 'Cerrar la brecha entre experimentar con IA y lograr impacto real y ético en el negocio.',
        en: 'Bridging the gap between AI hype and measurable, ethical business impact.',
      },
      {
        id: 'need_1_b',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'retención y reconversión del talento', en: 'talent retention and reskilling' },
        es: 'Evitar la fuga de talento transformando liderazgos rígidos en culturas adaptables.',
        en: 'Preventing talent drain by evolving rigid management into adaptable leadership.',
      },
      {
        id: 'need_1_c',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'rentabilidad operativa en entornos inciertos', en: 'margin resilience in volatile markets' },
        es: 'Ayudar a empresas medianas a profesionalizar su operación y proteger márgenes.',
        en: 'Helping mid-market companies professionalize operations and protect margins.',
      },
      {
        id: 'need_1_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'soluciones ágiles para PyMEs desatendidas', en: 'agile solutions for underserved SMBs' },
        es: 'Llevar servicios especializados de nivel corporativo a PyMEs que no pueden pagar grandes firmas.',
        en: 'Bringing enterprise-grade capabilities to SMBs priced out of large consultancies.',
      },
    ],
  },
  {
    id: 'need_2',
    index: 14,
    pillar: 'need',
    prompt: {
      es: '¿Qué falla crítica observas con más frecuencia en tu industria o función?',
      en: 'Which critical failure do you observe most often across your industry or function?',
    },
    options: [
      {
        id: 'need_2_a',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'decisiones por intuición sin datos limpios', en: 'gut-feel choices lacking clean data' },
        es: 'Equipos que deciden por intuición o urgencia por falta de indicadores confiables.',
        en: 'Teams making reactive decisions without clean, trustworthy metrics.',
      },
      {
        id: 'need_2_b',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'silos entre áreas técnicas y humanas', en: 'silos between tech and people' },
        es: 'Desconexión total entre tecnología, negocio y las personas que ejecutan el trabajo.',
        en: 'Disconnection between technology, business goals, and the people doing the work.',
      },
      {
        id: 'need_2_c',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'estrategias brillantes sin disciplina de ejecución', en: 'great strategies without execution rigor' },
        es: 'Planes estratégicos impecables en papel que se diluyen al bajar a la operación.',
        en: 'Polished strategy decks that break down as soon as execution begins.',
      },
      {
        id: 'need_2_d',
        cluster: 'human',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'acompañamiento cercano y humano al cliente', en: 'human-centered client experience' },
        es: 'Experiencias de servicio frías y robotizadas que perdieron cercanía con el cliente.',
        en: 'Cold, over-automated service experiences that lost genuine human connection.',
      },
    ],
  },
  {
    id: 'need_3',
    index: 15,
    pillar: 'need',
    prompt: {
      es: 'En el mercado hacia 2027, ¿dónde crees que tu contribución genera mayor impacto social o económico?',
      en: 'Looking toward 2027, where can your work generate the strongest economic or social impact?',
    },
    options: [
      {
        id: 'need_3_a',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'empleabilidad y transición justa hacia la IA', en: 'workforce reskilling for the AI era' },
        es: 'Reentrenar equipos existentes para que trabajen con IA sin quedar desplazados.',
        en: 'Upskilling existing teams to thrive alongside AI rather than being displaced.',
      },
      {
        id: 'need_3_b',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'creación de empleo mediante nuevos negocios', en: 'job creation via scalable ventures' },
        es: 'Impulsar negocios sostenibles o franquicias locales que generen empleo formal.',
        en: 'Growing sustainable businesses or local franchises that create quality jobs.',
      },
      {
        id: 'need_3_c',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'productividad limpia y reducción de desperdicio', en: 'lean productivity and waste reduction' },
        es: 'Optimizar cadenas, energía o tiempos mediante analítica predictiva.',
        en: 'Optimizing supply chains, energy, and cycle times with predictive analytics.',
      },
      {
        id: 'need_3_d',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'expansión regional e internacionalización', en: 'cross-border LATAM/US expansion' },
        es: 'Ayudar a empresas latinoamericanas a competir y vender en mercados globales.',
        en: 'Helping regional companies professionalize and scale into global markets.',
      },
    ],
  },
  {
    id: 'need_4',
    index: 16,
    pillar: 'need',
    prompt: {
      es: '¿Qué tipo de transformación prefieres liderar para dejar una organización mejor de como la encontraste?',
      en: 'Which transformation would you most want to lead to leave an organization stronger?',
    },
    options: [
      {
        id: 'need_4_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'turnaround comercial y disciplinamiento financiero', en: 'commercial turnaround and margin focus' },
        es: 'Ordenar portafolio, precios y ejecución comercial para volver a crecer sano.',
        en: 'Refocusing portfolio, pricing, and commercial execution to restore healthy growth.',
      },
      {
        id: 'need_4_b',
        cluster: 'ai_data',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'digitalización accesible para negocios tradicionales', en: 'practical digitization for traditional firms' },
        es: 'Modernizar empresas tradicionales con herramientas digitales simples pero efectivas.',
        en: 'Modernizing traditional businesses with simple, high-ROI digital workflows.',
      },
      {
        id: 'need_4_c',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'cultura de accountability y bienestar', en: 'accountable yet healthy team culture' },
        es: 'Construir culturas exigentes en resultados pero sanas y respetuosas con las personas.',
        en: 'Building high-accountability cultures that also protect human well-being.',
      },
      {
        id: 'need_4_d',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'gobierno de datos y claridad de KPIs', en: 'data governance and KPI clarity' },
        es: 'Instalar una única fuente de verdad en KPIs para terminar con reportes contradictorios.',
        en: 'Establishing a single source of truth in KPIs to end conflicting reports.',
      },
    ],
  },
  {
    id: 'need_5',
    index: 17,
    pillar: 'need',
    prompt: {
      es: '¿A quiénes disfrutas más ayudar a través de los resultados de tu trabajo?',
      en: 'Who do you find it most rewarding to serve through the outcomes of your work?',
    },
    options: [
      {
        id: 'need_5_a',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'directores y fundadores con decisiones críticas', en: 'executives and founders at inflection points' },
        es: 'Fundadores o directores que enfrentan decisiones críticas de crecimiento o reestructura.',
        en: 'Founders or executives navigating high-stakes growth or restructuring choices.',
      },
      {
        id: 'need_5_b',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'equipos operativos en primera línea', en: 'frontline and middle-management teams' },
        es: 'Jefaturas y equipos operativos que necesitan herramientas prácticas para rendir mejor.',
        en: 'Managers and frontline teams needing practical systems to perform better.',
      },
      {
        id: 'need_5_c',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'áreas saturadas por procesos manuales', en: 'teams bottlenecked by manual ops' },
        es: 'Áreas saturadas de carga administrativa que ganan horas valiosas al automatizarse.',
        en: 'Overloaded operational teams reclaiming hours through smart automation.',
      },
      {
        id: 'need_5_d',
        cluster: 'human',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'clientes finales y comunidades locales', en: 'end customers and local communities' },
        es: 'Clientes finales o consumidores locales que valoran un servicio honesto y cercano.',
        en: 'End customers or local communities who value honest, attentive service.',
      },
    ],
  },
  {
    id: 'need_6',
    index: 18,
    pillar: 'need',
    prompt: {
      es: 'Cuando miras las tendencias de tu sector, ¿qué necesidad ves subatendida hoy?',
      en: 'Looking at your sector’s trends, which need seems most underserved today?',
    },
    options: [
      {
        id: 'need_6_a',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'implementadores IA con criterio de negocio', en: 'AI practitioners with business judgment' },
        es: 'Perfiles que sepan conectar la IA con cumplimiento, riesgos y retorno real.',
        en: 'Professionals who connect AI capabilities with compliance, risk, and real ROI.',
      },
      {
        id: 'need_6_b',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'integración inter-áreas de extremo a extremo', en: 'end-to-end cross-functional ownership' },
        es: 'Líderes capaces de ver la operación de punta a punta y no solo su silo.',
        en: 'Leaders who own end-to-end value delivery rather than defending departmental silos.',
      },
      {
        id: 'need_6_c',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'mentoría práctica para nuevos mandos', en: 'practical coaching for new leaders' },
        es: 'Acompañamiento real para gerentes promovidos sin herramientas de liderazgo.',
        en: 'Hands-on support for newly promoted managers stepping up without leadership tools.',
      },
      {
        id: 'need_6_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'servicios especializados flexibles bajo demanda', en: 'fractional and on-demand specialist services' },
        es: 'Talento senior fraccional o consultivo disponible por proyecto sin nómina fija.',
        en: 'Fractional senior talent available per initiative without full-time overhead.',
      },
    ],
  },

  // ── BLOQUE 4: POR LO QUE TE PUEDEN PAGAR BIEN (paid_1..6) ───────────────────
  {
    id: 'paid_1',
    index: 19,
    pillar: 'paid',
    prompt: {
      es: 'Si piensas en cómo capturar mayor ingreso en los próximos años, ¿qué vehículo te atrae más vs. menos?',
      en: 'Thinking about maximizing your earning power ahead, which vehicle appeals most vs. least?',
    },
    options: [
      {
        id: 'paid_1_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'posición directiva con compensación total sólida', en: 'executive corporate compensation package' },
        es: 'Rol ejecutivo corporativo con sueldo base competitivo, bonos y prestaciones.',
        en: 'Executive corporate role with strong base salary, performance bonus, and benefits.',
      },
      {
        id: 'paid_1_b',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'honorarios por consultoría o roles fraccionales', en: 'consulting retainers and fractional roles' },
        es: 'Consultoría independiente o dirección fraccional cobrando por proyecto o retainer.',
        en: 'Independent consulting or fractional leadership billed per project or retainer.',
      },
      {
        id: 'paid_1_c',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'negocio propio o franquicia operando', en: 'owning an operating business or franchise' },
        es: 'Emprender un negocio propio o adquirir una franquicia probada con flujo escalable.',
        en: 'Building your own venture or acquiring a proven franchise with scalable cash flow.',
      },
      {
        id: 'paid_1_d',
        cluster: 'ai_data',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'productos o soluciones escalables con tecnología', en: 'tech-leveraged scalable solutions' },
        es: 'Crear activos, metodologías o soluciones digitales vendibles más allá de tus horas.',
        en: 'Creating scalable frameworks, assets, or tech-enabled services beyond billable hours.',
      },
    ],
  },
  {
    id: 'paid_2',
    index: 20,
    pillar: 'paid',
    prompt: {
      es: '¿Qué combinación de valor rara y escasa consideras tu mejor argumento para cobrar bien?',
      en: 'Which rare value combination is your strongest anchor for top compensation?',
    },
    options: [
      {
        id: 'paid_2_a',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'dominio técnico/IA + lectura estratégica', en: 'AI/data fluency + strategic acumen' },
        es: 'Combinar analítica/IA avanzada con criterio comercial o financiero de alto nivel.',
        en: 'Combining advanced analytics/AI fluency with senior commercial or financial acumen.',
      },
      {
        id: 'paid_2_b',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'gestión de equipos grandes y cambio cultural', en: 'large-team leadership and change delivery' },
        es: 'Capacidad probada de dirigir equipos complejos y entregar cambios sin rotación tóxica.',
        en: 'Proven ability to lead large teams through transformation without losing key talent.',
      },
      {
        id: 'paid_2_c',
        cluster: 'business',
        pathAffinity: 'consulting',
        traitTag: { es: 'diagnóstico rápido y roadmap accionable', en: 'rapid diagnosis and actionable roadmaps' },
        es: 'Ahorrarle meses de prueba y error a una empresa con diagnósticos precisos desde el día 1.',
        en: 'Saving organizations months of trial and error with sharp diagnostics from day one.',
      },
      {
        id: 'paid_2_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'desarrollo comercial y cartera de relaciones', en: 'business development and client network' },
        es: 'Tu red de relaciones B2B y habilidad para convertir necesidades en contratos rentables.',
        en: 'Your B2B network and ability to convert client pain points into profitable contracts.',
      },
    ],
  },
  {
    id: 'paid_3',
    index: 21,
    pillar: 'paid',
    prompt: {
      es: 'En cuanto a cultura empresarial, ¿qué entorno multiplica más tu desempeño (y cuál te frena)?',
      en: 'Regarding company culture, which environment boosts your performance most vs. least?',
    },
    options: [
      {
        id: 'paid_3_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'multinacional estructurada orientada a resultados', en: 'structured, results-driven enterprise' },
        es: 'Multinacional o corporativo sólido con meritocracia clara y metas ambiciosas.',
        en: 'Structured enterprise or multinational with clear meritocracy and bold targets.',
      },
      {
        id: 'paid_3_b',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'cultura ágil orientada a datos e innovación', en: 'agile, data-driven innovation culture' },
        es: 'Empresa ágil o scale-up con cultura experimental, feedback continuo y adopción de IA.',
        en: 'Agile scale-up or modern firm with continuous feedback and strong AI adoption.',
      },
      {
        id: 'paid_3_c',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'alianza profesional basada en autonomía', en: 'high-trust autonomous partnership' },
        es: 'Trabajar por resultados con clientes o socios sin microgestión ni burocracia interna.',
        en: 'Delivering outcomes for clients or partners free of internal bureaucracy.',
      },
      {
        id: 'paid_3_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'independencia total asumiendo riesgo calculado', en: 'full ownership with calculated upside' },
        es: 'Asumir riesgo calculado donde tu ganancia refleja directamente el valor que generas.',
        en: 'Taking calculated entrepreneurial risk where upside directly reflects value created.',
      },
    ],
  },
  {
    id: 'paid_4',
    index: 22,
    pillar: 'paid',
    prompt: {
      es: 'Si una empresa o cliente te contrata mañana, ¿por qué resultado concreto pagaría con gusto?',
      en: 'If an employer or client hired you tomorrow, which concrete outcome would they happily pay for?',
    },
    options: [
      {
        id: 'paid_4_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'ahorro de costos y eficiencia medible', en: 'measurable cost reduction and efficiency' },
        es: 'Reducir costos operativos o desperdicios manteniendo o elevando la calidad.',
        en: 'Reducing operational costs or waste while maintaining or elevating quality.',
      },
      {
        id: 'paid_4_b',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'acelerar productividad con flujos IA/datos', en: 'accelerating productivity via AI/data' },
        es: 'Implementar automatizaciones o tableros que ahorran cientos de horas al mes.',
        en: 'Deploying automations or analytics workflows that save hundreds of hours monthly.',
      },
      {
        id: 'paid_4_c',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'construir y retener equipos de alto calibre', en: 'building and retaining top teams' },
        es: 'Formar un equipo sólido, autónomo y confiable que cumpla sus metas trimestre a trimestre.',
        en: 'Building an accountable, high-performing team that hits targets every quarter.',
      },
      {
        id: 'paid_4_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'abrir nuevas líneas de ingreso o mercados', en: 'opening new revenue streams' },
        es: 'Crear o escalar una nueva línea de ingresos desde validación hasta rentabilidad.',
        en: 'Launching or scaling a new revenue line from early validation to profitability.',
      },
    ],
  },
  {
    id: 'paid_5',
    index: 23,
    pillar: 'paid',
    prompt: {
      es: 'Sobre estabilidad vs. upside económico, ¿qué balance prefieres en esta etapa de tu carrera?',
      en: 'On stability versus financial upside, which trade-off fits this stage of your career?',
    },
    options: [
      {
        id: 'paid_5_a',
        cluster: 'human',
        pathAffinity: 'corporate',
        traitTag: { es: 'estabilidad con crecimiento escalonado y liderazgo', en: 'stability with leadership progression' },
        es: 'Ingreso fijo sólido con ruta clara de crecimiento directivo y beneficios familiares.',
        en: 'Reliable fixed income with clear executive progression and comprehensive benefits.',
      },
      {
        id: 'paid_5_b',
        cluster: 'ai_data',
        pathAffinity: 'corporate',
        traitTag: { es: 'roles híbridos/remotos internacionales mejor pagados', en: 'high-paying global remote/hybrid roles' },
        es: 'Posición global remota o híbrida donde tus skills digitales compitan en mercados más altos.',
        en: 'Global remote or hybrid role where digital skills command international pay.',
      },
      {
        id: 'paid_5_c',
        cluster: 'human',
        pathAffinity: 'consulting',
        traitTag: { es: 'portafolio mixto de clientes y mentorías', en: 'diversified advisory client portfolio' },
        es: 'Diversificar ingresos entre 2 o 3 clientes recurrentes sin depender de un solo jefe.',
        en: 'Diversifying income across 2–3 retainer clients instead of relying on one employer.',
      },
      {
        id: 'paid_5_d',
        cluster: 'business',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'participación accionaria o propiedad de negocio', en: 'equity ownership or business asset' },
        es: 'Invertir tiempo o capital en un negocio propio, sociedad o franquicia con patrimonio real.',
        en: 'Investing time or capital into your own business, equity stake, or franchise.',
      },
    ],
  },
  {
    id: 'paid_6',
    index: 24,
    pillar: 'paid',
    prompt: {
      es: 'En tu negociación de próximo paso, ¿qué cláusula o condición valoras más vs. menos?',
      en: 'In negotiating your next chapter, which condition do you value most vs. least?',
    },
    options: [
      {
        id: 'paid_6_a',
        cluster: 'business',
        pathAffinity: 'corporate',
        traitTag: { es: 'bono ligado a KPIs y alcance directivo', en: 'KPI-linked bonus and executive scope' },
        es: 'Alcance claro sobre presupuesto y equipo, con bono anual ligado a resultados.',
        en: 'Clear budget and team ownership paired with an annual KPI-linked bonus.',
      },
      {
        id: 'paid_6_b',
        cluster: 'ai_data',
        pathAffinity: 'consulting',
        traitTag: { es: 'entregables de alto valor sin horas presenciales', en: 'high-value deliverables over seat time' },
        es: 'Cobrar por entregable de impacto y arquitectura de solución, no por horas silla.',
        en: 'Pricing by high-impact deliverables and architecture rather than hours at a desk.',
      },
      {
        id: 'paid_6_c',
        cluster: 'human',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'libertad de elegir clientes y propósito', en: 'freedom to choose clients and mission' },
        es: 'Libertad para elegir con quién trabajas y construir una marca personal respetada.',
        en: 'Freedom to choose who you work with and build a respected personal brand.',
      },
      {
        id: 'paid_6_d',
        cluster: 'ai_data',
        pathAffinity: 'entrepreneurship',
        traitTag: { es: 'propiedad intelectual y modelos replicables', en: 'repeatable IP and scalable systems' },
        es: 'Retener propiedad sobre sistemas, playbooks o activos escalables que desarrolles.',
        en: 'Retaining ownership of repeatable playbooks, systems, or scalable IP you build.',
      },
    ],
  },
];

const IKIGAI_ARCHETYPES = {
  strategic_architect: {
    id: 'strategic_architect',
    primaryPillars: ['good', 'paid'],
    recommendedFocus: 'corporate',
    es: {
      name: 'Arquitecto Estratégico',
      tagline: 'Conviertes la complejidad en dirección clara, prioridades y resultados sostenibles.',
      description: 'Tu balance entre propósito, capacidad ejecutiva y demanda de mercado te posiciona para liderar transformaciones corporativas con visión integral.',
      superpower: 'Estructurar sistemas, alinear áreas clave y sostener ejecución disciplinada.',
      watchout: 'Cuidar que la búsqueda de perfección estructural no frene experimentaciones rápidas.',
    },
    en: {
      name: 'Strategic Architect',
      tagline: 'You turn complexity into clear direction, sharp priorities, and durable outcomes.',
      description: 'Your balance across purpose, executive capability, and market value positions you to lead enterprise-wide initiatives.',
      superpower: 'Designing systems, aligning key stakeholders, and sustaining disciplined execution.',
      watchout: 'Watch that architectural thoroughness does not slow down agile experimentation.',
    },
  },
  ai_catalyst: {
    id: 'ai_catalyst',
    primaryPillars: ['good', 'need'],
    recommendedFocus: 'corporate',
    es: {
      name: 'Catalizador de IA y Negocio',
      tagline: 'Unes fluidez tecnológica y analítica con retorno financiero real.',
      description: 'Tu perfil combina comprensión práctica de IA y datos con foco en eficiencia, márgenes y decisiones basadas en evidencia — uno de los perfiles más escasos hacia 2027.',
      superpower: 'Traducir capacidades de datos e IA en ahorro de tiempo, ingresos y ventaja competitiva.',
      watchout: 'Asegurar acompañamiento humano y gestión del cambio para que el equipo adopte las soluciones.',
    },
    en: {
      name: 'AI & Business Catalyst',
      tagline: 'You bridge data and AI fluency directly into measurable commercial ROI.',
      description: 'You combine practical AI and analytical literacy with margin focus and evidence-based judgment — one of the scarcest WEF 2027 talent profiles.',
      superpower: 'Translating AI and data capabilities into cycle-time savings and competitive edge.',
      watchout: 'Pair technical solutions with strong change management so teams actually adopt them.',
    },
  },
  people_multiplier: {
    id: 'people_multiplier',
    primaryPillars: ['love', 'need'],
    recommendedFocus: 'corporate',
    es: {
      name: 'Multiplicador de Talento',
      tagline: 'Elevas el desempeño colectivo construyendo confianza, claridad y cultura adaptable.',
      description: 'Tu mayor energía nace al desarrollar personas, destrabar silos y transformar grupos en equipos autónomos de alto desempeño.',
      superpower: 'Coaching cercano, alineación de intereses opuestos y retención de talento clave.',
      watchout: 'Respaldar siempre tu liderazgo humano con métricas duras de negocio al negociar compensación.',
    },
    en: {
      name: 'Talent Multiplier',
      tagline: 'You elevate collective performance through trust, clarity, and adaptable culture.',
      description: 'Your strongest energy comes from unlocking people, bridging silos, and turning groups into high-ownership teams.',
      superpower: 'Hands-on coaching, stakeholder alignment, and retaining high-caliber talent.',
      watchout: 'Always pair people-centered impact with hard business metrics when positioning your value.',
    },
  },
  impact_builder: {
    id: 'impact_builder',
    primaryPillars: ['love', 'need'],
    recommendedFocus: 'entrepreneurship',
    es: {
      name: 'Constructor de Impacto',
      tagline: 'Detectas necesidades reales del mercado y construyes soluciones viables con propósito.',
      description: 'Te impulsa resolver brechas relevantes de tu industria combinando pragmatismo comercial con huella tangible en clientes y comunidades.',
      superpower: 'Conectar problemas desatendidos con modelos sostenibles de servicio o negocio.',
      watchout: 'Evitar dispersarte en demasiadas causas a la vez; prioriza donde la disposición a pagar es clara.',
    },
    en: {
      name: 'Impact Builder',
      tagline: 'You spot underserved market needs and build sustainable solutions with purpose.',
      description: 'You thrive solving meaningful industry gaps by blending commercial pragmatism with tangible human or operational impact.',
      superpower: 'Connecting real market pain points to viable, repeatable service or business models.',
      watchout: 'Avoid spreading energy across too many causes at once; anchor in clear willingness to pay.',
    },
  },
  advisory_solver: {
    id: 'advisory_solver',
    primaryPillars: ['good', 'paid'],
    recommendedFocus: 'consulting',
    es: {
      name: 'Estratega Consultivo',
      tagline: 'Diagnosticas rápido, ordenas el caos y entregas claridad accionable de alto valor.',
      description: 'Tu mezcla de credibilidad interpersonal, criterio analítico y versatilidad de casos te favorece en consultoría especializada, liderazgo fraccional o proyectos estratégicos.',
      superpower: 'Hacer las preguntas exactas y diseñar hojas de ruta ejecutables en semanas.',
      watchout: 'Empaquetar tu conocimiento en ofertas concretas con alcance y tarifa claros, no horas sueltas.',
    },
    en: {
      name: 'Advisory Strategist',
      tagline: 'You diagnose fast, bring clarity to ambiguity, and deliver high-value roadmaps.',
      description: 'Your blend of executive credibility, diagnostic rigor, and case versatility shines in specialized consulting, fractional leadership, or strategic transformation.',
      superpower: 'Asking the sharpest questions and structuring actionable 90-day roadmaps.',
      watchout: 'Package your expertise into clear outcome-based offers rather than open-ended hours.',
    },
  },
  venture_creator: {
    id: 'venture_creator',
    primaryPillars: ['love', 'paid'],
    recommendedFocus: 'entrepreneurship',
    es: {
      name: 'Creador de Negocios',
      tagline: 'Conviertes iniciativa, visión comercial y autonomía en tracción propia.',
      description: 'Tu perfil muestra alta afinidad por construir patrimonio independiente, liderar ventas, desarrollar ofertas B2B o operar negocios/franquicias escalables.',
      superpower: 'Empuje comercial, tolerancia al riesgo calculado y enfoque directo en ingresos.',
      watchout: 'Validar flujos de caja, tiempos de maduración y colchón financiero antes de comprometer capital.',
    },
    en: {
      name: 'Venture Creator',
      tagline: 'You turn commercial drive, ownership, and calculated risk into direct market traction.',
      description: 'You show strong affinity for building independent equity — leading B2B sales, launching specialized practices, or scaling operating businesses and franchises.',
      superpower: 'Commercial grit, pragmatic pivoting, and relentless focus on revenue.',
      watchout: 'Stress-test cash runway and unit economics before committing capital or exiting fixed income.',
    },
  },
  operational_scaler: {
    id: 'operational_scaler',
    primaryPillars: ['good', 'paid'],
    recommendedFocus: 'corporate',
    es: {
      name: 'Escalador de Operaciones',
      tagline: 'Transformas metas ambiciosas en sistemas confiables, rentables y repetibles.',
      description: 'Destacas tomando operaciones complejas, eliminando fricciones y escalando márgenes y cumplimiento con disciplina ejecutiva.',
      superpower: 'Priorización 80/20, control de KPIs y confiabilidad bajo alta presión.',
      watchout: 'Comunicar con visibilidad el impacto estratégico de tus logros operativos ante Dirección.',
    },
    en: {
      name: 'Operations Scaler',
      tagline: 'You turn bold goals into reliable, profitable, repeatable operating systems.',
      description: 'You excel at taking complex operations, removing friction, and scaling margins and delivery with executive discipline.',
      superpower: '80/20 prioritization, KPI control, and rock-solid execution under pressure.',
      watchout: 'Make sure senior leadership sees the strategic business value behind your operational wins.',
    },
  },
  human_translator: {
    id: 'human_translator',
    primaryPillars: ['good', 'need'],
    recommendedFocus: 'consulting',
    es: {
      name: 'Puente Humano-Tecnológico',
      tagline: 'Traduce analítica e IA a lenguaje humano para que las organizaciones realmente cambien.',
      description: 'Combinas sensibilidad por las personas con dominio práctico de datos y herramientas digitales: el perfil clave para evitar que la tecnología choque con la cultura.',
      superpower: 'Empatía ejecutiva + storytelling con datos + adopción práctica de tecnología.',
      watchout: 'Evitar quedar atrapado solo como soporte operativo; posiciona tu rol en el diseño de decisiones.',
    },
    en: {
      name: 'Human-Tech Translator',
      tagline: 'You translate AI and analytics into human clarity so organizations genuinely evolve.',
      description: 'You blend deep awareness of people and culture with practical data fluency — the bridge that turns digital investments into real adoption.',
      superpower: 'Executive empathy, data storytelling, and practical tech enablement.',
      watchout: 'Avoid getting boxed into pure support work; anchor your positioning in strategic decisions.',
    },
  },
};

function getArchetypeMeta(archetypeId, locale = 'es') {
  const loc = normalizeLocale(locale);
  const arch = IKIGAI_ARCHETYPES[archetypeId] || IKIGAI_ARCHETYPES.strategic_architect;
  return {
    id: arch.id,
    primaryPillars: arch.primaryPillars,
    recommendedFocus: arch.recommendedFocus,
    ...arch[loc],
  };
}

function getPublicIkigaiInstrument(rawLocale = 'es') {
  const locale = normalizeLocale(rawLocale);
  return {
    instrumentVersion: INSTRUMENT_VERSION,
    locale,
    totalScreens: MAXDIFF_SCREENS.length,
    estimatedMinutes: '6-8',
    blocks: PILLAR_IDS.map((pid) => ({
      id: pid,
      order: BLOCK_META[pid].order,
      offerKey: BLOCK_META[pid].offerKey,
      ...BLOCK_META[pid][locale],
    })),
    screens: MAXDIFF_SCREENS.map((s) => ({
      id: s.id,
      index: s.index,
      pillar: s.pillar,
      blockOrder: BLOCK_META[s.pillar].order,
      blockTitle: BLOCK_META[s.pillar][locale].title,
      prompt: s.prompt[locale],
      options: s.options.map((opt) => ({
        id: opt.id,
        label: opt[locale],
        cluster: opt.cluster,
      })),
    })),
  };
}

function joinSignals(list = [], locale = 'es') {
  const clean = (Array.isArray(list) ? list : []).filter(Boolean).slice(0, 3);
  if (clean.length === 0) {
    return locale === 'en' ? 'high-impact strategic work' : 'retos estratégicos de alto impacto';
  }
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) {
    return locale === 'en' ? `${clean[0]} and ${clean[1]}` : `${clean[0]} y ${clean[1]}`;
  }
  return locale === 'en'
    ? `${clean[0]}, ${clean[1]}, and ${clean[2]}`
    : `${clean[0]}, ${clean[1]} y ${clean[2]}`;
}

function buildFallbackIkigaiSynthesis({
  pillarScores = {},
  archetypeId = 'strategic_architect',
  topSignalsByPillar = {},
  talentStack = {},
  pathAffinities = {},
  locale: rawLocale = 'es',
}) {
  const locale = normalizeLocale(rawLocale);
  const arch = getArchetypeMeta(archetypeId, locale);
  const loveList = joinSignals(topSignalsByPillar.love, locale);
  const goodList = joinSignals(topSignalsByPillar.good, locale);
  const needList = joinSignals(topSignalsByPillar.need, locale);
  const paidList = joinSignals(topSignalsByPillar.paid, locale);

  const clusters = Array.isArray(talentStack?.clusters) ? talentStack.clusters : [];
  const topCluster = clusters[0]?.label || (locale === 'en' ? 'business execution' : 'visión de negocio');
  const secondCluster = clusters[1]?.label || (locale === 'en' ? 'AI & data fluency' : 'IA y datos');

  if (locale === 'en') {
    const careerRoutes = [
      {
        type: 'corporate',
        affinityPct: Number(pathAffinities?.corporate ?? 65),
        title: `Corporate Leadership (${arch.name})`,
        rationale: `Leverage your ${topCluster} and ${secondCluster} stack in mid-to-senior corporate roles focused on ${paidList}.`,
        nextAction: 'Filter roles in Job Matches that emphasize cross-functional ownership and measurable KPIs.',
      },
      {
        type: 'consulting',
        affinityPct: Number(pathAffinities?.consulting ?? 60),
        title: 'Fractional & Specialized Advisory',
        rationale: `Package your expertise around ${goodList} into 60–90 day diagnostic and implementation engagements.`,
        nextAction: 'Explore consulting or fractional blueprints once your Career Project reaches 100%.',
      },
      {
        type: 'entrepreneurship',
        affinityPct: Number(pathAffinities?.entrepreneurship ?? 55),
        title: 'Venture, Practice, or Proven Franchise',
        rationale: `Channel your energy for ${needList} into an independent offer or operating asset with clear unit economics.`,
        nextAction: 'Compare independent practice vs. curated franchise options inside the Entrepreneurship module.',
      },
    ].sort((a, b) => b.affinityPct - a.affinityPct);

    return {
      executiveInsight: `Your MaxDiff profile aligns with "${arch.name}" (Ikigai index ${pillarScores.ikigaiIndex || 70}%). You gain momentum when combining ${topCluster} with ${secondCluster}, anchored around ${loveList}.`,
      quadrantDrafts: {
        ikigai_amas: `I feel most energized when ${loveList}, working in environments where I can build momentum alongside clear goals and continuous learning.`,
        ikigai_bueno: `My standout strengths center on ${goodList}, turning ambiguous situations into structured decisions and measurable execution.`,
        ikigai_necesita: `I want to help organizations solve urgent gaps around ${needList}, connecting strategy, people, and modern workflows with real accountability.`,
        ikigai_pagar: `Decision-makers will gladly pay for my rare blend of ${paidList}, backed by my ${topCluster} and ${secondCluster} capabilities.`,
      },
      triggerQuestions: {
        ikigai_amas: 'Which concrete project from your past 5 years made you lose track of time—and what exact part of it would you refuse to give up?',
        ikigai_bueno: 'What measurable outcome have colleagues or bosses praised you for repeatedly, even when it felt effortless to you?',
        ikigai_necesita: 'Which recurring industry mistake frustrates you enough to step in and fix it with your own methodology?',
        ikigai_pagar: 'What rare combination of experience and skills makes your profile harder to replace—and who values it most right now?',
      },
      careerRoutes,
    };
  }

  const careerRoutes = [
    {
      type: 'corporate',
      affinityPct: Number(pathAffinities?.corporate ?? 65),
      title: `Liderazgo Corporativo (${arch.name})`,
      rationale: `Capitaliza tu combinación de ${topCluster} y ${secondCluster} en posiciones con alcance real sobre ${paidList}.`,
      nextAction: 'Explora vacantes alineadas a tu perfil con foco en impacto medible y crecimiento.',
    },
    {
      type: 'consulting',
      affinityPct: Number(pathAffinities?.consulting ?? 60),
      title: 'Consultoría Especializada o Rol Fraccional',
      rationale: `Empaqueta tu fortaleza en ${goodList} en diagnósticos y roadmaps concretos de 60 a 90 días para empresas medianas.`,
      nextAction: 'Estructura tu oferta consultiva o fraccional en el módulo de Emprendimiento al completar tu tablero.',
    },
    {
      type: 'entrepreneurship',
      affinityPct: Number(pathAffinities?.entrepreneurship ?? 55),
      title: 'Negocio Propio o Franquicia Validada',
      rationale: `Canaliza tu impulso hacia ${needList} en una práctica independiente o activo rentable con flujo recurrente.`,
      nextAction: 'Evalúa rutas de negocio y franquicias compatibles con tu presupuesto en Emprendimiento.',
    },
  ].sort((a, b) => b.affinityPct - a.affinityPct);

  return {
    executiveInsight: `Tu perfil MaxDiff refleja el arquetipo "${arch.name}" (índice Ikigai ${pillarScores.ikigaiIndex || 70}%). Generas mayor tracción al combinar ${topCluster} con ${secondCluster}, poniendo en el centro ${loveList}.`,
    quadrantDrafts: {
      ikigai_amas: `Me energiza profundamente ${loveList}, especialmente cuando colaboro en entornos claros donde puedo impulsar mejoras tangibles y seguir aprendiendo.`,
      ikigai_bueno: `Destaco naturalmente en ${goodList}, logrando transformar situaciones complejas en decisiones claras y ejecución confiable para el equipo.`,
      ikigai_necesita: `Quiero ayudar a las organizaciones a resolver brechas urgentes vinculadas con ${needList}, uniendo estrategia, tecnología práctica y enfoque humano.`,
      ikigai_pagar: `Las empresas o clientes valoran pagar por mi capacidad de aportar ${paidList}, respaldada por mi stack de ${topCluster} y ${secondCluster}.`,
    },
    triggerQuestions: {
      ikigai_amas: '¿Qué proyecto concreto de tus últimos 5 años te hizo perder la noción del tiempo y qué parte exacta te gustaría repetir en tu siguiente rol?',
      ikigai_bueno: '¿Qué logro medible te han reconocido colegas o directivos de forma recurrente, incluso cuando para ti parecía sencillo resolverlo?',
      ikigai_necesita: '¿Qué error repetido ves hoy en tu industria que te indigna o motiva lo suficiente como para proponer una solución propia?',
      ikigai_pagar: '¿Qué combinación escasa de experiencia, criterio y habilidades hace difícil reemplazarte y qué tipo de empresa la necesita con urgencia?',
    },
    careerRoutes,
  };
}

module.exports = {
  INSTRUMENT_VERSION,
  PILLAR_IDS,
  PILLAR_TO_OFFER_KEY,
  CLUSTER_IDS,
  PATH_IDS,
  BLOCK_META,
  CLUSTER_META,
  INTERSECTION_META,
  MAXDIFF_SCREENS,
  IKIGAI_ARCHETYPES,
  normalizeLocale,
  getArchetypeMeta,
  getPublicIkigaiInstrument,
  buildFallbackIkigaiSynthesis,
};
