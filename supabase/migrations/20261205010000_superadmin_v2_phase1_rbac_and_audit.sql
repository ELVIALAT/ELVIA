BEGIN;

-- 1. Ampliar roles soportados en public.administrators y trigger de provisión interna.
ALTER TABLE public.administrators DROP CONSTRAINT IF EXISTS administrators_role_check;
ALTER TABLE public.administrators ADD CONSTRAINT administrators_role_check
  CHECK (role IN ('super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance', 'billing', 'auditor'));

CREATE OR REPLACE FUNCTION public.provision_internal_staff() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.administrators(id, email, nombre, role, is_active)
  VALUES (
    NEW.id,
    lower(NEW.email),
    coalesce(nullif(trim(NEW.raw_app_meta_data->>'elvia_staff_name'), ''), split_part(lower(NEW.email), '@', 1)),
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

DROP TRIGGER IF EXISTS provision_internal_staff ON auth.users;
CREATE TRIGGER provision_internal_staff
  AFTER INSERT ON auth.users
  FOR EACH ROW
  WHEN (NEW.raw_app_meta_data->>'elvia_staff_role' IN ('super_admin', 'kam', 'customer_success', 'support', 'marketing', 'finance'))
  EXECUTE FUNCTION public.provision_internal_staff();

-- 2. Permitir responsables activos con rol kam, customer_success, support o super_admin en contratos.
CREATE OR REPLACE FUNCTION public.validate_company_contract() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.companies WHERE id = NEW.company_id FOR NO KEY UPDATE;
  IF NOT EXISTS (
    SELECT 1 FROM public.administrators
    WHERE id = NEW.kam_id
      AND is_active
      AND role IN ('super_admin', 'kam', 'customer_success', 'support')
  ) THEN
    RAISE EXCEPTION 'Responsable no disponible' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.timezone) THEN
    RAISE EXCEPTION 'Zona horaria inválida' USING ERRCODE = '23514';
  END IF;
  IF NEW.seat_count < (
    SELECT count(*) FROM public.company_allowlist
    WHERE company_id = NEW.company_id
      AND (status <> 'revoked' OR activated_at IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Los cupos no cubren las licencias ocupadas' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

-- 3. Tabla unificada e inmutable de auditoría (estándar SOC 2 / ISO 27001).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.platform_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid NULL,
  actor_role text NULL,
  company_id uuid NULL REFERENCES public.companies(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('auth', 'team', 'tenant', 'license', 'support', 'marketing', 'config', 'export', 'finance', 'security')),
  action text NOT NULL,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  target_type text NULL,
  target_id text NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  http_method text NULL,
  http_path text NULL,
  status_code integer NULL,
  ip_hash text NULL
);

CREATE INDEX IF NOT EXISTS platform_audit_logs_created_idx ON public.platform_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS platform_audit_logs_company_idx ON public.platform_audit_logs (company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_audit_logs_category_idx ON public.platform_audit_logs (category, created_at DESC);
CREATE INDEX IF NOT EXISTS platform_audit_logs_severity_idx ON public.platform_audit_logs (severity, created_at DESC);

ALTER TABLE public.platform_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.platform_audit_logs TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_platform_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'platform_audit_logs is append-only and cannot be modified or deleted'
    USING ERRCODE = '42501';
END $$;

REVOKE ALL ON FUNCTION public.prevent_platform_audit_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_platform_audit_logs_immutable ON public.platform_audit_logs;
CREATE TRIGGER trg_platform_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.platform_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_platform_audit_mutation();

-- 4. Backfill inicial desde tenant_audit_log (sin copiar PII en claro).
INSERT INTO public.platform_audit_logs (
  id, created_at, actor_id, actor_role, company_id, category, action, severity, target_type, target_id, metadata
)
SELECT
  t.id,
  coalesce(t.created_at, now()),
  t.user_id,
  'legacy_audit',
  t.company_id,
  CASE
    WHEN t.action LIKE 'hr_admin%' OR t.action LIKE 'tenant%' THEN 'tenant'
    WHEN t.action LIKE 'allowlist%' OR t.action LIKE 'user_invited%' THEN 'license'
    WHEN t.action LIKE 'config%' THEN 'config'
    ELSE 'tenant'
  END,
  t.action,
  'info',
  t.entity,
  t.entity_id::text,
  jsonb_build_object('source', 'tenant_audit_log_backfill')
FROM public.tenant_audit_log t
ON CONFLICT (id) DO NOTHING;

COMMIT;
