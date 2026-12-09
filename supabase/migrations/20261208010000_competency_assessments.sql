-- Competencias 2.0: Evaluaciones objetivas por banda de perfil alineadas a WEF Future of Jobs 2027 (Caps. 3-5)
-- Aislamiento estricto:
--   - authenticated solo lee/crea/actualiza/elimina SUS propios registros vía (select auth.uid()) = user_id.
--   - company_admin (HR) NO tiene acceso alguno a puntajes individuales ni respuestas.
--   - service_role conserva acceso administrativo estándar del proyecto.

BEGIN;

CREATE TABLE IF NOT EXISTS public.competency_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  band TEXT NOT NULL
    CHECK (band IN ('ic', 'supervisor', 'manager', 'director')),
  instrument_version TEXT NOT NULL DEFAULT 'wef2027-v1'
    CHECK (char_length(trim(instrument_version)) BETWEEN 1 AND 64),
  locale TEXT NOT NULL DEFAULT 'es'
    CHECK (locale IN ('es', 'en')),
  overall_fit_pct SMALLINT NOT NULL
    CHECK (overall_fit_pct BETWEEN 0 AND 100),
  human_cognitive_avg NUMERIC(4,2) NOT NULL
    CHECK (human_cognitive_avg BETWEEN 0 AND 10),
  ai_data_avg NUMERIC(4,2) NOT NULL
    CHECK (ai_data_avg BETWEEN 0 AND 10),
  scores JSONB NOT NULL,
  answers JSONB NOT NULL,
  verified_power_skills TEXT[] NOT NULL DEFAULT '{}',
  ai_synthesis JSONB,
  synthesis_source TEXT NOT NULL DEFAULT 'ai'
    CHECK (synthesis_source IN ('ai', 'fallback')),
  duration_seconds INTEGER
    CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_competency_assessments_user_created
  ON public.competency_assessments (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_competency_assessments_updated_at ON public.competency_assessments;
CREATE TRIGGER trg_competency_assessments_updated_at
  BEFORE UPDATE ON public.competency_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.competency_assessments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.competency_assessments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.competency_assessments TO authenticated;
GRANT ALL ON public.competency_assessments TO service_role;

DROP POLICY IF EXISTS "competency_assessments_select_own" ON public.competency_assessments;
CREATE POLICY "competency_assessments_select_own"
  ON public.competency_assessments
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "competency_assessments_insert_own" ON public.competency_assessments;
CREATE POLICY "competency_assessments_insert_own"
  ON public.competency_assessments
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "competency_assessments_update_own" ON public.competency_assessments;
CREATE POLICY "competency_assessments_update_own"
  ON public.competency_assessments
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "competency_assessments_delete_own" ON public.competency_assessments;
CREATE POLICY "competency_assessments_delete_own"
  ON public.competency_assessments
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

COMMIT;
