// Banda 4: Dirección / C-Level (Director, C-Level)
// 7 competencias núcleo (5 cognitivas/humanas + 2 AI & Data Readiness) · WEF Future of Jobs 2027 (Caps. 3-5).

module.exports = {
  id: 'director',
  instrumentVersion: 'wef2027-v1',
  roleLevels: ['Director', 'C-Level'],
  meta: {
    es: {
      label: 'Dirección y C-Level',
      shortLabel: 'Dirección / C-Level',
      rolesHint: 'Director · VP · C-Level',
      description: 'Evalúa visión estratégica de ecosistema, influencia en consejo, transformación organizacional y gobernanza de IA y datos.',
    },
    en: {
      label: 'Executive & C-Level',
      shortLabel: 'Director / C-Level',
      rolesHint: 'Director · VP · C-Level',
      description: 'Evaluates ecosystem vision, board influence, organizational transformation, and enterprise AI & data governance.',
    },
  },
  competencies: [
    {
      id: 'vision_systems_strategy',
      category: 'cognitive_human',
      expected: 8.5,
      wefRef: 'WEF 2027 Core · Systems Thinking & Strategic Foresight',
      powerSkillTag: 'Pensamiento estratégico',
      es: {
        name: 'Visión Estratégica y Pensamiento de Ecosistema',
        shortName: 'Visión Estratégica',
        definition: 'Anticipar disrupciones regulatorias, tecnológicas y competitivas para redefinir ventajas sostenibles del negocio.',
        fallbackInterpretation: 'Refleja tu capacidad para leer señales del entorno y tomar apuestas estratégicas asimétricas de capital.',
        fallbackActions30Days: [
          'Revisa las 3 disrupciones de industria a 24 meses y evalúa qué parte de tu modelo actual es vulnerable.',
          'Define una apuesta estratégica con presupuesto protegido y criterios explícitos de salida (kill criteria).',
          'Contrasta tu tesis de crecimiento con dos actores externos (clientes clave o asesores de industria).',
        ],
        fallbackStarQuestions: [
          'Cuéntame de una apuesta estratégica o pivote de modelo de negocio que impulsaste antes de que el mercado lo exigiera.',
          'Describe cómo reasignaste capital o talento entre unidades de negocio con distintas madureces.',
          'Relata una decisión estratégica donde renunciaste a ingresos de corto plazo para proteger posicionamiento de largo plazo.',
        ],
      },
      en: {
        name: 'Strategic Foresight & Ecosystem Vision',
        shortName: 'Strategic Vision',
        definition: 'Anticipate regulatory, technological, and competitive shifts to reshape sustainable business moats.',
        fallbackInterpretation: 'Reflects how well you read macro signals and make disciplined, asymmetric capital bets.',
        fallbackActions30Days: [
          'Assess the top 3 24-month industry shifts and identify which piece of your current model is exposed.',
          'Ring-fence one strategic bet with explicit milestone gates and kill criteria.',
          'Stress-test your growth thesis against two external customers or sector advisors.',
        ],
        fallbackStarQuestions: [
          'Tell me about a business-model pivot or strategic bet you championed ahead of market consensus.',
          'Describe reallocating capital or leadership talent across business units at different maturity stages.',
          'Share a decision where you walked away from short-term revenue to protect long-term strategic positioning.',
        ],
      },
    },
    {
      id: 'executive_influence',
      category: 'cognitive_human',
      expected: 8.5,
      wefRef: 'WEF 2027 Core · Executive Leadership & Social Influence',
      powerSkillTag: 'Influencia social',
      es: {
        name: 'Influencia en Consejo y Alineación de Alta Dirección',
        shortName: 'Influencia Ejecutiva',
        definition: 'Alinear consejo, socios, inversionistas y comité ejecutivo alrededor de decisiones complejas y de alto riesgo.',
        fallbackInterpretation: 'Mide tu claridad narrativa, credibilidad financiera y capacidad de construir consenso en la cúspide.',
        fallbackActions30Days: [
          'Estructura tus presentaciones al comité en tesis de 1 página con opciones, riesgos y retorno.',
          'Mapea posturas e intereses clave de cada miembro decisor 72 horas antes de votaciones críticas.',
          'Establece comunicación transparente de riesgos antes de que impacten resultados trimestrales.',
        ],
        fallbackStarQuestions: [
          'Describe cómo convenciste a un consejo, CEO o socio escéptico de aprobar una inversión o reestructura compleja.',
          'Cuéntame de un desacuerdo estratégico de alto nivel entre pares directivos y cómo lograste alineación.',
          'Relata una negociación externa de alto impacto (M&A, alianza, cliente clave o sindicato/regulador).',
        ],
      },
      en: {
        name: 'Board Influence & C-Suite Alignment',
        shortName: 'Executive Influence',
        definition: 'Align boards, investors, and executive peers behind high-stakes, complex strategic decisions.',
        fallbackInterpretation: 'Measures your narrative clarity, financial credibility, and consensus building at the top.',
        fallbackActions30Days: [
          'Frame board memos around a 1-page thesis with explicit trade-offs, risks, and return.',
          'Map key decision-makers’ priorities 72 hours ahead of high-stakes approvals.',
          'Surface structural risks transparently well ahead of quarterly reporting.',
        ],
        fallbackStarQuestions: [
          'Tell me how you convinced a skeptical board, CEO, or investor group to back a complex shift.',
          'Describe resolving a deep strategic split among C-suite peers.',
          'Share a high-stakes external negotiation (M&A, key alliance, regulator, or enterprise client).',
        ],
      },
    },
    {
      id: 'organizational_transformation',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Organizational Transformation & Resilience',
      powerSkillTag: 'Gestión del cambio organizativo',
      es: {
        name: 'Transformación Organizacional a Escala',
        shortName: 'Transformación a Escala',
        definition: 'Orquestar reestructuras, integraciones o cambios culturales manteniendo continuidad comercial y confianza institucional.',
        fallbackInterpretation: 'Evalúa tu gobierno de transformaciones multi-área combinando disciplina financiera y sensibilidad humana.',
        fallbackActions30Days: [
          'Define una oficina simple de seguimiento con 5 hitos críticos para cualquier transformación activa.',
          'Alinea incentivos de liderazgo con las conductas culturales que deseas consolidar.',
          'Establece comunicación directa quincenal con niveles operativos durante procesos de cambio.',
        ],
        fallbackStarQuestions: [
          'Cuéntame de una transformación organizacional de gran escala que dirigiste (reestructura, fusión o cambio cultural).',
          'Describe cómo protegiste ingresos y talento clave durante una reestructuración sensible.',
          'Relata una transformación en la que ajustaste el diseño organizacional al detectar fricción inesperada.',
        ],
      },
      en: {
        name: 'Enterprise-Scale Organizational Transformation',
        shortName: 'Org. Transformation',
        definition: 'Orchestrate restructurings, integrations, or cultural shifts while safeguarding commercial continuity and trust.',
        fallbackInterpretation: 'Evaluates how you govern multi-unit change with both financial rigor and human dignity.',
        fallbackActions30Days: [
          'Establish a crisp 5-milestone executive scorecard for any active enterprise transformation.',
          'Align leadership incentives directly with the cultural behaviors required post-change.',
          'Hold biweekly direct townhalls or pulse checks with frontline levels during transitions.',
        ],
        fallbackStarQuestions: [
          'Tell me about an enterprise-wide restructuring, integration, or cultural transformation you led.',
          'Describe protecting revenue and top talent retention through a sensitive reorganization.',
          'Share how you adapted an org design mid-flight after spotting unexpected operational friction.',
        ],
      },
    },
    {
      id: 'executive_talent_architecture',
      category: 'cognitive_human',
      expected: 8.0,
      wefRef: 'WEF 2027 Core · Workforce Strategy & Talent Architecture',
      powerSkillTag: 'Liderazgo de equipos',
      es: {
        name: 'Arquitectura de Talento Directivo y Sucesión',
        shortName: 'Arquitectura de Talento',
        definition: 'Diseñar la estructura directiva del futuro, elevar el nivel de gerencias y asegurar sucesión y reentrenamiento estratégico.',
        fallbackInterpretation: 'Indica cómo construyes organizaciones que escalan por calidad de liderazgo y no por heroísmo individual.',
        fallbackActions30Days: [
          'Evalúa tu mesa directiva de primer nivel en desempeño, potencial y preparación para el ciclo siguiente.',
          'Asegura planes de sucesión activos para al menos el 80% de posiciones gerenciales críticas.',
          'Patrocina un programa formal de reconversión de habilidades alineado a automatización e IA.',
        ],
        fallbackStarQuestions: [
          'Describe cómo elevaste el calibre de tu equipo gerencial directo en una organización previa.',
          'Cuéntame de una decisión difícil de reemplazo en un cargo directivo de alto impacto.',
          'Relata cómo diseñaste una estrategia de talento y sucesión para soportar expansión o transformación.',
        ],
      },
      en: {
        name: 'Executive Talent Architecture & Succession',
        shortName: 'Talent Architecture',
        definition: 'Design future-ready leadership structures, raise managerial caliber, and secure succession and reskilling.',
        fallbackInterpretation: 'Indicates how you build organizations that scale through leadership density rather than heroics.',
        fallbackActions30Days: [
          'Calibrate your direct leadership bench on performance, potential, and next-cycle readiness.',
          'Ensure active succession pipelines cover at least 80% of critical managerial seats.',
          'Sponsor a structured reskilling program tied to AI and automation shifts.',
        ],
        fallbackStarQuestions: [
          'Describe upgrading the caliber of your direct leadership team in a prior role.',
          'Tell me about a tough replacement call in a senior leadership seat and how you managed transition.',
          'Share how you designed a succession and capability roadmap for growth or transformation.',
        ],
      },
    },
    {
      id: 'judgment_ambiguity',
      category: 'cognitive_human',
      expected: 8.5,
      wefRef: 'WEF 2027 Core · Judgment in High Ambiguity & Ethics',
      powerSkillTag: 'Resolución de problemas complejos',
      es: {
        name: 'Criterio Directivo bajo Alta Ambigüedad y Ética',
        shortName: 'Criterio en Ambigüedad',
        definition: 'Tomar decisiones irreversibles o éticamente sensibles sin precedentes claros, asumiendo responsabilidad total.',
        fallbackInterpretation: 'Mide la solidez de tu juicio bajo incertidumbre severa, dilemas reputacionales o crisis externas.',
        fallbackActions30Days: [
          'Instaura una revisión "pre-mortem" (qué podría salir mal) en decisiones estratégicas irreversibles.',
          'Establece líneas rojas éticas y reputacionales explícitas para acuerdos comerciales y uso de datos.',
          'Documenta supuestos clave de cada decisión mayor para auditar aprendizaje a los 90 días.',
        ],
        fallbackStarQuestions: [
          'Cuéntame de una decisión crítica sin precedente claro donde asumiste el costo completo de la incertidumbre.',
          'Describe un dilema ético, regulatorio o reputacional en el que rechazaste una salida fácil.',
          'Relata una crisis externa grave (macroeconómica, legal o de reputación) y tus primeras 48 horas de respuesta.',
        ],
      },
      en: {
        name: 'Executive Judgment Under Ambiguity & Ethics',
        shortName: 'Judgment & Ethics',
        definition: 'Make high-consequence or ethically sensitive calls without clear precedent while owning full accountability.',
        fallbackInterpretation: 'Measures the steadiness of your judgment under severe uncertainty or reputational risk.',
        fallbackActions30Days: [
          'Run a structured pre-mortem on any irreversible strategic commitment.',
          'Codify explicit ethical and reputational red lines for commercial deals and data use.',
          'Log core assumptions behind major calls to review learning after 90 days.',
        ],
        fallbackStarQuestions: [
          'Tell me about a high-stakes decision with no clear precedent where you owned full uncertainty.',
          'Describe an ethical, regulatory, or reputational dilemma where you turned down an easy shortcut.',
          'Share your first 48 hours of action during a severe external crisis.',
        ],
      },
    },
    {
      id: 'ai_strategy_governance',
      category: 'ai_data',
      expected: 8.0,
      wefRef: 'WEF 2027 Ch. 3-5 · Enterprise AI Strategy, Risk & Governance',
      powerSkillTag: 'Pensamiento sistémico',
      es: {
        name: 'Estrategia y Gobernanza Corporativa de IA',
        shortName: 'Estrategia y Gob. de IA',
        definition: 'Definir portafolio de inversión en IA, marco de cumplimiento/seguridad y transición justa de fuerza laboral.',
        fallbackInterpretation: 'Evalúa tu madurez directiva para capturar valor económico de la IA sin exponer a la empresa a riesgos legales o de marca.',
        fallbackActions30Days: [
          'Establece un comité ligero de gobernanza de IA (Negocio, Legal, Tecnología y Talento) con reglas claras.',
          'Clasifica casos de uso por valor económico y nivel de riesgo regulatorio/privacidad.',
          'Vincula inversión tecnológica con métricas de reconversión laboral y experiencia de cliente.',
        ],
        fallbackStarQuestions: [
          '¿Cómo definirías la estrategia y prioridades de inversión en IA de una compañía evitando iniciativas cosméticas?',
          'Describe cómo equilibrarías velocidad de innovación con gobernanza de privacidad, propiedad intelectual y riesgo reputacional.',
          'Cuéntame cómo abordarías la reconversión del talento frente a la automatización ante el Consejo y RR. HH.',
        ],
      },
      en: {
        name: 'Enterprise AI Strategy & Governance',
        shortName: 'AI Strategy & Gov.',
        definition: 'Steer AI capital allocation, compliance/risk governance, and responsible workforce transition at enterprise scale.',
        fallbackInterpretation: 'Evaluates your executive readiness to capture AI value without exposing the enterprise to legal or brand risk.',
        fallbackActions30Days: [
          'Charter a lean AI governance council (Business, Legal, Tech, HR) with clear approval tiers.',
          'Segment AI initiatives by economic value versus privacy/regulatory risk.',
          'Pair every major automation investment with measurable reskilling and customer KPIs.',
        ],
        fallbackStarQuestions: [
          'How do you prioritize enterprise AI investments while avoiding vanity pilots?',
          'Describe balancing innovation speed with privacy, IP, and reputational governance.',
          'How would you structure workforce reskilling around automation for the Board and HR?',
        ],
      },
    },
    {
      id: 'enterprise_data_value',
      category: 'ai_data',
      expected: 8.0,
      wefRef: 'WEF 2027 Ch. 3-5 · Enterprise Data Monetization & Value',
      powerSkillTag: 'Toma de decisiones basada en evidencia',
      es: {
        name: 'Arquitectura de Valor con Datos Corporativos',
        shortName: 'Valor con Datos',
        definition: 'Convertir activos de datos en ventaja competitiva, asignación precisa de capital y cultura ejecutiva basada en evidencia.',
        fallbackInterpretation: 'Mide cómo impulsas decisiones de portafolio y cliente mediante gobierno serio de datos corporativos.',
        fallbackActions30Days: [
          'Asegura que los 5 KPIs críticos del Consejo tengan dueño único de dato y auditoría trimestral.',
          'Identifica un activo de datos subutilizado capaz de mejorar retención o pricing.',
          'Elimina métricas de vanidad del tablero ejecutivo sustituyéndolas por economía unitaria real.',
        ],
        fallbackStarQuestions: [
          'Cuéntame cómo transformaste el uso de datos corporativos en una ventaja competitiva o mejora de margen medible.',
          'Describe una decisión de portafolio o pricing impulsada por analítica avanzada.',
          'Relata cómo construiste disciplina de datos en un equipo directivo acostumbrado a decidir por intuición.',
        ],
      },
      en: {
        name: 'Enterprise Data Value & Capital Precision',
        shortName: 'Enterprise Data Value',
        definition: 'Turn corporate data assets into competitive advantage, sharper capital allocation, and evidence-led leadership.',
        fallbackInterpretation: 'Measures how effectively you convert enterprise data governance into margin and customer advantage.',
        fallbackActions30Days: [
          'Assign single executive data owners to the Board’s top 5 KPIs with quarterly audits.',
          'Identify one underused data asset that can sharpen retention or pricing.',
          'Replace vanity metrics in executive decks with true unit economics.',
        ],
        fallbackStarQuestions: [
          'Tell me how you turned enterprise data into a measurable competitive or margin advantage.',
          'Describe a portfolio or pricing decision driven by advanced analytics.',
          'Share how you built evidence-based rigor in an executive team used to gut-feel calls.',
        ],
      },
    },
  ],
  sjt: [
    // vision_systems_strategy (2)
    {
      id: 'dir_sjt_1',
      competencyId: 'vision_systems_strategy',
      weights: { a: 0.55, b: 1.00, c: 0.25, d: 0.80 },
      es: {
        scenario: 'Un competidor digital entra con precios 30% menores gracias a automatización, mientras tu negocio tradicional sigue siendo rentable pero crece más lento.',
        options: {
          a: 'Igualas el precio en tu producto actual para defender participación de mercado este año.',
          b: 'Segmentas qué clientes valoran servicio complejo vs. autoservicio, lanzas una línea ágil protegida y reasignas capital gradualmente hacia diferenciadores difíciles de replicar.',
          c: 'Esperas dos trimestres para verificar si el modelo del competidor resulta rentable.',
          d: 'Aceleras un proyecto interno de automatización operativa para reducir costos en 18 meses.',
        },
      },
      en: {
        scenario: 'An automated digital entrant undercuts your pricing by 30%, while your legacy core remains profitable yet slows down.',
        options: {
          a: 'Match their price across your core offer to defend share this year.',
          b: 'Segment buyers by complex-service vs. self-serve demand, ring-fence an agile digital tier, and shift capital toward hard-to-copy moats.',
          c: 'Wait two quarters to see whether the entrant’s unit economics survive.',
          d: 'Launch an internal cost-automation program targeting savings over 18 months.',
        },
      },
    },
    {
      id: 'dir_sjt_2',
      competencyId: 'vision_systems_strategy',
      weights: { a: 1.00, b: 0.25, c: 0.80, d: 0.55 },
      es: {
        scenario: 'Tienes capital para dos caminos: consolidar el mercado actual con retorno predecible o financiar un nuevo canal digital incierto pero clave a 3 años.',
        options: {
          a: 'Estructuras asignación dual (80/20 o por etapas) con hitos tempranos de validación para el nuevo canal y retorno estricto en el negocio base.',
          b: 'Destinas el 100% al negocio actual para maximizar utilidades del ejercicio.',
          c: 'Financias el nuevo canal con un equipo separado y revisas resultados al cierre del año.',
          d: 'Mantienes ambos en estudio hasta que el Consejo defina el apetito de riesgo.',
        },
      },
      en: {
        scenario: 'You have capital for two paths: fortify your predictable core market or fund an uncertain digital channel vital in 3 years.',
        options: {
          a: 'Structure a staged portfolio split (e.g., 80/20) with strict core ROI and milestone-gated validation for the new channel.',
          b: 'Invest 100% into the core business to maximize current-year profit.',
          c: 'Fund the new channel via a standalone team and review at year-end.',
          d: 'Keep both under study until the Board sets explicit risk appetite.',
        },
      },
    },
    // executive_influence (2)
    {
      id: 'dir_sjt_3',
      competencyId: 'executive_influence',
      weights: { a: 0.25, b: 0.80, c: 1.00, d: 0.55 },
      es: {
        scenario: 'El Consejo está dividido sobre una inversión tecnológica de tres años cuyos ahorros reales llegarán hasta el mes 18.',
        options: {
          a: 'Presentas una presentación extensa con todos los detalles técnicos para convencerlos.',
          b: 'Pides al área financiera que valide el modelo antes de volver a exponerlo.',
          c: 'Muestras costo de inacción, desglosas la inversión en tramos con hitos verificables en meses 6 y 12, y propones métricas claras de cancelación si no cumple.',
          d: 'Sugieres aprobar solo una consultoría diagnóstica para ganar consenso.',
        },
      },
      en: {
        scenario: 'The Board is split on a three-year technology investment whose net savings materialize only in month 18.',
        options: {
          a: 'Deliver an exhaustive technical deck covering every architectural detail.',
          b: 'Ask Finance to sign off on the model before bringing it back.',
          c: 'Frame the cost of inaction, stage capital into tranches with month-6 and month-12 proof gates, and include explicit stop-loss criteria.',
          d: 'Propose approving only a scoping study to build consensus.',
        },
      },
    },
    {
      id: 'dir_sjt_4',
      competencyId: 'executive_influence',
      weights: { a: 0.80, b: 0.55, c: 0.25, d: 1.00 },
      es: {
        scenario: 'Dos direcciones pares defienden estrategias incompatibles sobre cómo atender a cuentas clave corporativas.',
        options: {
          a: 'Facilitas una sesión conjunta para comparar márgenes y satisfacción de cliente de ambos enfoques.',
          b: 'Pides que cada dirección pilote su enfoque en regiones separadas durante un año.',
          c: 'Respaldas la postura del área comercial por cercanía directa al cliente.',
          d: 'Reenfocas la discusión en economía de cliente y retención a 24 meses, pre-alineas bilateralmente las concesiones posibles y cierras un modelo híbrido gobernado por métricas únicas.',
        },
      },
      en: {
        scenario: 'Two peer VPs champion incompatible strategies for serving enterprise key accounts.',
        options: {
          a: 'Host a joint working session comparing margin and satisfaction under both models.',
          b: 'Let each VP pilot their model in separate regions for a full year.',
          c: 'Back Sales by default due to closer client proximity.',
          d: 'Anchor the debate on 24-month account economics and retention, pre-align trade-offs bilaterally, and close a single metric-governed model.',
        },
      },
    },
    // organizational_transformation (2)
    {
      id: 'dir_sjt_5',
      competencyId: 'organizational_transformation',
      weights: { a: 0.55, b: 1.00, c: 0.80, d: 0.25 },
      es: {
        scenario: 'Lideras la integración operativa tras adquirir una empresa de menor tamaño cuya cultura es muy informal y teme perder identidad.',
        options: {
          a: 'Implantas todos los manuales corporativos en los primeros 30 días para homologar control.',
          b: 'Estableces controles financieros/legales inmediatos no negociables, preservas las fortalezas comerciales que motivaron la compra e integras procesos gradualmente con líderes mixtos.',
          c: 'Mantienes ambas empresas operando completamente separadas durante el primer año.',
          d: 'Reemplazas la gerencia local desde el día uno para acelerar la estandarización.',
        },
      },
      en: {
        scenario: 'You lead post-merger integration of an acquired smaller firm with an informal culture fearful of losing identity.',
        options: {
          a: 'Deploy full corporate manuals in the first 30 days to standardize controls.',
          b: 'Lock in non-negotiable financial/compliance controls day one, preserve the commercial strengths behind the acquisition, and integrate processes in phases via mixed leads.',
          c: 'Leave both entities fully separate for year one.',
          d: 'Replace local management on day one to accelerate standardization.',
        },
      },
    },
    {
      id: 'dir_sjt_6',
      competencyId: 'organizational_transformation',
      weights: { a: 1.00, b: 0.25, c: 0.55, d: 0.80 },
      es: {
        scenario: 'Un programa de transformación digital lleva seis meses con muchos talleres pero sin impacto visible en tiempos ni ingresos.',
        options: {
          a: 'Detienes iniciativas periféricas, concentras el programa en 3 flujos vinculados directamente a P&L con dueños ejecutivos y revisiones quincenales de impacto.',
          b: 'Solicitas más presupuesto de comunicación interna para reforzar el entusiasmo.',
          c: 'Extiendes el plazo seis meses más porque los cambios culturales requieren tiempo.',
          d: 'Pides a cada dirección reportar sus avances mensuales en el comité de transformación.',
        },
      },
      en: {
        scenario: 'Six months into a digital transformation program, there are plenty of workshops yet no visible move in cycle time or revenue.',
        options: {
          a: 'Cut peripheral pilots, concentrate on 3 P&L-linked value streams with named executive owners, and review hard impact biweekly.',
          b: 'Increase internal comms budget to boost momentum.',
          c: 'Extend the timeline six months since cultural change takes time.',
          d: 'Ask each VP to present monthly updates in the steering committee.',
        },
      },
    },
    // executive_talent_architecture (2)
    {
      id: 'dir_sjt_7',
      competencyId: 'executive_talent_architecture',
      weights: { a: 0.80, b: 1.00, c: 0.25, d: 0.55 },
      es: {
        scenario: 'Notas que tu equipo gerencial depende en exceso de ti para resolver conflictos entre áreas y validar decisiones estratégicas menores.',
        options: {
          a: 'Delegas formalmente facultades de firma y presupuesto por monto en el reglamento interno.',
          b: 'Redefines matriz de decisiones (qué deciden ellos solos vs. comité), exiges propuestas completas en lugar de consultas abiertas y evalúas autonomía en sus metas.',
          c: 'Sigues revisando las decisiones porque un error a nivel gerencial cuesta caro.',
          d: 'Organizas un taller externo de liderazgo ejecutivo para tus gerentes.',
        },
      },
      en: {
        scenario: 'Your managerial bench relies too heavily on you to settle peer disputes and approve routine strategic calls.',
        options: {
          a: 'Update formal signing and budget delegation limits in policy.',
          b: 'Publish a crisp decision-rights matrix, require complete recommendations instead of open questions, and tie managerial reviews to autonomous execution.',
          c: 'Keep reviewing calls yourself since managerial mistakes are costly.',
          d: 'Send your managers to an external executive leadership workshop.',
        },
      },
    },
    {
      id: 'dir_sjt_8',
      competencyId: 'executive_talent_architecture',
      weights: { a: 0.25, b: 0.55, c: 1.00, d: 0.80 },
      es: {
        scenario: 'Un gerente comercial cumple consistentemente su cuota de ventas, pero genera alta rotación en su equipo y rechaza colaborar con Operaciones.',
        options: {
          a: 'Lo mantienes sin cambios porque los ingresos trimestrales son prioridad absoluta.',
          b: 'Le asignas un coach externo esperando que mejore su trato en el siguiente semestre.',
          c: 'Confrontas datos de rotación y fricción, fijas metas vinculantes de liderazgo y colaboración a 90 días, y activas búsqueda/sucesión paralela si no corrige conducta.',
          d: 'Transfieres parte de su equipo a otra gerencia para reducir rotación.',
        },
      },
      en: {
        scenario: 'A commercial manager hits quota consistently, yet drives high team attrition and refuses to collaborate with Operations.',
        options: {
          a: 'Leave things untouched because quarterly revenue is paramount.',
          b: 'Pair them with an external coach and hope collaboration improves next half.',
          c: 'Present hard attrition and friction data, set binding 90-day leadership/collaboration benchmarks, and prepare succession in parallel if behavior does not shift.',
          d: 'Move part of their team under another manager to curb attrition.',
        },
      },
    },
    // judgment_ambiguity (2)
    {
      id: 'dir_sjt_9',
      competencyId: 'judgment_ambiguity',
      weights: { a: 1.00, b: 0.55, c: 0.80, d: 0.25 },
      es: {
        scenario: 'Surge una oportunidad de contrato muy grande que exige comprometer tiempos legales y de cumplimiento en una zona regulatoria gris.',
        options: {
          a: 'Evalúas exposición legal, reputacional y de marca con Cumplimiento/Legal, defines líneas rojas claras y ajustas estructura contractual o declinas si el riesgo es asimétrico.',
          b: 'Firmas una carta de intención preliminar para no perder al cliente mientras Legal revisa.',
          c: 'Solicitas opinión jurídica externa formal antes de responder al cliente.',
          d: 'Avanzas con el contrato asumiendo que es práctica común del mercado.',
        },
      },
      en: {
        scenario: 'A major enterprise contract arises that requires signing aggressive compliance terms inside a regulatory gray area.',
        options: {
          a: 'Assess legal, regulatory, and brand exposure with Counsel, hold firm red lines, and restructure terms—or walk away if downside is asymmetric.',
          b: 'Sign a non-binding LOI to lock in the deal while Legal reviews.',
          c: 'Seek formal outside regulatory counsel before replying.',
          d: 'Proceed assuming peers in the market sign similar clauses.',
        },
      },
    },
    {
      id: 'dir_sjt_10',
      competencyId: 'judgment_ambiguity',
      weights: { a: 0.55, b: 0.80, c: 0.25, d: 1.00 },
      es: {
        scenario: 'En una crisis pública de servicio que afecta a miles de usuarios, aún no tienes certeza técnica de cuándo quedará resuelta.',
        options: {
          a: 'Esperas a tener la hora exacta de solución antes de emitir cualquier comunicado.',
          b: 'Activas el comité de crisis y preparas respuestas para medios si preguntan.',
          c: 'Minimizas el alcance en redes hablando de un "mantenimiento programado".',
          d: 'Comunicas con transparencia lo confirmado hasta ese momento, las medidas de contención en curso y la hora exacta de la próxima actualización verificada.',
        },
      },
      en: {
        scenario: 'During a public service outage impacting thousands of users, engineering does not yet know the exact recovery time.',
        options: {
          a: 'Wait until you have a guaranteed fix time before communicating publicly.',
          b: 'Convene the crisis room and draft reactive press statements if asked.',
          c: 'Downplay the outage as "scheduled maintenance".',
          d: 'Communicate transparently what is confirmed, containment underway, and the exact timestamp of your next verified update.',
        },
      },
    },
    // ai_strategy_governance (2)
    {
      id: 'dir_sjt_11',
      competencyId: 'ai_strategy_governance',
      weights: { a: 0.25, b: 1.00, c: 0.80, d: 0.55 },
      es: {
        scenario: 'Todas las áreas piden presupuesto para herramientas distintas de IA generativa y existe riesgo de fuga de datos y gasto duplicado.',
        options: {
          a: 'Bloqueas cualquier compra de IA durante un año hasta que madure la regulación.',
          b: 'Estableces política corporativa única (contratos sin entrenamiento sobre datos propios, cifrado y privacidad), consolidas proveedores clave y creas un fondo gobernado por ROI.',
          c: 'Centralizas todas las compras en TI con aprobación caso por caso.',
          d: 'Apruebas presupuestos menores autónomos por dirección para no frenar innovación.',
        },
      },
      en: {
        scenario: 'Every department requests budget for different generative AI tools, raising data-leakage and duplicate-spend risks.',
        options: {
          a: 'Freeze all AI procurement for a year until regulation settles.',
          b: 'Institute enterprise AI governance (zero-training enterprise contracts, privacy/security baselines), consolidate core vendors, and fund use cases via an ROI-gated pool.',
          c: 'Route every single tool request through IT for case-by-case review.',
          d: 'Allow small autonomous tool budgets per VP so innovation is not slowed.',
        },
      },
    },
    {
      id: 'dir_sjt_12',
      competencyId: 'ai_strategy_governance',
      weights: { a: 0.80, b: 0.55, c: 1.00, d: 0.25 },
      es: {
        scenario: 'Tu comité ejecutivo debate cómo comunicar al personal un programa de automatización e IA que reducirá 20% tareas operativas repetitivas.',
        options: {
          a: 'Comunicas que la empresa no planea despidos inmediatos y que evaluarán caso por caso.',
          b: 'Mantienes el anuncio en reserva hasta terminar el despliegue técnico.',
          c: 'Presentas un plan integral que combina eficiencia esperada, rutas concretas de reconversión (reskilling/movilidad interna) y métricas de éxito humanas y financieras.',
          d: 'Anuncias únicamente la meta de ahorro en costos para tranquilizar a inversionistas.',
        },
      },
      en: {
        scenario: 'Your C-suite debates how to communicate an AI/automation program that will eliminate 20% of repetitive operational work.',
        options: {
          a: 'Announce there are no immediate layoffs and changes will be assessed case by case.',
          b: 'Keep the program confidential until technical rollout finishes.',
          c: 'Present an integrated plan pairing efficiency targets with funded reskilling/internal-mobility tracks and balanced human/financial KPIs.',
          d: 'Highlight only the cost-reduction target to reassure investors.',
        },
      },
    },
    // enterprise_data_value (2)
    {
      id: 'dir_sjt_13',
      competencyId: 'enterprise_data_value',
      weights: { a: 1.00, b: 0.55, c: 0.25, d: 0.80 },
      es: {
        scenario: 'La empresa acumula años de datos transaccionales en silos inconexos y propones convertirlos en activo estratégico.',
        options: {
          a: 'Priorizas primero 2 casos de uso de alto valor (retención o pricing), asignas gobierno y linaje claro sobre esos dominios y financias el resto con valor capturado.',
          b: 'Inicias un proyecto multi-anual de lago de datos universal antes de abordar casos de negocio.',
          c: 'Dejas que cada unidad construya sus propias bases aisladas para avanzar rápido.',
          d: 'Contratas un líder de datos para auditar calidad actual y diseñar arquitectura objetivo.',
        },
      },
      en: {
        scenario: 'Your company holds years of transactional data in disconnected silos, and you want to turn data into a strategic asset.',
        options: {
          a: 'Target 2 high-value use cases first (churn or pricing), establish clean governance/lineage on those domains, and self-fund expansion from captured value.',
          b: 'Launch a multi-year enterprise data-lake overhaul before shipping business cases.',
          c: 'Let each business unit keep building isolated data marts for speed.',
          d: 'Hire a Head of Data to audit current quality and blueprint target architecture.',
        },
      },
    },
    {
      id: 'dir_sjt_14',
      competencyId: 'enterprise_data_value',
      weights: { a: 0.55, b: 0.80, c: 1.00, d: 0.25 },
      es: {
        scenario: 'El tablero de dirección muestra crecimiento récord de clientes nuevos, pero el flujo de caja libre se deteriora.',
        options: {
          a: 'Pides a Finanzas ajustar el presupuesto de caja para soportar el crecimiento actual.',
          b: 'Revisas la cartera de cobranza y plazos de pago con clientes corporativos.',
          c: 'Desglosas economía unitaria por cohorte (CAC, payback, retención y consumo de capital de trabajo) y ajustas incentivos comerciales hacia calidad de margen.',
          d: 'Celebras la captación récord y tratas el flujo de caja como desfase temporal normal.',
        },
      },
      en: {
        scenario: 'Your executive dashboard shows record customer acquisition, yet free cash flow is tightening.',
        options: {
          a: 'Ask Finance to expand working-capital lines to support growth.',
          b: 'Audit accounts receivable and enterprise payment terms.',
          c: 'Break down unit economics by cohort (CAC, payback, retention, working-capital drag) and realign commercial incentives toward cash-positive margin.',
          d: 'Celebrate record logo growth and treat cash tightening as temporary lag.',
        },
      },
    },
  ],
  ipsativeBlocks: [
    {
      id: 'dir_ips_1',
      items: [
        { key: 'p1', competencyId: 'vision_systems_strategy', es: 'Rediseño apuestas de portafolio anticipando disrupciones de industria a 2–3 años.', en: 'I reshape portfolio bets ahead of 2–3 year industry disruptions.' },
        { key: 'p2', competencyId: 'executive_influence', es: 'Construyo respaldo sólido en Consejo y socios mediante narrativas claras de valor y riesgo.', en: 'I win Board and partner backing through crisp value-and-risk narratives.' },
        { key: 'p3', competencyId: 'organizational_transformation', es: 'Dirijo transformaciones complejas equilibrando rigor financiero y confianza cultural.', en: 'I lead complex transformations balancing financial rigor and cultural trust.' },
        { key: 'p4', competencyId: 'judgment_ambiguity', es: 'Tomo decisiones irreversibles bajo alta incertidumbre asumiendo responsabilidad total.', en: 'I make high-consequence calls under severe uncertainty with full ownership.' },
      ],
    },
    {
      id: 'dir_ips_2',
      items: [
        { key: 'p1', competencyId: 'executive_influence', es: 'Pre-alineo intereses y concesiones clave antes de negociaciones críticas de alto nivel.', en: 'I pre-align interests and trade-offs ahead of high-stakes negotiations.' },
        { key: 'p2', competencyId: 'organizational_transformation', es: 'Alineo incentivos de liderazgo con las conductas reales que exige la estrategia.', en: 'I align executive incentives with the behaviors strategy truly demands.' },
        { key: 'p3', competencyId: 'executive_talent_architecture', es: 'Elevo el calibre de la línea gerencial formando sucesores reales para cargos críticos.', en: 'I upgrade managerial bench strength with real succession for critical seats.' },
        { key: 'p4', competencyId: 'ai_strategy_governance', es: 'Gobierno la inversión en IA combinando retorno económico, privacidad y cumplimiento.', en: 'I govern AI investment across economic return, privacy, and compliance.' },
      ],
    },
    {
      id: 'dir_ips_3',
      items: [
        { key: 'p1', competencyId: 'organizational_transformation', es: 'Reencauzo programas de cambio cuando no muestran impacto real en métricas de negocio.', en: 'I reset transformation programs when they fail to move real business KPIs.' },
        { key: 'p2', competencyId: 'executive_talent_architecture', es: 'Tomo decisiones oportunas sobre talento directivo cuando la cultura o ejecución se dañan.', en: 'I make timely leadership calls when culture or execution erodes.' },
        { key: 'p3', competencyId: 'ai_strategy_governance', es: 'Patrocino rutas concretas de reconversión laboral ante automatización e IA.', en: 'I sponsor concrete workforce reskilling alongside enterprise automation.' },
        { key: 'p4', competencyId: 'enterprise_data_value', es: 'Convierto activos de datos corporativos en ventaja medible de margen o retención.', en: 'I turn enterprise data assets into measurable margin or retention advantage.' },
      ],
    },
    {
      id: 'dir_ips_4',
      items: [
        { key: 'p1', competencyId: 'executive_talent_architecture', es: 'Establezco reglas claras de decisión para que mis gerentes operen con autonomía.', en: 'I set clear decision rights so directors and managers operate autonomously.' },
        { key: 'p2', competencyId: 'judgment_ambiguity', es: 'Sostengo líneas rojas éticas y reputacionales incluso frente a negocios atractivos.', en: 'I hold firm ethical and reputational lines even on lucrative deals.' },
        { key: 'p3', competencyId: 'enterprise_data_value', es: 'Exijo gobierno serio de métricas y economía unitaria por cohorte en comités.', en: 'I require rigorous metric governance and cohort unit economics in reviews.' },
        { key: 'p4', competencyId: 'vision_systems_strategy', es: 'Renuncio a oportunidades tácticas si desvían capital de la ventaja central.', en: 'I walk away from tactical distractions that dilute core strategic focus.' },
      ],
    },
    {
      id: 'dir_ips_5',
      items: [
        { key: 'p1', competencyId: 'judgment_ambiguity', es: 'Comunico con serenidad y transparencia en crisis sin ocultar riesgos reales.', en: 'I communicate calmly and transparently in crises without masking real risk.' },
        { key: 'p2', competencyId: 'ai_strategy_governance', es: 'Exijo contratos y estándares de seguridad que blinden la propiedad intelectual en IA.', en: 'I enforce enterprise contracts and security baselines that protect IP in AI.' },
        { key: 'p3', competencyId: 'vision_systems_strategy', es: 'Asigno capital en etapas con criterios claros de validación y salida.', en: 'I stage capital allocation with explicit validation and stop-loss gates.' },
        { key: 'p4', competencyId: 'executive_influence', es: 'Destrabo disputas estratégicas entre direcciones pares enfocando economía compartida.', en: 'I resolve C-suite strategic splits by anchoring on shared economics.' },
      ],
    },
    {
      id: 'dir_ips_6',
      items: [
        { key: 'p1', competencyId: 'ai_strategy_governance', es: 'Evito pilotos cosméticos exigiendo casos de negocio reales en transformación digital.', en: 'I reject vanity digital pilots by demanding clear business-value cases.' },
        { key: 'p2', competencyId: 'enterprise_data_value', es: 'Impulso cultura directiva donde las hipótesis compiten con evidencia auditable.', en: 'I foster an executive culture where hypotheses compete on auditable data.' },
        { key: 'p3', competencyId: 'executive_influence', es: 'Simplifico decisiones complejas en tesis ejecutivas claras para Consejo e inversionistas.', en: 'I distill complex choices into crisp theses for Boards and investors.' },
        { key: 'p4', competencyId: 'organizational_transformation', es: 'Protejo continuidad comercial y talento clave durante integraciones o reestructuras.', en: 'I safeguard revenue and key talent through integrations or restructurings.' },
      ],
    },
    {
      id: 'dir_ips_7',
      items: [
        { key: 'p1', competencyId: 'enterprise_data_value', es: 'Priorizo casos de datos financiables con retorno temprano antes de grandes plataformas.', en: 'I prioritize self-funding high-ROI data cases ahead of massive platform builds.' },
        { key: 'p2', competencyId: 'vision_systems_strategy', es: 'Integro tendencias tecnológicas, regulatorias y de talento en la estrategia anual.', en: 'I weave tech, regulatory, and workforce shifts into annual strategy.' },
        { key: 'p3', competencyId: 'executive_talent_architecture', es: 'Invierto tiempo personal en mentoría de alto nivel para sucesores estratégicos.', en: 'I invest personal mentoring time in strategic leadership successors.' },
        { key: 'p4', competencyId: 'judgment_ambiguity', es: 'Someto grandes decisiones a análisis pre-mortem para anticipar fallas sistémicas.', en: 'I run pre-mortem reviews on major bets to catch systemic blind spots.' },
      ],
    },
  ],
};
