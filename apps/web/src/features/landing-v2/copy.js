// features/landing-v2/copy.js
// Diccionario limpio (ES / EN) para Landing 2 (/propuesta-v2).
// Respeta el copy institucional base del Hero, alinea las 3 vistas con capacidades reales de ELVIA
// (Finanzas Personales, Bienestar, 4 caminos reales incl. Franquicias, Portal RR. HH. actual + Indicador ELVIA),
// y elimina fuentes externas y jerga técnica en Marca empleadora.
import { ES as LANDING_ES } from '../landing/i18n/es'
import { EN as LANDING_EN } from '../landing/i18n/en'

export const V2_COPY = {
  es: {
    lang: 'es',
    seo: {
      title: 'ELVIA · Landing 2 | Transición laboral autogestionada y marca empleadora',
      description:
        'CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES. Plataforma corporativa de transición laboral para Hispanoamérica, desde una persona, con Pilar Social ESG e Indicador ELVIA anónimo.',
    },
    nav: {
      solucion: 'Qué recibe la persona',
      plataforma: 'Diferenciales',
      marca: 'Marca empleadora',
      comunidad: 'Comunidad',
      blog: 'Blog',
      seguridad: 'Confidencialidad',
      accesoEmpresas: 'Acceso Empresas',
      verActual: 'Ver Landing 1',
      menuLabel: 'Abrir menú de navegación',
      closeMenuLabel: 'Cerrar menú de navegación',
    },
    diffPreview: {
      eyebrow: 'Diferenciales visibles · Web y móvil 24/7',
      title: 'Lo que distingue a ELVIA en tres vistas',
      subtitle: 'Toca cada pestaña para explorar la preparación personal, los caminos de búsqueda y el Portal de RR. HH.',
      windowBadge: 'Vista de producto ELVIA',
      switchHint: 'Selecciona una vista:',
      tabsLabel: 'Vistas diferenciales de ELVIA',
      tabs: [
        { id: 'persona', label: 'Persona · Calma y Claridad' },
        { id: 'caminos', label: 'Diferentes caminos de búsqueda' },
        { id: 'hr', label: 'Portal RR. HH. + Indicador ELVIA' },
      ],
      personaTab: {
        selfTitle: 'Autoconocimiento',
        selfPct: '86%',
        selfItems: ['Propósito y narrativa', 'Competencias 360°', 'Oferta de valor', 'Horario semanal'],
        financeTitle: 'Finanzas Personales',
        financeSubtitle: 'Orden financiero antes de negociar o tomar decisiones.',
        financeItems: [
          'Entendimiento claro de tu último salario y compensación total',
          'Diagnóstico realista de tus finanzas actuales',
          'Control práctico de gastos en el corto plazo',
        ],
        wellbeingTitle: 'Bienestar',
        wellbeingHeadline: 'Herramientas concretas para sostener tu transición',
        wellbeingItems: [
          'Seguimiento a tu estado anímico',
          'Acciones autogestionadas día a día',
          'Ejercicios prácticos para manejar la transición',
        ],
      },
      caminosTab: {
        routesTitle: 'Cada persona define su ruta con respaldo práctico de ELVIA',
        routesHint: 'Toca cada camino',
        routes: [
          {
            id: 'empleo',
            label: 'Empleo',
            desc: 'Acompañamiento completo con nuestras herramientas para posicionarte mejor y acelerar entrevistas calificadas.',
            highlights: [
              'CV estándar Harvard optimizado para filtros ATS y match por vacante',
              'LinkedIn® Pro, Simulador de Entrevistas y seguimiento en Pipeline',
            ],
          },
          {
            id: 'consultoria',
            label: 'Consultoría',
            desc: 'Nuestra ELVIA IA analiza tu trayectoria para generar posibles campos de acción en consultoría independiente.',
            highlights: [
              'Detección de áreas de mayor valor según tu experiencia real',
              'Estructuración clara de propuesta de servicios consultivos',
            ],
          },
          {
            id: 'fraccional',
            label: 'Rol fraccional',
            desc: 'Generamos la oferta de valor ejecutiva de la persona para liderar proyectos por objetivos en distintas compañías.',
            highlights: [
              'Posicionamiento ejecutivo adaptable a esquemas parciales o por reto',
              'Narrativa orientada a impacto y resultados medibles',
            ],
          },
          {
            id: 'franquicias',
            label: 'Franquicias',
            desc: 'Acceso a un catálogo curado de franquicias en Hispanoamérica y EE. UU. alineado a perfil, interés y presupuesto.',
            highlights: [
              'Exploración ordenada de alternativas en la región y moneda local',
              'Cruce práctico con tu realidad financiera actual',
            ],
          },
        ],
      },
      hrTab: {
        portalBadge: 'Portal Corporativo RR. HH.',
        modulesIntro: 'Módulos activos para gestionar tu programa sin invadir la privacidad de nadie:',
        modules: [
          'Resumen',
          'Licencias y activaciones',
          'Uso y adopción',
          'Satisfacción',
          'Empleabilidad',
          'Soporte',
          'Informe',
        ],
        privacySummary: 'Cero acceso de RR. HH. a CVs, vacantes o conversaciones privadas del participante.',
        indicadorBadge: 'Indicador ELVIA · Pulso opcional',
        indicadorTitle: 'Percepción real sobre tu compañía, de forma anónima',
        indicadorBody:
          'Es una encuesta opcional dentro de la plataforma para entender qué piensan las personas sobre la compañía durante su salida. Es 100% anónima, no compite con una encuesta de salida tradicional y entrega información valiosa para la gestión interna de RR. HH.',
        indicadorPoints: [
          'Participación completamente voluntaria y confidencial',
          'No reemplaza tu entrevista de salida: la complementa con señales reales de clima',
          'Útil para decisiones internas de liderazgo, cultura y marca empleadora',
        ],
      },
    },
    blogStrip: {
      eyebrow: 'Perspectiva para RR. HH. y Dirección',
      title: 'Blog Corporativo ELVIA',
      subtitle: 'Artículos prácticos sobre transición laboral, clima de salida y marca empleadora en Hispanoamérica.',
      ctaAll: 'Ver todos los artículos',
      readArticle: 'Leer artículo',
    },
    footer: {
      compareCurrent: 'Comparar con Landing 1',
    },
  },
  en: {
    lang: 'en',
    seo: {
      title: 'ELVIA · Landing 2 | Self-Managed Transition & Employer Brand',
      description:
        'CONNECT YOUR PRESENT WITH THE FUTURE YOU WANT. Corporate career transition platform for Latin America & US Hispanic markets, from one person, with ESG Social Pillar and anonymous ELVIA Indicator.',
    },
    nav: {
      solucion: 'For participants',
      plataforma: 'Differentiators',
      marca: 'Employer brand',
      comunidad: 'Community',
      blog: 'Blog',
      seguridad: 'Confidentiality',
      accesoEmpresas: 'Enterprise Portal',
      verActual: 'View Landing 1',
      menuLabel: 'Open navigation menu',
      closeMenuLabel: 'Close navigation menu',
    },
    diffPreview: {
      eyebrow: 'Visible differentiators · Web & mobile 24/7',
      title: 'What sets ELVIA apart in three views',
      subtitle: 'Tap any tab to explore personal clarity, four career search paths, and the Corporate HR Portal.',
      windowBadge: 'ELVIA product view',
      switchHint: 'Choose a view:',
      tabsLabel: 'ELVIA differential views',
      tabs: [
        { id: 'persona', label: 'Person · Calm & Clarity' },
        { id: 'caminos', label: 'Different career search paths' },
        { id: 'hr', label: 'HR Portal + ELVIA Indicator' },
      ],
      personaTab: {
        selfTitle: 'Self-Discovery',
        selfPct: '86%',
        selfItems: ['Purpose & story', '360° strengths', 'Value proposition', 'Weekly schedule'],
        financeTitle: 'Personal Finance',
        financeSubtitle: 'Financial clarity before negotiating or making major decisions.',
        financeItems: [
          'Clear breakdown of your last salary and total compensation',
          'Realistic assessment of current personal finances',
          'Practical control of short-term transition expenses',
        ],
        wellbeingTitle: 'Wellbeing',
        wellbeingHeadline: 'Practical tools to steady your transition',
        wellbeingItems: [
          'Ongoing mood check-ins and tracking',
          'Self-guided daily actions',
          'Practical exercises to navigate the transition',
        ],
      },
      caminosTab: {
        routesTitle: 'Each person chooses their path backed by ELVIA tools',
        routesHint: 'Tap each path',
        routes: [
          {
            id: 'empleo',
            label: 'Employment',
            desc: 'Guided support using our full toolkit to position candidates strongly and earn qualified interviews.',
            highlights: [
              'Harvard-standard ATS resume with per-role compatibility check',
              'LinkedIn® Pro, Interview Simulator, and visual application Pipeline',
            ],
          },
          {
            id: 'consultoria',
            label: 'Consulting',
            desc: 'ELVIA AI analyzes your background to surface realistic independent consulting action fields.',
            highlights: [
              'Identification of high-value advisory areas from real experience',
              'Clear structure for independent consulting service offers',
            ],
          },
          {
            id: 'fraccional',
            label: 'Fractional role',
            desc: 'We craft each leader’s executive value proposition to drive outcomes across multiple companies.',
            highlights: [
              'Adaptable executive positioning for part-time or project leadership',
              'Impact-focused narrative built around measurable achievements',
            ],
          },
          {
            id: 'franquicias',
            label: 'Franchises',
            desc: 'Curated franchise directory across Latin America and the US matched to profile and budget.',
            highlights: [
              'Structured exploration across countries in local currency',
              'Practical alignment with current financial capacity',
            ],
          },
        ],
      },
      hrTab: {
        portalBadge: 'Corporate HR Portal',
        modulesIntro: 'Live modules to manage your program without invading anyone’s privacy:',
        modules: [
          'Overview',
          'Licenses & activation',
          'Usage & adoption',
          'Satisfaction',
          'Employability',
          'Support',
          'Report',
        ],
        privacySummary: 'Zero HR access to private CVs, target vacancies, or personal conversations.',
        indicadorBadge: 'ELVIA Indicator · Optional pulse',
        indicadorTitle: 'Candid company perception, kept strictly anonymous',
        indicadorBody:
          'An optional in-platform survey to understand how transitioning employees perceive your company. It is 100% anonymous, complements rather than competes with traditional exit interviews, and gives HR valuable insight for internal management.',
        indicadorPoints: [
          'Completely voluntary and confidential participation',
          'Complements your standard exit interview with honest climate signals',
          'Practical input for internal leadership, culture, and employer brand teams',
        ],
      },
    },
    blogStrip: {
      eyebrow: 'Insights for HR & Leadership',
      title: 'ELVIA Corporate Blog',
      subtitle: 'Practical articles on workforce transition, anonymous exit climate, and employer brand across Latin America.',
      ctaAll: 'Explore all articles',
      readArticle: 'Read article',
    },
    footer: {
      compareCurrent: 'Compare with Landing 1',
    },
  },
}

/**
 * Construye el diccionario para Landing 2 (/propuesta-v2) conservando el copy anterior
 * del Hero e incorporando ESG, el nuevo título de Valor, Indicador ELVIA en lenguaje claro
 * y la franja compacta de Experiencia Comprobada.
 */
export function buildLanding2PrunedT(lang = 'es') {
  const isEn = lang === 'en'
  const base = isEn ? LANDING_EN : LANDING_ES

  if (isEn) {
    return {
      ...base,
      hero: {
        ...base.hero,
        valuePillars: [
          base.hero.valuePillars[0],
          {
            who: 'For your company',
            desc: 'Employer brand protection, corporate social responsibility (CSR), ESG Social Pillar (S), and 100% anonymized management indicators.',
          },
        ],
      },
      experiencia: {
        ...base.experiencia,
        title: 'Field-tested experience',
        footnote:
          'Indicators from our direct practice in Spanish and English across Latin America and the US.',
      },
      valor: {
        ...base.valor,
        titleLead: 'ELVIA technology available 24/7',
        titleAccent: 'with human judgment.',
        instituciones: {
          ...base.valor.instituciones,
          indicadorElvia: {
            badge: 'ELVIA Indicator · Optional pulse',
            title: 'ELVIA Indicator: honest anonymous perception for internal HR management',
            desc: 'An optional survey inside the platform so transitioning employees can share what they think about the company anonymously. It complements your traditional exit interview with valuable input for internal management.',
            points: [
              'Optional and 100% anonymous without exposing personal identity',
              'Complements rather than competes with traditional exit interviews',
              'Valuable insight for internal leadership, culture, and sustainability reports',
            ],
          },
        },
      },
    }
  }

  return {
    ...base,
    hero: {
      ...base.hero,
      valuePillars: [
        base.hero.valuePillars[0],
        {
          who: 'Para tu compañía',
          desc: 'Marca empleadora, responsabilidad social empresarial (RSE), Pilar Social (S) ESG e indicadores de gestión 100% anonimizados.',
        },
      ],
    },
    experiencia: {
      ...base.experiencia,
      title: 'Experiencia comprobada en campo',
      footnote:
        'Indicadores de nuestra práctica directa en español e inglés para Hispanoamérica y EE. UU.',
    },
    valor: {
      ...base.valor,
      titleLead: 'Tecnología ELVIA disponible 24/7',
      titleAccent: 'con criterio humano.',
      instituciones: {
        ...base.valor.instituciones,
        indicadorElvia: {
          badge: 'Indicador ELVIA · Pulso opcional',
          title: 'Indicador ELVIA: percepción anónima para tu gestión interna',
          desc: 'Encuesta opcional dentro de la plataforma para conocer lo que las personas piensan sobre la compañía de forma anónima. No compite con una encuesta de salida tradicional, pero aporta información valiosa para la gestión interna de RR. HH.',
          points: [
            'Encuesta opcional y 100% anónima sin exponer identidad individual',
            'Complementa tu entrevista de salida tradicional sin competir con ella',
            'Información práctica para gestión interna, cultura y reportes ESG',
          ],
        },
      },
    },
  }
}
