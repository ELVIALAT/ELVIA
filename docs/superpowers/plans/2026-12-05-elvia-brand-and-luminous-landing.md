# Plan de Implementación — Identidad ELVIA + Nueva Landing Luminosa Mobile-First + Selector Marketing Studio

1. **Manual de Marca e Higiene de Activos (`DESIGN.md`, `public/LOGOS/README.md`, `tailwind.config.js`, `.well-known/security.txt`)**:
   - Crear `DESIGN.md`, actualizar `public/LOGOS/README.md`, añadir tokens `elvia-*` en `tailwind.config.js` y eliminar los 3 archivos huérfanos de `Optima` en `apps/web/public/`.
2. **Backend, Migración RLS en Staging y Selector en `Marketing & GTM Studio`**:
   - Crear migración `supabase/migrations/20261205120000_allow_public_landing_edition_config.sql` ampliando `public_read_landing_seo_config` en `public.landing_config` a `('seo_title', 'seo_meta_description', 'landing_edition', 'landing_focus')` y aplicarla en Staging (`evkxbvrbncbtpyvirzee`).
   - Exponer `GET /api/public/landing-config` en `services/api/src/routes/public.js` y `GET/PUT /api/admin/marketing/landing-experience` en `services/api/src/modules/admin/admin.marketing.js` con validación estricta Zod y auditoría SOC 2 (`marketing.landing_experience_updated`).
   - Incorporar tarjeta **"Apariencia y Enfoque de Landing Pública"** en `MarketingTab.jsx` con selector de edición (`editorial` / `executive`), enfoque (`hr_corporate` / `exec_transition`), guardado auditado y botón de vista previa en vivo (`/?preview_edition=...&preview_focus=...`).
3. **Rediseño *Mobile-First* de `Landing2` y `features/landing/*` (`ES` / `EN`)**:
   - Enriquecer `es.js` y `en.js` con variantes narrativas limpias y concisas para móvil + datos del Artefacto Editorial Interactivo de 3 pestañas, conservando todos los conceptos de negocio exigidos.
   - Refactorizar `Landing2.jsx`, `NavLanding.jsx`, `HeroSection.jsx`, `StatsStrip.jsx`, `ComparativaSection.jsx`, `SuiteHerramientasSection.jsx`, `MentorExpertoSection.jsx`, `ComunidadSection.jsx`, `AudienciasSection.jsx`, `SeguridadSection.jsx`, `ContactoComercial.jsx` y `FooterLanding.jsx` bajo las reglas estrictas de `DESIGN.md`.
4. **Limpieza Residual de Marca (`ELVIA®` → `ELVIA`) y Ajustes de Tests**:
   - Actualizar `Header.jsx` (SVG vectorial + `alt="ELVIA"`), `Header.test.jsx`, `TabResumen.jsx`, `interview/constants.js`, `AvatarEntrevistador.test.jsx`, `requireTenantContext.js`, `nurture.js`, `waitlist.js` y prompts de `tasks/entrepreneurship.js` e `interview.js`.
5. **Pruebas Automatizadas, Documentación Viva, PR #56 y Auditoría `@claude`**:
   - Ampliar `Landing2.test.jsx`, `Phase5MarketingStudio.test.jsx` y `adminPhase5MarketingStudio.test.js`.
   - Actualizar `HANDOFF_ACTUAL.md` y `ESTADO_REFACTOR.md`, ejecutar suites completas, abrir PR `#56`, validar Deploy Preview en Netlify y auditar con `@claude`.
