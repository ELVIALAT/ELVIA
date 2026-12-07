const { z } = require('zod');

const safeHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL debe comenzar con https://')
  .optional()
  .nullable();

const consultingPlan = z.object({
  enfoque: z.string().trim().max(500).optional().default(''),
});

const fractionalOffer = z.object({
  rolObjetivo: z.string().trim().max(200).optional().default(''),
});

const franchisePayload = z.object({
  name: z.string().trim().min(2).max(140),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/, 'Slug solo admite minúsculas, números y guiones').optional(),
  logo_url: safeHttpsUrl,
  sector: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(40).default('MX'),
  currency_code: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Moneda debe usar código ISO de 3 letras').optional(),
  city: z.string().trim().max(100).optional().nullable(),
  regions: z.array(z.string().trim().max(80)).max(30).optional().default([]),
  investment_min_local: z.number().min(0).max(500000000000).optional().nullable(),
  investment_max_local: z.number().min(0).max(500000000000).optional().nullable(),
  investment_min_usd: z.number().min(0).max(50000000).optional().nullable(),
  investment_max_usd: z.number().min(0).max(50000000).optional().nullable(),
  franchise_fee_usd: z.number().int().min(0).max(50000000).optional().nullable(),
  royalty_info: z.string().trim().max(200).optional().nullable(),
  estimated_roi_months: z.number().int().min(1).max(360).optional().nullable(),
  summary: z.string().trim().min(10).max(1200),
  highlights: z.array(z.string().trim().max(200)).max(10).optional().default([]),
  partner_name: z.string().trim().max(140).optional().default('Asociación Mexicana de Franquicias (AMF)'),
  partner_verified: z.boolean().optional().default(false),
  info_url: safeHttpsUrl,
  contact_email: z.string().trim().email().max(180).optional().nullable().or(z.literal('')),
  is_featured: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true),
});

const franchiseUpdate = franchisePayload.partial();

const franchiseBulk = z.object({
  items: z.array(franchisePayload).min(1).max(200),
});

const franchisesConfig = z.object({
  enabled: z.boolean(),
});

module.exports = {
  consultingPlan,
  fractionalOffer,
  franchisePayload,
  franchiseUpdate,
  franchiseBulk,
  franchisesConfig,
};
