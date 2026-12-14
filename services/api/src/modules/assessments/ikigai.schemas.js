// Validación Zod de entrada para /api/assessments/ikigai/*.
const { z } = require('zod');
const { MAXDIFF_SCREENS } = require('./ikigai.catalog');

const VALID_SCREEN_IDS = new Set(MAXDIFF_SCREENS.map((s) => s.id));

const answerSchema = z
  .object({
    screenId: z.string().min(1).max(40),
    mostOptionId: z.string().min(1).max(64),
    leastOptionId: z.string().min(1).max(64),
  })
  .refine((a) => a.mostOptionId !== a.leastOptionId, {
    message: 'Debes elegir una opción distinta para Más conmigo y Menos conmigo.',
  });

const submitIkigaiSchema = z.object({
  locale: z.enum(['es', 'en']).optional(),
  durationSeconds: z.number().int().min(0).max(7200).optional(),
  answers: z
    .array(answerSchema)
    .length(MAXDIFF_SCREENS.length)
    .refine((arr) => new Set(arr.map((a) => a.screenId)).size === MAXDIFF_SCREENS.length, {
      message: 'Las 24 pantallas deben ser únicas.',
    })
    .refine((arr) => arr.every((a) => VALID_SCREEN_IDS.has(a.screenId)), {
      message: 'Se detectó un identificador de pantalla inválido.',
    }),
});

module.exports = {
  submitIkigaiSchema,
};
