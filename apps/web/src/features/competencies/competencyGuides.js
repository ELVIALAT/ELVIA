// Micro-guías tácticas de 5 min para cierre de brechas (Competencias 2.0 · WEF 2027)
// Formato compatible con RenderContenido de Biblioteca.jsx.

export const COMPETENCY_GUIDE_MAP = {
  analytical_thinking: 'guide-analytical-systems',
  problem_solving_decisions: 'guide-analytical-systems',
  strategic_systems_thinking: 'guide-analytical-systems',
  vision_systems_strategy: 'guide-analytical-systems',
  judgment_ambiguity: 'guide-analytical-systems',
  operational_leadership: 'guide-leadership-delegation',
  empathy_coaching: 'guide-leadership-delegation',
  talent_leadership: 'guide-leadership-delegation',
  executive_talent_architecture: 'guide-leadership-delegation',
  collaboration_communication: 'guide-stakeholder-negotiation',
  stakeholder_communication: 'guide-stakeholder-negotiation',
  stakeholder_negotiation: 'guide-stakeholder-negotiation',
  executive_influence: 'guide-stakeholder-negotiation',
  resilience_agility: 'guide-resilience-change',
  curiosity_learning: 'guide-resilience-change',
  self_management_execution: 'guide-resilience-change',
  resilience_change: 'guide-resilience-change',
  change_execution: 'guide-resilience-change',
  emotional_intelligence_resilience: 'guide-resilience-change',
  organizational_transformation: 'guide-resilience-change',
  ai_fluency_productivity: 'guide-ai-readiness',
  ai_workflow_adoption: 'guide-ai-readiness',
  ai_process_transformation: 'guide-ai-readiness',
  ai_strategy_governance: 'guide-ai-readiness',
  data_literacy: 'guide-data-decisions',
  kpi_data_management: 'guide-data-decisions',
  data_driven_decisions: 'guide-data-decisions',
  enterprise_data_value: 'guide-data-decisions',
}

const GUIDES = [
  {
    id: 'guide-analytical-systems',
    tiempo_lectura: 5,
    fecha: 'WEF 2027 · Playbook',
    tags: ['Pensamiento Crítico', 'Sistemas', 'Criterio'],
    es: {
      titulo: 'Pensamiento Analítico, Sistémico y Criterio bajo Ambigüedad',
      descripcion: 'Cómo pasar de resolver síntomas aislados a estructurar causa raíz, efectos de segundo orden y decisiones defendibles.',
      secciones: [
        { t: 'intro', v: 'En entrevistas senior y comités, no gana quien describe más tareas sino quien demuestra cómo descompone un problema ambiguo y anticipa consecuencias.' },
        { t: 'h2', v: '1. Estructura 3 pasos antes de responder o decidir' },
        { t: 'ol', v: [
          'Define la decisión exacta que está en juego y su costo de error.',
          'Separa síntomas de causa raíz segmentando por canal, cohorte o etapa.',
          'Mapea 2 efectos de segundo orden (margen, cliente o áreas vecinas) antes de elegir.',
        ] },
        { t: 'h2', v: '2. Qué demostrar en preguntas STAR' },
        { t: 'ul', v: [
          'Qué hipótesis inicial descartaste gracias a los hechos.',
          'Qué alternativa no elegiste y por qué (trade-off explícito).',
          'Qué mecanismo dejaste instalado para que no vuelva a ocurrir.',
        ] },
        { t: 'tip', title: 'Plantilla práctica (5 min)', v: 'Escribe 1 caso reciente en 4 líneas: Problema real → Dato que cambió tu diagnóstico → Decisión y concesión → Impacto medible.' },
      ],
    },
    en: {
      titulo: 'Analytical, Systems Thinking & Judgment Under Ambiguity',
      descripcion: 'How to move from fixing isolated symptoms to isolating root causes, second-order effects, and defensible trade-offs.',
      secciones: [
        { t: 'intro', v: 'In senior interviews and executive reviews, clarity wins: show how you break down ambiguity and anticipate cross-team ripple effects.' },
        { t: 'h2', v: '1. Three-step framing before deciding' },
        { t: 'ol', v: [
          'Name the exact decision at stake and its cost of delay or error.',
          'Separate symptoms from root cause by segmenting channel, cohort, or step.',
          'Map two second-order impacts (margin, customer, peer teams) before committing.',
        ] },
        { t: 'h2', v: '2. What to highlight in STAR interviews' },
        { t: 'ul', v: [
          'An initial assumption you disproved using evidence.',
          'The alternative you turned down and why (explicit trade-off).',
          'The preventive guardrail you left behind.',
        ] },
        { t: 'tip', title: '5-minute exercise', v: 'Draft one recent case in 4 lines: Core problem → Evidence that shifted your view → Decision & trade-off → Quantified outcome.' },
      ],
    },
  },
  {
    id: 'guide-leadership-delegation',
    tiempo_lectura: 5,
    fecha: 'WEF 2027 · Playbook',
    tags: ['Liderazgo', 'Delegación', 'Coaching', 'Talento'],
    es: {
      titulo: 'Liderazgo, Delegación con Criterio y Desarrollo de Talento',
      descripcion: 'Pasa de ejecutar personalmente a multiplicar resultados mediante criterios claros de éxito, coaching SBI y sucesión.',
      secciones: [
        { t: 'intro', v: 'El salto de contribuidor a líder exige dejar de ser el cuello de botella técnico para convertirte en multiplicador de criterio en otros.' },
        { t: 'h2', v: '1. Regla de delegación sin microgestión' },
        { t: 'ul', v: [
          'Acuerda el resultado ("qué significa terminado") y las restricciones (presupuesto, riesgo, fecha).',
          'Define puntos de control breves según madurez: más cercanos al inicio, más espaciados con la autonomía.',
          'Pregunta "¿qué opciones ves?" antes de dar la respuesta.',
        ] },
        { t: 'h2', v: '2. Feedback oportuno en formato SBI' },
        { t: 'ol', v: [
          'Situación: ubica el momento y contexto específico.',
          'Comportamiento: describe hechos observables, sin etiquetas personales.',
          'Impacto: explica la consecuencia en el equipo o negocio y acuerda el siguiente paso.',
        ] },
        { t: 'tip', title: 'Plantilla práctica (5 min)', v: 'Lista 1 responsabilidad que sigues reteniendo hoy, a quién puedes transferirla y el primer hito de revisión a 7 días.' },
      ],
    },
    en: {
      titulo: 'Leadership, Clear Delegation & Talent Development',
      descripcion: 'Shift from personal heroics to multiplying team output via explicit success criteria, SBI coaching, and succession.',
      secciones: [
        { t: 'intro', v: 'Stepping up in leadership means moving from solving every problem yourself to scaling sound judgment across your team.' },
        { t: 'h2', v: '1. Delegation without micromanaging' },
        { t: 'ul', v: [
          'Align on what "done" looks like plus explicit guardrails (budget, risk, deadline).',
          'Match check-in cadence to readiness—tighter early on, lighter as ownership grows.',
          'Ask "what options do you recommend?" before offering your fix.',
        ] },
        { t: 'h2', v: '2. Timely feedback using SBI' },
        { t: 'ol', v: [
          'Situation: anchor the specific moment and context.',
          'Behavior: state observable actions without personal labels.',
          'Impact: connect to team/business outcomes and agree on the next step.',
        ] },
        { t: 'tip', title: '5-minute exercise', v: 'Pick one task you still hold onto today, name the teammate ready to own it, and define a 7-day checkpoint.' },
      ],
    },
  },
  {
    id: 'guide-stakeholder-negotiation',
    tiempo_lectura: 5,
    fecha: 'WEF 2027 · Playbook',
    tags: ['Stakeholders', 'Negociación', 'Influencia'],
    es: {
      titulo: 'Alineación de Stakeholders, Negociación e Influencia Ejecutiva',
      descripcion: 'Cómo construir acuerdos entre áreas con incentivos opuestos y presentar tesis ejecutivas con opciones.',
      secciones: [
        { t: 'intro', v: 'La influencia real ocurre cuando alineas personas sobre las que no tienes autoridad jerárquica directa.' },
        { t: 'h2', v: '1. Preparación antes de negociar' },
        { t: 'ul', v: [
          'Identifica la restricción real de tu contraparte (tiempo, margen, riesgo o visibilidad).',
          'Prepara tu alternativa (BATNA) y qué concesión puedes ofrecer sin dañar tu meta.',
          'Lleva 2 opciones viables y tu recomendación cuando escales un riesgo.',
        ] },
        { t: 'h2', v: '2. Estructura de síntesis ejecutiva (1 minuto)' },
        { t: 'ol', v: [
          'Conclusión / recomendación primero.',
          'Evidencia clave que la respalda (máximo 3 datos).',
          'Riesgos mitigados y decisión requerida hoy.',
        ] },
        { t: 'tip', title: 'Plantilla práctica (5 min)', v: 'Antes de tu próxima reunión difícil, escribe en 3 viñetas qué necesita ganar la otra área para decir que sí.' },
      ],
    },
    en: {
      titulo: 'Stakeholder Alignment, Negotiation & Executive Influence',
      descripcion: 'Build durable agreements across competing incentives and frame crisp executive recommendations.',
      secciones: [
        { t: 'intro', v: 'True influence shows up when you align peers or executives where you hold no direct authority.' },
        { t: 'h2', v: '1. Before any high-stakes negotiation' },
        { t: 'ul', v: [
          'Map your counterpart’s real constraint (capacity, margin, risk, or visibility).',
          'Define your fallback (BATNA) and low-cost concessions upfront.',
          'Always pair escalations with two viable options and a recommendation.',
        ] },
        { t: 'h2', v: '2. One-minute executive framing' },
        { t: 'ol', v: [
          'Lead with the recommendation or bottom line.',
          'Share up to 3 supporting facts.',
          'State mitigated risks and the decision needed today.',
        ] },
        { t: 'tip', title: '5-minute exercise', v: 'Before your next tough stakeholder conversation, jot down the top 3 wins the other side needs to say yes.' },
      ],
    },
  },
  {
    id: 'guide-resilience-change',
    tiempo_lectura: 5,
    fecha: 'WEF 2027 · Playbook',
    tags: ['Resiliencia', 'Agilidad', 'Gestión del Cambio'],
    es: {
      titulo: 'Resiliencia, Agilidad y Liderazgo en Transformación',
      descripcion: 'Cómo sostener ritmo, foco y adopción real cuando cambian prioridades o procesos organizacionales.',
      secciones: [
        { t: 'intro', v: 'El WEF 2027 posiciona la resiliencia y agilidad como competencias centrales: no se trata de aguantar más horas, sino de recalibrar rápido sin perder foco.' },
        { t: 'h2', v: '1. Protocolo de repriorización en 15 minutos' },
        { t: 'ol', v: [
          'Separa lo irreversible de lo aplazable cuando entra una urgencia.',
          'Acuerda explícitamente qué sale de la semana para hacer espacio.',
          'Divide metas inciertas en hitos verificables de 48 horas.',
        ] },
        { t: 'h2', v: '2. Acelerar adopción de cambios' },
        { t: 'ul', v: [
          'Comunica primero el "por qué" y el beneficio práctico antes del manual.',
          'Escucha fricciones tempranas en terreno y elimina procesos redundantes.',
        ] },
        { t: 'tip', title: 'Plantilla práctica (5 min)', v: 'Identifica un cambio que enfrentaste este trimestre y redacta tu historia STAR destacando serenidad, re-priorización y resultado.' },
      ],
    },
    en: {
      titulo: 'Resilience, Agility & Leading Through Change',
      descripcion: 'Maintain composure, focus, and real adoption when priorities or operating models shift.',
      secciones: [
        { t: 'intro', v: 'WEF 2027 ranks resilience and agility at the core: it is not about working longer hours, it is about recalibrating calmly without losing execution quality.' },
        { t: 'h2', v: '1. 15-minute reprioritization protocol' },
        { t: 'ol', v: [
          'Separate irreversible deadlines from deferrable tasks when surprises hit.',
          'Explicitly agree on what drops off the week to create capacity.',
          'Break ambiguous deliverables into 48-hour verifiable milestones.',
        ] },
        { t: 'h2', v: '2. Driving real change adoption' },
        { t: 'ul', v: [
          'Explain the "why" and practical impact before rolling out rules.',
          'Surface frontline friction early and retire legacy workarounds.',
        ] },
        { t: 'tip', title: '5-minute exercise', v: 'Recall one recent shift you navigated and write a crisp STAR summary focusing on composure, trade-offs, and outcome.' },
      ],
    },
  },
  {
    id: 'guide-ai-readiness',
    tiempo_lectura: 5,
    fecha: 'WEF 2027 · Playbook',
    tags: ['IA Aplicada', 'Automatización', 'Gobernanza'],
    es: {
      titulo: 'AI Readiness: Productividad, ROI y Gobernanza Responsable',
      descripcion: 'Cómo demostrar dominio práctico y seguro de la IA en tu rol sin caer en usos superficiales ni riesgos de privacidad.',
      secciones: [
        { t: 'intro', v: 'Los reclutadores y comités ya no preguntan solo si usas herramientas de IA, sino cómo verificas su exactitud, proteges datos y mides impacto.' },
        { t: 'h2', v: '1. Las 3 reglas de oro de uso profesional' },
        { t: 'ul', v: [
          'Cero PII o datos confidenciales en herramientas públicas no aprobadas.',
          'Human-in-the-loop: doble verificación humana en cifras, citas y decisiones críticas.',
          'Caso de negocio claro: mide tiempo ahorrado y tasa de error, no solo volumen.',
        ] },
        { t: 'h2', v: '2. Cómo contarlo en entrevista según tu banda' },
        { t: 'ul', v: [
          'Individual / Jefatura: prompts verificables, plantillas compartidas y control de calidad.',
          'Gerencia / Dirección: ROI de procesos, gestión de riesgos, privacidad y reskilling del equipo.',
        ] },
        { t: 'tip', title: 'Plantilla práctica (5 min)', v: 'Documenta 1 flujo de tu trabajo optimizado con IA indicando: tarea base → control de privacidad → verificación humana → ahorro real.' },
      ],
    },
    en: {
      titulo: 'AI Readiness: Productivity, ROI & Responsible Governance',
      descripcion: 'Demonstrate practical, safe AI fluency in your role without hallucination or privacy risks.',
      secciones: [
        { t: 'intro', v: 'Hiring panels increasingly ask not just whether you use AI, but how you verify accuracy, safeguard privacy, and measure real ROI.' },
        { t: 'h2', v: '1. Three non-negotiable rules' },
        { t: 'ul', v: [
          'Zero PII or confidential company/client data in unapproved public tools.',
          'Human-in-the-loop sign-off on numbers, citations, and high-stakes judgment.',
          'Track real business impact (cycle time saved + error rate), not hype.',
        ] },
        { t: 'h2', v: '2. How to frame it by seniority band' },
        { t: 'ul', v: [
          'IC / Lead: reusable verified prompts, checklists, and QA standards.',
          'Manager / Director: workflow ROI, data governance, vendor vetting, and team reskilling.',
        ] },
        { t: 'tip', title: '5-minute exercise', v: 'Write down 1 workflow you improved with AI: baseline task → privacy safeguard → human verification → measurable gain.' },
      ],
    },
  },
  {
    id: 'guide-data-decisions',
    tiempo_lectura: 5,
    fecha: 'WEF 2027 · Playbook',
    tags: ['Datos', 'KPIs', 'Decisiones'],
    es: {
      titulo: 'Alfabetización de Datos, KPIs Líderes y Decisiones con Evidencia',
      descripcion: 'Evita métricas vanidosas, detecta sesgos tempranos y comunica hallazgos numéricos en 2 líneas ejecutivas.',
      secciones: [
        { t: 'intro', v: 'Decidir con datos no requiere programar modelos complejos: requiere hacer las preguntas correctas antes de aceptar un promedio o gráfica.' },
        { t: 'h2', v: '1. Checklist rápido de higiene de datos' },
        { t: 'ul', v: [
          'Revisa tamaño de muestra, valores en cero y mediana vs. promedio.',
          'Combina métricas de volumen con métricas de calidad (ej. cierres vs. re-aperturas).',
          'Distingue indicadores líderes (preventivos) de indicadores rezagados.',
        ] },
        { t: 'h2', v: '2. Cómo presentar un hallazgo a Dirección' },
        { t: 'ol', v: [
          'Titular accionable en 1 frase ("Qué pasó y qué implica").',
          'Comparativo línea base vs. tendencia o meta.',
          'Decisión o experimento recomendado con costo y plazo.',
        ] },
        { t: 'tip', title: 'Plantilla práctica (5 min)', v: 'Toma tu último logro del CV y asegúrate de que incluya métrica base → cambio porcentual o financiero → periodo.' },
      ],
    },
    en: {
      titulo: 'Data Literacy, Leading KPIs & Evidence-Based Decisions',
      descripcion: 'Avoid vanity metrics, spot data flaws early, and frame quantitative takeaways in two crisp sentences.',
      secciones: [
        { t: 'intro', v: 'Data-driven leadership rarely starts with complex math—it starts by asking the right sanity checks before trusting a dashboard.' },
        { t: 'h2', v: '1. Quick data sanity checklist' },
        { t: 'ul', v: [
          'Check sample size, zero values, and median vs. mean.',
          'Pair volume KPIs with quality guards (e.g., tickets closed vs. reopen rate).',
          'Include at least two leading indicators alongside lagging outcomes.',
        ] },
        { t: 'h2', v: '2. Presenting insights to executives' },
        { t: 'ol', v: [
          'Lead with a one-sentence actionable headline.',
          'Show baseline vs. trend or target.',
          'Recommend the concrete decision or pilot with expected ROI.',
        ] },
        { t: 'tip', title: '5-minute exercise', v: 'Pick one key CV bullet and verify it states baseline metric → quantified delta → timeframe.' },
      ],
    },
  },
]

export function getCompetencyGuides(locale = 'es') {
  const isEn = String(locale || '').toLowerCase().startsWith('en')
  return GUIDES.map((g) => {
    const content = isEn ? g.en : g.es
    return {
      id: g.id,
      categoria: 'Competencias',
      tiempo_lectura: g.tiempo_lectura,
      fecha: g.fecha,
      tags: g.tags,
      titulo: content.titulo,
      descripcion: content.descripcion,
      secciones: content.secciones,
    }
  })
}
