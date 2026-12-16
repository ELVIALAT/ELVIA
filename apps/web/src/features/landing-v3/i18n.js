// features/landing-v3/i18n.js
// Diccionario bilingüe aislado para /propuesta-v3 (Español neutro e Inglés corporativo).
// Cero testimonios ficticios: métricas reales de práctica + 3 perspectivas de valor B2B.

export function applyV3BrandTerms(value) {
  if (typeof value === 'string') {
    return value
      .replace(/Nuestra ELVIA IA/g, 'Inteligencia ELVIA')
      .replace(/ELVIA IA/g, 'Inteligencia ELVIA')
      .replace(/ELVIA AI/g, 'ELVIA Intelligence')
  }
  if (Array.isArray(value)) {
    return value.map(applyV3BrandTerms)
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      out[k] = applyV3BrandTerms(v)
    }
    return out
  }
  return value
}

export const LANDING_V3_COPY = {
  es: {
    routesControl: {
      pauseRoutes: 'Pausar recorrido de rutas',
      resumeRoutes: 'Reanudar recorrido de rutas',
    },
    hero: {
      eyebrow: 'Outplacement corporativo · Para compañías',
      title: 'Acompaña cada transición laboral con calma ejecutiva y estructura humana.',
      subtitle:
        'Un ecosistema autogestionado con Inteligencia ELVIA diseñado para cuidar a tu talento en transición y respaldar la marca empleadora de tu compañía con métricas 100% anonimizadas.',
      imageAlt: 'Ilustración editorial de acompañamiento ejecutivo en ELVIA',
      ctaPrimary: 'Solicitar demostración',
      ctaSecondary: 'Explorar la ruta',
      badges: [
        'Hispanoamérica y EE. UU.',
        'Multilingüe (ES / EN)',
        'Desde 1 persona o cohortes',
      ],
      metrics: [
        {
          value: '10+ años',
          label: 'Experiencia directa en campo',
          detail: 'Guiando procesos corporativos y ejecutivos de transición en la región.',
        },
        {
          value: '100+ personas',
          label: 'Acompañadas en Centroamérica y LATAM',
          detail: 'Método humano estructurado, bienestar y herramientas digitales 24/7.',
        },
        {
          value: '< 48 h',
          label: 'Puesta en marcha',
          detail: 'Portal corporativo co-brandeado activo y listo para RR. HH.',
        },
      ],
    },
    programa: {
      eyebrow: 'Cómo funciona el programa',
      title: 'De la incertidumbre a una ruta clara en tres etapas',
      subtitle:
        'Cada participante avanza a su ritmo con disciplina de proyecto, mientras RR. HH. mantiene visibilidad agregada sin invadir su privacidad.',
      chartEyebrow: 'Ritmo semanal guiado',
      chartCaption: 'Autoconocimiento · Búsqueda · RR. HH.',
      steps: [
        {
          num: '01',
          title: 'Autoconocimiento, Finanzas y Bienestar',
          desc: 'Diagnóstico 360°, claridad financiera a corto plazo y herramientas prácticas para sostener el ritmo emocional de la transición.',
        },
        {
          num: '02',
          title: 'Gerente de Búsqueda con Inteligencia ELVIA',
          desc: 'CV estándar Harvard optimizado para filtros ATS, LinkedIn® Pro, Simulador de Entrevistas y 4 rutas reales: empleo, consultoría, rol fraccional o franquicias.',
        },
        {
          num: '03',
          title: 'Portal Corporativo RR. HH. + Indicador ELVIA',
          desc: 'Seguimiento de activaciones, adopción e Indicador ELVIA 100% anónimo para fortalecer tu Pilar Social (S) ESG y marca empleadora.',
        },
      ],
    },
    perspectivas: {
      eyebrow: 'Tres miradas, un mismo puente',
      title: 'Diseñado para el cuidado real en cada nivel',
      subtitle:
        'Alineamos la experiencia cotidiana del participante, el criterio de mentores expertos y la responsabilidad social de la empresa.',
      items: [
        {
          role: 'La persona en transición',
          focus: 'Claridad diaria y autonomía 24/7',
          quote:
            'Convierte un momento sensible en un plan semanal estructurado, con herramientas prácticas desde computadora o celular y cero improvisación.',
          image: '/landing-v3/portrait-persona-v3.webp',
          variant: 'blob1',
        },
        {
          role: 'Mentor Senior 1 a 1',
          focus: 'Criterio humano bajo demanda',
          quote:
            'Complementa la guía diaria de Inteligencia ELVIA con sesiones estratégicas para negociar ofertas, definir narrativa ejecutiva o abrir nuevos caminos.',
          image: '/landing-v3/portrait-mentor-v3.webp?v=3',
          variant: 'blob2',
        },
        {
          role: 'Dirección de RR. HH.',
          focus: 'Marca empleadora y Pilar Social ESG',
          quote:
            'Activa portales co-brandeados en menos de 48 horas con analítica agregada y cero exposición de datos personales del colaborador.',
          image: '/landing-v3/portrait-hr-v3.webp',
          variant: 'blob3',
        },
      ],
    },
  },
  en: {
    routesControl: {
      pauseRoutes: 'Pause routes tour',
      resumeRoutes: 'Resume routes tour',
    },
    hero: {
      eyebrow: 'Corporate outplacement · For organizations',
      title: 'Guide every career transition with executive calm and human structure.',
      subtitle:
        'A self-managed ecosystem powered by ELVIA Intelligence designed to care for transitioning talent while backing your employer brand with 100% anonymized analytics.',
      imageAlt: 'Editorial illustration of executive career mentoring at ELVIA',
      ctaPrimary: 'Request a demo',
      ctaSecondary: 'Explore the route',
      badges: [
        'Latin America & U.S.',
        'Bilingual (ES / EN)',
        'From 1 person to cohorts',
      ],
      metrics: [
        {
          value: '10+ years',
          label: 'Direct field experience',
          detail: 'Guiding corporate and executive career transitions across the region.',
        },
        {
          value: '100+ people',
          label: 'Supported across Central America & LATAM',
          detail: 'Structured human method, wellbeing support, and 24/7 digital tools.',
        },
        {
          value: '< 48 h',
          label: 'Launch readiness',
          detail: 'Co-branded corporate portal configured and ready for HR teams.',
        },
      ],
    },
    programa: {
      eyebrow: 'How the program works',
      title: 'From uncertainty to a clear roadmap in three stages',
      subtitle:
        'Each participant progresses at their own pace with project discipline, while HR keeps aggregated visibility without compromising privacy.',
      chartEyebrow: 'Guided weekly cadence',
      chartCaption: 'Self-Discovery · Job Search · HR',
      steps: [
        {
          num: '01',
          title: 'Self-Discovery, Finance & Wellbeing',
          desc: '360° diagnostic, short-term financial clarity, and practical tools to sustain emotional momentum throughout transition.',
        },
        {
          num: '02',
          title: 'Search Manager with ELVIA Intelligence',
          desc: 'ATS-friendly Harvard Standard resume, LinkedIn® Pro, Interview Simulator, and 4 real paths: employment, consulting, fractional, or franchises.',
        },
        {
          num: '03',
          title: 'Corporate HR Portal + ELVIA Indicator',
          desc: 'Track activations, adoption, and anonymous ELVIA Indicator signals to strengthen your ESG Social Pillar and employer brand.',
        },
      ],
    },
    perspectivas: {
      eyebrow: 'Three perspectives, one bridge',
      title: 'Designed for genuine care at every level',
      subtitle:
        'Aligning the participant’s day-to-day clarity, senior human mentorship, and the organization’s social responsibility.',
      items: [
        {
          role: 'The transitioning professional',
          focus: 'Daily clarity & 24/7 autonomy',
          quote:
            'Turns a sensitive moment into a structured weekly plan, with practical desktop and mobile tools and zero guesswork.',
          image: '/landing-v3/portrait-persona-v3.webp',
          variant: 'blob1',
        },
        {
          role: '1-on-1 Senior Mentor',
          focus: 'Human judgment on demand',
          quote:
            'Complements daily ELVIA Intelligence guidance with strategic sessions to negotiate offers, sharpen executive positioning, or explore autonomy.',
          image: '/landing-v3/portrait-mentor-v3.webp?v=3',
          variant: 'blob2',
        },
        {
          role: 'HR Leadership',
          focus: 'Employer brand & ESG Social Pillar',
          quote:
            'Launch co-branded portals in under 48 hours with aggregated analytics and zero exposure of private participant records.',
          image: '/landing-v3/portrait-hr-v3.webp',
          variant: 'blob3',
        },
      ],
    },
  },
}
