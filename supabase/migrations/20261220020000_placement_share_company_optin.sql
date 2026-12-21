-- Opt-in explícito del participante para mostrar el nombre de su nueva empresa
-- de forma anónima y agregada en el Portal Corporativo de RR. HH.
ALTER TABLE public.participant_placements
  ADD COLUMN IF NOT EXISTS share_company_with_hr boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.participant_placements.share_company_with_hr IS
  'Consentimiento opt-in del participante para incluir únicamente el nombre de su empresa destino en el reporte anónimo agregado de empleabilidad del Portal de RR. HH.';
