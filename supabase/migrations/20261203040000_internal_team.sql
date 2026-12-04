BEGIN;

ALTER TABLE public.administrators DROP CONSTRAINT administrators_role_check;
ALTER TABLE public.administrators ADD CONSTRAINT administrators_role_check
  CHECK (role IN ('super_admin','billing','support','auditor','kam','marketing'));
ALTER TABLE public.administrators ADD COLUMN invitation_sent_at timestamptz;

-- El panel sólo lee su propia fila. El servicio controla la identidad, la entrega y los permisos.
REVOKE INSERT, UPDATE, DELETE ON public.administrators FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.landing_config FROM PUBLIC, anon, authenticated;

-- La llamada admin.createUser asigna este marcador en app_metadata, que sólo el servicio controla.
-- Un conflicto cancela el alta de Auth y del equipo en la misma transacción.
CREATE FUNCTION public.provision_internal_staff() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.administrators(id, email, nombre, role, is_active)
  VALUES (NEW.id, lower(NEW.email), NEW.raw_app_meta_data->>'elvia_staff_name',
          NEW.raw_app_meta_data->>'elvia_staff_role', true);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.provision_internal_staff() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER provision_internal_staff AFTER INSERT ON auth.users
  FOR EACH ROW WHEN (NEW.raw_app_meta_data->>'elvia_staff_role' IN ('kam', 'marketing'))
  EXECUTE FUNCTION public.provision_internal_staff();

CREATE OR REPLACE FUNCTION public.validate_company_contract() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.companies WHERE id = NEW.company_id FOR NO KEY UPDATE;
  IF NOT EXISTS (SELECT FROM public.administrators WHERE id = NEW.kam_id AND is_active AND role IN ('super_admin','support','kam')) THEN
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
COMMIT;
