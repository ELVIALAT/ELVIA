-- ============================================================================
-- MIGRATION 20261129-00: Blindaje de columnas privilegiadas en profiles y
-- administrators (cierra escalación de privilegios vía PostgREST / RLS).
--
-- Problema:
--   profiles_update_own permite UPDATE a auth.uid() = id sin restringir columnas,
--   y administrators_update permite UPDATE a auth.uid() = id sin restringir role.
--   Un usuario autenticado podía mutar is_admin/role/company_id y escalar a
--   super_admin o company_admin de otro tenant.
--
-- Solución:
--   Triggers BEFORE UPDATE (SECURITY DEFINER) que bloquean con ERRCODE 42501
--   cualquier cambio a columnas privilegiadas desde clientes autenticados no
--   autorizados. service_role, migraciones (auth.uid() IS NULL) y super_admin
--   verificado siguen operando normalmente.
-- ============================================================================

BEGIN;

-- ── 1. Trigger guard en public.profiles ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.guard_profiles_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Permitir service_role, sesiones de migración/SQL admin y super_admin actual.
  -- Nota post-enrolamiento TOTP: cuando superadmin@elvia.lat tenga MFA activo en
  -- auth.users (y REQUIRE_SUPER_ADMIN_MFA=true), endurecer la línea de super_admin a:
  --   OR (public.is_super_admin() AND (auth.jwt()->>'aal') = 'aal2')
  IF (auth.jwt()->>'role') = 'service_role'
     OR auth.uid() IS NULL
     OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.suspended IS DISTINCT FROM OLD.suspended
     OR NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at
     OR NEW.free_trial_expires_at IS DISTINCT FROM OLD.free_trial_expires_at
     OR NEW.usage_count IS DISTINCT FROM OLD.usage_count
     OR NEW.cv_optimizer_count IS DISTINCT FROM OLD.cv_optimizer_count
     OR NEW.cv_match_count IS DISTINCT FROM OLD.cv_match_count THEN
    RAISE EXCEPTION 'Modification of privileged profile columns is forbidden'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profiles_privileged_columns ON public.profiles;
CREATE TRIGGER trg_guard_profiles_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profiles_privileged_columns();

-- ── 2. Trigger guards en public.administrators (UPDATE + INSERT) ───────────
CREATE OR REPLACE FUNCTION public.guard_administrators_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Solo service_role o SQL admin puede modificar role, permissions o is_active.
  IF (auth.jwt()->>'role') = 'service_role'
     OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.permissions IS DISTINCT FROM OLD.permissions
     OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'Modification of privileged administrator columns is forbidden'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_administrators_privileged_columns ON public.administrators;
CREATE TRIGGER trg_guard_administrators_privileged_columns
  BEFORE UPDATE ON public.administrators
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_administrators_privileged_columns();

CREATE OR REPLACE FUNCTION public.guard_administrators_privileged_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Defensa en profundidad: solo service_role o SQL admin puede insertar administradores.
  IF (auth.jwt()->>'role') = 'service_role'
     OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Inserting administrator rows is forbidden'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_administrators_privileged_insert ON public.administrators;
CREATE TRIGGER trg_guard_administrators_privileged_insert
  BEFORE INSERT ON public.administrators
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_administrators_privileged_insert();

-- ── 3. Blindar también INSERT en profiles (no permitir auto-insert privilegiado)
CREATE OR REPLACE FUNCTION public.guard_profiles_privileged_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (auth.jwt()->>'role') = 'service_role'
     OR auth.uid() IS NULL
     OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.is_admin, false) = true
     OR NEW.role IN ('super_admin', 'company_admin')
     OR NEW.company_id IS NOT NULL
     OR COALESCE(NEW.suspended, false) = true
     OR COALESCE(NEW.plan, 'free') <> 'free'
     OR NEW.plan_expires_at IS NOT NULL
     OR NEW.free_trial_expires_at IS NOT NULL
     OR COALESCE(NEW.usage_count, 0) <> 0
     OR COALESCE(NEW.cv_optimizer_count, 0) <> 0
     OR COALESCE(NEW.cv_match_count, 0) <> 0 THEN
    RAISE EXCEPTION 'Setting privileged profile columns on insert is forbidden'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profiles_privileged_insert ON public.profiles;
CREATE TRIGGER trg_guard_profiles_privileged_insert
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profiles_privileged_insert();

COMMIT;
