// Banda 1: Contribuidor Individual (Analista, Asistente, Asesor externo)
// 7 competencias núcleo (5 cognitivas/humanas + 2 AI & Data Readiness) · WEF Future of Jobs 2027 (Caps. 3-5).

module.exports = {
  id: 'ic',
  instrumentVersion: 'wef2027-v1',
  roleLevels: ['Analista', 'Asistente', 'Asesor externo'],
  meta: {
    es: {
      label: 'Contribuidor Individual',
      shortLabel: 'Contribuidor Individual',
      rolesHint: 'Analista · Asistente · Asesor externo',
      description: 'Evalúa criterio analítico, agilidad, colaboración y dominio práctico de IA y datos en ejecución individual.',
    },
    en: {
      label: 'Individual Contributor',
      shortLabel: 'Individual Contributor',
      rolesHint: 'Analyst · Associate · External Advisor',
      description: 'Evaluates analytical judgment, agility, collaboration, and practical AI & data fluency in individual delivery.',
    },
  },
  competencies: [
    {
      id: 'analytical_thinking',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core #1 · Analytical Thinking',
      powerSkillTag: 'Pensamiento crítico y analítico',
      es: {
        name: 'Pensamiento Crítico y Analítico',
        shortName: 'Pensamiento Analítico',
        definition: 'Descomponer problemas complejos, validar supuestos con evidencia y distinguir causas raíz de síntomas.',
        fallbackInterpretation: 'Tu puntaje refleja la solidez con la que estructuras análisis antes de actuar y contrastas hipótesis con hechos.',
        fallbackActions30Days: [
          'Documenta una matriz de causa raíz en tu próximo entregable crítico antes de proponer solución.',
          'Contrasta al menos dos fuentes independientes antes de validar una métrica o recomendación.',
          'Reserva 20 minutos semanales para auditar supuestos en un proyecto en curso.',
        ],
        fallbackStarQuestions: [
          'Cuéntame sobre un problema técnico o de negocio en el que los datos iniciales parecían contradictorios. ¿Cómo identificaste la causa raíz?',
          'Describe una decisión reciente en la que tuviste que cuestionar una suposición aceptada por tu equipo.',
          'Relata una situación donde un análisis profundo evitó un error costoso o retrabajo significativo.',
        ],
      },
      en: {
        name: 'Critical & Analytical Thinking',
        shortName: 'Analytical Thinking',
        definition: 'Break down complex problems, test assumptions with evidence, and separate root causes from symptoms.',
        fallbackInterpretation: 'Your score reflects how systematically you structure analysis and verify hypotheses before acting.',
        fallbackActions30Days: [
          'Draft a root-cause tree for your next critical deliverable before proposing a fix.',
          'Cross-check at least two independent sources before finalizing key metrics or recommendations.',
          'Dedicate 20 minutes weekly to challenge hidden assumptions in an active initiative.',
        ],
        fallbackStarQuestions: [
          'Tell me about a time initial data looked contradictory. How did you isolate the real root cause?',
          'Describe a situation where you challenged a widely accepted assumption with concrete evidence.',
          'Share an example where thorough upfront analysis prevented costly rework.',
        ],
      },
    },
    {
      id: 'resilience_agility',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core #2 · Resilience, Flexibility & Agility',
      powerSkillTag: 'Resiliencia y gestión del estrés',
      es: {
        name: 'Resiliencia, Flexibilidad y Agilidad',
        shortName: 'Resiliencia y Agilidad',
        definition: 'Mantener serenidad, foco y calidad de entrega cuando cambian prioridades, plazos o restricciones.',
        fallbackInterpretation: 'Muestra tu capacidad para absorber cambios de rumbo sin perder claridad ni ritmo operativo.',
        fallbackActions30Days: [
          'Define un protocolo personal de 3 pasos para re-priorizar entregables ante cambios de último momento.',
          'Solicita retroalimentación rápida tras un ajuste de alcance para recalibrar expectativas pronto.',
          'Divide metas inciertas en hitos verificables de 48 horas.',
        ],
        fallbackStarQuestions: [
          'Describe una ocasión en la que cambiaron las prioridades a mitad de un proyecto clave. ¿Cómo reordenaste tu trabajo?',
          'Cuéntame sobre un momento de alta presión con plazos ajustados. ¿Qué hiciste para proteger la calidad?',
          'Relata un revés profesional inesperado y qué ajustaste en tu método para recuperarte rápido.',
        ],
      },
      en: {
        name: 'Resilience, Flexibility & Agility',
        shortName: 'Resilience & Agility',
        definition: 'Maintain composure, focus, and delivery quality when priorities, timelines, or constraints shift.',
        fallbackInterpretation: 'Shows how reliably you adapt to shifting priorities while keeping execution steady.',
        fallbackActions30Days: [
          'Create a 3-step personal checklist to re-prioritize tasks whenever scope changes mid-week.',
          'Ask for rapid alignment feedback within 24 hours of any priority shift.',
          'Break ambiguous deliverables into 48-hour verifiable checkpoints.',
        ],
        fallbackStarQuestions: [
          'Tell me about a time priorities shifted halfway through an important deliverable. How did you adapt?',
          'Describe a high-pressure deadline where you had to protect quality under tight constraints.',
          'Share an unexpected setback and how you adjusted your approach to recover momentum.',
        ],
      },
    },
    {
      id: 'curiosity_learning',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core #4 · Curiosity & Lifelong Learning',
      powerSkillTag: 'Aprendizaje continuo y curiosidad',
      es: {
        name: 'Curiosidad y Aprendizaje Continuo',
        shortName: 'Aprendizaje Continuo',
        definition: 'Detectar brechas de conocimiento a tiempo y convertir nuevo aprendizaje en mejoras medibles en tu trabajo.',
        fallbackInterpretation: 'Indica qué tan proactivamente actualizas tus métodos y aplicas nuevas herramientas sin esperar indicaciones.',
        fallbackActions30Days: [
          'Elige una habilidad adyacente a tu rol y aplícala en un micro-proyecto real esta quincena.',
          'Documenta una lección aprendida después de cada cierre semanal.',
          'Comparte un hallazgo práctico con tu equipo o red profesional cada dos semanas.',
        ],
        fallbackStarQuestions: [
          'Cuéntame sobre una herramienta o metodología nueva que aprendiste por iniciativa propia y cómo la aplicaste.',
          'Describe una ocasión en la que cometiste un error por desconocimiento y qué cambiaste para no repetirlo.',
          '¿Cómo te mantienes actualizado en tu especialidad cuando la carga operativa es alta?',
        ],
      },
      en: {
        name: 'Curiosity & Lifelong Learning',
        shortName: 'Continuous Learning',
        definition: 'Spot capability gaps early and translate new knowledge into measurable improvements in your work.',
        fallbackInterpretation: 'Indicates how proactively you upgrade your methods and turn learning into practical output.',
        fallbackActions30Days: [
          'Pick one adjacent skill for your target role and apply it to a real mini-deliverable within 14 days.',
          'Write one concrete lesson learned at the end of every workweek.',
          'Share one practical takeaway with peers or your professional network every two weeks.',
        ],
        fallbackStarQuestions: [
          'Tell me about a new method or tool you taught yourself and the measurable impact it created.',
          'Describe a mistake caused by a knowledge gap and how you closed that gap permanently.',
          'How do you keep your skills current during intense delivery cycles?',
        ],
      },
    },
    {
      id: 'collaboration_communication',
      category: 'cognitive_human',
      expected: 7.0,
      wefRef: 'WEF 2027 Core · Empathy, Active Listening & Collaboration',
      powerSkillTag: 'Trabajo en equipo y colaboración transversal',
      es: {
        name: 'Colaboración Transversal y Comunicación',
        shortName: 'Colaboración y Comunicación',
        definition: 'Comunicar acuerdos con claridad, escuchar activamente a otras áreas y resolver fricciones sin escalar innecesariamente.',
        fallbackInterpretation: 'Refleja cómo traduces necesidades entre áreas y mantienes alineados a quienes dependen de tu trabajo.',
        fallbackActions30Days: [
          'Cierra toda reunión clave con un resumen escrito de acuerdos, responsables y fechas.',
          'Antes de responder a un desacuerdo, resume la postura de la otra parte para confirmar entendimiento.',
          'Anticipa dependencias con áreas vecinas al menos 48 horas antes de tu entrega.',
        ],
        fallbackStarQuestions: [
          'Describe una situación en la que tuviste que coordinar un entregable con un área que tenía prioridades distintas.',
          'Cuéntame de un malentendido con un colega o cliente interno y cómo lograste alinear expectativas.',
          'Relata una vez que explicaste un tema técnico complejo a una audiencia no técnica.',
        ],
      },
      en: {
        name: 'Cross-Functional Collaboration & Communication',
        shortName: 'Collaboration & Comm.',
        definition: 'Communicate agreements clearly, listen actively across teams, and resolve friction constructively.',
        fallbackInterpretation: 'Reflects how clearly you align expectations across stakeholders who depend on your work.',
        fallbackActions30Days: [
          'End every key meeting with a concise written summary of owners, decisions, and dates.',
          'Paraphrase the other person’s viewpoint before countering in a disagreement.',
          'Flag cross-team dependencies at least 48 hours before handoff.',
        ],
        fallbackStarQuestions: [
          'Tell me about coordinating a deliverable with another team that had competing priorities.',
          'Describe a misunderstanding with a colleague or internal client and how you restored alignment.',
          'Share a time you explained a complex technical topic to a non-technical stakeholder.',
        ],
      },
    },
    {
      id: 'self_management_execution',
      category: 'cognitive_human',
      expected: 7.5,
      wefRef: 'WEF 2027 Core · Dependability & Attention to Detail',
      powerSkillTag: 'Gestión del tiempo',
      es: {
        name: 'Autogestión y Precisión en Ejecución',
        shortName: 'Autogestión y Ejecución',
        definition: 'Priorizar lo de mayor impacto, proteger estándares de calidad y cumplir compromisos sin microgestión.',
        fallbackInterpretation: 'Mide tu disciplina para distinguir lo urgente de lo importante y entregar resultados confiables.',
        fallbackActions30Days: [
          'Bloquea las primeras 90 minutos del día para tu entregable de mayor impacto antes de abrir mensajes.',
          'Usa una lista de verificación breve antes de enviar reportes o análisis críticos.',
          'Negocia plazos realistas con anticipación cuando detectes riesgo de cuello de botella.',
        ],
        fallbackStarQuestions: [
          'Cuéntame cómo organizas tu semana cuando recibes múltiples solicitudes urgentes al mismo tiempo.',
          'Describe un proyecto donde tu atención al detalle evitó un error relevante antes de salir a producción o al cliente.',
          'Relata una ocasión en que tuviste que decir no o renegociar un plazo para cumplir con calidad.',
        ],
      },
      en: {
        name: 'Self-Management & Execution Precision',
        shortName: 'Execution & Ownership',
        definition: 'Prioritize high-impact work, safeguard quality standards, and deliver reliably without micromanagement.',
        fallbackInterpretation: 'Measures your discipline to separate urgent noise from high-value execution.',
        fallbackActions30Days: [
          'Protect the first 90 minutes of each day for your highest-impact deliverable.',
          'Apply a 5-point quality checklist before sending external or executive outputs.',
          'Renegotiate timelines proactively the moment a bottleneck becomes visible.',
        ],
        fallbackStarQuestions: [
          'Tell me how you prioritized competing urgent requests from multiple stakeholders.',
          'Describe a time your attention to detail caught a critical error before release.',
          'Share an example where you pushed back on a timeline to protect deliverable quality.',
        ],
      },
    },
    {
      id: 'ai_fluency_productivity',
      category: 'ai_data',
      expected: 7.0,
      wefRef: 'WEF 2027 Ch. 3-5 · AI & Big Data Fluency',
      powerSkillTag: 'Resolución de problemas complejos',
      es: {
        name: 'Fluidez en IA Aplicada a la Productividad',
        shortName: 'Fluidez en IA',
        definition: 'Integrar asistentes de IA con criterio crítico, verificando exactitud, sesgos y confidencialidad de datos.',
        fallbackInterpretation: 'Evalúa si usas la IA como multiplicador responsable de calidad y velocidad sin delegar el juicio.',
        fallbackActions30Days: [
          'Diseña 3 plantillas de prompts verificables para tareas repetitivas de tu rol.',
          'Aplica siempre doble verificación humana sobre cifras, citas y supuestos generados por IA.',
          'Anonimiza cualquier dato sensible o confidencial antes de usar herramientas externas de IA.',
        ],
        fallbackStarQuestions: [
          'Describe cómo integraste una herramienta de IA o automatización en tu flujo de trabajo y cómo validaste su precisión.',
          'Cuéntame sobre un error o alucinación que detectaste en una salida de IA y cómo lo resolviste.',
          '¿Qué criterios utilizas para decidir qué tareas sí conviene acelerar con IA y cuáles requieren análisis humano directo?',
        ],
      },
      en: {
        name: 'Applied AI Fluency for Productivity',
        shortName: 'AI Fluency',
        definition: 'Integrate AI assistants with critical judgment, verifying accuracy, bias, and data confidentiality.',
        fallbackInterpretation: 'Evaluates whether you leverage AI responsibly as a quality and speed multiplier.',
        fallbackActions30Days: [
          'Build 3 reusable, verification-friendly prompt templates for recurring tasks in your role.',
          'Always run human verification on numbers, citations, and logic produced by AI.',
          'Strip confidential or personal identifiers before using any external AI tool.',
        ],
        fallbackStarQuestions: [
          'Describe how you incorporated an AI or automation tool into your workflow and verified its output.',
          'Tell me about an error or hallucination you caught in AI output and how you handled it.',
          'How do you decide which tasks are safe to accelerate with AI versus handled manually?',
        ],
      },
    },
    {
      id: 'data_literacy',
      category: 'ai_data',
      expected: 7.0,
      wefRef: 'WEF 2027 Ch. 3-5 · Data Literacy & Evidence-Based Work',
      powerSkillTag: 'Toma de decisiones basada en evidencia',
      es: {
        name: 'Alfabetización de Datos y Evidencia',
        shortName: 'Alfabetización de Datos',
        definition: 'Leer indicadores clave, detectar anomalías en bases o reportes y respaldar recomendaciones con datos limpios.',
        fallbackInterpretation: 'Mide tu soltura para interpretar métricas, detectar sesgos muestrales y comunicar hallazgos claros.',
        fallbackActions30Days: [
          'Incluye un indicador base y su tendencia en cada propuesta o reporte que entregues.',
          'Audita valores atípicos y definiciones antes de comparar dos periodos.',
          'Resume tus análisis en una conclusión accionable de máximo dos líneas antes de mostrar tablas.',
        ],
        fallbackStarQuestions: [
          'Cuéntame sobre un análisis de datos que reveló una tendencia inesperada y cambió la recomendación del equipo.',
          'Describe cómo detectaste y corregiste inconsistencias o datos sucios en un reporte importante.',
          'Relata una ocasión en que convenciste a alguien usando métricas claras frente a una opinión intuitiva.',
        ],
      },
      en: {
        name: 'Data Literacy & Evidence-Based Execution',
        shortName: 'Data Literacy',
        definition: 'Interpret key metrics, spot anomalies in datasets, and ground recommendations in reliable evidence.',
        fallbackInterpretation: 'Measures how comfortably you read metrics, spot data flaws, and frame clear conclusions.',
        fallbackActions30Days: [
          'Pair every recommendation you write with a baseline metric and directional trend.',
          'Audit outliers and metric definitions before comparing periods.',
          'Lead reports with a two-sentence executive takeaway before showing supporting tables.',
        ],
        fallbackStarQuestions: [
          'Tell me about a data insight that challenged initial intuition and changed your team’s plan.',
          'Describe how you caught and fixed dirty or inconsistent data in an important report.',
          'Share an example of persuading a stakeholder using clean quantitative evidence.',
        ],
      },
    },
  ],
  sjt: [
    // analytical_thinking (2)
    {
      id: 'ic_sjt_1',
      competencyId: 'analytical_thinking',
      weights: { a: 0.55, b: 1.00, c: 0.25, d: 0.80 },
      es: {
        scenario: 'Tu reporte semanal muestra una caída de 18% en conversiones, pero el área comercial afirma que el volumen de prospectos subió. Tienes reunión de revisión en dos horas.',
        options: {
          a: 'Envías un correo pidiendo al área comercial que revise sus registros antes de la reunión.',
          b: 'Segmentas la caída por canal, etapa y cohorte de fechas para aislar si el cambio viene de calidad de leads o de un cuello de botella técnico.',
          c: 'Presentas únicamente la cifra global de -18% y propones esperar una semana más para confirmar tendencia.',
          d: 'Comparas las últimas cuatro semanas con el mismo periodo del mes anterior y preguntas a dos ejecutivos qué notaron en las llamadas.',
        },
      },
      en: {
        scenario: 'Your weekly report shows an 18% drop in conversions, while Sales insists lead volume went up. A review meeting starts in two hours.',
        options: {
          a: 'Email Sales asking them to audit their CRM records before the meeting.',
          b: 'Segment the drop by channel, funnel stage, and cohort dates to isolate whether lead quality or a technical bottleneck shifted.',
          c: 'Present only the aggregate -18% figure and suggest waiting another week to confirm the trend.',
          d: 'Compare the last four weeks against the prior month and ask two reps what changed on calls.',
        },
      },
    },
    {
      id: 'ic_sjt_2',
      competencyId: 'analytical_thinking',
      weights: { a: 0.80, b: 0.25, c: 1.00, d: 0.55 },
      es: {
        scenario: 'Detectas una falla recurrente en el entregable de un proceso que afecta a clientes internos cada fin de mes.',
        options: {
          a: 'Documentas las incidencias del mes actual y las agregas como anexo al cierre.',
          b: 'Corriges manualmente los registros afectados para cumplir la fecha de cierre sin avisar.',
          c: 'Mapeas el flujo paso a paso, identificas el punto exacto donde se origina el error y propones una validación preventiva en origen.',
          d: 'Envías un recordatorio general al equipo pidiendo mayor cuidado en los cierres mensuales.',
        },
      },
      en: {
        scenario: 'You notice a recurring error in a monthly deliverable that affects internal clients at every month-end close.',
        options: {
          a: 'Log the current month’s incidents and attach them as an appendix to the close report.',
          b: 'Fix the affected records manually to hit the deadline without raising an alert.',
          c: 'Map the workflow end to end, isolate where the defect enters, and propose a preventive check at the source.',
          d: 'Send a general reminder asking the team to double-check entries before close.',
        },
      },
    },
    // resilience_agility (2)
    {
      id: 'ic_sjt_3',
      competencyId: 'resilience_agility',
      weights: { a: 1.00, b: 0.55, c: 0.80, d: 0.25 },
      es: {
        scenario: 'A las 10:00 a. m. cambia la prioridad principal de tu semana porque un cliente estratégico adelantó su comité para mañana.',
        options: {
          a: 'Acuerdas con tu líder qué tareas previas se posponen, divides la nueva entrega en bloques críticos y confirmas el alcance mínimo viable para mañana.',
          b: 'Intentas completar todas las tareas anteriores y la nueva entrega al mismo tiempo extendiendo tu jornada sin avisar.',
          c: 'Pides al solicitante una lista detallada de todo lo que necesita y comienzas por las partes más rápidas.',
          d: 'Explicas que tu agenda ya estaba cerrada y solicitas mantener la fecha original.',
        },
      },
      en: {
        scenario: 'At 10:00 a.m., your top weekly priority changes because a key client moved their review to tomorrow.',
        options: {
          a: 'Align with your lead on which existing tasks shift, break the urgent request into critical blocks, and confirm tomorrow’s minimum viable scope.',
          b: 'Try to finish all previous tasks plus the new request simultaneously without flagging capacity trade-offs.',
          c: 'Ask the requester for a detailed wish list and start with the quickest pieces first.',
          d: 'Explain that your schedule was already locked and request keeping the original date.',
        },
      },
    },
    {
      id: 'ic_sjt_4',
      competencyId: 'resilience_agility',
      weights: { a: 0.25, b: 0.80, c: 0.55, d: 1.00 },
      es: {
        scenario: 'Recibes retroalimentación directa de que un análisis en el que trabajaste tres días no responde a la pregunta real del negocio.',
        options: {
          a: 'Defiendes el esfuerzo invertido explicando por qué el enfoque original era más completo.',
          b: 'Agradeces la aclaración y pides ejemplos de entregables anteriores para guiarte.',
          c: 'Pides que te envíen las correcciones exactas por escrito para ejecutarlas.',
          d: 'Haces tres preguntas concretas para validar la decisión que se debe tomar con el análisis y reestructuras el resumen ejecutivo esa misma tarde.',
        },
      },
      en: {
        scenario: 'You receive direct feedback that a three-day analysis misses the actual business question.',
        options: {
          a: 'Defend the hours invested by explaining why your original framing was more thorough.',
          b: 'Thank the reviewer and ask for past examples to use as a reference.',
          c: 'Ask for exact line-by-line edits in writing so you can implement them.',
          d: 'Ask three clarifying questions about the decision at stake and restructure the executive summary that same afternoon.',
        },
      },
    },
    // curiosity_learning (2)
    {
      id: 'ic_sjt_5',
      competencyId: 'curiosity_learning',
      weights: { a: 0.55, b: 0.80, c: 1.00, d: 0.25 },
      es: {
        scenario: 'Tu área adopta una plataforma nueva de análisis y no habrá capacitación formal sino hasta dentro de tres semanas.',
        options: {
          a: 'Esperas a la capacitación formal para evitar errores con la nueva herramienta.',
          b: 'Lees la guía de inicio rápido y observas cómo la usa un compañero con más experiencia.',
          c: 'Practicas con un conjunto de datos de prueba no sensible, replicas un reporte existente para validar resultados y compartes tus notas rápidas con el equipo.',
          d: 'Sigues usando la herramienta anterior hasta que sea obligatorio migrar.',
        },
      },
      en: {
        scenario: 'Your team adopts a new analytics platform, and formal training will not start for three weeks.',
        options: {
          a: 'Wait for formal training to avoid making mistakes on the new tool.',
          b: 'Read the quick-start guide and shadow a more experienced teammate.',
          c: 'Practice on a non-sensitive sample dataset, replicate an existing report to verify accuracy, and share quick notes with peers.',
          d: 'Keep using the legacy tool until migration becomes mandatory.',
        },
      },
    },
    {
      id: 'ic_sjt_6',
      competencyId: 'curiosity_learning',
      weights: { a: 0.80, b: 0.25, c: 0.55, d: 1.00 },
      es: {
        scenario: 'Te asignan colaborar en un proyecto de una industria nueva para ti donde desconoces la terminología operativa.',
        options: {
          a: 'Revisas reportes públicos del sector y preparas un glosario breve antes de la reunión inicial.',
          b: 'Participas escuchando y anotas los términos para buscarlos después si te queda tiempo.',
          c: 'Pides a un compañero que te resuma lo esencial en cinco minutos antes de empezar.',
          d: 'Estudias métricas clave del sector, preparas preguntas informadas para los especialistas y validas definiciones clave desde la primera sesión.',
        },
      },
      en: {
        scenario: 'You are assigned to a project in an unfamiliar industry whose operational terminology is new to you.',
        options: {
          a: 'Review public industry briefs and build a short glossary before kickoff.',
          b: 'Listen in quietly and jot down unfamiliar terms to look up later if time allows.',
          c: 'Ask a teammate for a five-minute verbal rundown right before the meeting.',
          d: 'Study core sector KPIs upfront, prepare targeted questions for specialists, and validate key definitions in session one.',
        },
      },
    },
    // collaboration_communication (2)
    {
      id: 'ic_sjt_7',
      competencyId: 'collaboration_communication',
      weights: { a: 1.00, b: 0.25, c: 0.55, d: 0.80 },
      es: {
        scenario: 'Necesitas insumos de otra área para cerrar tu entrega el viernes, pero llevan dos días sin responder tu mensaje.',
        options: {
          a: 'Llamas brevemente para entender su carga actual, acuerdas el mínimo indispensable hoy y envías confirmación escrita de la hora de entrega.',
          b: 'Copias de inmediato a su dirección general en un correo recordando el retraso.',
          c: 'Reenvías el mismo correo cada mañana hasta obtener respuesta.',
          d: 'Pides ayuda a tu líder para priorizar el insumo mientras avanzas con las secciones que no dependen de ellos.',
        },
      },
      en: {
        scenario: 'You need input from another team by Friday to finalize a deliverable, and they have not replied for two days.',
        options: {
          a: 'Call briefly to understand their workload, agree on the minimum essential input needed today, and send a written confirmation of the handoff time.',
          b: 'Immediately CC their VP on an email highlighting the delay.',
          c: 'Forward the exact same email every morning until someone replies.',
          d: 'Ask your manager to help align priority while you advance independent sections.',
        },
      },
    },
    {
      id: 'ic_sjt_8',
      competencyId: 'collaboration_communication',
      weights: { a: 0.55, b: 1.00, c: 0.25, d: 0.80 },
      es: {
        scenario: 'En una reunión de trabajo dos colegas discuten sobre quién debe asumir una tarea ambigua y la conversación se estanca.',
        options: {
          a: 'Sugieres que el líder decida después de la reunión para poder avanzar con la agenda.',
          b: 'Resumes el objetivo compartido, propones dividir la tarea según fortalezas y pides validar el acuerdo en dos minutos.',
          c: 'Evitas intervenir para no generar fricción con ninguna de las dos partes.',
          d: 'Anotas los argumentos de ambos y propones revisarlo en un chat separado.',
        },
      },
      en: {
        scenario: 'During a working session, two peers stall over who owns an ambiguous task.',
        options: {
          a: 'Suggest leaving it for the manager to decide offline so the agenda can continue.',
          b: 'Restate the shared goal, propose a clear split by role strengths, and ask both to confirm within two minutes.',
          c: 'Stay silent to avoid taking sides or creating friction.',
          d: 'Write down both viewpoints and offer to revisit it in a separate chat.',
        },
      },
    },
    // self_management_execution (2)
    {
      id: 'ic_sjt_9',
      competencyId: 'self_management_execution',
      weights: { a: 0.25, b: 0.55, c: 1.00, d: 0.80 },
      es: {
        scenario: 'Tienes tres entregables con fecha límite el jueves y el miércoles descubres un error en la base de datos de uno de ellos.',
        options: {
          a: 'Entregas los tres a tiempo dejando una nota pequeña sobre posibles variaciones en la base.',
          b: 'Trabajas primero en el más fácil para tachar pendientes rápido.',
          c: 'Evalúas impacto de negocio de los tres, alertas temprano si alguno requiere ajuste de hora y blindas la calidad del más crítico.',
          d: 'Pides extensión para los tres entregables por igual para trabajar con calma.',
        },
      },
      en: {
        scenario: 'You have three deliverables due Thursday, and on Wednesday you discover a flaw in the source data for one of them.',
        options: {
          a: 'Submit all three on time with a small footnote mentioning possible data variance.',
          b: 'Finish the easiest one first just to clear items off your list.',
          c: 'Assess business impact across all three, alert stakeholders early if one needs a revised cutoff, and safeguard the highest-impact deliverable.',
          d: 'Request an equal extension across all three deliverables.',
        },
      },
    },
    {
      id: 'ic_sjt_10',
      competencyId: 'self_management_execution',
      weights: { a: 0.80, b: 1.00, c: 0.25, d: 0.55 },
      es: {
        scenario: 'Un proyecto autónomo de cuatro semanas no tiene revisiones intermedias agendadas.',
        options: {
          a: 'Avanzas según tu plan y envías actualizaciones por correo cada viernes.',
          b: 'Defines hitos semanales con criterios de aceptación y agendas dos revisiones breves de alineación en semanas 2 y 3.',
          c: 'Trabajas de forma independiente y presentas el resultado completo al final de la semana 4.',
          d: 'Preguntas cada dos días a tu líder qué opina de cada avance parcial.',
        },
      },
      en: {
        scenario: 'You own a four-week solo project that has no mid-point reviews on the calendar.',
        options: {
          a: 'Follow your plan and email brief Friday progress notes.',
          b: 'Set weekly milestones with clear acceptance criteria and book two short alignment check-ins in weeks 2 and 3.',
          c: 'Work independently and unveil the completed deliverable at the end of week 4.',
          d: 'Ask your manager every two days for feedback on small drafts.',
        },
      },
    },
    // ai_fluency_productivity (2)
    {
      id: 'ic_sjt_11',
      competencyId: 'ai_fluency_productivity',
      weights: { a: 0.25, b: 1.00, c: 0.55, d: 0.80 },
      es: {
        scenario: 'Para redactar un informe rápido para dirección, un colega te sugiere pegar la tabla con nombres, salarios y correos de clientes en un chat gratuito de IA.',
        options: {
          a: 'Subes el archivo completo para ahorrar tiempo y luego revisas si el resumen quedó bien.',
          b: 'Eliminas identificadores y datos sensibles usando categorías agregadas o códigos ficticios, y verificas cada cifra contra la fuente original.',
          c: 'Le pides a la IA que solo lea las primeras cinco filas para reducir exposición.',
          d: 'Redáctalo manualmente o usa únicamente herramientas corporativas aprobadas verificando la política de privacidad.',
        },
      },
      en: {
        scenario: 'To speed up an executive memo, a peer suggests pasting a table with client names, emails, and salaries into a public free AI chat.',
        options: {
          a: 'Upload the full file to save time and review the summary afterward.',
          b: 'Strip all personal and confidential identifiers using aggregated labels or placeholders, and verify every figure against the source.',
          c: 'Paste only the first five rows to limit exposure.',
          d: 'Draft it manually or use only company-approved tools after checking data policy.',
        },
      },
    },
    {
      id: 'ic_sjt_12',
      competencyId: 'ai_fluency_productivity',
      weights: { a: 0.80, b: 0.55, c: 0.25, d: 1.00 },
      es: {
        scenario: 'Usas un asistente de IA para resumir diez entrevistas de usuarios y detectar patrones.',
        options: {
          a: 'Le pides los tres temas principales y revisas algunas citas para confirmar.',
          b: 'Copias los puntos clave generados y los ajustas de estilo antes de presentar.',
          c: 'Usas directamente la tabla generada por la IA porque procesa texto más rápido.',
          d: 'Pides que vincule cada patrón con citas textuales exactas y contrastas contra tus notas para detectar matices omitidos o hallazgos inventados.',
        },
      },
      en: {
        scenario: 'You use an AI assistant to synthesize ten user interviews and spot patterns.',
        options: {
          a: 'Ask for the top three themes and spot-check a couple of quotes.',
          b: 'Copy the generated bullet points and polish the wording before presenting.',
          c: 'Use the AI summary table directly since it processes text faster.',
          d: 'Require exact quote citations per theme and cross-check against your raw notes to catch omitted nuance or fabricated links.',
        },
      },
    },
    // data_literacy (2)
    {
      id: 'ic_sjt_13',
      competencyId: 'data_literacy',
      weights: { a: 0.55, b: 0.80, c: 1.00, d: 0.25 },
      es: {
        scenario: 'Un tablero muestra que el tiempo promedio de atención mejoró 30% esta semana, pero notas que hubo pocos registros y dos valores en cero.',
        options: {
          a: 'Reportas la mejora del 30% aclarando al pie que fue una semana de bajo volumen.',
          b: 'Excluyes los ceros y vuelves a calcular el promedio antes de enviarlo.',
          c: 'Revisas por qué existen registros en cero, calculas mediana y tamaño de muestra, y verificas si hubo un cambio en la captura antes de celebrar mejora.',
          d: 'Compartes el porcentaje tal como aparece en el tablero oficial.',
        },
      },
      en: {
        scenario: 'A dashboard shows average resolution time improved 30% this week, but sample size is small and includes two zero-value entries.',
        options: {
          a: 'Report the 30% gain with a small footnote on lower weekly volume.',
          b: 'Drop the zeros and recalculate the mean before sharing.',
          c: 'Investigate why zeros exist, check median and sample size, and confirm tracking did not break before claiming an improvement.',
          d: 'Share the 30% figure exactly as shown on the official dashboard.',
        },
      },
    },
    {
      id: 'ic_sjt_14',
      competencyId: 'data_literacy',
      weights: { a: 1.00, b: 0.25, c: 0.80, d: 0.55 },
      es: {
        scenario: 'Debes presentar una recomendación de mejora operativa a personas de negocio con poco tiempo disponible.',
        options: {
          a: 'Abres con el problema cuantificado, muestras la métrica base vs. impacto esperado en un gráfico simple y cierras con la acción sugerida.',
          b: 'Incluyes todas las hojas de cálculo completas en la presentación para demostrar rigor.',
          c: 'Presentas tres indicadores clave y explicas verbalmente cómo se relacionan.',
          d: 'Explicas primero la metodología estadística paso a paso antes de llegar a la conclusión.',
        },
      },
      en: {
        scenario: 'You need to pitch an operational improvement to time-pressed business stakeholders.',
        options: {
          a: 'Open with the quantified problem, show baseline vs. projected impact in one clear visual, and close with the proposed action.',
          b: 'Include every full spreadsheet tab in the deck to prove rigor.',
          c: 'Show three headline metrics and explain the rest verbally.',
          d: 'Walk through the statistical methodology step by step before stating the conclusion.',
        },
      },
    },
  ],
  // Diseño BIBD (7,4,2): cada competencia 0..6 aparece exactamente 4 veces.
  ipsativeBlocks: [
    {
      id: 'ic_ips_1',
      items: [
        { key: 'p1', competencyId: 'analytical_thinking', es: 'Desgloso un problema complejo en variables medibles antes de proponer una solución.', en: 'I break complex problems into measurable variables before proposing a solution.' },
        { key: 'p2', competencyId: 'resilience_agility', es: 'Mantengo la calma y reorganizo mis prioridades rápido cuando cambia el rumbo.', en: 'I stay calm and reprioritize quickly whenever direction changes.' },
        { key: 'p3', competencyId: 'curiosity_learning', es: 'Busco aprender herramientas o métodos nuevos incluso fuera de mi rutina habitual.', en: 'I actively learn new tools or methods even outside my daily routine.' },
        { key: 'p4', competencyId: 'self_management_execution', es: 'Cuido cada detalle y cumplo compromisos con precisión sin necesidad de seguimiento.', en: 'I guard every detail and deliver on commitments reliably without follow-up.' },
      ],
    },
    {
      id: 'ic_ips_2',
      items: [
        { key: 'p1', competencyId: 'resilience_agility', es: 'Acepto la retroalimentación crítica con apertura y ajusto mi enfoque de inmediato.', en: 'I take critical feedback openly and adjust my approach right away.' },
        { key: 'p2', competencyId: 'curiosity_learning', es: 'Convierto errores o dudas técnicas en aprendizajes documentados para el futuro.', en: 'I turn mistakes or technical gaps into documented lessons for the future.' },
        { key: 'p3', competencyId: 'collaboration_communication', es: 'Escucho activamente a otras áreas para construir acuerdos claros y sin fricción.', en: 'I listen actively across teams to build clear, friction-free agreements.' },
        { key: 'p4', competencyId: 'ai_fluency_productivity', es: 'Uso asistentes de IA para acelerar borradores mientras verifico siempre su rigor.', en: 'I use AI assistants to speed up drafts while rigorously verifying accuracy.' },
      ],
    },
    {
      id: 'ic_ips_3',
      items: [
        { key: 'p1', competencyId: 'curiosity_learning', es: 'Exploro con frecuencia cómo están evolucionando las mejores prácticas de mi industria.', en: 'I regularly explore emerging best practices across my industry.' },
        { key: 'p2', competencyId: 'collaboration_communication', es: 'Adapto mi mensaje para que perfiles técnicos y no técnicos comprendan lo esencial.', en: 'I tailor my message so both technical and non-technical peers align fast.' },
        { key: 'p3', competencyId: 'ai_fluency_productivity', es: 'Identifico tareas repetitivas que pueden optimizarse con IA o automatización responsable.', en: 'I spot repetitive workflows that can be safely streamlined with AI or automation.' },
        { key: 'p4', competencyId: 'data_literacy', es: 'Sustento mis argumentos con métricas concretas en lugar de suposiciones generales.', en: 'I back recommendations with concrete metrics rather than broad assumptions.' },
      ],
    },
    {
      id: 'ic_ips_4',
      items: [
        { key: 'p1', competencyId: 'collaboration_communication', es: 'Coordino dependencias con anticipación para evitar cuellos de botella en el equipo.', en: 'I coordinate cross-team dependencies early to prevent delivery bottlenecks.' },
        { key: 'p2', competencyId: 'self_management_execution', es: 'Protejo mis bloques de enfoque para avanzar en entregables de alto impacto.', en: 'I protect deep-work blocks to move high-impact deliverables forward.' },
        { key: 'p3', competencyId: 'data_literacy', es: 'Verifico la calidad y consistencia de los datos antes de compartir conclusiones.', en: 'I verify data quality and definitions before sharing any conclusion.' },
        { key: 'p4', competencyId: 'analytical_thinking', es: 'Cuestiono supuestos aparentemente obvios hasta encontrar la causa raíz real.', en: 'I challenge seemingly obvious assumptions until I find the real root cause.' },
      ],
    },
    {
      id: 'ic_ips_5',
      items: [
        { key: 'p1', competencyId: 'self_management_execution', es: 'Establezco hitos verificables propios para llegar con margen a fechas críticas.', en: 'I set personal milestones with buffer ahead of critical deadlines.' },
        { key: 'p2', competencyId: 'ai_fluency_productivity', es: 'Protejo la privacidad de la información al utilizar herramientas digitales o de IA.', en: 'I safeguard data privacy whenever using digital or AI-powered tools.' },
        { key: 'p3', competencyId: 'analytical_thinking', es: 'Comparo escenarios alternativos con pros y riesgos claros antes de recomendar.', en: 'I compare alternative scenarios with clear trade-offs before recommending.' },
        { key: 'p4', competencyId: 'resilience_agility', es: 'Me recupero rápido de imprevistos manteniendo el ánimo constructivo del equipo.', en: 'I bounce back fast from setbacks while keeping team morale constructive.' },
      ],
    },
    {
      id: 'ic_ips_6',
      items: [
        { key: 'p1', competencyId: 'ai_fluency_productivity', es: 'Itero instrucciones y criterios de evaluación hasta lograr resultados útiles con IA.', en: 'I refine prompts and evaluation criteria until AI outputs meet real standards.' },
        { key: 'p2', competencyId: 'data_literacy', es: 'Traduzco tablas complejas en hallazgos claros y accionables para quien decide.', en: 'I translate complex tables into clear, actionable takeaways for decision-makers.' },
        { key: 'p3', competencyId: 'resilience_agility', es: 'Opero con eficacia incluso cuando el contexto aún tiene cierto grado de ambigüedad.', en: 'I execute effectively even when context still carries ambiguity.' },
        { key: 'p4', competencyId: 'curiosity_learning', es: 'Comparto activamente lo que aprendo para elevar la capacidad práctica de mis colegas.', en: 'I actively share what I learn to raise my teammates’ practical capability.' },
      ],
    },
    {
      id: 'ic_ips_7',
      items: [
        { key: 'p1', competencyId: 'data_literacy', es: 'Detecto anomalías o sesgos en cifras antes de que generen decisiones equivocadas.', en: 'I catch data anomalies or bias before they trigger flawed decisions.' },
        { key: 'p2', competencyId: 'analytical_thinking', es: 'Estructuro mi pensamiento por escrito para dar claridad a problemas confusos.', en: 'I structure my thinking in writing to bring clarity to messy problems.' },
        { key: 'p3', competencyId: 'collaboration_communication', es: 'Abordo desacuerdos profesionales de forma directa, empática y orientada a soluciones.', en: 'I address workplace disagreements directly, empathetically, and constructively.' },
        { key: 'p4', competencyId: 'self_management_execution', es: 'Priorizo las tareas que mueven los resultados clave por encima de lo meramente urgente.', en: 'I prioritize tasks that move core outcomes over mere urgent noise.' },
      ],
    },
  ],
};
