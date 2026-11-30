-- Garantiza unicidad por (company_id, email) en company_invitations.
-- Requerido por tenancy.repository.js upsertInvitation(..., { onConflict: 'company_id,email' }),
-- que en bases nuevas desde migraciones fallaba con Postgres 42P10.

BEGIN;

-- 1. Limpiar posibles duplicados previos preservando la invitación más reciente.
DELETE FROM public.company_invitations a
USING public.company_invitations b
WHERE a.company_id = b.company_id
  AND a.email = b.email
  AND (
    a.created_at < b.created_at
    OR (a.created_at = b.created_at AND a.id::text < b.id::text)
  );

-- 2. Añadir constraint UNIQUE idempotente si no existe aún.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.company_invitations'::regclass
      AND conname = 'company_invitations_company_id_email_key'
  ) THEN
    ALTER TABLE public.company_invitations
      ADD CONSTRAINT company_invitations_company_id_email_key
      UNIQUE (company_id, email);
  END IF;
END;
$$;

COMMIT;
