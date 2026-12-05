-- =============================================================================
-- Super Admin v2 — Fase 5 Hardening: exigir HTTPS estricto en `cover_image_url`
-- =============================================================================

UPDATE public.marketing_content_items
SET cover_image_url = NULL
WHERE cover_image_url IS NOT NULL AND cover_image_url !~ '^https://';

ALTER TABLE public.marketing_content_items
  DROP CONSTRAINT IF EXISTS marketing_content_items_cover_image_url_check;

ALTER TABLE public.marketing_content_items
  ADD CONSTRAINT marketing_content_items_cover_image_url_check
  CHECK (cover_image_url IS NULL OR cover_image_url ~ '^https://');
