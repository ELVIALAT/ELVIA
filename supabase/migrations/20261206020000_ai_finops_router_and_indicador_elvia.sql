-- Router IA FinOps (Super Admin Claude <-> Gemini) + Indicador ELVIA anónimo para RR. HH.
-- Aislamiento y privacidad:
--   - ai_routing_config y companies.ai_provider_lock solo accesibles vía service_role (Super Admin).
--   - company_exit_pulses NO almacena user_id en claro (solo user_hash HMAC-SHA256) y no permite acceso directo de authenticated/anon.
--   - company_exit_insights almacena síntesis IA cacheada por (company_id, locale) para evitar llamadas repetidas al LLM.

BEGIN;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS ai_provider_lock TEXT
  CHECK (ai_provider_lock IS NULL OR ai_provider_lock IN ('claude'));

CREATE TABLE IF NOT EXISTS public.ai_routing_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  mode TEXT NOT NULL DEFAULT 'claude_only'
    CHECK (mode IN ('claude_only', 'hybrid_finops', 'auto_budget')),
  volume_model TEXT NOT NULL DEFAULT 'claude-haiku-4-5-20251001'
    CHECK (volume_model IN ('claude-haiku-4-5-20251001', 'gemini-2.5-flash-lite', 'gemini-2.5-flash')),
  auto_downgrade_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_downgrade_threshold_pct SMALLINT NOT NULL DEFAULT 80
    CHECK (auto_downgrade_threshold_pct BETWEEN 50 AND 100),
  auto_downgrade_target_model TEXT NOT NULL DEFAULT 'gemini-2.5-flash-lite'
    CHECK (auto_downgrade_target_model IN ('gemini-2.5-flash-lite', 'gemini-2.5-flash')),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.ai_routing_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_ai_routing_config_updated_at ON public.ai_routing_config;
CREATE TRIGGER trg_ai_routing_config_updated_at
  BEFORE UPDATE ON public.ai_routing_config
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ai_routing_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_routing_config FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.ai_routing_config TO service_role;

CREATE TABLE IF NOT EXISTS public.company_exit_pulses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_hash TEXT NOT NULL CHECK (char_length(trim(user_hash)) BETWEEN 16 AND 128),
  exit_treatment_score SMALLINT NOT NULL CHECK (exit_treatment_score BETWEEN 1 AND 5),
  leadership_score SMALLINT NOT NULL CHECK (leadership_score BETWEEN 1 AND 5),
  culture_score SMALLINT NOT NULL CHECK (culture_score BETWEEN 1 AND 5),
  growth_score SMALLINT NOT NULL CHECK (growth_score BETWEEN 1 AND 5),
  enps_score SMALLINT NOT NULL CHECK (enps_score BETWEEN 0 AND 10),
  praise_text TEXT CHECK (praise_text IS NULL OR char_length(praise_text) <= 600),
  critical_text TEXT CHECK (critical_text IS NULL OR char_length(critical_text) <= 600),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT company_exit_pulses_unique_hash UNIQUE (company_id, user_hash)
);

CREATE INDEX IF NOT EXISTS idx_company_exit_pulses_company_created
  ON public.company_exit_pulses (company_id, created_at DESC);

ALTER TABLE public.company_exit_pulses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_exit_pulses FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.company_exit_pulses TO service_role;

CREATE TABLE IF NOT EXISTS public.company_exit_insights (
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  locale TEXT NOT NULL DEFAULT 'es' CHECK (locale IN ('es', 'en')),
  response_count_snapshot INTEGER NOT NULL DEFAULT 0,
  provider_used TEXT,
  model_used TEXT,
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, locale)
);

ALTER TABLE public.company_exit_insights ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_exit_insights FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.company_exit_insights TO service_role;

COMMIT;
