// Schemas Zod del módulo linkedin.
const { z } = require('zod');

const seccion = z.string().max(20000).optional();

// POST /analizar — al menos una sección la valida el service (regla de negocio).
// contextoLaboral puede llegar como texto libre o como objeto job_search_profile del frontend.
const analizar = z.object({
  titular: seccion,
  extracto: seccion,
  experiencia: seccion,
  habilidades: seccion,
  idiomas: seccion,
  educacion: seccion,
  contextoLaboral: z.union([
    z.string().max(20000),
    z.record(z.string(), z.any()),
  ]).nullable().optional(),
});

// POST /guardar-reporte
const guardarReporte = z.object({
  analisis: z.object({}).passthrough(),
  editables: z.any().optional(),
  original: z.any().optional(),
  filename: z.string().max(200).optional(),
});

module.exports = { analizar, guardarReporte };
