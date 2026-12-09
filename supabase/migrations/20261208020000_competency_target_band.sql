-- Competencias 2.0: Extensión aditiva para distinguir banda actual evaluada vs. banda objetivo de carrera
-- Mantiene 100% retrocompatibilidad con filas previas (target_band / target_readiness nullable).

BEGIN;

ALTER TABLE public.competency_assessments
  ADD COLUMN IF NOT EXISTS target_band TEXT
    CHECK (target_band IS NULL OR target_band IN ('ic', 'supervisor', 'manager', 'director'));

ALTER TABLE public.competency_assessments
  ADD COLUMN IF NOT EXISTS target_readiness JSONB;

COMMIT;
