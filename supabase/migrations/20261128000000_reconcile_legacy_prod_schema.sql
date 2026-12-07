-- =============================================================================
-- Migración: 20261128000000_reconcile_legacy_prod_schema.sql
-- Objetivo:
--   Reconciliar diferencias de columnas legacy en entornos creados antes de
--   20260101000000_base_schema.sql (Producción ELVIA LAT):
--   1. public.landing_config: renombrar key -> config_key y value -> config_value
--      y permitir config_value nullable (preservando UNIQUE y secuencia de id).
--   2. public.companies: asegurar updated_at y daily_cap.
--   3. public.landing_stats: asegurar last_updated (usada por increment_landing_views).
--   100% idempotente (no-op en Staging o bases creadas desde base_schema).
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'landing_config' AND column_name = 'key'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'landing_config' AND column_name = 'config_key'
  ) THEN
    ALTER TABLE public.landing_config RENAME COLUMN key TO config_key;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'landing_config' AND column_name = 'value'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'landing_config' AND column_name = 'config_value'
  ) THEN
    ALTER TABLE public.landing_config RENAME COLUMN value TO config_value;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'landing_config' AND column_name = 'config_value' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE public.landing_config ALTER COLUMN config_value DROP NOT NULL;
  END IF;
END $$;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS daily_cap INTEGER DEFAULT 100;

ALTER TABLE public.landing_stats
  ADD COLUMN IF NOT EXISTS last_updated TIMESTAMPTZ DEFAULT now();
