BEGIN;

-- ============================================================================
-- MIGRATION 20261205-04: Hardening de Referidos B2B y Consistencia de Bonus Seats
--
-- Remediación auditoría @claude PR #51 (M3, M4):
--   1. Garantiza en BD que `company_contracts.seat_count >= bonus_seats` para
--      impedir que una edición manual reduzca el pool total por debajo de los
--      cupos de cortesía ya acreditados.
--   2. Añade índice único parcial sobre `company_referrals (referred_company_id)`
--      cuando `status = 'rewarded'` para impedir acreditar múltiples bonos por
--      la misma empresa referida.
--   3. Refuerza `public.approve_company_referral(uuid, uuid)` verificando que
--      la empresa referida no haya sido premiada previamente (`referred_company_already_rewarded`).
-- ============================================================================

ALTER TABLE public.company_contracts
  DROP CONSTRAINT IF EXISTS company_contracts_seat_count_covers_bonus;

ALTER TABLE public.company_contracts
  ADD CONSTRAINT company_contracts_seat_count_covers_bonus
  CHECK (seat_count >= bonus_seats);

CREATE UNIQUE INDEX IF NOT EXISTS company_referrals_unique_rewarded_target_idx
  ON public.company_referrals (referred_company_id)
  WHERE status = 'rewarded' AND referred_company_id IS NOT NULL;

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
