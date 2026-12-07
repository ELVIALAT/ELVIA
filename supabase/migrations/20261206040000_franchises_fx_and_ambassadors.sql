BEGIN;

-- ============================================================================
-- MIGRATION 20261206-04: Franquicias LATAM/USA con Moneda Local + Embajadores &
-- Referidos 2.0 + Atribución de Leads (?ref=)
-- ============================================================================

-- 1. Franquicias: moneda local, ciudad y rangos en moneda local
ALTER TABLE public.franchises
  ADD COLUMN IF NOT EXISTS currency_code text NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS city text NULL,
  ADD COLUMN IF NOT EXISTS investment_min_local numeric(14,2) NULL,
  ADD COLUMN IF NOT EXISTS investment_max_local numeric(14,2) NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'franchises_currency_code_check'
      AND conrelid = 'public.franchises'::regclass
  ) THEN
    ALTER TABLE public.franchises
      ADD CONSTRAINT franchises_currency_code_check
      CHECK (currency_code ~ '^[A-Z]{3}$');
  END IF;
END $$;

UPDATE public.franchises
   SET investment_min_local = investment_min_usd,
       investment_max_local = investment_max_usd,
       currency_code = COALESCE(NULLIF(currency_code, ''), 'USD')
 WHERE investment_min_local IS NULL
   AND investment_min_usd IS NOT NULL;

-- 2. Referidos y Embajadores externos en company_referrals
ALTER TABLE public.company_referrals
  ALTER COLUMN referrer_company_id DROP NOT NULL;

DO $$
DECLARE
  v_conname text;
BEGIN
  FOR v_conname IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'public.company_referrals'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%bonus_seats%'
  LOOP
    EXECUTE format('ALTER TABLE public.company_referrals DROP CONSTRAINT IF EXISTS %I', v_conname);
  END LOOP;
END $$;

ALTER TABLE public.company_referrals
  DROP CONSTRAINT IF EXISTS company_referrals_not_self;

ALTER TABLE public.company_referrals
  ADD COLUMN IF NOT EXISTS referrer_type text NOT NULL DEFAULT 'hr_champion',
  ADD COLUMN IF NOT EXISTS referrer_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referrer_phone text NULL,
  ADD COLUMN IF NOT EXISTS reward_preference text NOT NULL DEFAULT 'seats',
  ADD COLUMN IF NOT EXISTS commission_pct numeric(5,2) NULL,
  ADD COLUMN IF NOT EXISTS referred_seats_estimate integer NULL,
  ADD COLUMN IF NOT EXISTS leads_count integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_bonus_seats_range_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_bonus_seats_range_check
      CHECK (bonus_seats BETWEEN 0 AND 500);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_not_self'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_not_self
      CHECK (referred_company_id IS NULL OR referrer_company_id IS NULL OR referred_company_id <> referrer_company_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_referrer_type_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_referrer_type_check
      CHECK (referrer_type IN ('hr_champion', 'ambassador'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_referrer_phone_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_referrer_phone_check
      CHECK (referrer_phone IS NULL OR char_length(referrer_phone) <= 40);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_reward_preference_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_reward_preference_check
      CHECK (reward_preference IN ('seats', 'commission_pct'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_commission_pct_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_commission_pct_check
      CHECK (commission_pct IS NULL OR (commission_pct >= 0 AND commission_pct <= 50));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_referred_seats_est_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_referred_seats_est_check
      CHECK (referred_seats_estimate IS NULL OR (referred_seats_estimate >= 1 AND referred_seats_estimate <= 100000));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_leads_count_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_leads_count_check
      CHECK (leads_count >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_referrals_type_company_check'
      AND conrelid = 'public.company_referrals'::regclass
  ) THEN
    ALTER TABLE public.company_referrals
      ADD CONSTRAINT company_referrals_type_company_check
      CHECK (referrer_type = 'ambassador' OR referrer_company_id IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS company_referrals_code_upper_idx
  ON public.company_referrals (upper(code));

-- 3. Actualizar RPC approve_company_referral para soportar Embajadores y % comisión
CREATE OR REPLACE FUNCTION public.approve_company_referral(
  p_referral_id uuid,
  p_actor_id uuid
)
RETURNS public.company_referrals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref public.company_referrals%ROWTYPE;
  v_contract public.company_contracts%ROWTYPE;
BEGIN
  SELECT * INTO v_ref
  FROM public.company_referrals
  WHERE id = p_referral_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'referral_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_ref.status = 'rewarded' THEN
    RAISE EXCEPTION 'referral_already_rewarded' USING ERRCODE = 'P0001';
  END IF;

  IF v_ref.status = 'revoked' THEN
    RAISE EXCEPTION 'referral_revoked' USING ERRCODE = 'P0001';
  END IF;

  IF v_ref.referred_company_id IS NULL THEN
    RAISE EXCEPTION 'referral_missing_target_company' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.company_referrals cr
    WHERE cr.referred_company_id = v_ref.referred_company_id
      AND cr.status = 'rewarded'
      AND cr.id <> v_ref.id
  ) THEN
    RAISE EXCEPTION 'referred_company_already_rewarded' USING ERRCODE = 'P0001';
  END IF;

  IF v_ref.referrer_company_id IS NOT NULL
     AND COALESCE(v_ref.reward_preference, 'seats') = 'seats'
     AND COALESCE(v_ref.bonus_seats, 0) > 0 THEN
    SELECT * INTO v_contract
    FROM public.company_contracts
    WHERE company_id = v_ref.referrer_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'referrer_contract_missing' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.company_contracts
       SET seat_count = seat_count + v_ref.bonus_seats,
           bonus_seats = bonus_seats + v_ref.bonus_seats
     WHERE company_id = v_ref.referrer_company_id;
  END IF;

  UPDATE public.company_referrals
     SET status = 'rewarded',
         approved_by = p_actor_id,
         rewarded_at = now()
   WHERE id = p_referral_id
   RETURNING * INTO v_ref;

  RETURN v_ref;
END $$;

REVOKE ALL ON FUNCTION public.approve_company_referral(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_company_referral(uuid, uuid) TO service_role;

-- 4. RPC atómica para incrementar leads recibidos desde landing ?ref=
CREATE OR REPLACE FUNCTION public.increment_referral_lead_count(
  p_code text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_code IS NULL OR btrim(p_code) = '' THEN
    RETURN NULL;
  END IF;

  UPDATE public.company_referrals
     SET leads_count = leads_count + 1
   WHERE upper(code) = upper(btrim(p_code))
     AND status IN ('active', 'pending_approval')
   RETURNING id INTO v_id;

  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.increment_referral_lead_count(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_referral_lead_count(text) TO service_role;

-- 5. Atribución de código de referido en marketing_b2b_leads
ALTER TABLE public.marketing_b2b_leads
  ADD COLUMN IF NOT EXISTS referral_code text NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'marketing_b2b_leads_referral_code_check'
      AND conrelid = 'public.marketing_b2b_leads'::regclass
  ) THEN
    ALTER TABLE public.marketing_b2b_leads
      ADD CONSTRAINT marketing_b2b_leads_referral_code_check
      CHECK (referral_code IS NULL OR char_length(referral_code) <= 40);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS marketing_b2b_leads_referral_code_idx
  ON public.marketing_b2b_leads (referral_code)
  WHERE referral_code IS NOT NULL;

COMMIT;
