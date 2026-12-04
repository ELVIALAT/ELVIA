BEGIN;

-- 1. Permitir a supabase_auth_admin ejecutar el trigger de alta interna sin abrirlo a anon/authenticated,
--    y hacerlo idempotente frente a upsert explícito desde el servicio.
CREATE OR REPLACE FUNCTION public.provision_internal_staff() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.administrators(id, email, nombre, role, is_active)
  VALUES (
    NEW.id,
    lower(NEW.email),
    NEW.raw_app_meta_data->>'elvia_staff_name',
    NEW.raw_app_meta_data->>'elvia_staff_role',
    true
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        nombre = EXCLUDED.nombre,
        role = EXCLUDED.role,
        is_active = true;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.provision_internal_staff() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_internal_staff() TO supabase_auth_admin, postgres, service_role;

-- 2. Corregir FK added_by / revoked_by cuando opera un Super Admin de public.administrators sin fila en public.profiles,
--    y soportar campo opcional area (departamento / área).
DROP FUNCTION IF EXISTS public.reserve_company_license(uuid, uuid, text, text, text, uuid);

CREATE FUNCTION public.reserve_company_license(
  p_company uuid,
  p_admin uuid,
  p_email text,
  p_nombre text,
  p_apellido text,
  p_replace uuid DEFAULT NULL,
  p_area text DEFAULT NULL
)
RETURNS public.company_allowlist LANGUAGE plpgsql SET search_path = '' AS $$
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

REVOKE ALL ON FUNCTION public.reserve_company_license(uuid, uuid, text, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_company_license(uuid, uuid, text, text, text, uuid, text) TO service_role;

-- 3. Exponer require_mfa en company_portfolio para configuración sin fricción desde Super Admin.
DROP VIEW IF EXISTS public.company_portfolio;
CREATE VIEW public.company_portfolio WITH (security_invoker = true) AS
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
SELECT c.id AS company_id, c.name, c.slug, c.sector, c.logo_url, c.plan, c.is_active, c.require_mfa, c.created_at,
  ct.company_id IS NOT NULL AS has_contract, ct.kam_id, ct.license_days, ct.seat_count, ct.activation_calendar_days, ct.timezone,
  coalesce(u.activated, 0) AS activated, coalesce(u.pending, 0) AS pending, coalesce(u.expired, 0) AS expired,
  CASE WHEN ct.company_id IS NOT NULL THEN greatest(0, ct.seat_count - coalesce(u.occupied, 0)) END AS available,
  coalesce(u.reserved, 0) AS reserved, coalesce(u.revoked, 0) AS revoked, coalesce(u.reassigned, 0) AS reassigned
FROM public.companies AS c
LEFT JOIN public.company_contracts AS ct ON ct.company_id = c.id
LEFT JOIN usage AS u ON u.company_id = c.id;

REVOKE ALL ON public.company_portfolio FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.company_portfolio TO service_role;

COMMIT;
