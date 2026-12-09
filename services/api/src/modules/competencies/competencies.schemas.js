const { z } = require('zod');

const submit = z.object({
  band: z.enum(['ic', 'supervisor', 'manager', 'director']),
  targetBand: z.enum(['ic', 'supervisor', 'manager', 'director']).optional().nullable(),
  sjtAnswers: z.record(z.string().min(1).max(60), z.enum(['a', 'b', 'c', 'd'])),
  ipsativeAnswers: z.record(
    z.string().min(1).max(60),
    z.object({
      most: z.string().min(1).max(16),
      least: z.string().min(1).max(16),
    }).refine((val) => val.most !== val.least, {
      message: 'Las opciones más y menos representativas deben ser distintas.',
    })
  ),
  durationSeconds: z.number().int().min(0).max(7200).optional().nullable(),
  targetRole: z.string().trim().max(160).optional().default(''),
  targetArea: z.string().trim().max(120).optional().default(''),
});

const toggleAction = z.object({
  assessmentId: z.string().uuid(),
  competencyId: z.string().trim().min(1).max(80),
  actionKey: z.enum(['action_0', 'action_1', 'action_2', 'star_sim']),
  completed: z.boolean(),
  evidenceNote: z.string().trim().max(400).optional().nullable(),
});

const toggleWeeklyCheck = z.object({
  weekKey: z.string().trim().regex(/^\d{4}-W\d{2}$/, 'Formato de semana inválido (YYYY-Www)'),
  slotKey: z.string().trim().min(1).max(80),
  category: z.enum(['gap_focus', 'job_search', 'cv_linkedin']),
  competencyId: z.string().trim().max(80).optional().nullable(),
  completed: z.boolean(),
});

const digestPreference = z.object({
  optOut: z.boolean(),
});

module.exports = { submit, toggleAction, toggleWeeklyCheck, digestPreference };
