BEGIN;

-- ============================================================================
-- MIGRATION 20261205-06: Hardening Fase 3 FinOps (Deduplicación OPEX y Ranking Top Users por Costo USD)
--
-- Remediación auditoría @claude PR #52 (M1, B3):
--   1. Índice único parcial en `public.finance_expenses` para impedir duplicar
--      gastos recurrentes (`is_recurring = true`) en el mismo mes ante clics
--      concurrentes en `clone-recurring`.
--   2. Actualiza `public.ai_usage_top_users` para ordenar `top_ids` por peso de
--      costo estimado USD en lugar de mezclar caracteres TTS con tokens LLM.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS finance_expenses_recurring_dedup_idx
  ON public.finance_expenses (period_month, category, lower(btrim(vendor_or_concept)))
  WHERE is_recurring = true;

CREATE OR REPLACE FUNCTION public.ai_usage_top_users(
  p_since timestamptz,
  p_limit integer DEFAULT 25
)
RETURNS TABLE (
  user_id uuid,
  company_id uuid,
  provider text,
  model text,
  calls bigint,
  input_tokens bigint,
  output_tokens bigint,
  cache_read_tokens bigint,
  cache_write_tokens bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH top_ids AS (
    SELECT u.user_id
    FROM public.ai_usage u
    WHERE u.created_at >= p_since
      AND u.user_id IS NOT NULL
    GROUP BY u.user_id
    ORDER BY sum(
      CASE u.model
        WHEN 'chirp-3-hd' THEN u.input_tokens::numeric * 30.0
        WHEN 'tts-1' THEN u.input_tokens::numeric * 15.0
        WHEN 'claude-sonnet-4-6' THEN u.input_tokens::numeric * 3.0 + u.output_tokens::numeric * 15.0 + u.cache_read_tokens::numeric * 0.30 + u.cache_write_tokens::numeric * 3.75
        WHEN 'claude-haiku-4-5-20251001' THEN u.input_tokens::numeric * 1.0 + u.output_tokens::numeric * 5.0 + u.cache_read_tokens::numeric * 0.10 + u.cache_write_tokens::numeric * 1.25
        ELSE u.input_tokens::numeric * 0.14 + u.output_tokens::numeric * 0.28
      END
    ) DESC, count(*) DESC
    LIMIT greatest(1, least(coalesce(p_limit, 25), 100))
  )
  SELECT
    u.user_id,
    u.company_id,
    u.provider,
    u.model,
    count(*)::bigint AS calls,
    coalesce(sum(u.input_tokens), 0)::bigint AS input_tokens,
    coalesce(sum(u.output_tokens), 0)::bigint AS output_tokens,
    coalesce(sum(u.cache_read_tokens), 0)::bigint AS cache_read_tokens,
    coalesce(sum(u.cache_write_tokens), 0)::bigint AS cache_write_tokens
  FROM public.ai_usage u
  INNER JOIN top_ids t ON t.user_id = u.user_id
  WHERE u.created_at >= p_since
  GROUP BY u.user_id, u.company_id, u.provider, u.model;
$$;

REVOKE ALL ON FUNCTION public.ai_usage_top_users(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_top_users(timestamptz, integer) TO service_role;

COMMIT;
