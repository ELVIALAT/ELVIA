-- Seguimiento ligero de tiempo activo en plataforma para participantes (PR 1 Admin 2.1).
-- Registra minutos acumulados en sesiones activas y última actividad mediante RPC SECURITY DEFINER.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS active_minutes_total INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.increment_user_active_minutes(
  p_user_id UUID,
  p_delta_minutes INTEGER DEFAULT 5
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_delta INTEGER;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  v_delta := LEAST(15, GREATEST(1, COALESCE(p_delta_minutes, 1)));

  UPDATE public.profiles
  SET
    active_minutes_total = COALESCE(active_minutes_total, 0) + v_delta,
    last_active_at = NOW()
  WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_user_active_minutes(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_user_active_minutes(UUID, INTEGER) TO service_role;
