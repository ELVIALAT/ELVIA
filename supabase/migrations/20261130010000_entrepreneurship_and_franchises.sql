-- Módulo Emprendimiento: planes IA (TTL 180 días), catálogo MVP de franquicias
-- administrable por SuperAdmin y kill-switch por empresa cliente.

BEGIN;

-- 1. Planes generados por IA (Consultoría y Oferta Fractional) con retención 180 días.
CREATE TABLE IF NOT EXISTS public.entrepreneurship_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('consulting', 'fractional')),
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '180 days'),
  CONSTRAINT entrepreneurship_plans_user_type_unique UNIQUE (user_id, plan_type)
);

CREATE INDEX IF NOT EXISTS idx_entrepreneurship_plans_expires_at
  ON public.entrepreneurship_plans (expires_at);

ALTER TABLE public.entrepreneurship_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own entrepreneurship plans" ON public.entrepreneurship_plans;
CREATE POLICY "Users manage own entrepreneurship plans"
  ON public.entrepreneurship_plans
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Catálogo MVP de Franquicias administrable por SuperAdmin (preparado para alianza AMF).
CREATE TABLE IF NOT EXISTS public.franchises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  logo_url TEXT,
  sector TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'MX',
  regions TEXT[] NOT NULL DEFAULT '{}',
  investment_min_usd INTEGER,
  investment_max_usd INTEGER,
  franchise_fee_usd INTEGER,
  royalty_info TEXT,
  estimated_roi_months INTEGER,
  summary TEXT NOT NULL,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  partner_name TEXT DEFAULT 'Asociación Mexicana de Franquicias (AMF)',
  partner_verified BOOLEAN NOT NULL DEFAULT false,
  info_url TEXT,
  contact_email TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_franchises_active_sector_country
  ON public.franchises (is_active, country, sector);

ALTER TABLE public.franchises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users read active franchises" ON public.franchises;
CREATE POLICY "Authenticated users read active franchises"
  ON public.franchises
  FOR SELECT
  TO authenticated
  USING (is_active = true);

-- 3. Kill-switch por tenant B2B en companies (default true; apagable desde SuperAdmin).
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS franchises_enabled BOOLEAN NOT NULL DEFAULT true;

-- 4. Kill-switch global en landing_config (default 'true'; editable desde SuperAdmin).
INSERT INTO public.landing_config (config_key, config_value, updated_at)
VALUES ('franchises_enabled', 'true', NOW())
ON CONFLICT (config_key) DO NOTHING;

-- 5. Purga automática de planes vencidos (>180 días) para cumplimiento de retención.
CREATE OR REPLACE FUNCTION public.purge_expired_entrepreneurship_plans()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.entrepreneurship_plans
  WHERE expires_at < NOW();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_entrepreneurship_plans() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.purge_expired_entrepreneurship_plans() TO service_role;

-- Programar pg_cron diario si la extensión está habilitada (idempotente).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'purge-expired-entrepreneurship-plans-daily';

    PERFORM cron.schedule(
      'purge-expired-entrepreneurship-plans-daily',
      '15 3 * * *',
      $cron$SELECT public.purge_expired_entrepreneurship_plans();$cron$
    );
  END IF;
END;
$$;

COMMIT;
