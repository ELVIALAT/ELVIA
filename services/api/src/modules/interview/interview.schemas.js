// Schemas Zod del módulo interview.
const { z } = require('zod');

const generarPreguntas = z.object({
  cargo: z.string().trim().min(1, 'el cargo es requerido').max(200),
  empresa: z.string().trim().max(200).optional(),
  entrevistador: z.string().trim().max(80).optional(),
  descripcion: z.string().max(10000).optional(),
  numPreguntas: z.coerce.number().int().min(1).max(50).optional(),
  cv_base: z.string().max(50000).optional(),
});

const preguntaItem = z.union([
  z.string().max(2000),
  z.object({ pregunta: z.string().max(2000) }).passthrough(),
]);

const evaluar = z.object({
  cargo: z.string().trim().max(200).optional(),
  empresa: z.string().trim().max(200).optional(),
  entrevistador: z.string().trim().max(80).optional(),
  preguntas: z.array(preguntaItem).min(1, 'faltan preguntas'),
  respuestas: z.array(z.string().max(20000)).min(1, 'faltan respuestas'),
  feedbackPorPregunta: z.boolean().optional(),
  esFinal: z.boolean().optional(),
  cv_base: z.string().max(15000).optional(),
});

const tts = z.object({
  text: z.string().trim().min(1, 'texto requerido').max(4000),
  voice: z.enum(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']).optional(),
  locale: z.enum(['es', 'en']).optional(),
});

const analizarEntorno = z.object({
  consentimiento: z.literal(true, {
    errorMap: () => ({ message: 'Se requiere consentimiento explícito del usuario para analizar el fotograma' }),
  }),
  imageBase64: z.string()
    .trim()
    .min(100, 'imagen inválida')
    .max(200000, 'imagen demasiado grande (máx ~150 KB)')
    .refine(
      (val) => /^(?:data:image\/(?:jpeg|png|webp);base64,)?[A-Za-z0-9+/=\s]+$/.test(val),
      'formato de imagen base64 inválido',
    ),
  mediaType: z.enum(['image/jpeg', 'image/webp', 'image/png']).optional(),
  metricasLocales: z.object({
    estadoRuido: z.string().max(40).optional(),
    nivelRuidoDb: z.number().min(-120).max(10).nullable().optional(),
    estadoLuz: z.string().max(40).optional(),
    brillo: z.number().min(0).max(255).nullable().optional(),
    contraluz: z.boolean().optional(),
  }).optional(),
});

module.exports = { generarPreguntas, evaluar, tts, analizarEntorno };
