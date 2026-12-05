-- =============================================================================
-- Migración: 20261205100000_harden_staging_advisors_rls_and_rpcs.sql
-- Objetivo:
--   Remediación quirúrgica de hallazgos de Supabase Security & Performance Advisors
--   verificados en Staging (ELVIA LAT Ref):
--   1. [ERROR 0013 rls_disabled_in_public] Habilitar RLS y revocar privilegios
--      directos de cliente en tablas operativas legacy (`daily_usage_cap`,
--      `waitlist_leads`, `landing_events`, `landing_stats`) y habilitar RLS con
--      lectura pública estricta de claves SEO en `landing_config`.
--   2. [WARN 0011 function_search_path_mutable] Fijar `search_path = ''` y
--      referencias calificadas en `set_updated_at()`, `increment_daily_cap(date)`
--      y `ai_usage_summary(timestamptz)`.
--   3. [WARN 0028/0029 security_definer_function_executable] Revocar `EXECUTE`
--      desde `PUBLIC, anon, authenticated` en RPCs internas de backend/cron y
--      funciones de trigger `SECURITY DEFINER` que no deben invocarse vía
--      `/rest/v1/rpc/*` (manteniendo `is_super_admin()` intacta para políticas RLS
--      y restringiendo `current_user_company_id()` a `authenticated, service_role`).
--   4. [INFO 0001 unindexed_foreign_keys] Crear los 12 índices de cobertura sobre
--      claves foráneas administrativas y de auditoría.
-- =============================================================================

BEGIN;

-- ── 1. Cierre de tablas públicas sin RLS (Lint 0013 ERROR) ──────────────────

ALTER TABLE public.daily_usage_cap ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_usage_cap FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.daily_usage_cap TO service_role;

ALTER TABLE public.waitlist_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.waitlist_leads FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.waitlist_leads TO service_role;

ALTER TABLE public.landing_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.landing_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.landing_events TO service_role;

ALTER TABLE public.landing_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.landing_stats FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.landing_stats TO service_role;

ALTER TABLE public.landing_config ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.landing_config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.landing_config TO anon, authenticated;
GRANT ALL ON public.landing_config TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'landing_config'
      AND policyname = 'public_read_landing_seo_config'
  ) THEN
    CREATE POLICY "public_read_landing_seo_config"
      ON public.landing_config
      FOR SELECT
      TO anon, authenticated
      USING (config_key IN ('seo_title', 'seo_meta_description'));
  END IF;
END
$$;

-- ── 2. Fijar search_path inmutable en funciones marcadas (Lint 0011 WARN) ───

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_landing_views()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.landing_stats (id, views, last_updated)
  VALUES (1, 1, pg_catalog.now())
  ON CONFLICT (id) DO UPDATE
    SET views = public.landing_stats.views + 1,
        last_updated = pg_catalog.now();
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_daily_cap(p_date date)
RETURNS TABLE (allowed boolean, current_count integer, max_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
  v_max   integer;
BEGIN
  INSERT INTO public.daily_usage_cap (date, analyses_count, max_daily_analyses)
  VALUES (p_date, 0, 100)
  ON CONFLICT (date) DO NOTHING;

  UPDATE public.daily_usage_cap
  SET    analyses_count = analyses_count + 1
  WHERE  date = p_date
    AND  analyses_count < max_daily_analyses
  RETURNING analyses_count, max_daily_analyses INTO v_count, v_max;

  IF v_count IS NULL THEN
    SELECT analyses_count, max_daily_analyses
    INTO   v_count, v_max
    FROM   public.daily_usage_cap
    WHERE  date = p_date;

    RETURN QUERY SELECT false, v_count, v_max;
  ELSE
    RETURN QUERY SELECT true, v_count, v_max;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.ai_usage_summary(p_since timestamptz)
RETURNS TABLE (
  company_id         uuid,
  provider           text,
  model              text,
  calls              bigint,
  input_tokens       bigint,
  output_tokens      bigint,
  cache_read_tokens  bigint,
  cache_write_tokens bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT company_id,
         provider,
         model,
         count(*)::bigint               AS calls,
         sum(input_tokens)::bigint      AS input_tokens,
         sum(output_tokens)::bigint     AS output_tokens,
         sum(cache_read_tokens)::bigint AS cache_read_tokens,
         sum(cache_write_tokens)::bigint AS cache_write_tokens
  FROM public.ai_usage
  WHERE created_at >= p_since
  GROUP BY company_id, provider, model;
$$;

-- ── 3. Revocar ejecución pública de RPCs internas y triggers SECURITY DEFINER ─

REVOKE ALL ON FUNCTION public.increment_daily_cap(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_daily_cap(date) TO service_role;

REVOKE ALL ON FUNCTION public.increment_daily_cap_v2(date, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_daily_cap_v2(date, uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.purge_expired_cv_results() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_cv_results() TO service_role;

REVOKE ALL ON FUNCTION public.purge_expired_entrepreneurship_plans() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_entrepreneurship_plans() TO service_role;

REVOKE ALL ON FUNCTION public.ai_usage_summary(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_summary(timestamptz) TO service_role;

REVOKE ALL ON FUNCTION public.increment_landing_views() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_landing_views() TO service_role;

-- Funciones exclusivamente disparadas por triggers (no invocables por PostgREST RPC)
REVOKE ALL ON FUNCTION public.check_contract_capacity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contract_license_terms() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_support_message_tenant_match() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fn_increment_code_uses() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_administrators_privileged_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_administrators_privileged_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_profiles_privileged_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_profiles_privileged_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Helper RLS para usuarios autenticados (no requerido por anon)
REVOKE ALL ON FUNCTION public.current_user_company_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_company_id() TO authenticated, service_role;

-- ── 4. Índices de cobertura sobre claves foráneas (Lint 0001 INFO) ──────────

CREATE INDEX IF NOT EXISTS ai_cost_budgets_updated_by_idx
  ON public.ai_cost_budgets (updated_by);

CREATE INDEX IF NOT EXISTS company_allowlist_activated_user_idx
  ON public.company_allowlist (activated_user_id);

CREATE INDEX IF NOT EXISTS company_allowlist_added_by_idx
  ON public.company_allowlist (added_by);

CREATE INDEX IF NOT EXISTS company_allowlist_revoked_by_idx
  ON public.company_allowlist (revoked_by);

CREATE INDEX IF NOT EXISTS company_feedback_user_id_idx
  ON public.company_feedback (user_id);

CREATE INDEX IF NOT EXISTS company_followups_author_id_idx
  ON public.company_followups (author_id);

CREATE INDEX IF NOT EXISTS company_invitations_invited_by_idx
  ON public.company_invitations (invited_by);

CREATE INDEX IF NOT EXISTS company_plans_created_by_idx
  ON public.company_plans (created_by);

CREATE INDEX IF NOT EXISTS company_referrals_approved_by_idx
  ON public.company_referrals (approved_by);

CREATE INDEX IF NOT EXISTS company_referrals_created_by_idx
  ON public.company_referrals (created_by);

CREATE INDEX IF NOT EXISTS finance_expenses_created_by_idx
  ON public.finance_expenses (created_by);

CREATE INDEX IF NOT EXISTS franchises_created_by_idx
  ON public.franchises (created_by);

COMMIT;
