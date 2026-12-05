-- =============================================================================
-- Super Admin v2 — Fase 4: Soporte Inteligente End-to-End (Triage L1 + Helpdesk L2)
-- Extiende `public.company_support_tickets` de forma 100% retrocompatible y crea
-- `public.company_support_messages` con aislamiento multi-tenant y notas internas.
-- =============================================================================

-- 1. Columnas de clasificación, SLA y asignación en `public.company_support_tickets`
ALTER TABLE public.company_support_tickets
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS description text NULL,
  ADD COLUMN IF NOT EXISTS requester_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS requester_email text NULL,
  ADD COLUMN IF NOT EXISTS requester_name text NULL,
  ADD COLUMN IF NOT EXISTS assigned_to uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sla_due_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS last_reply_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS ai_triage_attempted boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_support_tickets_category_check'
      AND conrelid = 'public.company_support_tickets'::regclass
  ) THEN
    ALTER TABLE public.company_support_tickets
      ADD CONSTRAINT company_support_tickets_category_check
      CHECK (category IN ('operational_doubt', 'technical_issue', 'data_roster_change', 'billing_contract', 'general'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_support_tickets_priority_check'
      AND conrelid = 'public.company_support_tickets'::regclass
  ) THEN
    ALTER TABLE public.company_support_tickets
      ADD CONSTRAINT company_support_tickets_priority_check
      CHECK (priority IN ('low', 'normal', 'high', 'urgent'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_support_tickets_description_len_check'
      AND conrelid = 'public.company_support_tickets'::regclass
  ) THEN
    ALTER TABLE public.company_support_tickets
      ADD CONSTRAINT company_support_tickets_description_len_check
      CHECK (description IS NULL OR char_length(description) <= 4000);
  END IF;
END $$;

-- Backfill de SLA (24h estándar) para tickets históricos previos a Fase 4
UPDATE public.company_support_tickets
SET sla_due_at = created_at + interval '24 hours'
WHERE sla_due_at IS NULL;

CREATE INDEX IF NOT EXISTS company_support_tickets_assigned_status_idx
  ON public.company_support_tickets (assigned_to, status, created_at DESC)
  WHERE assigned_to IS NOT NULL;

CREATE INDEX IF NOT EXISTS company_support_tickets_open_sla_idx
  ON public.company_support_tickets (sla_due_at ASC)
  WHERE status IN ('open', 'working');

CREATE INDEX IF NOT EXISTS company_support_tickets_requester_idx
  ON public.company_support_tickets (requester_user_id)
  WHERE requester_user_id IS NOT NULL;

-- 2. Hilo de conversación y notas internas (`public.company_support_messages`)
CREATE TABLE IF NOT EXISTS public.company_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.company_support_tickets(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  author_type text NOT NULL CHECK (author_type IN ('hr_requester', 'elvia_staff', 'ai_l1')),
  author_id uuid NULL,
  author_label text NOT NULL CHECK (char_length(btrim(author_label)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  is_internal boolean NOT NULL DEFAULT false,
  email_sent_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_support_messages_internal_staff_only_check
    CHECK (NOT (is_internal = true AND author_type <> 'elvia_staff'))
);

CREATE INDEX IF NOT EXISTS company_support_messages_ticket_idx
  ON public.company_support_messages (ticket_id, created_at ASC);

CREATE INDEX IF NOT EXISTS company_support_messages_company_idx
  ON public.company_support_messages (company_id, created_at DESC);

-- Trigger de integridad multi-tenant: impide asociar un mensaje a un company_id distinto al del ticket
CREATE OR REPLACE FUNCTION public.enforce_support_message_tenant_match()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ticket_company uuid;
BEGIN
  SELECT company_id INTO v_ticket_company
  FROM public.company_support_tickets
  WHERE id = NEW.ticket_id;

  IF v_ticket_company IS NULL THEN
    RAISE EXCEPTION 'Ticket de soporte inexistente' USING ERRCODE = '23503';
  END IF;

  IF NEW.company_id IS DISTINCT FROM v_ticket_company THEN
    RAISE EXCEPTION 'Inconsistencia multi-tenant en mensaje de soporte' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_support_message_tenant_match ON public.company_support_messages;
CREATE TRIGGER trg_support_message_tenant_match
  BEFORE INSERT OR UPDATE ON public.company_support_messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_support_message_tenant_match();

ALTER TABLE public.company_support_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_support_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.company_support_messages TO service_role;
