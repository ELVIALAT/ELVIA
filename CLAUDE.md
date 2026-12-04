# ELVIA® — Guía de Arquitectura y Reglas de Desarrollo

## Misión y Producto
ELVIA® es una plataforma SaaS **B2B multi-tenant** de acompañamiento en transición laboral (outplacement y carrera) para Hispanoamérica (LATAM + USA Hispano). Combina mentoría estratégica asistida por IA con herramientas de alto impacto (Gerente de Búsqueda, Factoría de CV Harvard Standard ATS-Friendly, LinkedIn® Pro, Simulador de Entrevistas y Portal Corporativo de RRHH).

- **Prioridad #1**: Confidencialidad, aislamiento multi-tenant y seguridad de datos de candidatos y empresas cliente.
- **Tono de producto**: Español neutro pero cercano, profesional, empático y sin frialdad corporativa.
- **Branding**: Usar siempre `ELVIA` (sin símbolo `®` mientras no sea marca registrada) y `LinkedIn® Pro`. Nunca dejar referencias legacy a `Optima`.

---

## Estructura del Monorepo
- `apps/web/` — Frontend SPA (**Vite + React + Tailwind CSS**, **Node 24** / npm 11 por compatibilidad de `@rollup/rollup-linux-x64-gnu` en CI).
  - `src/features/*/` — Módulos por dominio (`api.js` encapsula toda llamada a Supabase/backend; **0 llamadas `supabase.from(...)` directas en `src/pages/`**).
  - `src/utils/pdf.js` — Helper único de generación PDF client-side con `html2pdf.js` (snapshot DOM→canvas→PDF, NO `pdf-lib`).
- `services/api/` — Backend REST (**Node.js 22 LTS + Express**, desplegado en Railway).
  - `src/modules/` — Módulos por dominio (`tenancy`, `hr`, `admin`, `cv`, `interview`, `linkedin`, `jobs`, `mentor`).
  - `src/platform/ai/` — Capa única de IA (`policy.js`, `runner.js`, `providers/`, `cost/`, `shared/pii.js`).
  - `src/middleware/` — `auth.js`, `requireRole.js`, `requireMFA.js`, `auditAdmin.js`.
- `supabase/migrations/` — Migraciones PostgreSQL + RLS + triggers de seguridad + `pg_cron`.
- `packages/` — Paquetes compartidos del monorepo.
- `docs/superpowers/` — Documentación de arquitectura y estado del refactor (`HANDOFF_REFACTOR.md`, `ESTADO_REFACTOR.md`, `AI_LAYER_MAPPING.md`).

---

## Stack e Infraestructura
- **Frontend**: Netlify (`netlify.toml` con CSP estricta, HSTS y headers OWASP; sin Microsoft Clarity).
- **Backend**: Railway (Node 22, Express, `helmet`, `express-rate-limit`).
- **Base de datos / Auth / Storage**: Supabase (PostgreSQL con RLS, Supabase Auth con TOTP MFA).
- **Correo transaccional**: Resend (SPF/DKIM/DMARC en `elvia.lat`).
- **Seguridad perimetral**: Cloudflare (DNS, WAF/Turnstile anti-bot, Web Analytics sin cookies/PII).
- **IA Engine**: Anthropic Claude (`claude-sonnet-4-6` y `claude-haiku-4-5-20251001`) vía `services/api/src/platform/ai/`.
  - **PII-Lock estructural**: toda tarea con PII (`piiLock: true`) está bloqueada a Claude en código.
  - **Producción B2B / Enterprise**: configurar `AI_NONPII_PROVIDER=claude` para operar **100% en Anthropic Claude** (cero egreso a DeepSeek).

---

## Reglas de Seguridad e Invariantes (Obligatorias)
1. **Aislamiento Multi-Tenant**:
   - Las rutas HR operan vía `modules/tenancy/tenancy.client.js` (`service_role` + `tenantQuery(db, companyId)`). Nunca ejecutar queries de negocio HR sin `tenantQuery` ni sin validar el `company_id` del usuario autenticado (`requireTenantContext`).
   - En PostgreSQL, los triggers de `20261129000000_guard_privileged_profile_columns.sql` impiden que un usuario `authenticated` modifique `is_admin`, `role`, `company_id`, `suspended`, `plan`, `plan_expires_at` o `free_trial_expires_at` en `profiles` o columnas privilegiadas en `administrators`. Jamás debilitar estos triggers ni abrir policies `UPDATE` sin guard.
   - El panel de RR. HH. consulta métricas agregadas mediante `/api/contracts/hr`. Super Admin configura cupos, responsable KAM y plazos en `company_contracts`. La activación usa días calendario (10 por defecto) y la vigencia de uso parte del alta (90 días por defecto).
2. **MFA y Control de Acceso**:
   - Rutas HR/B2B protegidas con `auth`, `requireRole(...)`, `requireTenantContext` y `requireMFA`.
   - Rutas `super_admin` soportan `requireSuperAdminMFA` (activar con `REQUIRE_SUPER_ADMIN_MFA=true` una vez enrolado TOTP).
3. **Protección PII y Sanitización**:
   - Cero PII en logs, telemetría o analítica (hashear emails con SHA-256 en auditoría GDPR).
   - `sanitizarContactoAlucinado` (`services/api/src/platform/ai/shared/pii.js`) elimina emails, URLs y teléfonos alucinados por IA no presentes en el CV fuente.
   - Validar URLs de redirección/enlaces con `new URL(rawUrl).origin` contra whitelist exacta (nunca `.startsWith()`).
   - En frontend, sanitizar HTML dinámico con `DOMPurify`.
   - Retención de resultados de CV: purga automática a 180 días (`purge_expired_cv_results()` vía `pg_cron` y respaldo cron `/api/admin/cron/purge-expired-cvs`).
4. **Estabilidad y Costos**:
   - Límite diario por usuario/plan (AI Hard Cap) y ledger de costos en `platform/ai/cost/`.
   - Paginación sistemática con `.range()` en backend y `sessionStorage` para flujos críticos (Password Recovery).
   - Nunca exponer `err.message` crudo al cliente en errores `5xx`.

---

## Comandos de Verificación y Flujo de Trabajo

### Windows PowerShell (Obligatorio)
- **Chaining**: NUNCA usar `&&`. Usar siempre `;` para comandos secuenciales.
  - Correcto: `git add . ; git commit -m "..."`

### Verificación antes de cualquier PR o merge
- Backend (`services/api`, Node 22):
  - `cd services/api ; npm run check ; npm test`
- Frontend (`apps/web`, Node 24 en CI):
  - `cd apps/web ; npx vitest run ; npm run build`
- Aislamiento multi-tenant (solo manual contra staging, nunca en CI):
  - `cd services/api ; npm run test:isolation`

### Reglas Git y PRs
- Trabajar siempre en ramas de feature/fix y abrir Pull Request hacia `main` (nunca push directo a `main` en producción).
- No subir documentación confidencial de clientes/licitaciones al repositorio.
- Mantener `AGENTS.md` y `CLAUDE.md` sincronizados cuando cambie la arquitectura.

### Optimización de Tokens y Delegación por Modelo (Subagentes)
- El modelo principal seleccionado por el usuario se reserva para decisiones de arquitectura, migraciones SQL, seguridad multi-tenant, revisión crítica e integración final.
- Al delegar subtareas mediante subagentes (`invoke_subagent`), seleccionar explícitamente el nivel de modelo según la complejidad para optimizar créditos y latencia:
  - `flash_lite`: búsquedas en el repositorio, lecturas de contexto amplio, verificaciones mecánicas y mapeo de archivos.
  - `flash`: implementación de componentes UI acotados, ajustes de estilos/copy, generación de tests rutinarios y navegación/QA en `browser`.
  - `pro` (o `inherit` si el principal ya es equilibrado/alto): únicamente para depuración compleja, diseño de seguridad/RLS o lógica de negocio crítica.
- Evitar releer archivos completos cuando baste un rango de líneas (`StartLine`/`EndLine`) o `Select-String`, y trabajar en entregas incrementales sin refactorizaciones innecesarias.
