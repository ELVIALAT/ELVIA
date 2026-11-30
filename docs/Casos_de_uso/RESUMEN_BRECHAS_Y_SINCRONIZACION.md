# Resumen de Sincronización de Casos de Uso y Brechas Detectadas — ELVIA®

**Fecha de sincronización**: 30 de noviembre de 2026  
**Alcance**: Auditoría y actualización de los **14 documentos** en `docs/Casos_de_uso/` contra el código real del monorepo refactorizado (`apps/web/`, `services/api/`, `supabase/migrations/`).  
**Estándar aplicado**: Operación **100% B2B multi-tenant**, branding **ELVIA®** y **LinkedIn® Pro** (cero referencias legacy a *Optima* o flujos B2C de compra/créditos), capa única de IA **100% Anthropic Claude** (`AI_NONPII_PROVIDER=claude`, `piiLock: true`), aislamiento multi-tenant vía `tenantQuery` y autenticación **MFA (TOTP)**.

---

## 1. Matriz de Sincronización de los 14 Casos de Uso

| # | Documento | Estado | Principales Correcciones Aplicadas |
| :--- | :--- | :--- | :--- |
| 1 | `Modulo_B2B_Colaborador_Dashboard.md` | Sincronizado | Branding `ELVIA®` / `LinkedIn® Pro`, arquitectura `features/*` (0 `supabase.from` en `pages/`), modo 100% B2B y rutas vigentes. |
| 2 | `Modulo_B2B_HR_Admin.md` | Sincronizado | Aislamiento `tenantQuery(db, companyId)` + `requireTenantContext` + `requireMFA`, revocación inmediata por `is_active`, alta CSV allowlist (`area`, `cargo_actual`, `cohort_default: null`) y enlace co-branded `/activar`. |
| 3 | `Modulo_B2B_Onboarding_Bienvenida.md` | Sincronizado | Flujo 100% B2B, `ActivarCuenta.jsx` con redirección por rol (`company_admin` → `/:sector/:slug/hr?activated=1`), eliminación de copy legacy y dominios `https://www.elvia.lat`. |
| 4 | `Modulo_B2B_Portal_Acceso_Registro.md` | Sincronizado | Portal unificado `/empresas/:slug` y `/universidades/:slug`, MFA TOTP en `LoginHR.jsx` y `LoginEmpresa.jsx`, `require_mfa` en `COMPANY_PUBLIC_FIELDS`, y triggers PostgreSQL `guard_privileged_profile_columns`. |
| 5 | `Modulo_Candidato_Biblioteca.md` | Sincronizado | Alineación a catálogo real de recursos B2B, `featuresDesbloqueadas` y branding `ELVIA®`. |
| 6 | `Modulo_Candidato_Bienestar.md` | Sincronizado | Alineación a capa `features/` y modo 100% B2B sin gating de créditos B2C. |
| 7 | `Modulo_Candidato_CV_Harvard.md` | Sincronizado | 100% Anthropic Claude (`claude-sonnet-4-6` / `piiLock: true`), `sanitizarContactoAlucinado`, `utils/pdf.js` (`html2pdf.js`), purga de retención 180 días (`cv_results` + Storage `cvs` protegiendo `profiles.cv_path`), eliminación de `pdf-lib` / DeepSeek. |
| 8 | `Modulo_Candidato_CV_vs_Vacante.md` | Sincronizado | Umbral unificado `≥ 75%` en `Pipeline.jsx`, `MisCVs.jsx` y `BotonesDescarga.jsx`, 100% Anthropic Claude, rate limit + `dailyCap` y sanitización CSV contra formula injection. |
| 9 | `Modulo_Candidato_LinkedIn_Pro.md` | Sincronizado | Branding **LinkedIn® Pro**, 100% Anthropic Claude (`piiLock: true`), gating `featuresDesbloqueadas` + `FeatureLocked` (sin `ProGate`/B2C). |
| 10 | `Modulo_Candidato_Mentor.md` | Sincronizado | 100% Anthropic Claude + búsqueda textual en `elvia_knowledge` (no vectorial), `dailyCap` y protección anti-PII en logs. |
| 11 | `Modulo_Candidato_Proyecto_Laboral.md` | Sincronizado | Pesos reales (`25% / 15% / 10% / 10% / 30% / 10%`, Optimizador requiere `optimizer.cv_generado === true`), ruta real `/reporte-visual/:id`, endpoints reales (`features/career-project/api.js`, `/api/cv/oferta-valor-ia`, `/api/cv/infografia-proyecto`), 100% Claude, `dailyCap` y eliminación de *Optima*. |
| 12 | `Modulo_Candidato_Simulador_Entrevistas.md` | Sincronizado | Corrección de título (*Simulador*), 100% Claude (`interview.preguntas` Haiku `piiLock: true`, `interview.evaluar` Sonnet), `POST /api/interview/tts` (OpenAI `tts-1` con `dailyCap` y fallback nativo), `FeatureLocked` B2B y datos de ejemplo genéricos. |
| 13 | `Modulo_Central_Superadmin_CRM.md` | Sincronizado | `requireSuperAdminMFA`, `administrators.is_active = true` (sin fallback a `profiles.role`), `auditAdmin`, endpoints reales (`ai-cost`, `companies`, `config`, `knowledge/logs`, crons de retención 180d + Storage), 100% Claude y wizard co-branded sin contraseñas en texto claro. |
| 14 | `Modulo_Central_Waitlist_Referidos.md` | Sincronizado (Legacy) | Marcado como **Deprecado en Frontend (Modo 100% B2B)**: `/waitlist` redirige a `/` (`Landing2.jsx` `modoComercial: true` con `POST /api/email/contacto-comercial`, 3 req/10min/IP); `/api/waitlist` solo lectura histórica `super_admin`. |

---

## 2. Brechas Detectadas (Documentación vs. Código Real)

### A. Módulos activos en el código sin documento de caso de uso dedicado
1. **Gerente de Búsqueda / Pipeline de Vacantes (`/pipeline`, `Pipeline.jsx`, `modules/jobs/`)**: Solo aparece referenciado de forma transversal en *CV vs Vacante* y *Simulador de Entrevistas*; conviene crear `Modulo_Candidato_Pipeline_Vacantes.md`.
2. **Mis CVs y Historial de Documentos (`/mis-cvs`, `MisCVs.jsx`)**: Gestión del repositorio de CVs Harvard generados, descargas PDF y retención de 180 días.
3. **Evaluaciones y Test Psicométricos / Competencias (`/evaluaciones` / `modules/` si aplica)**: Documentar cuando se consolide en el nuevo menú lateral.
4. **Red de Expertos / Sesiones (`/expertos`) e Infografías (`/infografias`)**: Presentes en `apps/web/src/routes/registry.jsx`, sin especificación funcional propia.
5. **Capa de Gobernanza de IA y Costos (`services/api/src/platform/ai/`)**: Política `piiLock`, ledger de costos (`ai_usage_ledger`) y `AI Hard Cap` (`dailyCap`).
6. **Nuevo Módulo `Emprendimiento` + Rediseño de `Sidebar.jsx`**: Especificación y plan redactados en `docs/superpowers/specs/2026-11-30-sidebar-y-emprendimiento-design.md` (pendiente de aprobación antes de implementar código).

### B. Hallazgos técnicos menores detectados durante la auditoría (Backlog recomendado post-PR)
| Prioridad | Ubicación | Brecha Detectada | Acción Recomendada |
| :--- | :--- | :--- | :--- |
| **Media** | `apps/web/src/routes/registry.jsx` | Las rutas `/expertos` e `/infografias` no declaran `guard: 'private'` explícito en el registro de rutas. | Añadir `guard: 'private'` en un PR de hardening de rutas y validar redirección a login. |
| **Baja** | `apps/web/src/pages/Auth.jsx` | Redirección residual hacia `/cv-optimizer` (ruta oculta/reemplazada por `/cv-desde-cero`). | Unificar destino hacia `/proyecto-laboral` o `/cv-desde-cero`. |
| **Baja** | `apps/web/src/pages/Perfil.jsx` | Restos de UI histórica relacionada con contadores de créditos B2C. | Limpiar bloques visuales legacy para alinear 100% con licenciamiento B2B. |
| **Baja** | `apps/web/src/features/linkedin/api.js` | Función auxiliar apuntando a ruta no montada (`/generate-analysis`). | Eliminar código muerto si no tiene consumidores activos. |
| **Baja** | `apps/web/src/` (`sessionStorage`) | Claves internas históricas `optima_recovery_*` usadas en flujo de recuperación de contraseña. | Migrar de forma coordinada a `elvia_recovery_*` manteniendo lectura dual temporal durante una ventana de release para no romper sesiones en curso. |

---

## 3. Verificación de Invariantes Documentales
- **Cero referencias a `Optima` como marca vigente** en los 14 casos de uso.
- **Cero menciones a `DeepSeek` como motor activo en producción B2B** (100% **Anthropic Claude**).
- **Cero datos confidenciales de clientes o licitaciones** dentro de `docs/Casos_de_uso/`.
- **Coherencia 1:1** entre `AGENTS.md`, `CLAUDE.md`, migraciones SQL, middlewares de seguridad y casos de uso.
