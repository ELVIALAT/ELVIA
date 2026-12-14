-- Ikigai 2.0: Evaluaciones objetivas MaxDiff (Best-Worst Scaling, 24 pantallas) + Arquetipo + Talent Stack WEF 2027 (Cap. 4)
-- Aislamiento estricto:
--   - authenticated solo lee/crea/actualiza/elimina SUS propios registros vía (select auth.uid()) = user_id.
--   - company_admin (HR) NO tiene acceso alguno a puntajes individuales, respuestas ni reflexiones.
--   - service_role conserva acceso administrativo estándar del proyecto.

CREATE TABLE IF NOT EXISTS public.ikigai_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  instrument_version TEXT NOT NULL DEFAULT 'ikigai_maxdiff_v2_2027'
    CHECK (char_length(trim(instrument_version)) BETWEEN 1 AND 64),
  locale TEXT NOT NULL DEFAULT 'es'
    CHECK (locale IN ('es', 'en')),
  answers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  pillar_scores_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  intersections_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  archetype TEXT NOT NULL
    CHECK (char_length(trim(archetype)) BETWEEN 1 AND 64),
  talent_stack_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  draft_reflections_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  synthesis_source TEXT NOT NULL DEFAULT 'fallback'
    CHECK (synthesis_source IN ('claude_haiku', 'fallback')),
  duration_seconds INTEGER
    CHECK (duration_seconds IS NULL OR (duration_seconds >= 0 AND duration_seconds <= 7200)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ikigai_assessments_user_created
  ON public.ikigai_assessments (user_id, created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_ikigai_assessments_updated_at'
      AND tgrelid = 'public.ikigai_assessments'::regclass
  ) THEN
    CREATE TRIGGER trg_ikigai_assessments_updated_at
      BEFORE UPDATE ON public.ikigai_assessments
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;

ALTER TABLE public.ikigai_assessments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ikigai_assessments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ikigai_assessments TO authenticated;
GRANT ALL ON TABLE public.ikigai_assessments TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ikigai_assessments' AND policyname = 'ikigai_assessments_select_own'
  ) THEN
    CREATE POLICY "ikigai_assessments_select_own"
      ON public.ikigai_assessments
      FOR SELECT
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ikigai_assessments' AND policyname = 'ikigai_assessments_insert_own'
  ) THEN
    CREATE POLICY "ikigai_assessments_insert_own"
      ON public.ikigai_assessments
      FOR INSERT
      TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ikigai_assessments' AND policyname = 'ikigai_assessments_update_own'
  ) THEN
    CREATE POLICY "ikigai_assessments_update_own"
      ON public.ikigai_assessments
      FOR UPDATE
      TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ikigai_assessments' AND policyname = 'ikigai_assessments_delete_own'
  ) THEN
    CREATE POLICY "ikigai_assessments_delete_own"
      ON public.ikigai_assessments
      FOR DELETE
      TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;
