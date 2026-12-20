const { z } = require('zod')
const { SENIORITY_LEVELS, COMPANY_SIZES, PERIOD_BASES } = require('./salaryGuide.math')

const compareSchema = z.object({
  benchmarkId: z.string().uuid('Banda salarial inválida'),
  currentSalary: z.coerce.number().positive('Ingresa un salario actual válido').max(100000000),
  expectedSalary: z.union([z.coerce.number().positive().max(100000000), z.null(), z.literal('')]).optional()
    .transform((v) => (v === '' || v == null ? null : Number(v))),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((s) => s.toUpperCase()).optional(),
  periodBasis: z.enum(PERIOD_BASES).default('monthly'),
  paymentsPerYear: z.coerce.number().int().min(12).max(16).default(12),
  annualBonusAmount: z.coerce.number().min(0).max(100000000).default(0),
  variableBonusPct: z.coerce.number().min(0).max(200).default(0),
  saveReport: z.boolean().default(true),
})

const negotiationBriefSchema = z.object({
  reportId: z.string().uuid().optional().nullable(),
  benchmarkId: z.string().uuid('Banda salarial inválida'),
  currentSalary: z.coerce.number().positive().max(100000000),
  expectedSalary: z.union([z.coerce.number().positive().max(100000000), z.null(), z.literal('')]).optional()
    .transform((v) => (v === '' || v == null ? null : Number(v))),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((s) => s.toUpperCase()).optional(),
  periodBasis: z.enum(PERIOD_BASES).default('monthly'),
  paymentsPerYear: z.coerce.number().int().min(12).max(16).default(12),
  annualBonusAmount: z.coerce.number().min(0).max(100000000).default(0),
  variableBonusPct: z.coerce.number().min(0).max(200).default(0),
  targetIndustry: z.string().trim().max(120).optional().default(''),
  locale: z.enum(['es', 'en']).optional(),
})

const fxRatesSchema = z.record(
  z.string().regex(/^[A-Z]{3}$/),
  z.coerce.number().positive().max(1000000)
).refine((obj) => Object.keys(obj).length > 0 && Number(obj.USD || 1) === 1, {
  message: 'fx_rates debe incluir monedas ISO-3 válidas y USD = 1',
})

const createEditionSchema = z.object({
  code: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9\-]{1,62}$/, 'Código inválido (usa minúsculas, números y guiones)'),
  title: z.string().trim().min(3).max(160),
  year: z.coerce.number().int().min(2024).max(2100),
  methodology_note_es: z.string().trim().max(2000).optional().nullable(),
  methodology_note_en: z.string().trim().max(2000).optional().nullable(),
  internal_sources_note: z.string().trim().max(2000).optional().nullable(),
  fx_rates: fxRatesSchema.optional(),
})

const updateEditionSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  year: z.coerce.number().int().min(2024).max(2100).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  methodology_note_es: z.string().trim().max(2000).optional().nullable(),
  methodology_note_en: z.string().trim().max(2000).optional().nullable(),
  internal_sources_note: z.string().trim().max(2000).optional().nullable(),
  fx_rates: fxRatesSchema.optional(),
})

const importBenchmarksSchema = z.object({
  mode: z.enum(['append', 'replace']).default('append'),
  rows: z.array(z.record(z.string(), z.unknown())).min(1, 'El archivo debe tener al menos una fila').max(5000, 'Máximo 5,000 filas por importación'),
})

module.exports = {
  SENIORITY_LEVELS,
  COMPANY_SIZES,
  compareSchema,
  negotiationBriefSchema,
  createEditionSchema,
  updateEditionSchema,
  importBenchmarksSchema,
}
