-- =============================================================================
-- Super Admin v2 — Fase 5: ELVIA Marketing & GTM Studio
-- Tablas operativas para Fábrica Editorial (Biblioteca/Infografías), Calendario
-- Social, CRM de Leads B2B (con Webhook idempotente y Unsubscribe), Campañas de
-- Email Comercial B2B y Playbooks GTM.
-- =============================================================================

-- 1. Fábrica Editorial conectada en vivo a `/biblioteca` e `/infografias`
CREATE TABLE IF NOT EXISTS public.marketing_content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('article', 'infographic')),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  category text NOT NULL DEFAULT 'LinkedIn' CHECK (category IN ('Entrevistas', 'LinkedIn', 'CV', 'Networking', 'Empleabilidad', 'Bienestar')),
  read_minutes integer NOT NULL DEFAULT 5 CHECK (read_minutes BETWEEN 1 AND 60),
  tags text[] NOT NULL DEFAULT '{}'::text[],
  title_es text NOT NULL CHECK (char_length(btrim(title_es)) BETWEEN 3 AND 200),
  title_en text NOT NULL DEFAULT '' CHECK (char_length(title_en) <= 200),
  summary_es text NOT NULL CHECK (char_length(btrim(summary_es)) BETWEEN 5 AND 600),
  summary_en text NOT NULL DEFAULT '' CHECK (char_length(summary_en) <= 600),
  sections_es jsonb NOT NULL DEFAULT '[]'::jsonb,
  sections_en jsonb NOT NULL DEFAULT '[]'::jsonb,
  infographic_spec jsonb NULL,
  cover_image_url text NULL CHECK (cover_image_url IS NULL OR cover_image_url ~ '^https?://'),
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  author_id uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketing_content_published_idx
  ON public.marketing_content_items (kind, published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS marketing_content_author_idx
  ON public.marketing_content_items (author_id)
  WHERE author_id IS NOT NULL;

ALTER TABLE public.marketing_content_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketing_content_items FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_content_items TO service_role;

-- 2. Calendario de Redes Sociales
CREATE TABLE IF NOT EXISTS public.marketing_social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('linkedin', 'instagram', 'youtube', 'newsletter', 'webinar')),
  format text NOT NULL DEFAULT 'post' CHECK (format IN ('post', 'carousel', 'video_script', 'article', 'event')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('idea', 'draft', 'approved', 'scheduled', 'published')),
  scheduled_for timestamptz NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 200),
  body_copy text NOT NULL CHECK (char_length(btrim(body_copy)) BETWEEN 5 AND 5000),
  slides jsonb NOT NULL DEFAULT '[]'::jsonb,
  cta_url text NULL CHECK (cta_url IS NULL OR cta_url ~ '^https?://'),
  campaign_tag text NULL CHECK (campaign_tag IS NULL OR char_length(campaign_tag) <= 80),
  author_id uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketing_social_schedule_idx
  ON public.marketing_social_posts (scheduled_for ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS marketing_social_author_idx
  ON public.marketing_social_posts (author_id)
  WHERE author_id IS NOT NULL;

ALTER TABLE public.marketing_social_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketing_social_posts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_social_posts TO service_role;

-- 3. CRM Ligero de Leads B2B + Captura Webhook + Opt-out Comercial
CREATE TABLE IF NOT EXISTS public.marketing_b2b_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL CHECK (char_length(btrim(company_name)) BETWEEN 2 AND 160),
  contact_name text NOT NULL CHECK (char_length(btrim(contact_name)) BETWEEN 2 AND 140),
  contact_email text NULL CHECK (contact_email IS NULL OR char_length(contact_email) <= 254),
  contact_phone text NULL CHECK (contact_phone IS NULL OR char_length(contact_phone) <= 40),
  country text NULL CHECK (country IS NULL OR char_length(country) <= 60),
  estimated_seats integer NULL CHECK (estimated_seats IS NULL OR (estimated_seats >= 0 AND estimated_seats <= 100000)),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'web_form', 'meta_ads', 'whatsapp', 'linkedin', 'referral', 'event')),
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'contacted', 'demo_scheduled', 'proposal', 'won', 'lost')),
  assigned_kam_id uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  notes text NULL CHECK (notes IS NULL OR char_length(notes) <= 4000),
  external_lead_id text NULL CHECK (external_lead_id IS NULL OR char_length(external_lead_id) <= 160),
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  unsubscribed_at timestamptz NULL,
  last_contacted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS marketing_b2b_leads_source_external_uidx
  ON public.marketing_b2b_leads (source, external_lead_id)
  WHERE external_lead_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS marketing_b2b_leads_stage_idx
  ON public.marketing_b2b_leads (stage, created_at DESC);

CREATE INDEX IF NOT EXISTS marketing_b2b_leads_kam_idx
  ON public.marketing_b2b_leads (assigned_kam_id, stage, created_at DESC)
  WHERE assigned_kam_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS marketing_b2b_leads_email_lower_idx
  ON public.marketing_b2b_leads (lower(contact_email))
  WHERE contact_email IS NOT NULL;

ALTER TABLE public.marketing_b2b_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketing_b2b_leads FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_b2b_leads TO service_role;

-- 4. Campañas de Email Comercial B2B (exclusivo prospectos B2B con opt-in vigente)
CREATE TABLE IF NOT EXISTS public.marketing_email_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 3 AND 160),
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 3 AND 200),
  preheader text NULL CHECK (preheader IS NULL OR char_length(preheader) <= 200),
  body_markdown text NOT NULL CHECK (char_length(btrim(body_markdown)) BETWEEN 10 AND 8000),
  cta_label text NULL CHECK (cta_label IS NULL OR char_length(cta_label) <= 80),
  cta_url text NULL CHECK (cta_url IS NULL OR cta_url ~ '^https?://'),
  locale text NOT NULL DEFAULT 'es' CHECK (locale IN ('es', 'en')),
  audience_filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent', 'failed')),
  sent_count integer NOT NULL DEFAULT 0 CHECK (sent_count >= 0),
  failed_count integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  sent_at timestamptz NULL,
  created_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketing_email_campaigns_created_idx
  ON public.marketing_email_campaigns (created_at DESC);

CREATE INDEX IF NOT EXISTS marketing_email_campaigns_author_idx
  ON public.marketing_email_campaigns (created_by)
  WHERE created_by IS NOT NULL;

ALTER TABLE public.marketing_email_campaigns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketing_email_campaigns FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.marketing_email_campaigns TO service_role;

-- 5. Playbooks GTM B2B para Marketing, KAM y Customer Success
CREATE TABLE IF NOT EXISTS public.marketing_gtm_playbooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 120),
  category text NOT NULL CHECK (category IN ('outbound_sequence', 'discovery_script', 'objection_handling', 'expansion_upsell', 'launch_checklist')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 180),
  target_persona text NOT NULL DEFAULT 'CHRO / Dirección RR. HH.' CHECK (char_length(target_persona) <= 140),
  summary text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 5 AND 500),
  content_markdown text NOT NULL CHECK (char_length(btrim(content_markdown)) BETWEEN 10 AND 12000),
  is_active boolean NOT NULL DEFAULT true,
  updated_by uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS marketing_gtm_playbooks_updated_by_idx
  ON public.marketing_gtm_playbooks (updated_by)
  WHERE updated_by IS NOT NULL;

ALTER TABLE public.marketing_gtm_playbooks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketing_gtm_playbooks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.marketing_gtm_playbooks TO service_role;

-- Semilla idempotente de Playbooks GTM iniciales
INSERT INTO public.marketing_gtm_playbooks (slug, category, title, target_persona, summary, content_markdown)
VALUES
  (
    'secuencia-outbound-chro-latam',
    'outbound_sequence',
    'Secuencia Ejecutiva Outbound: Transición Laboral Empática (3 toques)',
    'VP People / CHRO (Empresas 200+ colaboradores)',
    'Secuencia breve y consultiva centrada en reputación de marca empleadora, confidencialidad y visibilidad agregada.',
    E'Toque 1 — Correo inicial:\nHola {{nombre}}, acompaño a equipos de Talento en Hispanoamérica cuando necesitan cuidar su marca empleadora durante procesos de reestructuración.\nEn ELVIA combinamos mentoría estratégica asistida por IA (CV Harvard ATS, LinkedIn® Pro y Simulador de Entrevistas) con un portal para RR. HH. 100% agregado que protege la privacidad individual.\n¿Te hace sentido conversar 15 minutos esta semana para mostrarte cómo medimos recolocación por área?\n\nToque 2 — Seguimiento con valor (Día 4):\nTe comparto nuestra guía ejecutiva sobre métricas de empleabilidad y activación temprana en los primeros 10 días calendario.\n\nToque 3 — Cierre cordial (Día 9):\nSi hoy no tienen transiciones previstas, encantado de dejar habilitado el contacto para cuando evalúen programas de movilidad o outplacement.'
  ),
  (
    'objeciones-seguridad-privacidad-b2b',
    'objection_handling',
    'Matriz de Objeciones: Privacidad de Candidatos, IA y Cumplimiento',
    'Seguridad de la Información / Legal / Compras B2B',
    'Respuestas verificadas sobre aislamiento multi-tenant, PII-Lock en Anthropic Claude y métricas anónimas.',
    E'1. "¿RR. HH. puede leer el CV o las entrevistas de un excolaborador?"\nNo. El Portal Corporativo de RR. HH. entrega únicamente indicadores agregados de activación, avance por módulo y empleabilidad; el contenido individual es estrictamente confidencial del participante.\n\n2. "¿Los CVs entrenan modelos públicos o salen a proveedores sin control?"\nToda tarea con información personal opera con PII-Lock estructural sobre Anthropic Claude (cero entrenamiento con datos de clientes) y purga automática de resultados de CV a los 180 días.\n\n3. "¿Cómo protegen el acceso de los líderes de RR. HH.?"\nDoble factor de autenticación (TOTP / código único), aislamiento por organización en PostgreSQL (RLS) y registro de auditoría inmutable.'
  ),
  (
    'expansion-renovacion-kam-qbr',
    'expansion_upsell',
    'Guion de Revisión Ejecutiva (QBR) y Expansión de Cupos + HR Champions',
    'Clientes B2B Activos (KAM & Customer Success)',
    'Estructura de sesión mensual/trimestral usando el reporte PDF por área, Health Score y programa de referidos HR Champions.',
    E'1. Apertura (5 min): Revisar tasa de activación sobre invitaciones enviadas y recordar ventana de activación contractual.\n2. Impacto por departamento (10 min): Presentar el reporte PDF descargable de Uso y Adopción destacando avances en Autoconocimiento, CV Harvard y LinkedIn® Pro.\n3. Detección de expansión (5 min): Identificar nuevas áreas con movimientos próximos o reasignación de invitaciones vencidas.\n4. Activación HR Champions (5 min): Invitar al líder de RR. HH. satisfecho (CSAT >= 4) a recomendar a un colega de otra organización acreditando cupos de cortesía en su contrato.'
  )
ON CONFLICT (slug) DO NOTHING;
