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

module.exports = { submit };
