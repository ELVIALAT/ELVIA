# Especificación Técnica — Guía Salarial ELVIA (`/guia-salarial`)

**Fecha**: 2026-12-19  
**Rama**: `feat/guia-salarial` (base `main` `47dba8a`)  
**Alcance**: Compendio salarial consolidado en PostgreSQL, motor determinístico de comparación, informe PDF ejecutivo, estrategia de negociación opcional con Inteligencia ELVIA (Claude Haiku bajo clic) y pestaña de administración en `/admin` con importador CSV/Excel.

---

## 1. Objetivos y Principios de Producto

- Entregar a cada participante en transición una herramienta confiable y accionable para comparar su compensación actual y esperada frente a bandas consolidadas de mercado (prioridad **México 2026**, extensible a toda Hispanoamérica y EE. UU. Hispano).
- **Cero alucinación en cifras**: el posicionamiento cuantitativo (percentiles `P25 / P50 / P75`, brechas en moneda local y USD, normalización 12 vs 13/14 pagos) es **100 % determinístico** (`$0` de costo de IA).
- **IA solo bajo clic**: la tarea `salary.negotiationBrief` (`claude-haiku-4-5-20251001`, `piiLock: true`, `neutralSpanish: true`) recibe únicamente las cifras ya calculadas y genera argumentos y guion de negociación.
- **Confidencialidad multi-tenant**: los informes y comparaciones del participante son estrictamente privados (`auth.uid() = user_id`); RR. HH. jamás accede a ellos.
- **Autogestión sin código**: `/admin` permite crear ediciones en borrador, descargar plantilla CSV canónica, importar y validar bandas con vista previa, ajustar `fx_rates` USD y publicar/archivar en un clic.
- **Identidad visual**: ELVIA v3 (`#F4F8FB`, `#0B1F36`, `#FFFFFF`, `#00B4B8`, `#007A7D`, `#EBF8F8`), `Elms Sans`, SVGs vectoriales (`ElviaIcons`), botones pill `≥48px`, bilingüe `es`/`en` (español neutro `tú`).

---

## 2. Bloque 1 — Modelo de Datos y Seguridad RLS

Migración: `supabase/migrations/20261219010000_salary_guide_benchmarks.sql`.

1. **`public.salary_guide_editions`**
   - Versionado anual/semestral (`code`, `title`, `year`, `status` ∈ `draft | published | archived`).
   - `methodology_note_es`, `methodology_note_en` (visibles al participante).
   - `internal_sources_note` (uso interno Admin para trazabilidad de fuentes que alimentaron el compendio).
   - `fx_rates` (`jsonb` con tasas referenciales por 1 USD).
   - Índice único parcial `idx_salary_editions_single_published` garantiza como máximo una edición `published`.
   - RLS: `SELECT` solo para `authenticated` cuando `status = 'published'`. Escritura exclusiva `service_role`.

2. **`public.salary_benchmarks`**
   - Bandas normalizadas: `country_code` (ISO-2), `region_city`, `currency` (ISO-3), `functional_area`, `role_title_es`, `role_title_en`, `role_aliases` (`text[]` con índice GIN), `seniority` (`analyst | specialist | manager | senior_manager | director | vp_c_level`), `company_size` (`all | pyme | mid | enterprise`), `period_basis` (`monthly | annual`), `salary_type` (`gross`), `payments_per_year` (`12..16`), `p25 <= p50 <= p75`, `variable_bonus_pct_min/max`, `notes_es/en`.
   - Índice único compuesto por `(edition_id, country_code, region_city, functional_area, role_title_es, seniority, company_size)`.
   - RLS: `SELECT` solo para `authenticated` en ediciones `published`. Escritura exclusiva `service_role`.

3. **`public.salary_comparison_reports`**
   - Historial privado de comparaciones del participante: `user_id`, `company_id`, `edition_id`, `benchmark_id`, `input_snapshot`, `result_snapshot`, `ai_strategy`.
   - RLS estricto: `SELECT / INSERT / UPDATE / DELETE` solo cuando `(SELECT auth.uid()) = user_id`.

4. **Semilla inicial México 2026 (`2026-mx-v1`)**
   - 36 bandas de referencia bruta mensual en `MXN` cubriendo 8 áreas funcionales (`Tecnología`, `Finanzas`, `Comercial`, `Operaciones`, `Marketing`, `Recursos Humanos`, `Legal`, `Dirección General`), bilingües y con alias de búsqueda. Reemplazables o ampliables desde `/admin`.

---

## 3. Bloque 2 — Experiencia del Participante, Motor Determinístico, PDF e IA

- **Backend** (`services/api/src/modules/salary-guide/`):
  - `salaryGuide.math.js`: normalización de compensación anualizada (12/13/14 pagos + bono), equivalencia USD, interpolación lineal de percentil (`1..99`), clasificación (`below_market`, `competitive`, `above_median`, `top_quartile`) y validación estricta de importación CSV.
  - Endpoints bajo `/api/salary-guides` (`auth`, `Cache-Control: no-store`):
    - `GET /meta`: edición publicada, países, áreas, seniorities, tamaños, tasas USD y notas metodológicas.
    - `GET /benchmarks`: búsqueda filtrada (tolerante a acentos y sinónimos).
    - `POST /compare`: cálculo determinístico + 3–5 roles adyacentes + guardado opcional en `salary_comparison_reports`.
    - `GET /reports`: últimos informes guardados del participante.
    - `POST /negotiation-brief` (`dailyCap`): llama a `complete()` con `TASKS.SALARY_NEGOTIATION_BRIEF` (`claude-haiku-4-5-20251001`, `piiLock: true`, `neutralSpanish: true`), usando únicamente cifras ya calculadas, con fallback estructurado ante error de parseo.

- **Frontend** (`apps/web/src/pages/GuiaSalarial.jsx` + `apps/web/src/features/salary-guide/`):
  - Ruta privada `/guia-salarial`, accesible desde `Sidebar` y desde un acceso directo en `PanelCompensacion`.
  - Flujo de 3 pasos en una sola pantalla:
    1. Mercado y puesto (autocompleta país desde el perfil, fallback `MX`).
    2. Compensación actual y esperada (autocompletada vía `mergeCompensacionData`, editable para simular sin alterar perfil).
    3. Informe visual (`SalaryBandBar`), percentil, brechas vs `P50` y `P75` en moneda local y USD, base mensual vs anualizado, roles adyacentes, descarga PDF (`html2pdf.js` vía `utils/pdf.js`), botón opcional de Estrategia de Negociación con Inteligencia ELVIA e historial privado reciente.

---

## 4. Bloque 3 — Administración en `/admin` y Pruebas

- Endpoints bajo `/api/admin/salary-guides` (`auth`, `requireStaffPermission`, `requireSuperAdminMFA`, `auditAdmin`, `Cache-Control: no-store`, parser JSON `2mb`):
  - `GET /editions` (`platform:knowledge_view`)
  - `POST /editions` (`platform:knowledge_manage`)
  - `PATCH /editions/:id` (`platform:knowledge_manage`) — al publicar archiva automáticamente cualquier edición previa.
  - `POST /editions/:id/import` (`platform:knowledge_manage`) — valida todas las filas antes de escribir (`mode: 'append' | 'replace'`), inserta en lotes de 200.
  - `GET /template.csv` (`platform:knowledge_view`)
- UI: `apps/web/src/components/admin/tabs/SalaryGuidesTab.jsx` integrada en `Admin.jsx` con selector de edición, alta de borrador, editor de `fx_rates` / notas metodológicas, descarga de plantilla CSV, parser RFC-4180 con vista previa y resaltado de errores por fila, importación append/replace y publicación/archivo en 1 clic.
- Pruebas:
  - Backend: `salaryGuide.test.js` (math, validación CSV, guardas 401/403, AI brief mockeado).
  - Frontend: `GuiaSalarial.test.jsx` (CSV parser, autofill, comparación, botón IA bajo clic) + `LocaleContext.test.jsx` (paridad `es`/`en` y español neutro).

---

## 5. Pendiente de Despliegue

- Staging se encuentra pausado temporalmente al redactar este spec. La migración `20261219010000_salary_guide_benchmarks.sql` queda versionada en el repositorio para aplicarse primero en Staging al reactivarlo o en Producción bajo autorización explícita.
