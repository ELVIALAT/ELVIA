BEGIN;

-- ============================================================================
-- MIGRATION 20261204-05: SECURITY DEFINER en RPCs de operación de licencias B2B
--
-- Causa raíz:
--   reserve_company_license y activate_company_license consultan auth.users para
--   validar elegibilidad y confirmación de correo, pero fueron creadas como
--   SECURITY INVOKER. En Supabase PostgreSQL, el rol service_role de PostgREST
--   no tiene SELECT directo sobre auth.users, provocando error 42501
--   ("permission denied for table users") y el mensaje "No se pudo consultar el programa."
--
-- Solución:
--   Definir las tres funciones con SECURITY DEFINER y search_path = '' estricto,
--   manteniendo REVOKE ALL para PUBLIC/anon/authenticated y GRANT EXECUTE
--   exclusivamente a service_role.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.reserve_company_license(
  p_company uuid,
  p_admin uuid,
  p_email text,
  p_nombre text,
  p_apellido text,
  p_replace uuid DEFAULT NULL,
  p_area text DEFAULT NULL
)
RETURNS public.company_allowlist
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c public.company_contracts%ROWTYPE;
  r public.company_allowlist%ROWTYPE;
  old_row public.company_allowlist%ROWTYPE;
  recipient text := lower(trim(p_email));
  clean_area text := nullif(trim(coalesce(p_area, '')), '');
  v_actor uuid := (SELECT id FROM public.profiles WHERE id = p_admin);
BEGIN
  PERFORM 1 FROM public.companies WHERE id = p_company AND is_active FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'company_inactive' USING ERRCODE = 'P0001'; END IF;

  SELECT * INTO STRICT c FROM public.company_contracts WHERE company_id = p_company;

  IF EXISTS (
    SELECT FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    LEFT JOIN public.administrators a ON a.id = u.id
    WHERE lower(u.email) = recipient
      AND (
        a.id IS NOT NULL
        OR p.is_admin
        OR p.suspended
        OR p.role IN ('super_admin', 'company_admin')
        OR (p.company_id IS NOT NULL AND p.company_id <> p_company)
      )
  ) THEN
    RAISE EXCEPTION 'recipient_ineligible' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO r FROM public.company_allowlist WHERE company_id = p_company AND lower(email) = recipient FOR UPDATE;
  IF r.activated_at IS NOT NULL OR r.status = 'activated' THEN RAISE EXCEPTION 'license_used'; END IF;

  IF p_replace IS NOT NULL THEN
    SELECT * INTO STRICT old_row FROM public.company_allowlist WHERE company_id = p_company AND id = p_replace FOR UPDATE;
    IF old_row.activated_at IS NOT NULL OR old_row.status <> 'pending' OR old_row.activation_deadline IS NULL
      OR old_row.activation_deadline > now() OR r.id IS NOT NULL THEN
      RAISE EXCEPTION 'cannot_reassign';
    END IF;
    UPDATE public.company_allowlist
       SET status = 'revoked',
           revoked_at = now(),
           revoked_by = v_actor,
           invitation_generation = NULL
     WHERE id = p_replace AND company_id = p_company;
  ELSIF r.id IS NOT NULL AND r.status = 'pending' AND r.invitation_generation IS NOT NULL THEN
    RETURN r;
  END IF;

  IF r.id IS NOT NULL AND r.status = 'revoked' THEN RAISE EXCEPTION 'recipient_revoked'; END IF;

  IF r.id IS NULL THEN
    INSERT INTO public.company_allowlist(
      company_id, email, nombre, apellido, area, added_by, invitation_generation,
      license_days, activation_days, invitation_timezone, delivery_status, reassigned_count
    )
    VALUES(
      p_company, recipient, p_nombre, p_apellido, clean_area, v_actor, gen_random_uuid(),
      c.license_days, c.activation_calendar_days, c.timezone, 'queued',
      CASE WHEN p_replace IS NULL THEN 0 ELSE 1 END
    )
    RETURNING * INTO r;
  ELSE
    UPDATE public.company_allowlist
       SET nombre = coalesce(nullif(trim(coalesce(p_nombre, '')), ''), nombre),
           apellido = coalesce(nullif(trim(coalesce(p_apellido, '')), ''), apellido),
           area = coalesce(clean_area, area),
           license_days = coalesce(license_days, c.license_days),
           invitation_generation = gen_random_uuid(),
           activation_days = c.activation_calendar_days,
           invitation_timezone = c.timezone,
           delivery_status = 'queued'
     WHERE company_id = p_company AND id = r.id
     RETURNING * INTO r;
  END IF;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.record_company_invitation_sent(p_company uuid, p_id uuid, p_generation uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.company_allowlist
     SET delivery_status = 'sent',
         invitation_sent_at = now(),
         activation_deadline = ((now() AT TIME ZONE invitation_timezone) + make_interval(days => activation_days)) AT TIME ZONE invitation_timezone
   WHERE id = p_id
     AND company_id = p_company
     AND invitation_generation = p_generation
     AND status = 'pending'
     AND invitation_sent_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.activate_company_license(p_company uuid, p_id uuid, p_generation uuid, p_user uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  r public.company_allowlist%ROWTYPE;
  p public.profiles%ROWTYPE;
  expires timestamptz;
BEGIN
  PERFORM 1 FROM public.companies WHERE id = p_company AND is_active FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'company_inactive'; END IF;

  SELECT * INTO STRICT r FROM public.company_allowlist
   WHERE company_id = p_company AND id = p_id AND invitation_generation = p_generation
   FOR UPDATE;

  SELECT * INTO STRICT p FROM public.profiles WHERE id = p_user FOR UPDATE;

  IF p.suspended OR p.is_admin OR p.role IN ('super_admin', 'company_admin')
     OR EXISTS(SELECT FROM public.administrators WHERE id = p_user)
     OR NOT EXISTS(SELECT FROM auth.users WHERE id = p_user AND lower(email) = lower(r.email) AND email_confirmed_at IS NOT NULL)
     OR (p.company_id IS NOT NULL AND p.company_id <> p_company) THEN
    RAISE EXCEPTION 'recipient_ineligible';
  END IF;

  IF r.status = 'activated' AND r.activated_user_id = p_user THEN RETURN; END IF;

  IF r.status <> 'pending' OR r.delivery_status IS DISTINCT FROM 'sent' OR r.activation_deadline IS NULL
     OR r.activation_deadline <= now() THEN
    RAISE EXCEPTION 'invitation_expired';
  END IF;

  expires := now() + make_interval(days => coalesce(r.license_days, 90));

  UPDATE public.company_allowlist
     SET status = 'activated',
         activated_user_id = p_user,
         activated_at = now(),
         license_expires_at = expires
   WHERE company_id = p_company AND id = r.id;

  UPDATE public.profiles
     SET company_id = p_company,
         plan = 'pro',
         plan_expires_at = expires,
         nombre1 = coalesce(nullif(nombre1, ''), r.nombre),
         apellido1 = coalesce(nullif(apellido1, ''), r.apellido),
         pii_consent_at = now(),
         pii_consent_version = '2026-05-26-v1'
   WHERE id = p_user;
END $$;

REVOKE ALL ON FUNCTION public.reserve_company_license(uuid, uuid, text, text, text, uuid, text),
  public.record_company_invitation_sent(uuid, uuid, uuid),
  public.activate_company_license(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_company_license(uuid, uuid, text, text, text, uuid, text),
  public.record_company_invitation_sent(uuid, uuid, uuid),
  public.activate_company_license(uuid, uuid, uuid, uuid)
  TO service_role;

COMMIT;
