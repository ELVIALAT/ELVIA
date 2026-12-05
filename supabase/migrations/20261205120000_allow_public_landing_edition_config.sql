-- =============================================================================
-- Migración: 20261205120000_allow_public_landing_edition_config.sql
-- Objetivo:
--   Permitir lectura pública de las claves no sensibles de gobernanza visual de
--   la Landing (`landing_edition`, `landing_focus`) además de `seo_title` y
--   `seo_meta_description` en `public.landing_config`, manteniendo revocados
--   INSERT/UPDATE/DELETE para `anon` y `authenticated`.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'landing_config'
      AND policyname = 'public_read_landing_seo_config'
  ) THEN
    ALTER POLICY "public_read_landing_seo_config"
      ON public.landing_config
      USING (config_key IN ('seo_title', 'seo_meta_description', 'landing_edition', 'landing_focus'));
  ELSE
    CREATE POLICY "public_read_landing_seo_config"
      ON public.landing_config
      FOR SELECT
      TO anon, authenticated
      USING (config_key IN ('seo_title', 'seo_meta_description', 'landing_edition', 'landing_focus'));
  END IF;
END
$$;

INSERT INTO public.landing_config (config_key, config_value, updated_at)
VALUES
  ('landing_edition', 'editorial', pg_catalog.now()),
  ('landing_focus', 'hr_corporate', pg_catalog.now())
ON CONFLICT (config_key) DO NOTHING;

COMMIT;
