// Constructor determinístico de "Mi Semana" (costo IA $0):
// Toma los bloques de Horario Semanal (job_search_profile.semana.bloques) y los
// combina con las brechas prioritarias de Competencias 2.0 y las rutas clave de búsqueda.

const DAY_ORDER = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DAY_LABELS_EN = {
  Lun: 'Mon',
  Mar: 'Tue',
  'Mié': 'Wed',
  Jue: 'Thu',
  Vie: 'Fri',
  'Sáb': 'Sat',
  Dom: 'Sun',
};

const SLOT_ORDER = ['7am-9am', '9am-11am', '11am-1pm', '1pm-3pm', '3pm-5pm', '5pm-7pm', '7pm-9pm'];

const COMPETENCY_GUIDE_MAP = {
  // Pensamiento analítico, sistémico y criterio
  analytical_thinking: 'guide-analytical-systems',
  problem_solving_decisions: 'guide-analytical-systems',
  strategic_systems_thinking: 'guide-analytical-systems',
  vision_systems_strategy: 'guide-analytical-systems',
  judgment_ambiguity: 'guide-analytical-systems',
  // Liderazgo, coaching y arquitectura de talento
  operational_leadership: 'guide-leadership-delegation',
  empathy_coaching: 'guide-leadership-delegation',
  talent_leadership: 'guide-leadership-delegation',
  executive_talent_architecture: 'guide-leadership-delegation',
  // Stakeholders, influencia y negociación
  collaboration_communication: 'guide-stakeholder-negotiation',
  stakeholder_communication: 'guide-stakeholder-negotiation',
  stakeholder_negotiation: 'guide-stakeholder-negotiation',
  executive_influence: 'guide-stakeholder-negotiation',
  // Resiliencia, agilidad, ejecución y cambio
  resilience_agility: 'guide-resilience-change',
  curiosity_learning: 'guide-resilience-change',
  self_management_execution: 'guide-resilience-change',
  resilience_change: 'guide-resilience-change',
  change_execution: 'guide-resilience-change',
  emotional_intelligence_resilience: 'guide-resilience-change',
  organizational_transformation: 'guide-resilience-change',
  // AI Readiness
  ai_fluency_productivity: 'guide-ai-readiness',
  ai_workflow_adoption: 'guide-ai-readiness',
  ai_process_transformation: 'guide-ai-readiness',
  ai_strategy_governance: 'guide-ai-readiness',
  // Data & KPI Decisions
  data_literacy: 'guide-data-decisions',
  kpi_data_management: 'guide-data-decisions',
  data_driven_decisions: 'guide-data-decisions',
  enterprise_data_value: 'guide-data-decisions',
};

function getCurrentIsoWeekKey(date = new Date()) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function normalizeDayToken(raw = '') {
  const norm = String(raw).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (norm.startsWith('lun')) return 'Lun';
  if (norm.startsWith('mar')) return 'Mar';
  if (norm.startsWith('mie')) return 'Mié';
  if (norm.startsWith('jue')) return 'Jue';
  if (norm.startsWith('vie')) return 'Vie';
  if (norm.startsWith('sab')) return 'Sáb';
  if (norm.startsWith('dom')) return 'Dom';
  return null;
}

function extractActiveBlocks(scheduleBlocks = {}) {
  const entries = Object.entries(scheduleBlocks || {}).filter(([, val]) => Boolean(val));
  const parsed = [];
  for (const [key] of entries) {
    const [rawDay, ...rest] = String(key).split('_');
    const day = normalizeDayToken(rawDay);
    const time = rest.join('_') || '9am-11am';
    if (!day) continue;
    parsed.push({
      slotKey: key,
      day,
      time,
      dayIdx: DAY_ORDER.indexOf(day),
      timeIdx: SLOT_ORDER.indexOf(time) === -1 ? 99 : SLOT_ORDER.indexOf(time),
    });
  }
  parsed.sort((a, b) => a.dayIdx - b.dayIdx || a.timeIdx - b.timeIdx || a.slotKey.localeCompare(b.slotKey));
  return parsed;
}

function buildWeeklyAgenda({
  scheduleBlocks = {},
  assessment = null,
  actionProgress = [],
  checkins = [],
  locale = 'es',
  weekKey = getCurrentIsoWeekKey(),
}) {
  const isEn = String(locale || '').toLowerCase().startsWith('en');
  const activeRaw = extractActiveBlocks(scheduleBlocks);
  const isSuggested = activeRaw.length === 0;
  const baseSlots = isSuggested
    ? [
        ['Lun', '9am-11am'],
        ['Mié', '9am-11am'],
        ['Vie', '9am-11am'],
      ].map(([day, time]) => ({ slotKey: `suggested_${day}_${time}`, day, time }))
    : activeRaw;

  const progressMap = new Map();
  for (const row of Array.isArray(actionProgress) ? actionProgress : []) {
    progressMap.set(`${row.competency_id}:${row.action_key}`, Boolean(row.completed));
  }

  const checkinMap = new Map();
  for (const c of Array.isArray(checkins) ? checkins : []) {
    checkinMap.set(c.slot_key, Boolean(c.completed));
  }

  const scores = Array.isArray(assessment?.scores) ? [...assessment.scores] : [];
  const priorityComps = scores.sort((a, b) => Number(a.gap) - Number(b.gap) || Number(a.score) - Number(b.score));
  const gap1 = priorityComps[0] || null;
  const gap2 = priorityComps[1] || null;

  const gapSlotIndices = new Map();
  if (baseSlots.length >= 1) {
    gapSlotIndices.set(0, gap1);
  }
  if (baseSlots.length >= 3 && gap2 && (Number(gap2.gap) < 0 || baseSlots.length >= 4)) {
    const midIdx = Math.min(baseSlots.length - 1, Math.max(1, Math.floor(baseSlots.length / 2)));
    gapSlotIndices.set(midIdx, gap2);
  }

  let nonGapCounter = 0;
  const slots = baseSlots.map((raw, idx) => {
    const dayLabel = isEn ? (DAY_LABELS_EN[raw.day] || raw.day) : raw.day;
    const completed = Boolean(checkinMap.get(raw.slotKey));

    if (gapSlotIndices.has(idx)) {
      const comp = gapSlotIndices.get(idx);
      if (comp) {
        const actions = Array.isArray(comp.actions30Days) ? comp.actions30Days : [];
        let chosenAction = actions[0] || '';
        for (let i = 0; i < actions.length; i += 1) {
          if (!progressMap.get(`${comp.id}:action_${i}`)) {
            chosenAction = actions[i];
            break;
          }
        }
        const guideId = COMPETENCY_GUIDE_MAP[comp.id] || 'guide-analytical-systems';
        const compTitle = comp.name || comp.shortName || comp.id;
        return {
          slotKey: raw.slotKey,
          day: raw.day,
          dayLabel,
          time: raw.time,
          isSuggested,
          category: 'gap_focus',
          competencyId: comp.id,
          guideId,
          title: isEn ? `Gap focus: ${comp.shortName || compTitle}` : `Foco de brecha: ${comp.shortName || compTitle}`,
          actionText: chosenAction || (isEn
            ? `Practice STAR interview answers and review the 5-min tactical guide for ${compTitle}.`
            : `Practica preguntas STAR y revisa la micro-guía táctica de 5 min para ${compTitle}.`),
          starQuestions: Array.isArray(comp.starQuestions) ? comp.starQuestions : [],
          mentorPrompt: isEn
            ? `Act as an executive career mentor. Help me do a 3-turn role-play to strengthen "${compTitle}" (current score ${comp.score}/10 vs ${comp.expected}/10). Give me one realistic workplace dilemma to solve now.`
            : `Actúa como mentor ejecutivo de carrera. Hagamos un sparring de 3 turnos para fortalecer "${compTitle}" (puntaje actual ${comp.score}/10 vs ${comp.expected}/10). Plantéame un dilema real para resolver ahora.`,
          route: `/biblioteca?guide=${guideId}`,
          completed,
        };
      }

      return {
        slotKey: raw.slotKey,
        day: raw.day,
        dayLabel,
        time: raw.time,
        isSuggested,
        category: 'gap_focus',
        competencyId: null,
        guideId: null,
        title: isEn ? 'Complete Competencies 2.0' : 'Completa Competencias 2.0',
        actionText: isEn
          ? 'Run your objective WEF 2027 assessment to unlock personalized weekly gap blocks.'
          : 'Realiza tu evaluación objetiva WEF 2027 para activar tus bloques semanales personalizados.',
        starQuestions: [],
        mentorPrompt: null,
        route: '/proyecto-laboral?pilar=autoconocimiento',
        completed,
      };
    }

    const isJobSearch = nonGapCounter % 2 === 0;
    nonGapCounter += 1;

    if (isJobSearch) {
      return {
        slotKey: raw.slotKey,
        day: raw.day,
        dayLabel,
        time: raw.time,
        isSuggested,
        category: 'job_search',
        competencyId: null,
        guideId: null,
        title: isEn ? 'Targeted Applications & Pipeline' : 'Vacantes Objetivo y Pipeline',
        actionText: isEn
          ? 'Filter high-match roles, update your active Pipeline stages, and send 2 warm outreach messages.'
          : 'Filtra vacantes de alto ajuste, actualiza tu Pipeline activo y envía 2 contactos estratégicos de networking.',
        starQuestions: [],
        mentorPrompt: null,
        route: '/jobs',
        completed,
      };
    }

    return {
      slotKey: raw.slotKey,
      day: raw.day,
      dayLabel,
      time: raw.time,
      isSuggested,
      category: 'cv_linkedin',
      competencyId: null,
      guideId: null,
      title: isEn ? 'Resume & LinkedIn® Pro Polish' : 'Pulido de CV y LinkedIn® Pro',
      actionText: isEn
        ? 'Tailor your Harvard ATS resume against a priority vacancy and align keywords in LinkedIn® Pro.'
        : 'Adapta tu CV Harvard ATS a una vacante prioritaria y refuerza palabras clave en LinkedIn® Pro.',
      starQuestions: [],
      mentorPrompt: null,
      route: '/cv-vs-job',
      completed,
    };
  });

  const completedCount = slots.filter((s) => s.completed).length;

  return {
    weekKey,
    hasConfiguredSchedule: !isSuggested,
    totalHoursConfigured: activeRaw.length * 2,
    completedCount,
    totalCount: slots.length,
    slots,
  };
}

module.exports = {
  COMPETENCY_GUIDE_MAP,
  getCurrentIsoWeekKey,
  extractActiveBlocks,
  buildWeeklyAgenda,
};
