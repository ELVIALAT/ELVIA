// Banda 2: Supervisión / Jefatura (Jefe, Coordinador)
// 7 competencias núcleo (5 cognitivas/humanas + 2 AI & Data Readiness) · WEF Future of Jobs 2027 (Caps. 3-5).

module.exports = {
  id: 'supervisor',
  instrumentVersion: 'wef2027-v1',
  roleLevels: ['Jefe', 'Coordinador'],
  meta: {
    es: {
      label: 'Supervisión y Jefatura',
      shortLabel: 'Supervisión / Jefatura',
      rolesHint: 'Jefe · Coordinador',
      description: 'Evalúa liderazgo operativo, coaching cercano, resolución de fricciones y adopción de IA/KPIs en células de trabajo.',
    },
    en: {
      label: 'Supervision & Team Lead',
      shortLabel: 'Supervision / Lead',
      rolesHint: 'Team Lead · Coordinator',
      description: 'Evaluates operational leadership, coaching empathy, problem solving, and team-level AI/KPI adoption.',
    },
  },
  competencies: [
    {
      id: 'operational_leadership',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Leadership & Social Influence',
      powerSkillTag: 'Liderazgo de equipos',
      es: {
        name: 'Liderazgo Operativo y Delegación Clara',
        shortName: 'Liderazgo Operativo',
        definition: 'Definir prioridades claras, delegar con criterios de éxito y dar seguimiento sin caer en microgestión.',
        fallbackInterpretation: 'Refleja cómo equilibras autonomía del equipo, claridad de metas y rendición de cuentas semanal.',
        fallbackActions30Days: [
          'Define criterios de éxito medibles ("qué significa terminado") en cada delegación de esta semana.',
          'Sustituye dos seguimientos ad hoc por una cadencia breve de desbloqueo de 15 minutos.',
          'Evalúa qué tareas técnicas sigues reteniendo y transfiere una con acompañamiento guiado.',
        ],
        fallbackStarQuestions: [
          'Cuéntame de una ocasión en que delegaste una responsabilidad crítica a alguien en desarrollo. ¿Cómo diste seguimiento sin microgestionar?',
          'Describe cómo reordenaste la carga operativa de tu equipo cuando surgió una contingencia.',
          'Relata un momento en que tuviste que corregir un bajo desempeño en tu equipo manteniendo el compromiso.',
        ],
      },
      en: {
        name: 'Operational Leadership & Clear Delegation',
        shortName: 'Operational Leadership',
        definition: 'Set clear priorities, delegate with explicit success criteria, and follow through without micromanaging.',
        fallbackInterpretation: 'Reflects how you balance team autonomy, goal clarity, and weekly accountability.',
        fallbackActions30Days: [
          'Define explicit "done looks like" criteria for every task you delegate this week.',
          'Replace two ad-hoc status pings with one structured 15-minute blocker check-in.',
          'Identify one technical task you still hold onto and transition it with guided coaching.',
        ],
        fallbackStarQuestions: [
          'Tell me about delegating a critical deliverable to a developing team member without micromanaging.',
          'Describe how you rebalanced your team’s workload during an unexpected operational crunch.',
          'Share how you addressed an underperformance issue while preserving trust and accountability.',
        ],
      },
    },
    {
      id: 'empathy_coaching',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core · Empathy, Active Listening & Talent Mentoring',
      powerSkillTag: 'Empatía y escucha activa',
      es: {
        name: 'Empatía, Escucha y Coaching de Equipo',
        shortName: 'Empatía y Coaching',
        definition: 'Detectar señales de desgaste, dar retroalimentación oportuna y desarrollar capacidades en cada integrante.',
        fallbackInterpretation: 'Muestra tu habilidad para sostener conversaciones difíciles con respeto y acelerar el crecimiento del equipo.',
        fallbackActions30Days: [
          'Agenda sesiones 1:1 quincenales con 50% del tiempo enfocado en bloqueos y desarrollo de la persona.',
          'Aplica retroalimentación específica basada en hechos observables dentro de las 48 horas posteriores al evento.',
          'Pregunta primero qué necesita cada colaborador antes de ofrecer la solución.',
        ],
        fallbackStarQuestions: [
          'Describe una conversación de retroalimentación difícil con un colaborador y el cambio que lograste en su desempeño.',
          'Cuéntame cómo detectaste sobrecarga o desmotivación en alguien de tu equipo y qué hiciste.',
          'Relata cómo ayudaste a crecer profesionalmente a una persona bajo tu coordinación.',
        ],
      },
      en: {
        name: 'Empathy, Active Listening & Team Coaching',
        shortName: 'Empathy & Coaching',
        definition: 'Spot burnout signals early, deliver timely factual feedback, and grow capability across your team.',
        fallbackInterpretation: 'Shows your ability to lead candid conversations with respect and build team capability.',
        fallbackActions30Days: [
          'Run biweekly 1:1s dedicating half the agenda to blockers and individual growth.',
          'Deliver factual, behavior-based feedback within 48 hours of key moments.',
          'Ask open coaching questions before jumping in with the solution.',
        ],
        fallbackStarQuestions: [
          'Tell me about a tough feedback conversation and the measurable shift that followed.',
          'Describe how you spotted burnout or disengagement early and what adjustments you made.',
          'Share how you coached a team member to step up to a higher level of ownership.',
        ],
      },
    },
    {
      id: 'problem_solving_decisions',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core · Analytical Thinking & Complex Problem Solving',
      powerSkillTag: 'Resolución de problemas complejos',
      es: {
        name: 'Resolución Operativa de Problemas y Decisiones',
        shortName: 'Resolución y Decisiones',
        definition: 'Diagnosticar cuellos de botella diarios, priorizar riesgos y tomar decisiones oportunas con información imperfecta.',
        fallbackInterpretation: 'Evalúa tu criterio para destrabar problemas operativos atacando causas recurrentes y no solo urgencias.',
        fallbackActions30Days: [
          'Analiza las 3 incidencias más repetitivas del mes y elimina la causa de al menos una.',
          'Documenta criterios rápidos de decisión (impacto vs. urgencia) para que tu equipo actúe sin esperarte.',
          'Realiza una retrospectiva breve de 20 minutos tras cada incidente relevante.',
        ],
        fallbackStarQuestions: [
          'Cuéntame sobre un cuello de botella crónico en tu operación que lograste resolver de raíz.',
          'Describe una decisión operativa que tuviste que tomar con información incompleta y presión de tiempo.',
          'Relata una falla en cadena entre procesos y cómo coordinaste su contención.',
        ],
      },
      en: {
        name: 'Operational Problem Solving & Decision-Making',
        shortName: 'Problem Solving',
        definition: 'Diagnose recurring bottlenecks, weigh operational risks, and decide promptly even with imperfect inputs.',
        fallbackInterpretation: 'Evaluates how effectively you eliminate root-cause friction rather than firefighting.',
        fallbackActions30Days: [
          'Rank the top 3 recurring operational incidents this month and remove the root cause of at least one.',
          'Write clear decision guardrails so your team can resolve routine exceptions independently.',
          'Run a 20-minute blameless post-mortem after any major disruption.',
        ],
        fallbackStarQuestions: [
          'Tell me about a chronic bottleneck in your workflow that you eliminated at its root.',
          'Describe a time-sensitive operational call you made with incomplete data.',
          'Share how you contained a cascading process failure across shifts or sub-teams.',
        ],
      },
    },
    {
      id: 'stakeholder_communication',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core · Coordination & Cross-Functional Influence',
      powerSkillTag: 'Gestión de stakeholders',
      es: {
        name: 'Comunicación Ascendente y Entre Áreas',
        shortName: 'Comunicación y Stakeholders',
        definition: 'Alinear expectativas con gerencias y pares, escalar riesgos con opciones y defender la capacidad real del equipo.',
        fallbackInterpretation: 'Refleja cómo proteges a tu célula del ruido externo mientras mantienes informada a la gerencia.',
        fallbackActions30Days: [
          'Cuando escales un riesgo a gerencia, acompaña siempre 2 opciones viables y tu recomendación.',
          'Acuerda niveles de servicio explícitos (SLA) con el área que más interactúa con tu equipo.',
          'Envía un resumen semanal de 5 líneas con logros, métricas y riesgos.',
        ],
        fallbackStarQuestions: [
          'Describe una situación en que negociaste expectativas o plazos con otra área para proteger a tu equipo.',
          'Cuéntame cómo escalaste un problema grave a tu gerencia sin generar pánico ni retrasar la solución.',
          'Relata un conflicto recurrente entre dos áreas que lograste ordenar con acuerdos claros.',
        ],
      },
      en: {
        name: 'Upward & Cross-Functional Alignment',
        shortName: 'Stakeholder Alignment',
        definition: 'Align expectations with managers and peer teams, escalate risks with options, and guard team capacity.',
        fallbackInterpretation: 'Reflects how well you shield your team from noise while keeping leadership informed.',
        fallbackActions30Days: [
          'Whenever escalating a risk upward, always bring two viable options and your recommendation.',
          'Agree on explicit handoff SLAs with your team’s primary partner function.',
          'Send a 5-line weekly digest covering outcomes, metrics, and risks.',
        ],
        fallbackStarQuestions: [
          'Tell me about negotiating scope or deadlines with another team to protect your crew’s delivery.',
          'Describe how you escalated a critical risk upward with clear options.',
          'Share how you resolved ongoing friction between two peer teams through shared agreements.',
        ],
      },
    },
    {
      id: 'resilience_change',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core · Resilience & Change Agility',
      powerSkillTag: 'Gestión del cambio organizativo',
      es: {
        name: 'Adaptabilidad y Contención en el Cambio',
        shortName: 'Agilidad en el Cambio',
        definition: 'Traducir cambios organizacionales en pasos claros para tu equipo, reduciendo incertidumbre y resistencia.',
        fallbackInterpretation: 'Mide tu temple para absorber reestructuras o nuevas políticas y dar dirección serena al grupo.',
        fallbackActions30Days: [
          'Explica el "por qué" y el impacto concreto de cada cambio antes de anunciar las nuevas tareas.',
          'Abre un espacio seguro de preguntas para identificar fricciones tempranas en la adopción.',
          'Celebra victorias rápidas en las primeras dos semanas de cualquier nuevo proceso.',
        ],
        fallbackStarQuestions: [
          'Cuéntame de un cambio de proceso o herramienta que generó resistencia inicial en tu equipo. ¿Cómo lograste la adopción?',
          'Describe un periodo de incertidumbre organizacional en el que mantuviste enfocado a tu grupo.',
          'Relata una reasignación urgente de objetivos y cómo comunicaste la transición.',
        ],
      },
      en: {
        name: 'Change Agility & Team Composure',
        shortName: 'Change Agility',
        definition: 'Translate organizational shifts into concrete steps for your team, reducing friction and uncertainty.',
        fallbackInterpretation: 'Measures how steadily you guide your team through restructuring or new operational rules.',
        fallbackActions30Days: [
          'Clarify the "why" and practical impact of any policy shift before assigning tasks.',
          'Host an open Q&A to surface adoption friction during week one.',
          'Highlight early wins within the first two weeks of a new workflow.',
        ],
        fallbackStarQuestions: [
          'Tell me about a process or tool rollout that met initial pushback. How did you win adoption?',
          'Describe keeping your team focused through organizational uncertainty.',
          'Share how you communicated an abrupt shift in targets without losing momentum.',
        ],
      },
    },
    {
      id: 'ai_workflow_adoption',
      category: 'ai_data',
      expected: 7.0,
      wefRef: 'WEF 2027 Ch. 3-5 · AI Workflow Adoption & Upskilling',
      powerSkillTag: 'Mentoría y desarrollo de talento',
      es: {
        name: 'Adopción de IA en Flujos de Equipo',
        shortName: 'IA en Flujos de Equipo',
        definition: 'Identificar procesos operativos automatizables, guiar al equipo en uso seguro de IA y capacitar en nuevas herramientas.',
        fallbackInterpretation: 'Evalúa tu capacidad para convertir la IA en estándar práctico y seguro dentro de tu célula.',
        fallbackActions30Days: [
          'Mapea 2 tareas repetitivas del equipo y pilota una automatización o flujo asistido por IA con revisión humana.',
          'Establece una regla clara de cero PII/datos de clientes en herramientas no aprobadas.',
          'Dedica 30 minutos al mes a que el equipo comparta casos de uso verificados.',
        ],
        fallbackStarQuestions: [
          'Describe cómo guiaste a tu equipo para adoptar una nueva herramienta digital o de IA reduciendo errores o tiempos.',
          '¿Cómo verificas que los entregables acelerados con IA por tu equipo mantengan el estándar de calidad y privacidad?',
          'Cuéntame sobre un flujo repetitivo que automatizaste o simplificaste para liberar tiempo de tu grupo.',
        ],
      },
      en: {
        name: 'Team AI Workflow Adoption & Enablement',
        shortName: 'Team AI Adoption',
        definition: 'Spot automatable workflows, set safe AI guardrails, and coach your team on practical adoption.',
        fallbackInterpretation: 'Evaluates how effectively you turn AI into a safe, repeatable productivity standard for your team.',
        fallbackActions30Days: [
          'Select 2 repetitive team tasks and pilot an AI-assisted workflow with human QA checkpoints.',
          'Publish a clear team rule prohibiting sensitive or client PII in unapproved tools.',
          'Host a 30-minute monthly peer demo of verified AI shortcuts.',
        ],
        fallbackStarQuestions: [
          'Describe guiding your team to adopt a new digital or AI tool while protecting quality.',
          'How do you audit deliverables accelerated with AI by your direct reports?',
          'Tell me about a repetitive team routine you automated to free capacity.',
        ],
      },
    },
    {
      id: 'kpi_data_management',
      category: 'ai_data',
      expected: 7.5,
      wefRef: 'WEF 2027 Ch. 3-5 · Data-Driven Supervision & KPIs',
      powerSkillTag: 'Toma de decisiones basada en evidencia',
      es: {
        name: 'Gestión por KPIs y Datos Operativos',
        shortName: 'KPIs y Datos',
        definition: 'Monitorear indicadores líderes y rezagados, detectar desvíos tempranos y dirigir mejoras con evidencia objetiva.',
        fallbackInterpretation: 'Mide tu disciplina para gestionar el desempeño diario con métricas limpias en lugar de percepciones.',
        fallbackActions30Days: [
          'Distingue al menos 2 indicadores líderes (preventivos) en tu tablero semanal de seguimiento.',
          'Revisa la definición de tus KPIs con el equipo para eliminar métricas vanidosas o ambiguas.',
          'Vincula cada plan de mejora semanal con una meta numérica verificable.',
        ],
        fallbackStarQuestions: [
          'Cuéntame cómo detectaste a tiempo un desvío operativo usando indicadores antes de que impactara al cliente.',
          'Describe un KPI que rediseñaste o cuestionaste porque incentivaba comportamientos incorrectos.',
          'Relata cómo usaste datos para justificar recursos adicionales o cambios de turno ante tu gerencia.',
        ],
      },
      en: {
        name: 'KPI & Operational Data Management',
        shortName: 'KPI & Data Mgmt',
        definition: 'Track leading and lagging metrics, catch early drift, and steer team improvements with clean evidence.',
        fallbackInterpretation: 'Measures how consistently you manage daily performance with objective metrics rather than gut feel.',
        fallbackActions30Days: [
          'Add at least 2 leading indicators to your weekly team review.',
          'Audit KPI definitions with your team to retire vanity or ambiguous metrics.',
          'Tie every weekly improvement action to a measurable target.',
        ],
        fallbackStarQuestions: [
          'Tell me about catching an operational drift early via leading metrics before clients felt it.',
          'Describe a KPI you challenged or redesigned because it drove the wrong behavior.',
          'Share how you used operational data to justify headcount or schedule changes.',
        ],
      },
    },
  ],
  sjt: [
    // operational_leadership (2)
    {
      id: 'sup_sjt_1',
      competencyId: 'operational_leadership',
      weights: { a: 0.25, b: 0.80, c: 1.00, d: 0.55 },
      es: {
        scenario: 'Un colaborador con potencial asume por primera vez la coordinación de un entregable importante y notas que en el día 2 aún tiene dudas sobre el alcance.',
        options: {
          a: 'Retomas la tarea directamente para asegurar que salga a tiempo y la próxima vez le asignas algo menor.',
          b: 'Le envías una plantilla resuelta de un proyecto anterior para que copie la estructura.',
          c: 'Tienen una sesión de 15 minutos para clarificar criterios de éxito, acuerdan un punto de revisión intermedio y mantienes su titularidad.',
          d: 'Le pides que te copie en todos los correos relacionados para ir corrigiendo sobre la marcha.',
        },
      },
      en: {
        scenario: 'A high-potential teammate leads an important deliverable for the first time, and by day 2 they still look unsure about scope.',
        options: {
          a: 'Take the task back to guarantee timely delivery and assign something smaller next time.',
          b: 'Send a completed template from a past project for them to copy.',
          c: 'Hold a 15-minute alignment check on success criteria, set one mid-point review, and keep ownership with them.',
          d: 'Ask to be CC’d on every email so you can steer each step.',
        },
      },
    },
    {
      id: 'sup_sjt_2',
      competencyId: 'operational_leadership',
      weights: { a: 1.00, b: 0.55, c: 0.25, d: 0.80 },
      es: {
        scenario: 'Tu equipo de cinco personas tiene picos de carga disparejos: dos están saturados y dos terminan temprano cada tarde.',
        options: {
          a: 'Auditas la complejidad real de las asignaciones, balanceas cargas con reglas transparentes y entrenas cobertura cruzada en las tareas críticas.',
          b: 'Pides voluntariamente en reunión que quienes terminen temprano apoyen a los demás.',
          c: 'Dejas que cada quien maneje su ritmo mientras los resultados globales se cumplan.',
          d: 'Reasignas inmediatamente parte de la cola hacia quienes tienen menor carga esta semana.',
        },
      },
      en: {
        scenario: 'Your five-person team has uneven workloads: two members are overloaded while two finish early every afternoon.',
        options: {
          a: 'Audit task complexity, rebalance queues using transparent rules, and cross-train backup coverage on critical tasks.',
          b: 'Ask in the team meeting for anyone finishing early to volunteer help.',
          c: 'Leave individual pace alone as long as aggregate weekly numbers hold.',
          d: 'Immediately shift part of the backlog to those with lighter queues this week.',
        },
      },
    },
    // empathy_coaching (2)
    {
      id: 'sup_sjt_3',
      competencyId: 'empathy_coaching',
      weights: { a: 0.55, b: 1.00, c: 0.25, d: 0.80 },
      es: {
        scenario: 'Tu mejor analista cometió dos errores evitables esta semana y luce más callado de lo normal en las reuniones.',
        options: {
          a: 'Le envías un mensaje pidiendo mayor concentración porque sabes que puede rendir más.',
          b: 'Agendas un 1:1 privado, señalas los hechos con respeto, escuchas qué está ocurriendo y acuerdan ajustes concretos de carga o apoyo.',
          c: 'Corriges los errores en silencio para no presionarlo más.',
          d: 'Revisas juntos la lista de verificación de calidad y le preguntas en qué parte del proceso se sintió atorado.',
        },
      },
      en: {
        scenario: 'Your top analyst made two avoidable mistakes this week and seems unusually quiet in meetings.',
        options: {
          a: 'Send a quick message reminding them to stay sharp because you know their potential.',
          b: 'Schedule a private 1:1, share the facts respectfully, listen to what is going on, and agree on concrete support or pacing adjustments.',
          c: 'Fix both mistakes quietly so you do not add pressure.',
          d: 'Walk through the quality checklist together and ask where the process broke down.',
        },
      },
    },
    {
      id: 'sup_sjt_4',
      competencyId: 'empathy_coaching',
      weights: { a: 0.80, b: 0.25, c: 1.00, d: 0.55 },
      es: {
        scenario: 'Un colaborador pide pasar a tareas de mayor responsabilidad, pero aún falla en comunicación escrita con clientes internos.',
        options: {
          a: 'Le asignas una tarea menor con exposición controlada para observar su avance.',
          b: 'Le explicas que todavía no está listo y que lo revisarán en la evaluación anual.',
          c: 'Le das retroalimentación concreta sobre su comunicación, definen un plan de 30 días con práctica revisada y acuerdas el hito que desbloqueará la nueva responsabilidad.',
          d: 'Le recomiendas un curso en línea de redacción ejecutiva.',
        },
      },
      en: {
        scenario: 'A direct report asks for higher-visibility responsibilities, yet still struggles with clear written communication to internal clients.',
        options: {
          a: 'Give them a smaller stakeholder-facing task with close oversight to test progress.',
          b: 'Tell them they are not ready yet and revisit it during annual reviews.',
          c: 'Give specific written-clarity feedback, co-design a 30-day practice plan with review checkpoints, and state the milestone that unlocks the stretch role.',
          d: 'Recommend an online business-writing course.',
        },
      },
    },
    // problem_solving_decisions (2)
    {
      id: 'sup_sjt_5',
      competencyId: 'problem_solving_decisions',
      weights: { a: 0.25, b: 0.55, c: 0.80, d: 1.00 },
      es: {
        scenario: 'Un proveedor crítico retrasa una entrega por segunda vez en el mes y amenaza la meta operativa de tu célula.',
        options: {
          a: 'Envías un correo firme exigiendo cumplimiento inmediato del contrato.',
          b: 'Pides a compras que busque otro proveedor para el siguiente trimestre.',
          c: 'Activas un plan alterno parcial con inventario existente y alertas al equipo afectado.',
          d: 'Contienes el impacto inmediato con un plan B operativo, revisas con Compras las causas del desvío y estableces alertas tempranas de cumplimiento.',
        },
      },
      en: {
        scenario: 'A critical vendor misses a delivery for the second time this month, threatening your team’s operational target.',
        options: {
          a: 'Send a stern email demanding immediate contract compliance.',
          b: 'Ask Procurement to source a replacement vendor next quarter.',
          c: 'Activate a partial workaround using buffer inventory and notify affected teams.',
          d: 'Contain today’s impact with an operational fallback, review root causes jointly with Procurement, and institute early-warning milestones.',
        },
      },
    },
    {
      id: 'sup_sjt_6',
      competencyId: 'problem_solving_decisions',
      weights: { a: 1.00, b: 0.80, c: 0.25, d: 0.55 },
      es: {
        scenario: 'Tu equipo invierte 6 horas semanales corrigiendo manualmente un formato que llega incompleto desde Ventas.',
        options: {
          a: 'Cuantificas las horas perdidas, muestras los tres campos faltantes a Supervisión de Ventas y acuerdan campos obligatorios en el origen.',
          b: 'Creas una macro o script interno para limpiar el archivo más rápido en tu área.',
          c: 'Aceptas el retrabajo como parte normal de la operación de soporte.',
          d: 'Devuelves cada solicitud incompleta sin procesarla hasta que Ventas la corrija.',
        },
      },
      en: {
        scenario: 'Your team spends 6 hours a week manually fixing incomplete intake forms coming from Sales.',
        options: {
          a: 'Quantify the lost hours, share the three missing fields with Sales leadership, and agree on mandatory validation at intake.',
          b: 'Build an internal macro to clean the file faster inside your own team.',
          c: 'Accept the rework as a normal cost of supporting Sales.',
          d: 'Reject every incomplete form automatically without coordinating with Sales.',
        },
      },
    },
    // stakeholder_communication (2)
    {
      id: 'sup_sjt_7',
      competencyId: 'stakeholder_communication',
      weights: { a: 0.55, b: 0.80, c: 1.00, d: 0.25 },
      es: {
        scenario: 'Dos gerentes de áreas distintas piden urgencias simultáneas a tu equipo y ambas requieren dedicación completa hoy.',
        options: {
          a: 'Intentas avanzar la mitad de cada una para que ambos vean progreso.',
          b: 'Le pides a tu gerente directo que decida cuál va primero.',
          c: 'Expones el impacto de ambas con fechas realistas, propones un orden según prioridad de negocio y confirmas el acuerdo con ambos y tu líder.',
          d: 'Atiendes primero la del gerente con mayor antigüedad.',
        },
      },
      en: {
        scenario: 'Two peer managers ask your team for urgent same-day deliverables that both require full capacity.',
        options: {
          a: 'Split capacity in half so both stakeholders see partial progress.',
          b: 'Ask your direct manager to pick which one goes first.',
          c: 'Lay out capacity trade-offs and realistic times, propose an order by business impact, and confirm alignment with both requesters and your lead.',
          d: 'Prioritize whichever manager is more senior.',
        },
      },
    },
    {
      id: 'sup_sjt_8',
      competencyId: 'stakeholder_communication',
      weights: { a: 0.80, b: 0.25, c: 0.55, d: 1.00 },
      es: {
        scenario: 'Descubres un riesgo que podría retrasar en tres días un lanzamiento comprometido con Dirección.',
        options: {
          a: 'Informas de inmediato el riesgo a tu gerente junto con las causas preliminares.',
          b: 'Esperas 48 horas para ver si el equipo logra absorber el retraso sin escalar.',
          c: 'Mencionas el posible ajuste de fecha de forma breve en la minuta semanal.',
          d: 'Escalas el riesgo el mismo día con impacto cuantificado, dos opciones de mitigación (alcance vs. recursos) y tu recomendación.',
        },
      },
      en: {
        scenario: 'You spot a risk that could slip an executive-committed launch by three days.',
        options: {
          a: 'Flag the risk immediately to your manager with preliminary causes.',
          b: 'Wait 48 hours to see if the team can catch up without escalating.',
          c: 'Mention the potential slip briefly inside the weekly status notes.',
          d: 'Escalate the risk the same day with quantified impact, two mitigation options (scope vs. resources), and your recommendation.',
        },
      },
    },
    // resilience_change (2)
    {
      id: 'sup_sjt_9',
      competencyId: 'resilience_change',
      weights: { a: 1.00, b: 0.55, c: 0.80, d: 0.25 },
      es: {
        scenario: 'La empresa cambia la herramienta central de gestión y el equipo se queja de que el proceso nuevo toma más clics que el anterior.',
        options: {
          a: 'Validas la fricción sin desacreditar el cambio, documentas los cuellos reales para soporte y acompañas al equipo con atajos prácticos durante dos semanas.',
          b: 'Recuerdas al equipo que la decisión vino de Dirección y que deben adaptarse pronto.',
          c: 'Organizas una sesión práctica entre pares para compartir trucos que aceleren el uso diario.',
          d: 'Permites que el equipo siga cargando en paralelo en las hojas anteriores para no bajar ritmo.',
        },
      },
      en: {
        scenario: 'The company rolls out a new core workflow tool, and your team complains it takes more clicks than the old one.',
        options: {
          a: 'Acknowledge the friction constructively, log specific UX bottlenecks for support, and coach the team with practical shortcuts for two weeks.',
          b: 'Remind the team it is a leadership mandate and they simply need to adapt.',
          c: 'Host a peer tips session so faster adopters share daily shortcuts.',
          d: 'Allow parallel tracking in the legacy spreadsheet so output does not dip.',
        },
      },
    },
    {
      id: 'sup_sjt_10',
      competencyId: 'resilience_change',
      weights: { a: 0.25, b: 1.00, c: 0.55, d: 0.80 },
      es: {
        scenario: 'Tras una fusión de células, recibes dos integrantes nuevos con métodos de trabajo distintos y cierta tensión con el equipo base.',
        options: {
          a: 'Les asignas tareas aisladas durante el primer mes para evitar roces.',
          b: 'Facilitas una sesión de acuerdos operativos, rescatas buenas prácticas de ambos lados y asignas objetivos compartidos en parejas mixtas.',
          c: 'Les entregas el manual interno para que se adapten al estándar existente.',
          d: 'Mantienes reuniones individuales frecuentes con cada nuevo integrante para resolver dudas.',
        },
      },
      en: {
        scenario: 'Following a team merge, two new members join with different work habits and mild tension arises with existing staff.',
        options: {
          a: 'Assign them standalone tasks for month one to avoid friction.',
          b: 'Facilitate a working-agreements session, adopt the best practices from both sides, and pair mixed members on shared goals.',
          c: 'Hand them the internal playbook so they conform to existing standards.',
          d: 'Hold frequent individual check-ins with each new member to smooth doubts.',
        },
      },
    },
    // ai_workflow_adoption (2)
    {
      id: 'sup_sjt_11',
      competencyId: 'ai_workflow_adoption',
      weights: { a: 0.55, b: 0.80, c: 1.00, d: 0.25 },
      es: {
        scenario: 'Notas que varios integrantes usan herramientas de IA por su cuenta para redactar respuestas a clientes, con estilos y precisión muy desiguales.',
        options: {
          a: 'Prohíbes cualquier uso de IA hasta que exista una norma formal de Sistemas.',
          b: 'Pides que revisen dos veces sus textos antes de enviarlos al cliente.',
          c: 'Creas una guía de uso seguro (sin datos privados), defines plantillas validadas y estableces revisión humana obligatoria en tono y datos.',
          d: 'Dejas que cada quien elija las herramientas que le funcionen mejor si cumple tiempos.',
        },
      },
      en: {
        scenario: 'You notice several team members using AI tools informally to draft client replies, resulting in inconsistent tone and accuracy.',
        options: {
          a: 'Ban all AI usage until IT issues a formal policy.',
          b: 'Remind everyone to proofread messages twice before hitting send.',
          c: 'Establish safe-use rules (no PII), curate approved templates, and require human verification of facts and tone.',
          d: 'Let each person use whatever speeds them up as long as SLAs are met.',
        },
      },
    },
    {
      id: 'sup_sjt_12',
      competencyId: 'ai_workflow_adoption',
      weights: { a: 1.00, b: 0.25, c: 0.55, d: 0.80 },
      es: {
        scenario: 'Debes elegir un proceso piloto en tu jefatura para introducir asistencia con IA este trimestre.',
        options: {
          a: 'Seleccionas una tarea de alto volumen y bajo riesgo crítico (clasificación o borradores), defines métrica base y mides ahorro real y tasa de error tras 3 semanas.',
          b: 'Automatizas directamente la aprobación financiera final para mostrar alto impacto rápido.',
          c: 'Pruebas una herramienta recomendada en redes sociales con todo el equipo a la vez.',
          d: 'Pides a dos integrantes entusiastas que prueben opciones y presenten recomendaciones al mes.',
        },
      },
      en: {
        scenario: 'You need to pick one pilot workflow in your unit to introduce AI assistance this quarter.',
        options: {
          a: 'Pick a high-volume, low-critical-risk task (triage or first drafts), set a baseline metric, and measure time saved plus error rate after 3 weeks.',
          b: 'Automate final financial sign-offs first to showcase bold impact.',
          c: 'Roll out a trending tool across the entire team immediately.',
          d: 'Ask two tech-savvy members to experiment and report back next month.',
        },
      },
    },
    // kpi_data_management (2)
    {
      id: 'sup_sjt_13',
      competencyId: 'kpi_data_management',
      weights: { a: 0.80, b: 0.55, c: 0.25, d: 1.00 },
      es: {
        scenario: 'El KPI de "tickets cerrados por día" subió 25%, pero las re-aperturas de casos también aumentaron esta quincena.',
        options: {
          a: 'Agregan el porcentaje de re-aperturas al tablero para monitorearlo el próximo mes.',
          b: 'Felicitas al equipo por el volumen y recuerdas cuidar la calidad.',
          c: 'Reportas el +25% de productividad porque cumple la meta del trimestre.',
          d: 'Cruzas cierres con tasa de re-apertura y CSAT por categoría, y ajustas el indicador hacia "resolución efectiva en primer contacto".',
        },
      },
      en: {
        scenario: 'Your team’s "tickets closed per day" KPI rose 25%, yet ticket reopenings also climbed over the same two weeks.',
        options: {
          a: 'Add reopen rate to the dashboard to monitor next month.',
          b: 'Praise the volume jump and remind the team to keep quality high.',
          c: 'Report the +25% productivity gain since it meets the quarterly goal.',
          d: 'Cross-tab closures with reopen rate and CSAT by category, and shift focus to "first-contact effective resolution".',
        },
      },
    },
    {
      id: 'sup_sjt_14',
      competencyId: 'kpi_data_management',
      weights: { a: 0.25, b: 1.00, c: 0.80, d: 0.55 },
      es: {
        scenario: 'Quieres detectar problemas operativos antes del cierre mensual para evitar sorpresas en comité.',
        options: {
          a: 'Revisas el reporte completo tres días antes del cierre mensual.',
          b: 'Instauras seguimiento semanal con 2 indicadores líderes (cola pendiente y antigüedad de casos) con umbrales de alerta temprana.',
          c: 'Pides a cada integrante que reporte los viernes sus bloqueos acumulados.',
          d: 'Comparas el avance acumulado contra el mismo día del mes anterior.',
        },
      },
      en: {
        scenario: 'You want to spot operational slippage before month-end so there are no surprises in executive reviews.',
        options: {
          a: 'Review the full report three days prior to month-end close.',
          b: 'Track 2 weekly leading indicators (backlog aging and queue intake) with explicit early-alert thresholds.',
          c: 'Ask every member to email their open blockers every Friday.',
          d: 'Compare month-to-date totals against the same day last month.',
        },
      },
    },
  ],
  ipsativeBlocks: [
    {
      id: 'sup_ips_1',
      items: [
        { key: 'p1', competencyId: 'operational_leadership', es: 'Delego con criterios claros de éxito y evito re-hacer el trabajo de mi equipo.', en: 'I delegate with clear success criteria and avoid redoing my team’s work.' },
        { key: 'p2', competencyId: 'empathy_coaching', es: 'Doy retroalimentación honesta y oportuna cuidando el respeto hacia la persona.', en: 'I give candid, timely feedback while preserving respect and trust.' },
        { key: 'p3', competencyId: 'problem_solving_decisions', es: 'Ataco las causas repetitivas de los problemas en vez de apagar fuegos diarios.', en: 'I eliminate recurring root causes instead of fighting daily fires.' },
        { key: 'p4', competencyId: 'resilience_change', es: 'Traduzco cambios de prioridad en pasos serenos y claros para mi grupo.', en: 'I translate shifting priorities into calm, actionable steps for my team.' },
      ],
    },
    {
      id: 'sup_ips_2',
      items: [
        { key: 'p1', competencyId: 'empathy_coaching', es: 'Dedico tiempo real a desarrollar habilidades nuevas en cada integrante.', en: 'I invest dedicated time in building new capabilities in each team member.' },
        { key: 'p2', competencyId: 'problem_solving_decisions', es: 'Tomo decisiones operativas ágiles aun cuando los datos no son perfectos.', en: 'I make timely operational decisions even when data is incomplete.' },
        { key: 'p3', competencyId: 'stakeholder_communication', es: 'Defiendo prioridades realistas ante otras áreas para evitar sobrecarga.', en: 'I negotiate realistic priorities across teams to prevent burnout.' },
        { key: 'p4', competencyId: 'ai_workflow_adoption', es: 'Guío al equipo para automatizar tareas rutinarias con reglas claras de control.', en: 'I guide my team to streamline routine tasks with clear AI guardrails.' },
      ],
    },
    {
      id: 'sup_ips_3',
      items: [
        { key: 'p1', competencyId: 'problem_solving_decisions', es: 'Establezco reglas simples para que el equipo resuelva excepciones sin esperarme.', en: 'I set clear guardrails so the team resolves routine exceptions autonomously.' },
        { key: 'p2', competencyId: 'stakeholder_communication', es: 'Escalo riesgos con opciones concretas de solución y no solo con el problema.', en: 'I escalate risks paired with concrete solution options, not just alerts.' },
        { key: 'p3', competencyId: 'ai_workflow_adoption', es: 'Promuevo experimentos controlados con IA midiendo ahorro real y calidad.', en: 'I run controlled AI workflow pilots tracking both time saved and quality.' },
        { key: 'p4', competencyId: 'kpi_data_management', es: 'Reviso indicadores semanales para detectar desvíos antes del cierre de mes.', en: 'I monitor weekly leading metrics to catch drift well before month-end.' },
      ],
    },
    {
      id: 'sup_ips_4',
      items: [
        { key: 'p1', competencyId: 'stakeholder_communication', es: 'Mantengo acuerdos de entrega explícitos con las áreas que dependen de nosotros.', en: 'I maintain explicit service agreements with partner functions.' },
        { key: 'p2', competencyId: 'resilience_change', es: 'Escucho objeciones reales ante nuevos procesos para facilitar su adopción.', en: 'I surface real objections to new workflows to accelerate adoption.' },
        { key: 'p3', competencyId: 'kpi_data_management', es: 'Cruzo volumen con calidad para evitar que un KPI genere incentivos falsos.', en: 'I pair volume metrics with quality checks so KPIs never mislead.' },
        { key: 'p4', competencyId: 'operational_leadership', es: 'Balanceo cargas de trabajo de forma justa y visible para todo el equipo.', en: 'I balance team workloads fairly and transparently.' },
      ],
    },
    {
      id: 'sup_ips_5',
      items: [
        { key: 'p1', competencyId: 'resilience_change', es: 'Mantengo al equipo enfocado y estable en periodos de incertidumbre organizacional.', en: 'I keep the team steady and focused during organizational uncertainty.' },
        { key: 'p2', competencyId: 'ai_workflow_adoption', es: 'Aseguro que el equipo respete privacidad de datos al usar nuevas tecnologías.', en: 'I ensure my team protects data privacy whenever adopting new tools.' },
        { key: 'p3', competencyId: 'operational_leadership', es: 'Alineo objetivos diarios del grupo con las metas reales de la gerencia.', en: 'I connect daily team tasks directly to management’s core targets.' },
        { key: 'p4', competencyId: 'empathy_coaching', es: 'Detecto señales tempranas de cansancio o desmotivación y actúo a tiempo.', en: 'I spot early signs of fatigue or disengagement and intervene promptly.' },
      ],
    },
    {
      id: 'sup_ips_6',
      items: [
        { key: 'p1', competencyId: 'ai_workflow_adoption', es: 'Documento prompts y estándares compartidos para elevar el piso de calidad grupal.', en: 'I document shared prompts and checklists to raise team baseline quality.' },
        { key: 'p2', competencyId: 'kpi_data_management', es: 'Baso las conversaciones de desempeño en evidencia observable y métricas claras.', en: 'I anchor performance reviews in observable facts and clean metrics.' },
        { key: 'p3', competencyId: 'empathy_coaching', es: 'Escucho primero para entender bloqueos antes de imponer mi propia solución.', en: 'I listen first to understand root blockers before prescribing my fix.' },
        { key: 'p4', competencyId: 'problem_solving_decisions', es: 'Realizo aprendizajes breves tras cada incidente para blindar el proceso.', en: 'I lead brief post-incident reviews to harden workflows permanently.' },
      ],
    },
    {
      id: 'sup_ips_7',
      items: [
        { key: 'p1', competencyId: 'kpi_data_management', es: 'Uso datos históricos para anticipar picos de demanda y ajustar turnos o metas.', en: 'I use historical data to forecast demand spikes and plan capacity.' },
        { key: 'p2', competencyId: 'operational_leadership', es: 'Fomento que quienes ejecutan tengan autonomía real dentro de marcos claros.', en: 'I empower execution autonomy inside well-defined boundaries.' },
        { key: 'p3', competencyId: 'stakeholder_communication', es: 'Comunico avances y bloqueos a pares y dirección con síntesis ejecutiva.', en: 'I brief peers and management with concise, decision-ready summaries.' },
        { key: 'p4', competencyId: 'resilience_change', es: 'Convierto cambios de herramienta o regla en mejoras tangibles para el equipo.', en: 'I turn policy or tool transitions into tangible workflow improvements.' },
      ],
    },
  ],
};
