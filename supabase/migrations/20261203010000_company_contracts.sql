BEGIN;

-- El contrato es privado. Super Admin lo configura desde la API.
CREATE TABLE public.company_contracts (
  company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  kam_id uuid NOT NULL REFERENCES public.administrators(id),
  seat_count integer NOT NULL CHECK (seat_count >= 0),
  license_days integer NOT NULL DEFAULT 90 CHECK (license_days BETWEEN 1 AND 3650),
  activation_calendar_days integer NOT NULL DEFAULT 10 CHECK (activation_calendar_days BETWEEN 1 AND 365),
  timezone text NOT NULL DEFAULT 'America/Mexico_City'
);
CREATE INDEX company_contracts_kam_idx ON public.company_contracts(kam_id);
ALTER TABLE public.company_contracts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_contracts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_contracts TO service_role;

CREATE FUNCTION public.validate_company_contract() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.companies WHERE id = NEW.company_id FOR NO KEY UPDATE;
  IF NOT EXISTS (SELECT FROM public.administrators WHERE id = NEW.kam_id AND is_active AND role IN ('super_admin','support')) THEN
    RAISE EXCEPTION 'Responsable no disponible' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_timezone_names WHERE name = NEW.timezone) THEN
    RAISE EXCEPTION 'Zona horaria inválida' USING ERRCODE = '23514';
  END IF;
  IF NEW.seat_count < (SELECT count(*) FROM public.company_allowlist WHERE company_id = NEW.company_id
    AND (status <> 'revoked' OR activated_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'Los cupos no cubren las licencias ocupadas' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_company_contract BEFORE INSERT OR UPDATE ON public.company_contracts
  FOR EACH ROW EXECUTE FUNCTION public.validate_company_contract();

-- RR. HH. consulta únicamente las métricas proyectadas por la API.
DROP POLICY IF EXISTS company_admin_allowlist_select ON public.company_allowlist;
DROP POLICY IF EXISTS company_admin_allowlist_modify ON public.company_allowlist;
DROP POLICY IF EXISTS company_admin_view_own_invitations ON public.company_invitations;
DROP POLICY IF EXISTS company_admin_create_invitations ON public.company_invitations;
DROP POLICY IF EXISTS company_admin_delete_own_invitations ON public.company_invitations;
DROP POLICY IF EXISTS company_admin_view_own_plans ON public.company_plans;
DROP POLICY IF EXISTS company_admin_view_own_packages ON public.mentor_packages;

CREATE FUNCTION public.contract_license_terms() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE contract public.company_contracts%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.companies WHERE id = NEW.company_id FOR NO KEY UPDATE;
  SELECT * INTO contract FROM public.company_contracts WHERE company_id = NEW.company_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.license_days := contract.license_days;
  ELSE
    NEW.license_days := OLD.license_days;
    IF OLD.activated_at IS NOT NULL AND NEW.status = 'pending' THEN
      RAISE EXCEPTION 'La licencia ya fue activada' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER apply_contract_license_terms BEFORE INSERT OR UPDATE ON public.company_allowlist
  FOR EACH ROW EXECUTE FUNCTION public.contract_license_terms();

CREATE FUNCTION public.check_contract_capacity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.company_allowlist WHERE company_id = NEW.company_id
      AND (status <> 'revoked' OR activated_at IS NOT NULL)) >
     (SELECT seat_count FROM public.company_contracts WHERE company_id = NEW.company_id) THEN
    RAISE EXCEPTION 'Sin cupos disponibles' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER check_contract_capacity AFTER INSERT OR UPDATE ON public.company_allowlist
  FOR EACH ROW EXECUTE FUNCTION public.check_contract_capacity();
COMMIT;
