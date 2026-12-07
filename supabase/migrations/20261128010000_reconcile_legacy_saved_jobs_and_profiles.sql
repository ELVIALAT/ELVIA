-- =============================================================================
-- Migración: 20261128010000_reconcile_legacy_saved_jobs_and_profiles.sql
-- Objetivo:
--   Asegurar columnas legacy presentes en base_schema/Staging pero ausentes en
--   la instancia pre-monorepo de Producción (ELVIA LAT), necesarias antes de
--   20261130020000_qa_profiles_and_saved_jobs_fixes.sql (ORDER BY updated_at).
-- =============================================================================

ALTER TABLE public.saved_jobs
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS etapa TEXT,
  ADD COLUMN IF NOT EXISTS titulo TEXT,
  ADD COLUMN IF NOT EXISTS empresa TEXT,
  ADD COLUMN IF NOT EXISTS descripcion TEXT;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
