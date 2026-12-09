// Banda 3: Gerencia (Gerente)
// 7 competencias núcleo (5 cognitivas/humanas + 2 AI & Data Readiness) · WEF Future of Jobs 2027 (Caps. 3-5).

module.exports = {
  id: 'manager',
  instrumentVersion: 'wef2027-v1',
  roleLevels: ['Gerente'],
  meta: {
    es: {
      label: 'Gerencia',
      shortLabel: 'Gerencia',
      rolesHint: 'Gerente · Head de Área',
      description: 'Evalúa pensamiento sistémico, desarrollo de líderes, negociación transversal y transformación de procesos con IA y datos.',
    },
    en: {
      label: 'Management',
      shortLabel: 'Management',
      rolesHint: 'Manager · Department Head',
      description: 'Evaluates systems thinking, talent development, cross-functional negotiation, and AI/data-led process transformation.',
    },
  },
  competencies: [
    {
      id: 'strategic_systems_thinking',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Systems & Strategic Thinking',
      powerSkillTag: 'Pensamiento sistémico',
      es: {
        name: 'Pensamiento Sistémico y Visión de Negocio',
        shortName: 'Pensamiento Sistémico',
        definition: 'Anticipar efectos de segundo orden entre áreas, presupuesto y experiencia de cliente al tomar decisiones.',
        fallbackInterpretation: 'Refleja qué tan claro conectas tus metas de área con el P&L y las interdependencias de la organización.',
        fallbackActions30Days: [
          'Antes de aprobar una iniciativa nueva, mapea impactos en al menos 2 áreas vecinas y en margen.',
          'Revisa tu cartera de proyectos y pausa uno de bajo retorno estratégico.',
          'Traduce los OKRs de dirección en 3 palancas operativas medibles para tus líderes.',
        ],
        fallbackStarQuestions: [
          'Describe una decisión en tu gerencia donde optimizaste un indicador considerando su impacto en otras áreas o en el margen.',
          'Cuéntame cómo rediseñaste la estrategia trimestral de tu área ante un cambio relevante de mercado o presupuesto.',
          'Relata una ocasión en que frenaste un proyecto popular porque no generaba valor sistémico.',
        ],
      },
      en: {
        name: 'Systems Thinking & Business Acumen',
        shortName: 'Systems Thinking',
        definition: 'Anticipate second-order impacts across functions, budget, and customer experience when making decisions.',
        fallbackInterpretation: 'Reflects how clearly you tie departmental plans to P&L impact and cross-company dependencies.',
        fallbackActions30Days: [
          'Before greenlighting a new initiative, map second-order effects on two peer areas and margin.',
          'Audit active initiatives and sunset one low-ROI workstream.',
          'Translate executive OKRs into 3 measurable operational levers for your team leads.',
        ],
        fallbackStarQuestions: [
          'Describe a management decision where you balanced your team’s KPI against broader P&L or peer-team impact.',
          'Tell me how you recalibrated your department’s quarterly roadmap after a budget or market shift.',
          'Share an example where you stopped a popular project because it lacked systemic value.',
        ],
      },
    },
    {
      id: 'talent_leadership',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Talent Management & Leadership',
      powerSkillTag: 'Mentoría y desarrollo de talento',
      es: {
        name: 'Desarrollo de Talento y Liderazgo de Líderes',
        shortName: 'Desarrollo de Talento',
        definition: 'Formar sucesores, elevar el criterio de jefaturas a cargo y construir equipos autónomos de alto desempeño.',
        fallbackInterpretation: 'Evalúa cómo multiplicas resultados desarrollando mandos medios en lugar de centralizar decisiones.',
        fallbackActions30Days: [
          'Identifica un sucesor potencial por cada rol crítico y asigna un reto de exposición controlada.',
          'Coaching de 30 minutos quincenal a tus jefaturas enfocado en criterios de decisión, no en estatus.',
          'Evalúa brechas de capacidades del equipo rumbo a los próximos 12 meses.',
        ],
        fallbackStarQuestions: [
          'Cuéntame cómo desarrollaste a un coordinador o jefe para que asumiera una responsabilidad gerencial.',
          'Describe cómo reestructuraste roles o competencias en tu gerencia para cerrar una brecha crítica.',
          'Relata cómo manejaste a un líder técnico fuerte que generaba fricción en la colaboración del equipo.',
        ],
      },
      en: {
        name: 'Talent Architecture & Leading Leaders',
        shortName: 'Talent Leadership',
        definition: 'Build succession depth, elevate frontline supervisors’ judgment, and scale autonomous high-performing teams.',
        fallbackInterpretation: 'Evaluates how effectively you multiply output by growing middle leaders rather than centralizing calls.',
        fallbackActions30Days: [
          'Name a potential successor for each critical role and assign one stretch ownership goal.',
          'Run biweekly 30-minute decision-coaching sessions with your team leads instead of status reviews.',
          'Map your department’s capability gaps for the next 12 months.',
        ],
        fallbackStarQuestions: [
          'Tell me how you coached a supervisor or lead to step into broader managerial ownership.',
          'Describe reshaping roles or skills inside your department to close a critical capability gap.',
          'Share how you handled a strong individual performer whose leadership style caused team friction.',
        ],
      },
    },
    {
      id: 'stakeholder_negotiation',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Social Influence & Negotiation',
      powerSkillTag: 'Negociación',
      es: {
        name: 'Negociación Ejecutiva y Alineación Transversal',
        shortName: 'Negociación Transversal',
        definition: 'Construir acuerdos de alto valor entre gerencias con metas opuestas, negociando alcance, presupuesto y plazos.',
        fallbackInterpretation: 'Mide tu capacidad para influir sin autoridad jerárquica directa y destrabar compromisos inter-área.',
        fallbackActions30Days: [
          'Prepara antes de negociar tu BATNA (alternativa), concesiones aceptables y métricas compartidas.',
          'Alinea objetivos conjuntos con tu gerencia contraparte más crítica antes del próximo trimestre.',
          'Documenta acuerdos transversales en compromisos medibles con revisión mensual.',
        ],
        fallbackStarQuestions: [
          'Describe una negociación difícil con otra gerencia que tenía incentivos opuestos a los tuyos.',
          'Cuéntame cómo defendiste una inversión o presupuesto ante Dirección logrando aprobación.',
          'Relata una alianza transversal que destrabó un proyecto estancado durante meses.',
        ],
      },
      en: {
        name: 'Executive Negotiation & Cross-Functional Influence',
        shortName: 'Cross-Func. Negotiation',
        definition: 'Forge durable agreements across peer departments with competing goals across scope, budget, and timing.',
        fallbackInterpretation: 'Measures how well you influence without direct authority and unblock cross-department commitments.',
        fallbackActions30Days: [
          'Write down your fallback options, trade-offs, and shared KPIs before any major peer negotiation.',
          'Align shared quarterly outcomes with your most critical counterpart department.',
          'Formalize cross-team commitments with monthly review checkpoints.',
        ],
        fallbackStarQuestions: [
          'Tell me about a tough negotiation with a peer manager whose incentives clashed with yours.',
          'Describe defending a budget or resource request to senior leadership and securing buy-in.',
          'Share a cross-functional alliance you built to unblock a stalled initiative.',
        ],
      },
    },
    {
      id: 'change_execution',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Organizational Change & Execution',
      powerSkillTag: 'Gestión del cambio organizativo',
      es: {
        name: 'Gestión del Cambio y Transformación Operativa',
        shortName: 'Gestión del Cambio',
        definition: 'Liderar rediseños de procesos y modelos operativos combinando patrocinio ejecutivo, métricas y adopción cultural.',
        fallbackInterpretation: 'Refleja cómo conviertes estrategias en hábitos operativos sostenibles sin perder resultados en la transición.',
        fallbackActions30Days: [
          'Define métricas de adopción (no solo de lanzamiento) para tu cambio operativo en curso.',
          'Involucra a 2–3 referentes informales del equipo en el diseño fino antes del despliegue.',
          'Elimina fricciones legacy que compitan con el nuevo proceso tras el arranque.',
        ],
        fallbackStarQuestions: [
          'Cuéntame de una transformación de proceso o modelo operativo que lideraste de principio a fin.',
          'Describe cómo manejaste resistencia activa de un equipo clave durante una implementación.',
          'Relata un cambio que no salió como planeabas al inicio y cómo corregiste rumbo.',
        ],
      },
      en: {
        name: 'Change Management & Operational Transformation',
        shortName: 'Change Management',
        definition: 'Lead process and operating-model redesigns by pairing executive sponsorship, adoption metrics, and culture.',
        fallbackInterpretation: 'Reflects how you turn strategic shifts into lasting operational habits without dropping core KPIs.',
        fallbackActions30Days: [
          'Track adoption metrics—not just go-live dates—for your active operational change.',
          'Involve 2–3 respected frontline voices in workflow design before rollout.',
          'Retire legacy workarounds immediately once the new workflow stabilizes.',
        ],
        fallbackStarQuestions: [
          'Tell me about an operating-model or process transformation you led end to end.',
          'Describe handling active pushback from a key sub-team during a major rollout.',
          'Share a transformation that stumbled early and how you course-corrected.',
        ],
      },
    },
    {
      id: 'emotional_intelligence_resilience',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core · Emotional Intelligence & Resilience',
      powerSkillTag: 'Inteligencia emocional',
      es: {
        name: 'Inteligencia Emocional y Temple Gerencial',
        shortName: 'Temple Gerencial',
        definition: 'Sostener ecuanimidad en crisis, equilibrar exigencia con bienestar del equipo y decidir sin sesgos reactivos.',
        fallbackInterpretation: 'Indica tu estabilidad emocional bajo escrutinio ejecutivo y tu impacto en el clima de tu gerencia.',
        fallbackActions30Days: [
          'Pausa 24 horas o busca una segunda perspectiva antes de tomar decisiones de alto impacto emocional.',
          'Mide pulsos simples de carga y clima cada mes para prevenir rotación evitable.',
          'Modela transparencia tranquila reconociendo errores propios ante el equipo.',
        ],
        fallbackStarQuestions: [
          'Describe una crisis operativa o comercial de alto escrutinio donde tu calma marcó la diferencia.',
          'Cuéntame de una decisión impopular que comunicaste manteniendo la confianza del equipo.',
          'Relata un conflicto interpersonal complejo dentro de tu gerencia y cómo lo resolviste.',
        ],
      },
      en: {
        name: 'Emotional Intelligence & Managerial Composure',
        shortName: 'Emotional Intelligence',
        definition: 'Stay composed in crises, balance high standards with team sustainability, and avoid reactive decisions.',
        fallbackInterpretation: 'Indicates your steadiness under executive pressure and your impact on team climate.',
        fallbackActions30Days: [
          'Seek a sounding board before finalizing emotionally charged personnel or client calls.',
          'Run a brief monthly pulse on workload and morale to catch retention risk early.',
          'Model calm accountability by owning missteps openly with your team.',
        ],
        fallbackStarQuestions: [
          'Describe a high-scrutiny crisis where your composure stabilized the team.',
          'Tell me about delivering an unpopular decision while maintaining team trust.',
          'Share how you resolved a tense interpersonal conflict inside your department.',
        ],
      },
    },
    {
      id: 'ai_process_transformation',
      category: 'ai_data',
      expected: 7.5,
      wefRef: 'WEF 2027 Ch. 3-5 · AI Integration & Process Redesign',
      powerSkillTag: 'Pensamiento estratégico',
      es: {
        name: 'Transformación de Procesos con IA y Automatización',
        shortName: 'Transformación con IA',
        definition: 'Rediseñar flujos gerenciales con casos de uso de IA con ROI claro, gobernanza de riesgos y reentrenamiento del talento.',
        fallbackInterpretation: 'Evalúa si ves la IA como palanca de rediseño y upskilling del área más allá de herramientas aisladas.',
        fallbackActions30Days: [
          'Evalúa 3 procesos de tu gerencia por volumen, costo de error y viabilidad de IA para priorizar uno con ROI medible.',
          'Define roles humanos de revisión y aprobación ("human-in-the-loop") en el flujo piloto.',
          'Incluye metas de reentrenamiento digital en el plan de desarrollo de tu equipo.',
        ],
        fallbackStarQuestions: [
          'Cuéntame cómo evaluaste el caso de negocio (costo, riesgo, ROI) para automatizar o incorporar IA en un proceso de tu área.',
          '¿Cómo gestionaste el temor o resistencia del equipo frente a la automatización de tareas?',
          'Describe los controles de calidad, privacidad o sesgo que exigiste antes de escalar una solución de IA.',
        ],
      },
      en: {
        name: 'AI-Enabled Process Transformation',
        shortName: 'AI Process Redesign',
        definition: 'Redesign departmental workflows around high-ROI AI use cases, risk governance, and workforce reskilling.',
        fallbackInterpretation: 'Evaluates whether you treat AI as an operating-model and reskilling lever beyond ad-hoc tools.',
        fallbackActions30Days: [
          'Score 3 departmental workflows on volume, error cost, and AI feasibility to pick one ROI-backed pilot.',
          'Define explicit human-in-the-loop sign-off checkpoints in that pilot.',
          'Add digital/AI upskilling milestones to your team’s quarterly development plan.',
        ],
        fallbackStarQuestions: [
          'Tell me how you built the ROI and risk case to modernize a workflow with AI or automation.',
          'How did you address team anxiety or resistance around task automation?',
          'Describe the quality, privacy, or bias guardrails you required before scaling.',
        ],
      },
    },
    {
      id: 'data_driven_decisions',
      category: 'ai_data',
      expected: 8.0,
      wefRef: 'WEF 2027 Ch. 3-5 · Data-Driven Management & Forecasting',
      powerSkillTag: 'Toma de decisiones basada en evidencia',
      es: {
        name: 'Decisiones Gerenciales Basadas en Datos',
        shortName: 'Decisiones con Datos',
        definition: 'Construir tableros ejecutivos confiables, proyectar escenarios financieros/operativos y corregir sesgos de confirmación.',
        fallbackInterpretation: 'Mide tu rigor para asignar presupuesto y prioridades combinando evidencia cuantitativa y contexto de negocio.',
        fallbackActions30Days: [
          'Audita las métricas con las que presentas resultados a Dirección para asegurar trazabilidad de fuente.',
          'Exige análisis de sensibilidad (escenario base, optimista y conservador) en inversiones clave.',
          'Identifica una decisión guiada por costumbre y sométela a prueba A/B o piloto medible.',
        ],
        fallbackStarQuestions: [
          'Describe una decisión presupuestal o estratégica importante en la que los datos contradecían la intuición general.',
          'Cuéntame cómo estructuraste el sistema de métricas de tu gerencia desde cero o tras una falla de visibilidad.',
          'Relata un pronóstico o modelo de demanda que ajustaste a tiempo gracias a señales tempranas.',
        ],
      },
      en: {
        name: 'Data-Driven Managerial Decision-Making',
        shortName: 'Data-Driven Decisions',
        definition: 'Build reliable executive dashboards, model operational/financial scenarios, and counter confirmation bias.',
        fallbackInterpretation: 'Measures your rigor in allocating budget and priorities using verified quantitative evidence.',
        fallbackActions30Days: [
          'Audit your executive review metrics to ensure single-source-of-truth lineage.',
          'Require base/upside/downside sensitivity checks on major resource allocations.',
          'Pick one legacy assumption in your area and validate it via a controlled pilot.',
        ],
        fallbackStarQuestions: [
          'Describe a major budget or strategy call where data overturned prevailing executive intuition.',
          'Tell me how you built or overhauled your department’s KPI architecture.',
          'Share an example of recalibrating a forecast early using leading operational signals.',
        ],
      },
    },
  ],
  sjt: [
    // strategic_systems_thinking (2)
    {
      id: 'mgr_sjt_1',
      competencyId: 'strategic_systems_thinking',
      weights: { a: 0.55, b: 1.00, c: 0.25, d: 0.80 },
      es: {
        scenario: 'Tu gerencia puede cumplir su meta trimestral aplicando descuentos agresivos esta semana, pero Finanzas advierte que erosionará margen y acostumbrará a clientes a esperar fin de mes.',
        options: {
          a: 'Aplicas los descuentos solo en cuentas nuevas para cerrar la meta sin afectar la base actual.',
          b: 'Rechazas el descuento general, priorizas cierres por valor/paquete y presentas a Dirección el impacto neto en margen frente al volumen.',
          c: 'Ejecutas los descuentos aprobados porque la evaluación del trimestre mide ingresos brutos.',
          d: 'Negocias con Finanzas un tope estricto de descuento aplicable solo a contratos anuales.',
        },
      },
      en: {
        scenario: 'Your unit can hit its quarterly target with aggressive end-of-quarter discounts, though Finance warns it hurts margin and trains buyers to wait.',
        options: {
          a: 'Limit discounts to new logos only to make the number without touching renewals.',
          b: 'Decline blanket discounting, focus reps on value/bundling, and show leadership the net margin trade-off vs. raw volume.',
          c: 'Run the discounts since your quarterly scorecard tracks gross revenue.',
          d: 'Negotiate a capped discount envelope with Finance tied strictly to annual commitments.',
        },
      },
    },
    {
      id: 'mgr_sjt_2',
      competencyId: 'strategic_systems_thinking',
      weights: { a: 0.80, b: 0.25, c: 1.00, d: 0.55 },
      es: {
        scenario: 'Dirección pide recortar 12% el gasto operativo del semestre sin reducir calidad de entrega.',
        options: {
          a: 'Pides a cada jefatura que proponga un recorte de 12% en su presupuesto.',
          b: 'Aplicas un recorte lineal del 12% en todas las partidas para ser equitativo.',
          c: 'Mapeas actividades por impacto en cliente y costo real, eliminas duplicidades transversales y proteges capacidades críticas de crecimiento.',
          d: 'Congelas contrataciones y capacitación externa durante seis meses.',
        },
      },
      en: {
        scenario: 'Executive leadership asks for a 12% operating-cost reduction this half without degrading delivery quality.',
        options: {
          a: 'Ask every team lead to propose a 12% cut within their own budget.',
          b: 'Apply an across-the-board 12% cut to every line item for fairness.',
          c: 'Map spend by customer impact and true unit cost, cut cross-team duplication, and ring-fence critical growth capabilities.',
          d: 'Freeze all hiring and external training for six months.',
        },
      },
    },
    // talent_leadership (2)
    {
      id: 'mgr_sjt_3',
      competencyId: 'talent_leadership',
      weights: { a: 1.00, b: 0.25, c: 0.55, d: 0.80 },
      es: {
        scenario: 'Ascendiste recientemente a un especialista brillante a Jefe de equipo, pero después de 60 días sigue resolviendo todo personalmente y su equipo está pasivo.',
        options: {
          a: 'Trabajas con él un plan de transición de 30 días: definen qué decisiones suelta esta semana, practicas cómo hacer preguntas de coaching y revisas resultados en sus 1:1.',
          b: 'Le reasignas las decisiones más complejas para aliviarle presión mientras aprende.',
          c: 'Le envías lecturas de liderazgo y revisan el avance en la siguiente evaluación trimestral.',
          d: 'Participas en dos de sus reuniones semanales para modelar cómo delegar y darle retroalimentación después.',
        },
      },
      en: {
        scenario: 'You recently promoted a brilliant specialist to Team Lead, and 60 days in they still do everything themselves while their team stays passive.',
        options: {
          a: 'Build a 30-day transition plan together: define which decisions they hand off this week, role-play coaching questions, and inspect delegation in 1:1s.',
          b: 'Take back complex decisions temporarily to reduce their stress.',
          c: 'Share leadership reading and check progress next quarter.',
          d: 'Join two of their weekly meetings to model delegation and debrief afterward.',
        },
      },
    },
    {
      id: 'mgr_sjt_4',
      competencyId: 'talent_leadership',
      weights: { a: 0.25, b: 0.80, c: 1.00, d: 0.55 },
      es: {
        scenario: 'Tienes una vacante clave en tu gerencia y dos opciones: contratar externo con experiencia exacta o promover a un jefe interno al 80% de madurez.',
        options: {
          a: 'Eliges al candidato externo por default para evitar curva de aprendizaje.',
          b: 'Entrevistas a ambos bajo los mismos criterios técnicos y comparas tiempos de arranque.',
          c: 'Evalúas brechas reales del interno, costo de rotación si no ve crecimiento y diseñas un esquema con mentoría de 90 días si el potencial supera la brecha técnica.',
          d: 'Promueves automáticamente al interno para premiar antigüedad y lealtad.',
        },
      },
      en: {
        scenario: 'You have a key opening and two paths: an external hire with exact experience or an internal lead at 80% readiness.',
        options: {
          a: 'Hire externally by default to eliminate ramp-up time.',
          b: 'Run both through identical technical interviews and compare ramp timelines.',
          c: 'Assess the internal candidate’s specific gaps, retention risk, and potential—pairing promotion with a 90-day mentoring plan if upside outweighs the gap.',
          d: 'Promote internally automatically to reward tenure.',
        },
      },
    },
    // stakeholder_negotiation (2)
    {
      id: 'mgr_sjt_5',
      competencyId: 'stakeholder_negotiation',
      weights: { a: 0.80, b: 1.00, c: 0.55, d: 0.25 },
      es: {
        scenario: 'Necesitas que TI priorice una integración crítica para tu gerencia, pero TI argumenta que su hoja de ruta ya está saturada este trimestre.',
        options: {
          a: 'Presentas el caso de negocio cuantificado ante el Comité de Priorización para buscar espacio.',
          b: 'Cuantificas el retorno compartido (horas o ingresos), propones una fase 1 mínima de bajo esfuerzo para TI y co-acuerdas qué iniciativa de menor valor puede esperar.',
          c: 'Solicitas presupuesto externo para contratar un desarrollo paralelo sin depender de TI.',
          d: 'Escalas directamente a Dirección General pidiendo que instruyan a TI atender tu proyecto.',
        },
      },
      en: {
        scenario: 'You need IT to prioritize a critical integration for your unit, while IT says their quarterly roadmap is full.',
        options: {
          a: 'Present the quantified business case to the Steering Committee for slot allocation.',
          b: 'Quantify shared ROI, propose a lightweight Phase 1 MVP to lower IT effort, and jointly identify a lower-value item to defer.',
          c: 'Request external budget to build a workaround independently of IT.',
          d: 'Escalate directly to the CEO asking them to mandate IT to build it.',
        },
      },
    },
    {
      id: 'mgr_sjt_6',
      competencyId: 'stakeholder_negotiation',
      weights: { a: 0.55, b: 0.25, c: 0.80, d: 1.00 },
      es: {
        scenario: 'En plena negociación de metas anuales, otro gerente rechaza asumir un indicador compartido alegando falta de control directo.',
        options: {
          a: 'Asumes tú el indicador completo para cerrar la reunión de planeación.',
          b: 'Insistes en que debe ser 50/50 porque así lo sugiere Recursos Humanos.',
          c: 'Propones dividir el indicador en dos tramos para que cada uno responda por su parte.',
          d: 'Identificas las palancas reales que sí controla cada área, acuerdan métricas de contribución trazables y dejan reglas claras de revisión mensual.',
        },
      },
      en: {
        scenario: 'During annual goal setting, a peer manager refuses to co-own a shared KPI, citing lack of direct control.',
        options: {
          a: 'Absorb the entire KPI yourself to wrap up planning on time.',
          b: 'Insist on a 50/50 split because HR recommends shared ownership.',
          c: 'Propose splitting the metric into two sequential handoff stages.',
          d: 'Map the specific levers each department controls, agree on traceable contribution metrics, and set monthly review rules.',
        },
      },
    },
    // change_execution (2)
    {
      id: 'mgr_sjt_7',
      competencyId: 'change_execution',
      weights: { a: 0.25, b: 0.55, c: 1.00, d: 0.80 },
      es: {
        scenario: 'Lanzas un nuevo modelo de atención al cliente en tres sedes, pero al mes 1 dos sedes muestran adopción por debajo de 40%.',
        options: {
          a: 'Emiten un comunicado reforzando que el uso del modelo nuevo es obligatorio.',
          b: 'Envías un equipo auditor a revisar caso por caso en las dos sedes rezagadas.',
          c: 'Visitas o entrevistas a líderes y operadores de esas sedes para detectar fricciones reales, ajustas el flujo junto a ellos y mides adopción semanal.',
          d: 'Replicas las prácticas de la sede con alta adopción mediante sesiones de capacitación.',
        },
      },
      en: {
        scenario: 'You launch a new customer-service operating model across three sites; after month 1, two sites sit below 40% adoption.',
        options: {
          a: 'Issue a firm memo reiterating that the new model is mandatory.',
          b: 'Send an audit team to inspect compliance case by case at the lagging sites.',
          c: 'Interview leads and frontline staff at both sites to uncover real friction, co-refine the workflow, and track weekly adoption.',
          d: 'Replicate the high-adoption site’s playbook via extra training sessions.',
        },
      },
    },
    {
      id: 'mgr_sjt_8',
      competencyId: 'change_execution',
      weights: { a: 1.00, b: 0.80, c: 0.25, d: 0.55 },
      es: {
        scenario: 'Debes migrar a tu gerencia de operación presencial a un esquema híbrido orientado a entregables.',
        options: {
          a: 'Rediseñas rituales de coordinación y criterios de resultado por rol, pilotas 6 semanas con reglas explícitas de colaboración y ajustas con datos de productividad y clima.',
          b: 'Estableces días fijos obligatorios de oficina y reuniones diarias de seguimiento.',
          c: 'Dejas que cada jefe decida libremente cómo operar con su equipo sin marco común.',
          d: 'Comunicas los días remotos permitidos y mantienes exactamente las mismas métricas de asistencia.',
        },
      },
      en: {
        scenario: 'You must transition your department from fully onsite work to an outcome-driven hybrid model.',
        options: {
          a: 'Redesign coordination rituals and role-level output metrics, run a 6-week pilot with explicit collaboration norms, and tune using delivery and pulse data.',
          b: 'Mandate fixed anchor office days plus daily check-in calls.',
          c: 'Let every supervisor invent their own hybrid rules with no shared standard.',
          d: 'Announce eligible remote days while keeping attendance tracking unchanged.',
        },
      },
    },
    // emotional_intelligence_resilience (2)
    {
      id: 'mgr_sjt_9',
      competencyId: 'emotional_intelligence_resilience',
      weights: { a: 0.55, b: 1.00, c: 0.80, d: 0.25 },
      es: {
        scenario: 'En un comité directivo cuestionan con dureza un error originado en tu gerencia delante de tus pares.',
        options: {
          a: 'Explicas con detalle las fallas de insumos previos de otras áreas que provocaron el error.',
          b: 'Asumes responsabilidad con serenidad, presentas la contención ya activada, la causa verificada y la fecha del ajuste estructural.',
          c: 'Tomas nota de las observaciones y pides revisarlo en detalle al cierre del comité.',
          d: 'Respondes defendiendo el historial impecable de tu equipo durante todo el año.',
        },
      },
      en: {
        scenario: 'During an executive committee, a mistake from your department is harshly challenged in front of peers.',
        options: {
          a: 'Detail upstream input flaws from other teams that contributed to the miss.',
          b: 'Own accountability calmly, walk through immediate containment already underway, the verified root cause, and the date of the structural fix.',
          c: 'Take notes and offer to follow up offline after the meeting.',
          d: 'Defend your team’s strong track record across the rest of the year.',
        },
      },
    },
    {
      id: 'mgr_sjt_10',
      competencyId: 'emotional_intelligence_resilience',
      weights: { a: 0.80, b: 0.25, c: 1.00, d: 0.55 },
      es: {
        scenario: 'Dos jefes clave bajo tu mando mantienen una rivalidad sorda que ya frena proyectos compartidos.',
        options: {
          a: 'Separas sus proyectos en la medida posible para reducir puntos de roce.',
          b: 'Ignoras la tensión personal mientras ambos cumplan sus KPIs individuales.',
          c: 'Conversas primero por separado para escuchar perspectivas, luego facilitas una sesión directa enfocada en conductas observables, metas compartidas y acuerdos vinculantes.',
          d: 'Les pides en reunión conjunta que resuelvan sus diferencias de manera profesional.',
        },
      },
      en: {
        scenario: 'Two key team leads reporting to you are locked in a quiet rivalry that is slowing joint projects.',
        options: {
          a: 'Separate their scopes where possible to minimize friction points.',
          b: 'Ignore personal tension as long as each hits individual KPIs.',
          c: 'Meet each separately first to hear perspectives, then facilitate a direct reset anchored on observable behaviors, shared outcomes, and binding agreements.',
          d: 'Tell them in a joint meeting to act professionally and work it out.',
        },
      },
    },
    // ai_process_transformation (2)
    {
      id: 'mgr_sjt_11',
      competencyId: 'ai_process_transformation',
      weights: { a: 0.25, b: 0.80, c: 0.55, d: 1.00 },
      es: {
        scenario: 'Un proveedor promete reducir 50% tu plantilla operativa en 60 días instalando un agente de IA "llave en mano".',
        options: {
          a: 'Apruebas la compra rápida para capturar el ahorro antes de cierre fiscal.',
          b: 'Pides referencias de clientes reales y solicitas una demo con datos ficticios.',
          c: 'Pides que Sistemas evalúe la seguridad técnica antes de hablar de impacto.',
          d: 'Evalúas calidad real sobre casos límite, costo total de operación, gobernanza de datos y plan de transición/upskilling del equipo mediante un piloto acotado.',
        },
      },
      en: {
        scenario: 'A vendor pitches a turnkey AI agent promising to cut your operating headcount 50% within 60 days.',
        options: {
          a: 'Approve rapid procurement to capture savings before fiscal year-end.',
          b: 'Request customer references and a demo on synthetic data.',
          c: 'Send it to IT Security first before evaluating operational impact.',
          d: 'Test edge-case accuracy, total cost of ownership, data governance, and workforce reskilling impact through a bounded pilot first.',
        },
      },
    },
    {
      id: 'mgr_sjt_12',
      competencyId: 'ai_process_transformation',
      weights: { a: 1.00, b: 0.55, c: 0.25, d: 0.80 },
      es: {
        scenario: 'Tu gerencia implementa IA para pre-clasificar reclamos complejos y acelerar respuestas.',
        options: {
          a: 'Diseñas umbrales de confianza con escalamiento automático a expertos humanos en casos críticos, auditoría muestral semanal y reentrenamiento del equipo hacia casos de alto valor.',
          b: 'Dejas que la IA envíe respuestas automáticas en horario nocturno para mejorar tiempo de respuesta.',
          c: 'Mantienes el flujo antiguo en paralelo indefinidamente por precaución.',
          d: 'Exiges que los analistas revisen el 100% de las salidas indefinidamente antes de enviar.',
        },
      },
      en: {
        scenario: 'Your department deploys AI to triage complex claims and speed up responses.',
        options: {
          a: 'Set confidence thresholds that auto-route high-risk cases to human experts, run weekly quality audits, and upskill staff onto complex resolution.',
          b: 'Allow unreviewed overnight auto-replies to boost response-time metrics.',
          c: 'Run the legacy manual workflow in parallel indefinitely.',
          d: 'Require analysts to manually re-check 100% of outputs indefinitely.',
        },
      },
    },
    // data_driven_decisions (2)
    {
      id: 'mgr_sjt_13',
      competencyId: 'data_driven_decisions',
      weights: { a: 0.55, b: 1.00, c: 0.80, d: 0.25 },
      es: {
        scenario: 'Tienes presupuesto para expandir solo una de dos líneas de servicio: la Línea A es la preferida por experiencia histórica; la Línea B muestra menor volumen hoy pero retención y margen neto muy superiores.',
        options: {
          a: 'Divides el presupuesto en partes iguales para reducir riesgo político.',
          b: 'Modelas LTV, margen neto, costo de adquisición y capacidad de escala de ambas en 3 escenarios, y asignas capital con hitos de validación temprana.',
          c: 'Pides un análisis externo de mercado antes de decidir entre ambas.',
          d: 'Inviertes en la Línea A porque concentra el 80% de la historia de la empresa.',
        },
      },
      en: {
        scenario: 'You have budget to expand only one of two lines: Line A is the historic favorite; Line B has lower volume today but far stronger retention and net margin.',
        options: {
          a: 'Split the budget 50/50 to reduce internal pushback.',
          b: 'Model LTV, net margin, CAC, and scalability across 3 scenarios, then allocate capital with early validation gates.',
          c: 'Commission an external market study before deciding.',
          d: 'Fund Line A because it represents 80% of company history.',
        },
      },
    },
    {
      id: 'mgr_sjt_14',
      competencyId: 'data_driven_decisions',
      weights: { a: 0.80, b: 0.25, c: 0.55, d: 1.00 },
      es: {
        scenario: 'En el comité mensual, Ventas y Operaciones presentan cifras distintas para el mismo indicador de cumplimiento.',
        options: {
          a: 'Solicitas a Finanzas que arbitre cuál de las dos cifras se reportará este mes.',
          b: 'Presentas tu propia cifra explicando por qué tu fuente es más confiable.',
          c: 'Usas un rango aproximado entre ambos números mientras se aclara la diferencia.',
          d: 'Promueves una definición única y fuente oficial compartida (Single Source of Truth) con reglas de corte conciliadas antes de la siguiente sesión.',
        },
      },
      en: {
        scenario: 'In monthly review, Sales and Operations present conflicting numbers for the same fulfillment KPI.',
        options: {
          a: 'Ask Finance to arbitrate which number gets reported this month.',
          b: 'Present your own figure and defend why your source is cleaner.',
          c: 'Use a rough range between both figures until the gap is resolved.',
          d: 'Establish one shared metric definition and single source of truth with reconciled cutoff rules before next month.',
        },
      },
    },
  ],
  ipsativeBlocks: [
    {
      id: 'mgr_ips_1',
      items: [
        { key: 'p1', competencyId: 'strategic_systems_thinking', es: 'Evalúo los efectos en margen y áreas vecinas antes de impulsar una iniciativa.', en: 'I assess margin and cross-team ripple effects before launching initiatives.' },
        { key: 'p2', competencyId: 'talent_leadership', es: 'Formo líderes intermedios capaces de decidir sin depender de mi aprobación constante.', en: 'I develop middle leaders who make sound calls without constant sign-off.' },
        { key: 'p3', competencyId: 'stakeholder_negotiation', es: 'Construyo acuerdos duraderos entre áreas con prioridades distintas.', en: 'I build durable agreements across departments with competing priorities.' },
        { key: 'p4', competencyId: 'emotional_intelligence_resilience', es: 'Mantengo serenidad y rigor en comités difíciles sin trasladar pánico al equipo.', en: 'I remain poised in tough executive reviews without passing panic downward.' },
      ],
    },
    {
      id: 'mgr_ips_2',
      items: [
        { key: 'p1', competencyId: 'talent_leadership', es: 'Diseño planes reales de sucesión y crecimiento para los roles clave de mi gerencia.', en: 'I build real succession and growth plans for key roles in my unit.' },
        { key: 'p2', competencyId: 'stakeholder_negotiation', es: 'Negocio presupuesto y alcance apoyándome en retorno de negocio claro.', en: 'I negotiate budget and scope anchored in clear business return.' },
        { key: 'p3', competencyId: 'change_execution', es: 'Acompaño la adopción cultural de nuevos procesos hasta que se vuelven hábito.', en: 'I steer cultural adoption of new workflows until they stick.' },
        { key: 'p4', competencyId: 'ai_process_transformation', es: 'Priorizo casos de uso de IA por su impacto medible y control de riesgos.', en: 'I prioritize AI use cases by measurable ROI and risk governance.' },
      ],
    },
    {
      id: 'mgr_ips_3',
      items: [
        { key: 'p1', competencyId: 'stakeholder_negotiation', es: 'Logro alinear a pares escépticos escuchando sus restricciones reales primero.', en: 'I win over skeptical peers by mapping their real constraints first.' },
        { key: 'p2', competencyId: 'change_execution', es: 'Elimino fricciones y procesos redundantes cuando implanto un nuevo modelo.', en: 'I retire legacy friction when rolling out a new operating model.' },
        { key: 'p3', competencyId: 'ai_process_transformation', es: 'Planifico el reentrenamiento de mi equipo ante automatizaciones emergentes.', en: 'I plan team reskilling proactively alongside workflow automation.' },
        { key: 'p4', competencyId: 'data_driven_decisions', es: 'Modelo escenarios antes de comprometer recursos o metas exigentes.', en: 'I model scenarios before committing budget or stretch targets.' },
      ],
    },
    {
      id: 'mgr_ips_4',
      items: [
        { key: 'p1', competencyId: 'change_execution', es: 'Mido adopción temprana en terreno en lugar de asumir cumplimiento por decreto.', en: 'I measure frontline adoption rather than assuming compliance by memo.' },
        { key: 'p2', competencyId: 'emotional_intelligence_resilience', es: 'Resuelvo tensiones entre líderes a cargo con franqueza y enfoque constructivo.', en: 'I resolve friction between direct leaders candidly and constructively.' },
        { key: 'p3', competencyId: 'data_driven_decisions', es: 'Cuestiono el sesgo de confirmación exigiendo evidencia objetiva en decisiones clave.', en: 'I challenge confirmation bias by requiring hard evidence on key calls.' },
        { key: 'p4', competencyId: 'strategic_systems_thinking', es: 'Traduzco la estrategia corporativa en palancas concretas y medibles para mi área.', en: 'I translate corporate strategy into measurable levers for my unit.' },
      ],
    },
    {
      id: 'mgr_ips_5',
      items: [
        { key: 'p1', competencyId: 'emotional_intelligence_resilience', es: 'Protejo el equilibrio entre exigencia de resultados y sostenibilidad del talento.', en: 'I balance high performance standards with long-term team sustainability.' },
        { key: 'p2', competencyId: 'ai_process_transformation', es: 'Exijo validación humana y privacidad antes de escalar automatizaciones.', en: 'I enforce human-in-the-loop QA and privacy before scaling automation.' },
        { key: 'p3', competencyId: 'strategic_systems_thinking', es: 'Reasigno recursos de iniciativas de bajo retorno hacia prioridades de mayor valor.', en: 'I reallocate spend from low-ROI work toward higher-value priorities.' },
        { key: 'p4', competencyId: 'talent_leadership', es: 'Dedico mentoría activa a jefaturas para elevar la calidad de sus decisiones.', en: 'I actively mentor supervisors to sharpen their decision quality.' },
      ],
    },
    {
      id: 'mgr_ips_6',
      items: [
        { key: 'p1', competencyId: 'ai_process_transformation', es: 'Evalúo proveedores y soluciones tecnológicas más allá de promesas comerciales.', en: 'I vet technology vendors rigorously beyond commercial promises.' },
        { key: 'p2', competencyId: 'data_driven_decisions', es: 'Alineo fuentes únicas de verdad para eliminar discrepancias de cifras entre áreas.', en: 'I align single-source-of-truth metrics to end cross-team data disputes.' },
        { key: 'p3', competencyId: 'talent_leadership', es: 'Evalúo talento combinando desempeño actual y potencial de crecimiento real.', en: 'I evaluate talent on both current execution and real growth potential.' },
        { key: 'p4', competencyId: 'stakeholder_negotiation', es: 'Establezco compromisos inter-área claros con métricas y responsables definidos.', en: 'I lock in cross-functional commitments with clear metrics and owners.' },
      ],
    },
    {
      id: 'mgr_ips_7',
      items: [
        { key: 'p1', competencyId: 'data_driven_decisions', es: 'Detecto desvíos financieros o de demanda con anticipación mediante indicadores líderes.', en: 'I spot financial or demand drift early through leading indicators.' },
        { key: 'p2', competencyId: 'strategic_systems_thinking', es: 'Cuido que las optimizaciones locales de mi equipo no perjudiquen al cliente final.', en: 'I ensure local team optimizations never degrade end-customer experience.' },
        { key: 'p3', competencyId: 'change_execution', es: 'Ajusto el ritmo de transformación usando retroalimentación real de la operación.', en: 'I pace transformation rollouts using real operational feedback.' },
        { key: 'p4', competencyId: 'emotional_intelligence_resilience', es: 'Asumo errores del área con transparencia y enfoco la energía en la solución.', en: 'I own departmental missteps transparently and rally focus on fixes.' },
      ],
    },
  ],
};
