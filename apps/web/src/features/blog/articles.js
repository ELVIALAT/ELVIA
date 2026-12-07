// features/blog/articles.js
// Catálogo estructurado y bilingüe (ES / EN) del Blog Corporativo B2B de ELVIA.
// Separado de la Biblioteca de candidatos: enfocado en RR. HH., Dirección General y líderes de talento.
// Para agregar o reemplazar artículos propios, añade un objeto a BLOG_ARTICLES siguiendo exactamente esta estructura.

export const BLOG_CATEGORIES = {
  es: [
    { id: 'todos', label: 'Todos' },
    { id: 'marca-empleadora', label: 'Marca empleadora' },
    { id: 'clima-y-esg', label: 'Clima de salida y ESG' },
    { id: 'metodologia', label: 'Metodología ELVIA' },
  ],
  en: [
    { id: 'todos', label: 'All' },
    { id: 'marca-empleadora', label: 'Employer brand' },
    { id: 'clima-y-esg', label: 'Exit climate & ESG' },
    { id: 'metodologia', label: 'ELVIA Method' },
  ],
}

export const BLOG_COPY = {
  es: {
    seoTitle: 'Blog Corporativo ELVIA | Outplacement, Marca Empleadora y Clima de Salida',
    seoDescription:
      'Artículos ejecutivos para direcciones de Recursos Humanos y liderazgo en Hispanoamérica sobre transición laboral autogestionada y marca empleadora.',
    eyebrow: 'Blog Corporativo · Recursos Humanos y Dirección',
    title: 'Ideas prácticas para cuidar a tu gente y tu marca empleadora.',
    subtitle:
      'Contenido dirigido a organizaciones en Hispanoamérica (distinto de nuestra Biblioteca interna para candidatos).',
    readMore: 'Leer artículo',
    backToBlog: 'Volver al blog',
    backToHome: 'Volver al inicio',
    backToLanding2: 'Ver Landing 2',
    keyTakeawaysTitle: 'Tres puntos clave',
    ctaBoxTitle: '¿Quieres revisar cómo aplicar esto en tu compañía?',
    ctaBoxDesc: 'Nos adaptamos a tus requerimientos desde una persona, en español e inglés, en toda Hispanoamérica.',
    ctaBoxButton: 'Conversar con ELVIA',
    notFoundTitle: 'Artículo no encontrado',
    notFoundDesc: 'Este artículo pudo cambiar de enlace o aún está en preparación.',
    allCategoriesLabel: 'Filtrar por tema',
    relatedTitle: 'Otros artículos recomendados',
  },
  en: {
    seoTitle: 'ELVIA Corporate Blog | Outplacement, Employer Brand & Exit Climate',
    seoDescription:
      'Executive articles for HR leaders and organizations across Latin America on self-managed career transition and employer brand stewardship.',
    eyebrow: 'Corporate Blog · HR & Executive Leadership',
    title: 'Practical perspectives to protect people and your employer brand.',
    subtitle:
      'Built for HR teams and decision-makers across Latin America (separate from our internal candidate Library).',
    readMore: 'Read article',
    backToBlog: 'Back to blog',
    backToHome: 'Back to home',
    backToLanding2: 'View Landing 2',
    keyTakeawaysTitle: 'Three key takeaways',
    ctaBoxTitle: 'Want to apply this across your organization?',
    ctaBoxDesc: 'We tailor programs starting from a single person in Spanish and English across the region.',
    ctaBoxButton: 'Talk with ELVIA',
    notFoundTitle: 'Article not found',
    notFoundDesc: 'This article link may have moved or is still in draft.',
    allCategoriesLabel: 'Filter by topic',
    relatedTitle: 'Recommended next reads',
  },
}

export const BLOG_ARTICLES = [
  {
    slug: 'reestructura-laboral-y-marca-empleadora',
    categoryId: 'marca-empleadora',
    publishedLabel: '2026 · Guía RR. HH.',
    readMinutes: 4,
    es: {
      categoryLabel: 'Marca empleadora',
      title: 'Cómo gestionar una reestructura laboral sin dañar tu marca empleadora',
      excerpt:
        'El costo invisible de una salida sin estructura se refleja en reseñas públicas, prima salarial por oferta y rotación en quienes permanecen.',
      takeaways: [
        'Más del 83% de los candidatos revisa reseñas de excolaboradores antes de responder a una vacante (Glassdoor).',
        'Una reputación empleadora debilitada eleva al menos 10% la compensación necesaria para atraer talento (HBR · LinkedIn).',
        'Acompañar desde gerencia media hacia abajo demuestra coherencia real frente al equipo interno y al mercado.',
      ],
      sections: [
        {
          heading: 'Por qué el proceso de salida define tu atracción futura',
          body: 'Cuando una organización atraviesa un ajuste de plantilla, la conversación pública no termina el día de la firma. Quienes salen comparten su experiencia en redes profesionales y plataformas de evaluación, mientras que los equipos internos observan el nivel de respeto con el que la empresa trata a sus colegas.',
        },
        {
          heading: 'De privilegio ejecutivo a estándar accesible desde una persona',
          body: 'Tradicionalmente, el acompañamiento se reservaba únicamente al 5 o 10% de posiciones directivas. Hoy es posible extender claridad financiera, bienestar emocional y herramientas de empleabilidad 24/7 a gerencia media, jefaturas y especialistas desde una sola licencia.',
        },
      ],
    },
    en: {
      categoryLabel: 'Employer brand',
      title: 'How to manage a workforce restructuring without hurting your employer brand',
      excerpt:
        'The hidden cost of unstructured exits shows up in public reviews, salary premiums on new offers, and turnover among remaining staff.',
      takeaways: [
        'Over 83% of candidates check former-employee reviews before engaging with an open role (Glassdoor).',
        'A weakened employer reputation increases compensation premiums by at least 10% to attract candidates (HBR · LinkedIn).',
        'Supporting middle management downward demonstrates visible integrity to both internal teams and the market.',
      ],
      sections: [
        {
          heading: 'Why exits shape your next year of hiring',
          body: 'When an organization restructures, public perception does not end on separation day. Departing professionals share their experience across networks and review platforms while remaining teams closely watch how leadership cares for colleagues.',
        },
        {
          heading: 'From C-suite perk to scalable support starting at one person',
          body: 'Legacy agencies limited outplacement to 5 to 10% of senior executives. Today, companies can deliver financial runway clarity, emotional wellbeing check-ins, and 24/7 multilingual tools starting from a single seat.',
        },
      ],
    },
  },
  {
    slug: 'clima-de-salida-anonimo-indicador-elvia',
    categoryId: 'clima-y-esg',
    publishedLabel: '2026 · Gobierno Corporativo',
    readMinutes: 5,
    es: {
      categoryLabel: 'Clima de salida y ESG',
      title: 'Por qué el clima de salida anónimo protege al equipo que permanece',
      excerpt:
        'Medir sin exponer identidades convierte un cierre difícil en inteligencia accionable para comités directivos y reportes ESG Pilar Social (S).',
      takeaways: [
        'Las entrevistas de salida presenciales rara vez capturan motivos reales por temor a perder referencias.',
        'El umbral de anonimato agregado (k>=5) permite leer liderazgo, cultura y claridad de rol sin identificar personas.',
        'Separar privacidad individual y reporte corporativo genera confianza inmediata tanto en el candidato como en Legal y TI.',
      ],
      sections: [
        {
          heading: 'El límite de la entrevista de salida tradicional',
          body: 'En el momento de la desvinculación casi nadie expresa su diagnóstico real sobre el liderazgo o los cuellos de botella operativos. Sin anonimato técnico real, RR. HH. termina tomando decisiones con respuestas de cortesía.',
        },
        {
          heading: 'Cómo funciona el Indicador ELVIA',
          body: 'Dentro de la plataforma, cada persona puede responder de forma voluntaria tras estabilizar su transición. El sistema exige un mínimo agregado (k>=5) antes de mostrar resultados al comité, eliminando cualquier vínculo con CVs o actividad individual.',
        },
      ],
    },
    en: {
      categoryLabel: 'Exit climate & ESG',
      title: 'Why anonymous exit climate protects the teams who stay',
      excerpt:
        'Measuring patterns without exposing personal identities turns a difficult transition into actionable governance for boards and ESG Social Pillar (S).',
      takeaways: [
        'Live exit interviews rarely surface candid feedback because departing staff protect future references.',
        'Aggregated anonymity (k>=5) reveals leadership, culture, and role-clarity signals without singling out individuals.',
        'Separating participant privacy from corporate analytics builds immediate trust with candidates, Legal, and IT.',
      ],
      sections: [
        {
          heading: 'The blind spot of traditional exit interviews',
          body: 'At the exact moment of separation, few employees share honest feedback about management friction or broken workflows. Without technical anonymity, HR teams receive polite answers instead of useful signals.',
        },
        {
          heading: 'How the ELVIA Indicator adds clarity safely',
          body: 'Participants can share voluntary feedback inside the platform under strict k>=5 aggregation rules. HR receives structured executive insights without ever viewing personal CVs, applications, or individual identities.',
        },
      ],
    },
  },
  {
    slug: 'outplacement-gerencia-media-cuatro-rutas',
    categoryId: 'metodologia',
    publishedLabel: '2026 · Estrategia',
    readMinutes: 4,
    es: {
      categoryLabel: 'Metodología ELVIA',
      title: 'Gerencia media hacia abajo: del autoconocimiento a cuatro rutas de carrera',
      excerpt:
        'Reescribir un CV sin claridad previa solo multiplica envíos sin respuesta. La autogestión efectiva ordena primero a la persona y abre cuatro caminos.',
      takeaways: [
        'Empezar por propósito, fortalezas y finiquito real evita decisiones impulsivas en entrevistas.',
        'No toda transición termina en empleo dependiente: consultoría, rol fraccional y emprendimiento son vías concretas.',
        'La conexión con círculos entre pares, headhunters y áreas de TA acelera entrevistas calificadas en la región.',
      ],
      sections: [
        {
          heading: 'El problema de comenzar con una plantilla de currículum en frío',
          body: 'Cuando una persona de gerencia media o jefatura sale de su compañía tras varios años en el mismo rol, su primer obstáculo no es el formato del documento, sino traducir su experiencia en una propuesta de valor clara y dimensionar sus finanzas de transición.',
        },
        {
          heading: 'Cuatro rutas reales respaldadas por tecnología y red',
          body: 'Una vez definida la estrategia, ELVIA habilita ejecución bilingüe (ES / EN) con CV estándar Harvard ATS y Simulador de Voz, mientras abre opciones de empleo tradicional, consultoría independiente, roles fraccionales o evaluación estructurada de emprendimiento.',
        },
      ],
    },
    en: {
      categoryLabel: 'ELVIA Method',
      title: 'Middle management downward: from self-discovery to four career pathways',
      excerpt:
        'Rewriting a resume before establishing clarity multiplies cold applications. Effective self-management stabilizes the person first and opens four paths.',
      takeaways: [
        'Starting with purpose, strengths, and true financial runway prevents rushed career choices.',
        'Not every transition aims at salaried employment: consulting, fractional roles, and ventures offer real autonomy.',
        'Peer circles combined with headhunters and TA partners create practical momentum across Latin America.',
      ],
      sections: [
        {
          heading: 'Why cold resume editing stalls mid-level professionals',
          body: 'After years inside one organization, the hardest step for managers and team leads is translating experience into an external value narrative while getting calm clarity on monthly finances.',
        },
        {
          heading: 'Four pathways backed by bilingual AI and human community',
          body: 'Once direction is clear, participants activate bilingual (ES / EN) Harvard ATS resumes and Voice Interview practice across four paths: salaried roles, consulting, fractional work, or structured ventures.',
        },
      ],
    },
  },
]
