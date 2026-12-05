BEGIN;

-- 1. Vigencia contractual y cupos de cortesía por referidos en company_contracts
ALTER TABLE public.company_contracts
  ADD COLUMN IF NOT EXISTS contract_starts_on date NULL,
  ADD COLUMN IF NOT EXISTS contract_ends_on date NULL,
  ADD COLUMN IF NOT EXISTS bonus_seats integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_contracts_bonus_seats_check'
      AND conrelid = 'public.company_contracts'::regclass
  ) THEN
    ALTER TABLE public.company_contracts
      ADD CONSTRAINT company_contracts_bonus_seats_check CHECK (bonus_seats >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_contracts_dates_check'
      AND conrelid = 'public.company_contracts'::regclass
  ) THEN
    ALTER TABLE public.company_contracts
      ADD CONSTRAINT company_contracts_dates_check
      CHECK (contract_ends_on IS NULL OR contract_starts_on IS NULL OR contract_ends_on >= contract_starts_on);
  END IF;
END $$;

-- 2. Actualizar vista company_portfolio conservando orden exacto de columnas previas y agregando las nuevas al final
CREATE OR REPLACE VIEW public.company_portfolio WITH (security_invoker = true) AS
WITH usage AS (
  SELECT l.company_id,
    count(*) FILTER (WHERE l.status <> 'revoked' OR l.activated_at IS NOT NULL) AS occupied,
    count(*) FILTER (WHERE l.activated_at IS NOT NULL AND l.status <> 'revoked'
      AND coalesce(l.license_expires_at, l.activated_at + coalesce(l.license_days, 90) * interval '1 day') > now()) AS activated,
    count(*) FILTER (WHERE l.activated_at IS NULL AND l.status <> 'revoked' AND l.invitation_sent_at IS NOT NULL) AS pending,
    count(*) FILTER (WHERE l.activated_at IS NOT NULL AND l.status <> 'revoked'
      AND coalesce(l.license_expires_at, l.activated_at + coalesce(l.license_days, 90) * interval '1 day') <= now()) AS expired,
    count(*) FILTER (WHERE l.activated_at IS NULL AND l.status <> 'revoked' AND l.invitation_sent_at IS NULL) AS reserved,
    count(*) FILTER (WHERE l.activated_at IS NOT NULL AND l.status = 'revoked') AS revoked,
    sum(l.reassigned_count) AS reassigned
  FROM public.company_allowlist AS l
  GROUP BY l.company_id
)
SELECT
  c.id AS company_id,
  c.name,
  c.slug,
  c.sector,
  c.logo_url,
  c.plan,
  c.is_active,
  c.require_mfa,
  c.created_at,
  ct.company_id IS NOT NULL AS has_contract,
  ct.kam_id,
  ct.license_days,
  ct.seat_count,
  ct.activation_calendar_days,
  ct.timezone,
  coalesce(u.activated, 0) AS activated,
  coalesce(u.pending, 0) AS pending,
  coalesce(u.expired, 0) AS expired,
  CASE WHEN ct.company_id IS NOT NULL THEN greatest(0, ct.seat_count - coalesce(u.occupied, 0)) END AS available,
  coalesce(u.reserved, 0) AS reserved,
  coalesce(u.revoked, 0) AS revoked,
  coalesce(u.reassigned, 0) AS reassigned,
  c.default_locale,
  c.allow_user_locale_override,
  ct.contract_starts_on,
  ct.contract_ends_on,
  coalesce(ct.bonus_seats, 0) AS bonus_seats
FROM public.companies AS c
LEFT JOIN public.company_contracts AS ct ON ct.company_id = c.id
LEFT JOIN usage AS u ON u.company_id = c.id;

REVOKE ALL ON public.company_portfolio FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.company_portfolio TO service_role;

-- 3. Programa de Referidos B2B ("HR Champions")
CREATE TABLE IF NOT EXISTS public.company_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  referrer_company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  referrer_contact_name text NOT NULL,
  referrer_contact_email text NULL,
  bonus_seats integer NOT NULL DEFAULT 5 CHECK (bonus_seats BETWEEN 1 AND 500),
  referred_company_id uuid NULL REFERENCES public.companies(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_approval', 'rewarded', 'revoked')),
  notes text NULL,
  created_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  approved_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  rewarded_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_referrals_not_self CHECK (referred_company_id IS NULL OR referred_company_id <> referrer_company_id)
);

CREATE INDEX IF NOT EXISTS company_referrals_referrer_idx ON public.company_referrals (referrer_company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS company_referrals_status_idx ON public.company_referrals (status, created_at DESC);

ALTER TABLE public.company_referrals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_referrals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.company_referrals TO service_role;

-- 4. RPC transaccional para acreditar cupos de referido al contrato referente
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

COMMIT;
