-- Mi Semana Viva + Checklist de Brechas + Opt-out de Resumen Semanal (PR #78)
-- Aislamiento estricto:
--   - competency_action_progress y weekly_plan_checkins solo accesibles al propio participante vía (select auth.uid()) = user_id.
--   - Cero acceso HR a puntajes, acciones o check-ins individuales.

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS weekly_digest_opt_out BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS weekly_digest_last_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.competency_action_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.competency_assessments(id) ON DELETE CASCADE,
  competency_id TEXT NOT NULL
    CHECK (char_length(trim(competency_id)) BETWEEN 1 AND 80),
  action_key TEXT NOT NULL
    CHECK (action_key IN ('action_0', 'action_1', 'action_2', 'star_sim')),
  completed BOOLEAN NOT NULL DEFAULT false,
  evidence_note TEXT
    CHECK (evidence_note IS NULL OR char_length(evidence_note) <= 400),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT competency_action_progress_unique UNIQUE (user_id, assessment_id, competency_id, action_key)
);

CREATE INDEX IF NOT EXISTS idx_competency_action_progress_user_assessment
  ON public.competency_action_progress (user_id, assessment_id);

DROP TRIGGER IF EXISTS trg_competency_action_progress_updated_at ON public.competency_action_progress;
CREATE TRIGGER trg_competency_action_progress_updated_at
  BEFORE UPDATE ON public.competency_action_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.competency_action_progress ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.competency_action_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.competency_action_progress TO authenticated;
GRANT ALL ON public.competency_action_progress TO service_role;

DROP POLICY IF EXISTS "competency_action_progress_select_own" ON public.competency_action_progress;
CREATE POLICY "competency_action_progress_select_own"
  ON public.competency_action_progress
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "competency_action_progress_insert_own" ON public.competency_action_progress;
CREATE POLICY "competency_action_progress_insert_own"
  ON public.competency_action_progress
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "competency_action_progress_update_own" ON public.competency_action_progress;
CREATE POLICY "competency_action_progress_update_own"
  ON public.competency_action_progress
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "competency_action_progress_delete_own" ON public.competency_action_progress;
CREATE POLICY "competency_action_progress_delete_own"
  ON public.competency_action_progress
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE TABLE IF NOT EXISTS public.weekly_plan_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_key TEXT NOT NULL
    CHECK (week_key ~ '^\d{4}-W\d{2}$'),
  slot_key TEXT NOT NULL
    CHECK (char_length(trim(slot_key)) BETWEEN 1 AND 80),
  category TEXT NOT NULL
    CHECK (category IN ('gap_focus', 'job_search', 'cv_linkedin')),
  competency_id TEXT
    CHECK (competency_id IS NULL OR char_length(trim(competency_id)) <= 80),
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT weekly_plan_checkins_unique UNIQUE (user_id, week_key, slot_key)
);

CREATE INDEX IF NOT EXISTS idx_weekly_plan_checkins_user_week
  ON public.weekly_plan_checkins (user_id, week_key);

DROP TRIGGER IF EXISTS trg_weekly_plan_checkins_updated_at ON public.weekly_plan_checkins;
CREATE TRIGGER trg_weekly_plan_checkins_updated_at
  BEFORE UPDATE ON public.weekly_plan_checkins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.weekly_plan_checkins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.weekly_plan_checkins FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_plan_checkins TO authenticated;
GRANT ALL ON public.weekly_plan_checkins TO service_role;

DROP POLICY IF EXISTS "weekly_plan_checkins_select_own" ON public.weekly_plan_checkins;
CREATE POLICY "weekly_plan_checkins_select_own"
  ON public.weekly_plan_checkins
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "weekly_plan_checkins_insert_own" ON public.weekly_plan_checkins;
CREATE POLICY "weekly_plan_checkins_insert_own"
  ON public.weekly_plan_checkins
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "weekly_plan_checkins_update_own" ON public.weekly_plan_checkins;
CREATE POLICY "weekly_plan_checkins_update_own"
  ON public.weekly_plan_checkins
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "weekly_plan_checkins_delete_own" ON public.weekly_plan_checkins;
CREATE POLICY "weekly_plan_checkins_delete_own"
  ON public.weekly_plan_checkins
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

COMMIT;
