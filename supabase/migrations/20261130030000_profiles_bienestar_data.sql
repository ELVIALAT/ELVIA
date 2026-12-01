-- ============================================================================
-- Migration: 20261130030000_profiles_bienestar_data.sql
-- Purpose:   Ensure public.profiles has bienestar_data JSONB column required by
--            /bienestar (check-ins diarios + radar semanal) and /dashboard.
--            Resolves PostgreSQL 42703 ("column profiles.bienestar_data does not exist")
--            uncovered in Pass 2 E2E QA on staging.
-- Safe:      Idempotent (ADD COLUMN IF NOT EXISTS), non-destructive.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bienestar_data JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.profiles.bienestar_data IS
  'Check-ins emocionales diarios y radar semanal del módulo Bienestar Emocional.';
