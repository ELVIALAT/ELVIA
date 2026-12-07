// features/landing-v2/copy.js
// Diccionario podado (ES / EN) para Landing 2 (/propuesta-v2).
// Conserva el 100% de la propuesta de valor eliminando relleno verbal,
// y añade la vista visual de 3 diferenciales (Persona, IA ES/EN + 4 Rutas, Portal RR. HH. + Indicador ELVIA)
// más el bloque de acceso al Blog Corporativo B2B (/blog).
import { ES as LANDING_ES } from '../landing/i18n/es'
import { EN as LANDING_EN } from '../landing/i18n/en'

export const V2_COPY = {
  es: {
    lang: 'es',
    seo: {
      title: 'ELVIA · Landing 2 | Transición laboral autogestionada y marca empleadora',
      description:
        'CONECTA TU PRESENTE CON EL FUTURO QUE QUIERES. Plataforma multilingüe (ES / EN) para Hispanoamérica y EE. UU., desde una persona, con Indicador ELVIA anónimo.',
    },
    nav: {
      solucion: 'Qué recibe la persona',
      plataforma: 'Plataforma',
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
      title: 'Lo que distingue a ELVIA en tres vistas reales',
      subtitle: 'Toca cada pestaña para recorrer la calma emocional, las 4 rutas bilingües y el Indicador ELVIA anónimo.',
      windowBadge: 'Vista interactiva de producto',
      switchHint: 'Selecciona una vista:',
      tabsLabel: 'Vistas diferenciales de ELVIA',
      tabs: [
        { id: 'persona', label: 'Persona · Calma y Claridad' },
        { id: 'ia', label: 'IA Bilingüe (ES / EN) y 4 Rutas' },
        { id: 'hr', label: 'Portal RR. HH. + Indicador ELVIA' },
      ],
      personaTab: {
        selfTitle: 'Autoconocimiento',
        selfPct: '86%',
        selfItems: ['Propósito y narrativa', 'Competencias 360°', 'Oferta de valor', 'Horario semanal'],
        financeTitle: 'Finanzas de liquidación',
        financeRunway: '9.5 meses',
        financeCaption: 'Respaldo financiero proyectado',
        financeNote: 'Presupuesto de transición y cruce con compensación total.',
        wellbeingTitle: 'Radar de Bienestar',
        wellbeingStatus: 'Equilibrado',
        wellbeingHeadline: 'Ritmo sostenible sin agotamiento',
        wellbeingAction: 'Micro-acción de hoy: prepara 2 historias STAR antes de tu entrevista y reserva pausa activa.',
      },
      iaTab: {
        langSwitchLabel: 'Idioma de ejemplo IA',
        sampleTitle: 'Ejecución bilingüe en español e inglés',
        routesTitle: 'Cuatro caminos reales según el momento de cada persona',
        routesHint: 'Toca cada ruta',
        samples: {
          es: {
            cvTag: 'CV Harvard ATS',
            cvRole: 'Gerencia de Operaciones · LATAM',
            cvMatch: '94% compatibilidad con vacante',
            voiceTag: 'Simulador de Voz',
            voicePrompt: 'Entrevista bilingüe + feedback STAR',
            voiceScore: 'Puntaje estructurado sobre logros reales',
            linkedinTag: 'LinkedIn® Pro',
            linkedinHeadline: 'Titular e infografía optimizados',
            linkedinNote: 'Visible ante headhunters y áreas de TA',
          },
          en: {
            cvTag: 'Harvard ATS Resume',
            cvRole: 'Operations Manager · US & LATAM',
            cvMatch: '94% target role compatibility',
            voiceTag: 'Voice Simulator',
            voicePrompt: 'Bilingual interview + STAR coaching',
            voiceScore: 'Structured scoring tied to real wins',
            linkedinTag: 'LinkedIn® Pro',
            linkedinHeadline: 'Optimized headline & visual brief',
            linkedinNote: 'Ready for headhunters & TA leaders',
          },
        },
        routes: [
          {
            id: 'empleo',
            label: 'Empleo',
            desc: 'Postulación estratégica con CV Harvard ATS, Radar de vacantes y Pipeline visual.',
          },
          {
            id: 'consultoria',
            label: 'Consultoría',
            desc: 'Empaquetado de trayectoria en servicios independientes y propuesta comercial.',
          },
          {
            id: 'fraccional',
            label: 'Rol fraccional',
            desc: 'Acompañamiento por objetivos a distintas organizaciones en la región.',
          },
          {
            id: 'emprendimiento',
            label: 'Emprendimiento',
            desc: 'Validación de negocio propio y catálogo de franquicias LATAM y EE. UU.',
          },
        ],
      },
      hrTab: {
        portalBadge: 'Tablero Corporativo RR. HH.',
        kpis: [
          { value: '38/40', label: 'Activas' },
          { value: '95%', label: 'Uso' },
          { value: '0', label: 'CVs expuestos' },
        ],
        privacySummary: 'Indicadores agregados en tiempo real. Cero acceso a currículums, vacantes o sesiones privadas.',
        indicadorBadge: 'Indicador ELVIA · Anonimato k>=5',
        indicadorEsgTag: 'Listo para ESG Pilar Social (S)',
        dimensions: [
          { label: 'Liderazgo y trato en la salida', score: '4.4 / 5', pct: 88 },
          { label: 'Claridad del proceso y comunicación', score: '4.2 / 5', pct: 84 },
          { label: 'Cultura percibida por el equipo', score: '4.1 / 5', pct: 82 },
          { label: 'Disposición a recomendar la empresa', score: '4.3 / 5', pct: 86 },
        ],
        indicadorNote: 'Pulso voluntario protegido por anonimato k>=5 para lectura de comité directivo y marca empleadora.',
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
        'CONNECT YOUR PRESENT WITH THE FUTURE YOU WANT. Multilingual platform (ES / EN) across Latin America & US Hispanic markets, starting from one person, with anonymous ELVIA Indicator.',
    },
    nav: {
      solucion: 'For participants',
      plataforma: 'Platform',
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
      title: 'What sets ELVIA apart in three live views',
      subtitle: 'Tap any tab to explore emotional clarity, four bilingual pathways, and the anonymous ELVIA Indicator.',
      windowBadge: 'Interactive product preview',
      switchHint: 'Choose a view:',
      tabsLabel: 'ELVIA differential views',
      tabs: [
        { id: 'persona', label: 'Person · Calm & Clarity' },
        { id: 'ia', label: 'Bilingual AI (ES / EN) & 4 Paths' },
        { id: 'hr', label: 'HR Portal + ELVIA Indicator' },
      ],
      personaTab: {
        selfTitle: 'Self-Discovery',
        selfPct: '86%',
        selfItems: ['Purpose & story', '360° strengths', 'Value proposition', 'Weekly cadence'],
        financeTitle: 'Severance Finances',
        financeRunway: '9.5 months',
        financeCaption: 'Projected financial runway',
        financeNote: 'Monthly transition budget paired with total compensation math.',
        wellbeingTitle: 'Wellbeing Radar',
        wellbeingStatus: 'Balanced',
        wellbeingHeadline: 'Steady pace without burnout',
        wellbeingAction: 'Today’s step: sharpen 2 STAR stories ahead of your interview and protect a recovery break.',
      },
      iaTab: {
        langSwitchLabel: 'Sample AI language',
        sampleTitle: 'Bilingual execution in Spanish and English',
        routesTitle: 'Four real career outcomes matched to each person',
        routesHint: 'Tap each path',
        samples: {
          es: {
            cvTag: 'CV Harvard ATS',
            cvRole: 'Gerencia de Operaciones · LATAM',
            cvMatch: '94% compatibilidad con vacante',
            voiceTag: 'Simulador de Voz',
            voicePrompt: 'Entrevista bilingüe + feedback STAR',
            voiceScore: 'Puntaje estructurado sobre logros reales',
            linkedinTag: 'LinkedIn® Pro',
            linkedinHeadline: 'Titular e infografía optimizados',
            linkedinNote: 'Visible ante headhunters y áreas de TA',
          },
          en: {
            cvTag: 'Harvard ATS Resume',
            cvRole: 'Operations Manager · US & LATAM',
            cvMatch: '94% target role compatibility',
            voiceTag: 'Voice Simulator',
            voicePrompt: 'Bilingual interview + STAR coaching',
            voiceScore: 'Structured scoring tied to real wins',
            linkedinTag: 'LinkedIn® Pro',
            linkedinHeadline: 'Optimized headline & visual brief',
            linkedinNote: 'Ready for headhunters & TA leaders',
          },
        },
        routes: [
          {
            id: 'empleo',
            label: 'Employment',
            desc: 'Focused applications powered by Harvard ATS resumes, Job Radar, and visual Pipeline.',
          },
          {
            id: 'consultoria',
            label: 'Consulting',
            desc: 'Packaging track record into independent consulting retainers and clear proposals.',
          },
          {
            id: 'fraccional',
            label: 'Fractional role',
            desc: 'Outcome-based leadership serving multiple organizations across the region.',
          },
          {
            id: 'emprendimiento',
            label: 'Entrepreneurship',
            desc: 'New-venture validation plus a curated LATAM & US franchise catalog.',
          },
        ],
      },
      hrTab: {
        portalBadge: 'Corporate HR Portal',
        kpis: [
          { value: '38/40', label: 'Active' },
          { value: '95%', label: 'Adoption' },
          { value: '0', label: 'Exposed CVs' },
        ],
        privacySummary: 'Real-time aggregated insights. Zero access to private resumes, vacancies, or sessions.',
        indicadorBadge: 'ELVIA Indicator · k>=5 anonymity',
        indicadorEsgTag: 'Ready for ESG Social Pillar (S)',
        dimensions: [
          { label: 'Leadership & care during exit', score: '4.4 / 5', pct: 88 },
          { label: 'Process clarity & communication', score: '4.2 / 5', pct: 84 },
          { label: 'Culture felt by remaining teams', score: '4.1 / 5', pct: 82 },
          { label: 'Willingness to recommend company', score: '4.3 / 5', pct: 86 },
        ],
        indicadorNote: 'Voluntary pulse protected by k>=5 anonymity for executive committees and employer brand care.',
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
 * Construye una copia con poda quirúrgica de texto del diccionario oficial de la landing
 * para Landing 2 (/propuesta-v2), manteniendo intacto cada diferenciador de valor.
 */
export function buildLanding2PrunedT(lang = 'es') {
  const isEn = lang === 'en'
  const base = isEn ? LANDING_EN : LANDING_ES

  if (isEn) {
    return {
      ...base,
      hero: {
        ...base.hero,
        titleLead: 'Self-managed career transition,',
        titleAccent: 'protecting your employer brand.',
        subtitle:
          'Tailored from a single person for middle management downward: clarity, severance finances, 24/7 AI, and measurable HR insights.',
        focuses: {
          ...base.hero.focuses,
          hr_corporate: {
            ...base.hero.focuses.hr_corporate,
            titleLead: 'Self-managed career transition,',
            titleAccent: 'protecting your employer brand.',
            subtitle:
              'Tailored from a single person for middle management downward: clarity, severance finances, 24/7 AI, and measurable HR insights.',
          },
        },
        valuePillars: [
          {
            who: 'For every person',
            desc: 'Self-discovery, wellbeing, severance planning, and bilingual job-search execution.',
          },
          {
            who: 'For your company',
            desc: 'Employer brand protection, ESG evidence, and anonymous ELVIA Indicator.',
          },
        ],
      },
      experiencia: {
        ...base.experiencia,
        title: 'Field-tested experience, now scaled 24/7.',
        footnote:
          'Founded on real transition practice; delivered today on a bilingual (ES / EN) platform across Latin America & the US.',
      },
      orbit: {
        ...base.orbit,
        titleLead: 'Everything each person gets',
        titleAccent: 'centered on the Person',
        subtitle: 'Self-discovery at the center paired with 10 practical tools.',
      },
      valor: {
        ...base.valor,
        titleLead: '24/7 platform precision,',
        titleAccent: 'human judgment when it counts.',
        instituciones: {
          ...base.valor.instituciones,
          subtitle: 'Clear business impact for remaining teams, hiring costs, and sustainability reports.',
          esgDesc: 'Verifiable social stewardship across restructurings and leadership committees.',
        },
        humano: {
          ...base.valor.humano,
          mentorDesc: 'Optional 50-minute 1-on-1 strategy sessions for final interviews and offers (no legal/clinical advice).',
          comunidadDesc: 'Moderated peer circles bridged to headhunters, TA leaders, and recruiting partners.',
        },
      },
      seguridad: {
        ...base.seguridad,
        subtitle: 'Isolated workspace per company with zero HR access to private CVs or sessions.',
      },
      contacto: {
        ...base.contacto,
        subtitle: 'Share your details and review a live co-branded preview.',
      },
    }
  }

  return {
    ...base,
    hero: {
      ...base.hero,
      titleLead: 'Transición laboral autogestionada',
      titleAccent: 'que protege tu marca empleadora.',
      subtitle:
        'Nos adaptamos desde una persona para gerencia media hacia abajo: autoconocimiento, bienestar, finanzas de salida, IA 24/7 e Indicador ELVIA.',
      focuses: {
        ...base.hero.focuses,
        hr_corporate: {
          ...base.hero.focuses.hr_corporate,
          titleLead: 'Transición laboral autogestionada',
          titleAccent: 'que protege tu marca empleadora.',
          subtitle:
            'Nos adaptamos desde una persona para gerencia media hacia abajo: autoconocimiento, bienestar, finanzas de salida, IA 24/7 e Indicador ELVIA.',
        },
      },
      valuePillars: [
        {
          who: 'Para la persona',
          desc: 'Autoconocimiento, bienestar, finanzas de salida y ejecución bilingüe.',
        },
        {
          who: 'Para tu compañía',
          desc: 'Marca empleadora, RSE/ESG e Indicador ELVIA 100% anonimizado.',
        },
      ],
    },
    experiencia: {
      ...base.experiencia,
      title: 'Experiencia comprobada en campo, ahora escalada 24/7.',
      footnote:
        'Indicadores de nuestra práctica directa; hoy en plataforma multilingüe (ES / EN) para Hispanoamérica y EE. UU.',
    },
    orbit: {
      ...base.orbit,
      titleLead: 'Qué recibe cada persona',
      titleAccent: 'al centro de su transición',
      subtitle: 'Autoconocimiento en el núcleo y 10 herramientas prácticas en un solo lugar.',
    },
    valor: {
      ...base.valor,
      titleLead: 'Tecnología disponible 24/7',
      titleAccent: 'con criterio humano cuando importa.',
      instituciones: {
        ...base.valor.instituciones,
        subtitle: 'Impacto claro en reputación, costos de contratación y reportes ESG.',
        esgDesc: 'Evidencia tangible de cuidado responsable en movilidad laboral para tu comité directivo.',
      },
      humano: {
        ...base.valor.humano,
        mentorDesc: 'Sesiones opcionales de 50 minutos enfocadas en entrevistas decisivas y negociación de ofertas.',
        comunidadDesc: 'Círculos entre pares conectados con headhunters, áreas de TA y empresas de reclutamiento.',
      },
    },
    seguridad: {
      ...base.seguridad,
      subtitle: 'Espacio exclusivo por compañía sin acceso de RR. HH. a CVs ni conversaciones privadas.',
    },
    contacto: {
      ...base.contacto,
      subtitle: 'Déjanos tus datos y conoce tu espacio co-brandeado en ELVIA.',
    },
  }
}
