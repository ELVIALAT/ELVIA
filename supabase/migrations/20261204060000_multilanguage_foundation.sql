BEGIN;

-- Tenant-level language configuration (controlled by Super Admin)
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS default_locale TEXT NOT NULL DEFAULT 'es',
  ADD COLUMN IF NOT EXISTS allow_user_locale_override BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'companies_default_locale_check'
      AND conrelid = 'public.companies'::regclass
  ) THEN
    ALTER TABLE public.companies
      ADD CONSTRAINT companies_default_locale_check
      CHECK (default_locale IN ('es', 'en'));
  END IF;
END $$;

-- User-level language preference (nullable: null = inherit tenant/browser default)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS preferred_locale TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_preferred_locale_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_preferred_locale_check
      CHECK (preferred_locale IS NULL OR preferred_locale IN ('es', 'en'));
  END IF;
END $$;

-- Refresh company_portfolio view to expose tenant language settings to Super Admin
CREATE OR REPLACE VIEW public.company_portfolio WITH (security_invoker = true) AS
WITH usage AS (
  SELECT l.company_id, count(*) FILTER (WHERE l.status <> 'revoked' OR l.activated_at IS NOT NULL) AS occupied,
    count(*) FILTER (WHERE l.activated_at IS NOT NULL AND l.status <> 'revoked'
      AND coalesce(l.license_expires_at, l.activated_at + coalesce(l.license_days,90) * interval '1 day') > now()) AS activated,
    count(*) FILTER (WHERE l.activated_at IS NULL AND l.status <> 'revoked' AND l.invitation_sent_at IS NOT NULL) AS pending,
    count(*) FILTER (WHERE l.activated_at IS NOT NULL AND l.status <> 'revoked'
      AND coalesce(l.license_expires_at, l.activated_at + coalesce(l.license_days,90) * interval '1 day') <= now()) AS expired,
    count(*) FILTER (WHERE l.activated_at IS NULL AND l.status <> 'revoked' AND l.invitation_sent_at IS NULL) AS reserved,
    count(*) FILTER (WHERE l.activated_at IS NOT NULL AND l.status = 'revoked') AS revoked,
    sum(l.reassigned_count) AS reassigned
  FROM public.company_allowlist AS l GROUP BY l.company_id
)
SELECT c.id AS company_id, c.name, c.slug, c.sector, c.logo_url, c.plan, c.is_active, c.require_mfa, c.created_at,
  ct.company_id IS NOT NULL AS has_contract, ct.kam_id, ct.license_days, ct.seat_count, ct.activation_calendar_days, ct.timezone,
  coalesce(u.activated,0) AS activated, coalesce(u.pending,0) AS pending, coalesce(u.expired,0) AS expired,
  CASE WHEN ct.company_id IS NOT NULL THEN greatest(0,ct.seat_count-coalesce(u.occupied,0)) END AS available,
  coalesce(u.reserved,0) AS reserved, coalesce(u.revoked,0) AS revoked, coalesce(u.reassigned,0) AS reassigned,
  c.default_locale, c.allow_user_locale_override
FROM public.companies AS c
LEFT JOIN public.company_contracts AS ct ON ct.company_id=c.id
LEFT JOIN usage AS u ON u.company_id=c.id;

REVOKE ALL ON public.company_portfolio FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.company_portfolio TO service_role;

COMMIT;
