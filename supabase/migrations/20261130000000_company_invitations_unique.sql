-- Garantiza unicidad por (company_id, email) case-insensitive en company_invitations.
-- Requerido por tenancy.repository.js upsertInvitation(..., { onConflict: 'company_id,email' }),
-- que en bases nuevas desde migraciones fallaba con Postgres 42P10.

BEGIN;

-- 1. Deduplicar por (company_id, lower(trim(email))), priorizando invitaciones ya aceptadas
--    (preserva historial de aceptación) y luego la invitación más reciente.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY company_id, lower(trim(email))
      ORDER BY
        CASE WHEN status = 'accepted' THEN 0 ELSE 1 END ASC,
        created_at DESC NULLS LAST,
        id DESC
    ) AS rn
  FROM public.company_invitations
)
DELETE FROM public.company_invitations
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

-- 2. Normalizar emails restantes a minúsculas sin espacios.
UPDATE public.company_invitations
SET email = lower(trim(email))
WHERE email IS NOT NULL AND email <> lower(trim(email));

-- 3. Añadir constraint UNIQUE (company_id, email) requerida por ON CONFLICT (company_id, email).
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

-- 4. Defensa adicional case-insensitive ante futuras inserciones sin normalizar.
CREATE UNIQUE INDEX IF NOT EXISTS idx_company_invitations_company_lower_email
  ON public.company_invitations (company_id, lower(email));

COMMIT;
