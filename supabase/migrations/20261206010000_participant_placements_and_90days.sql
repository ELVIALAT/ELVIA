-- Recolocación de participantes ("¡Ya conseguí empleo!"), Diploma, Encuesta Final y Beneficio ELVIA 90Days
-- Aislamiento estricto:
--   - authenticated solo lee/crea/actualiza SU propio registro vía (select auth.uid()) = user_id.
--   - company_admin (HR) NO tiene acceso a filas individuales ni a salario/nueva empresa/cargo.
--   - service_role administra agregados anonimizados para HR y seguimiento interno KAM/Customer Success.

BEGIN;

CREATE TABLE IF NOT EXISTS public.participant_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  outcome_type TEXT NOT NULL DEFAULT 'employment'
    CHECK (outcome_type IN ('employment', 'consulting', 'entrepreneurship')),
  new_company TEXT NOT NULL
    CHECK (char_length(trim(new_company)) BETWEEN 1 AND 200),
  new_role TEXT NOT NULL
    CHECK (char_length(trim(new_role)) BETWEEN 1 AND 200),
  city TEXT NOT NULL
    CHECK (char_length(trim(city)) BETWEEN 1 AND 120),
  country TEXT
    CHECK (country IS NULL OR char_length(trim(country)) <= 80),
  work_modality TEXT NOT NULL DEFAULT 'hybrid'
    CHECK (work_modality IN ('onsite', 'hybrid', 'remote')),
  start_date DATE NOT NULL,
  currency TEXT NOT NULL DEFAULT 'MXN'
    CHECK (char_length(trim(currency)) BETWEEN 3 AND 6),
  base_salary NUMERIC(14,2)
    CHECK (base_salary IS NULL OR base_salary >= 0),
  salary_period TEXT NOT NULL DEFAULT 'monthly'
    CHECK (salary_period IN ('monthly', 'annual')),
  bonus_variable NUMERIC(14,2)
    CHECK (bonus_variable IS NULL OR bonus_variable >= 0),
  benefits_summary TEXT
    CHECK (benefits_summary IS NULL OR char_length(benefits_summary) <= 1500),
  discovery_channel TEXT
    CHECK (discovery_channel IS NULL OR discovery_channel IN ('elvia', 'linkedin', 'headhunter', 'network', 'job_board', 'other')),
  share_name_with_hr BOOLEAN NOT NULL DEFAULT true,
  days_in_program INTEGER
    CHECK (days_in_program IS NULL OR days_in_program >= 0),
  satisfaction_score SMALLINT
    CHECK (satisfaction_score IS NULL OR satisfaction_score BETWEEN 1 AND 5),
  nps_score SMALLINT
    CHECK (nps_score IS NULL OR nps_score BETWEEN 0 AND 10),
  satisfaction_comment TEXT
    CHECK (satisfaction_comment IS NULL OR char_length(satisfaction_comment) <= 1500),
  interested_in_90days BOOLEAN NOT NULL DEFAULT false,
  ninety_days_interest_at TIMESTAMPTZ,
  ninety_days_promo_code TEXT
    CHECK (ninety_days_promo_code IS NULL OR char_length(ninety_days_promo_code) <= 40),
  diploma_sent_at TIMESTAMPTZ,
  hr_notified_at TIMESTAMPTZ,
  internal_notified_at TIMESTAMPTZ,
  ninety_days_notified_at TIMESTAMPTZ,
  source_saved_job_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT participant_placements_user_unique UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_participant_placements_company_created
  ON public.participant_placements (company_id, created_at DESC)
  WHERE company_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_participant_placements_90days
  ON public.participant_placements (interested_in_90days, created_at DESC)
  WHERE interested_in_90days = true;

DROP TRIGGER IF EXISTS trg_participant_placements_updated_at ON public.participant_placements;
CREATE TRIGGER trg_participant_placements_updated_at
  BEFORE UPDATE ON public.participant_placements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.participant_placements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.participant_placements FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.participant_placements TO authenticated;
GRANT ALL ON public.participant_placements TO service_role;

DROP POLICY IF EXISTS "participant_placements_select_own" ON public.participant_placements;
CREATE POLICY "participant_placements_select_own"
  ON public.participant_placements
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "participant_placements_insert_own" ON public.participant_placements;
CREATE POLICY "participant_placements_insert_own"
  ON public.participant_placements
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "participant_placements_update_own" ON public.participant_placements;
CREATE POLICY "participant_placements_update_own"
  ON public.participant_placements
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

COMMIT;
