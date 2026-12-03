-- Serializa la generación de infografías entre réplicas de la API.
BEGIN;

CREATE TABLE public.project_infographic_leases (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_token uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE public.project_infographic_leases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_infographic_leases FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_infographic_leases TO authenticated;
CREATE POLICY own_lease ON public.project_infographic_leases TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE FUNCTION public.claim_project_infographic(p_token uuid)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  WITH acquired AS (
    INSERT INTO public.project_infographic_leases AS l (user_id, owner_token, expires_at)
    VALUES (auth.uid(), p_token, now() + interval '30 minutes')
    ON CONFLICT (user_id) DO UPDATE
       SET owner_token = excluded.owner_token, expires_at = excluded.expires_at
       WHERE l.expires_at <= now()
    RETURNING 1
  ) SELECT EXISTS (SELECT FROM acquired)
$$;

-- Verificar la reserva y guardar el documento en la misma transacción evita
-- que un proceso tardío publique sobre el resultado de quien recuperó la reserva.
CREATE FUNCTION public.save_project_infographic(p_token uuid, p_content text, p_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  document_id uuid;
  meta jsonb := jsonb_build_object('subtipo', 'infografia_proyecto', 'frontend_pdf', true,
                                   'filename', 'Infografia Autoconocimiento.pdf', 'source_hash', p_hash);
BEGIN
  PERFORM 1 FROM public.project_infographic_leases
   WHERE user_id = auth.uid() AND owner_token = p_token AND expires_at > now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reserva vencida'; END IF;
  SELECT id INTO document_id FROM public.cv_results
   WHERE user_id = auth.uid() AND tipo = 'optimize' AND metadata->>'subtipo' = 'infografia_proyecto'
   ORDER BY created_at DESC, id DESC LIMIT 1 FOR UPDATE;
  IF FOUND THEN
    UPDATE public.cv_results SET contenido = p_content, metadata = meta WHERE id = document_id AND user_id = auth.uid();
  ELSE
    INSERT INTO public.cv_results (user_id, tipo, contenido, metadata)
    VALUES (auth.uid(), 'optimize', p_content, meta) RETURNING id INTO document_id;
  END IF;
  RETURN document_id;
END
$$;
REVOKE ALL ON FUNCTION public.claim_project_infographic(uuid), public.save_project_infographic(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_project_infographic(uuid), public.save_project_infographic(uuid,text,text) TO authenticated;
COMMIT;
