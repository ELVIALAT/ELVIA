BEGIN;

-- Endurecer inmutabilidad SOC 2 de public.platform_audit_logs frente a TRUNCATE
-- y revocar privilegios implícitos de mutación en service_role.
REVOKE UPDATE, DELETE, TRUNCATE ON public.platform_audit_logs FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.platform_audit_logs TO service_role;

DROP TRIGGER IF EXISTS trg_platform_audit_logs_no_truncate ON public.platform_audit_logs;
CREATE TRIGGER trg_platform_audit_logs_no_truncate
  BEFORE TRUNCATE ON public.platform_audit_logs
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.prevent_platform_audit_mutation();

COMMIT;
