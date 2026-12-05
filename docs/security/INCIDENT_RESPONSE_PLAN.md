# ELVIA — Plan Formal de Respuesta a Incidentes de Seguridad y Privacidad (SOC 2 / GDPR / LATAM)

**Versión:** 1.0  
**Vigencia:** 2026-12-05  
**Clasificación:** Uso Interno (Compartible con Clientes Corporativos B2B bajo NDA)  
**Ámbito:** Plataforma multi-tenant ELVIA (`apps/web`, `services/api`, Supabase PostgreSQL/Auth/Storage, Cloudflare, Netlify, Railway, Resend, Anthropic Claude y Google Cloud TTS).

---

## 1. Propósito y Alcance

Este documento establece el procedimiento operativo estándar de **ELVIA** para detectar, clasificar, contener, erradicar, recuperar, auditar y notificar incidentes de seguridad de la información o vulneraciones de datos personales en programas corporativos de transición laboral (*outplacement* y desarrollo de carrera) en Hispanoamérica (LATAM y EE. UU. Hispano).

Aplica obligatoriamente a:
- Personal interno con acceso administrativo en `public.administrators` (`super_admin`, `kam`, `customer_success`, `support`, `marketing`, `finance`).
- Infraestructura productiva y de preproducción (*Staging*).
- Subprocesadores autorizados de datos.

---

## 2. Roles y Comité de Respuesta a Incidentes (CIRT)

| Rol de Respuesta | Responsable Primario | Responsabilidades Clave |
|---|---|---|
| **Incident Commander (IC)** | Dirección de Tecnología / `super_admin` de guardia | Declara severidad, coordina contención técnica, autoriza revocación de secretos/sesiones y aprueba el cierre del incidente. |
| **Líder de Seguridad y Base de Datos** | Ingeniería Backend & Datos | Ejecuta contención en Railway, Supabase (RLS, RPCs, `auth.sessions`), Cloudflare WAF y análisis forense en `public.platform_audit_logs` y `public.tenant_audit_log`. |
| **Líder de Privacidad y Cumplimiento Legal** | Dirección General / Legal & DPO | Evalúa impacto regulatorio (GDPR, LFPDPPP México, Ley 1581 Colombia, Ley 19.628 / 21.719 Chile, Ley 29733 Perú, CCPA/CPRA EE. UU.) y redacta notificaciones formales. |
| **Enlace Corporativo B2B (KAM / CS)** | Líder de Cuenta (`kam` / `customer_success`) | Comunica actualizaciones oficiales aprobadas a los responsables de RR. HH. / Seguridad de las empresas cliente afectadas, sin compartir datos de otros *tenants*. |

### Matriz de Escalamiento Operativo
1. **Nivel 1 (Detección / Mesa de Ayuda L2):** Analista de guardia en `support` / `customer_success` → escala en `≤ 15 min` ante cualquier sospecha `P0`/`P1`.
2. **Nivel 2 (Ingeniería y Base de Datos):** Líder de Seguridad y Base de Datos → activa contención técnica y preservación forense.
3. **Nivel 3 (Comandancia y Legal):** **Incident Commander (`super_admin`)** + **Líder de Privacidad / DPO** → autorizan rotación de secretos globales, suspensión de *tenants* y comunicaciones regulatorias/contractuales.

---

## 3. Clasificación de Severidad y SLAs Internos

| Severidad | Definición y Ejemplos en ELVIA | Reconocimiento (Ack) | Contención Inicial | Cadencia de Actualización |
|---|---|---|---|---|
| **P0 — Crítica** | Exposición o cruce de datos entre *tenants* B2B (fuga multi-tenant), compromiso de credenciales `service_role` / `AUDIT_HASH_PEPPER` / claves de proveedor IA, evasión de autenticación/MFA o caída total de la plataforma con impacto en integridad de datos. | **≤ 15 min** | **≤ 1 hora** | Cada **60 min** |
| **P1 — Alta** | Compromiso de una cuenta individual `company_admin` (RR. HH.) o de un miembro de `public.administrators`, abuso automatizado que supere controles perimetrales, exposición parcial de PII de un único *tenant* o indisponibilidad prolongada de servicios críticos. | **≤ 30 min** | **≤ 4 horas** | Cada **4 horas** |
| **P2 — Media** | Anomalía en presupuestos/consumo de IA (`ai_cost_budgets` 100 %), intentos reiterados fallidos de escalamiento bloqueados por triggers (`guard_profiles_privileged_columns`), vulnerabilidad alta en dependencia sin explotación activa o incidente menor en subprocesador. | **≤ 4 horas** | **≤ 24 horas** | Diaria |
| **P3 — Baja** | Alertas informativas de *Advisors*, intentos aislados de fuerza bruta bloqueados por `express-rate-limit` / Cloudflare Turnstile o errores de configuración sin impacto en confidencialidad ni integridad. | **≤ 1 día hábil** | **≤ 5 días hábiles** | Al cierre |

---

## 4. Ciclo de Respuesta en 6 Fases (NIST SP 800-61 / SOC 2 CC7.3–CC7.5)

### Fase 1 — Detección y Triage Inicial
Fuentes primarias de detección en ELVIA:
1. **Bitácora Inmutable SOC 2 (`public.platform_audit_logs`)**: protegida por trigger PostgreSQL `trg_platform_audit_logs_immutable` contra `UPDATE`, `DELETE` y `TRUNCATE`, con hash HMAC-SHA256 (`actor_email_hash`, `target_email_hash`, `ip_hash`) para correlación forense sin exponer PII en claro.
2. **Bitácora Multi-Tenant (`public.tenant_audit_log`)** y bitácora GDPR de bajas (`public.deletion_audit_log`).
3. **Telemetría de Errores y Tráfico**: Sentry (`services/api` y `apps/web` con redacción de PII), logs de Railway, Cloudflare WAF/Analytics y alertas automáticas de gasto IA (`70%` / `90%` / `100%` vía `evaluateAiBudgetsAndNotify`).
4. **Canal de Reporte Externo y de Clientes B2B**: buzón dedicado de divulgación responsable y seguridad **`seguridad@elvia.lat`**, además de tickets prioritarios en Helpdesk L2 (`company_support_tickets`) para administradores corporativos de RR. HH.

**Acción inmediata y Cadena de Custodia de Evidencias (primeros 15 minutos):**
- Abrir folio único en el Registro Interno de Incidentes (marca de tiempo UTC, vector observado, *tenants* potencialmente involucrados y evidencia preliminar). El registro formal de incidentes y post-mortems se conserva por un periodo mínimo de **5 años** para auditorías SOC 2 y regulatorias.
- **Prohibido alterar o purgar logs**: toda evidencia exportada (`/api/admin/audit-log/export`, snapshots de logs de Railway/Cloudflare) se sella calculando su **hash SHA-256** en el momento de extracción y se resguarda en repositorio interno de acceso exclusivo a `Incident Commander` y `Líder de Privacidad`.

---

### Fase 2 — Contención Inmediata (Playbooks Específicos ELVIA)

#### Playbook A: Sospecha de Cruce Multi-Tenant o Exposición de Datos B2B (`P0`)
1. Activar modo de contención en el endpoint afectado (deshabilitar ruta o desplegar *hotfix* restrictivo en Railway; tiempo de despliegue < 3 min).
2. Verificar aislamiento de consultas en `services/api/src/modules/tenancy/tenancy.client.js` (`tenantQuery(db, companyId)`) y políticas RLS activas en PostgreSQL.
3. Si existe un *tenant* específico bajo investigación, suspender temporalmente accesos administrativos comprometidos (`profiles.suspended = true` / revocación de sesión en `auth.sessions`).
4. Ejecutar la batería de aislamiento (`npm run test:isolation` contra *Staging*) para reproducir y validar el cierre del vector antes de restaurar operación completa.

#### Playbook B: Compromiso de Cuenta Staff (`public.administrators`) o RR. HH. (`company_admin`) (`P0`/`P1`)
1. Desactivar de inmediato al operador en `public.administrators` (`is_active = false`) o marcar `profiles.suspended = true` desde una cuenta `super_admin` verificada con MFA (`aal2`).
2. Invalidar sesiones activas del usuario en Supabase Auth (`auth.admin.signOut` / revocación de `refresh_tokens` y factores TOTP comprometidos).
3. Auditar todas las acciones ejecutadas por el `actor_id` en `public.platform_audit_logs` durante la ventana de exposición (altas/bajas de licencias, exportaciones CSV `users.exported`, cambios en `company_contracts`, envíos de campañas).
4. Exigir reenrolamiento de contraseña robusta y nuevo factor TOTP (`Mi Seguridad (2FA)`) antes de cualquier reactivación.

#### Playbook C: Exposición o Fuga de Secretos de Infraestructura (`P0`)
1. **Rotación inmediata sin ventana de espera**:
   - `SUPABASE_SERVICE_ROLE_KEY` / JWT Secret: rotar en consola de Supabase y actualizar variables en Railway.
   - `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / credenciales Google TTS: revocar clave en consola del proveedor, emitir clave nueva con límite de gasto y actualizar Railway.
   - `RESEND_API_KEY` / `MARKETING_WEBHOOK_SECRET` / `CRON_SECRET` / `AUDIT_HASH_PEPPER`: generar nuevo secreto criptográfico (`≥ 32 bytes` aleatorios) y redesplegar `services/api`.
2. Inspeccionar historial Git, flujos de GitHub Actions y registros de proveedor para descartar llamadas no autorizadas durante la ventana de compromiso.

#### Playbook D: Abuso de IA, Inyección de Prompts o Desborde de Costos (`P1`/`P2`)
1. Reducir de inmediato el tope mensual en `ai_cost_budgets` o el tope diario global/por *tenant* (`daily_usage_cap` / `daily_usage_scoped`).
2. Bloquear IPs o rangos autónomos atacantes en reglas WAF de Cloudflare.
3. Confirmar que el **PII-Lock estructural** (`services/api/src/platform/ai/policy.js`) y `sanitizarContactoAlucinado` (`shared/pii.js`) permanecieron activos (cero envío de PII de CVs fuera de Anthropic Claude).

---

### Fase 3 — Erradicación
1. Identificar la causa raíz técnica o de proceso (defecto de validación Zod, omisión de middleware `requireStaffPermission` / `requireTenantContext` / `requireMFA`, dependencia vulnerable o configuración externa).
2. Desarrollar parche correctivo en rama dedicada con pruebas automatizadas de regresión obligatorias:
   - `cd services/api ; npm run check ; npm test ; npm audit --omit=dev`
   - `cd apps/web ; npx vitest run ; npm run build ; npm audit --omit=dev`
3. Ejecutar revisión de seguridad automatizada (`@claude`) y revisión humana antes de fusionar a `main`.
4. Si involucra base de datos, versionar migración SQL en `supabase/migrations/`, validar con `Supabase Security & Performance Advisors` en *Staging* (`ELVIA LAT Ref`) y aplicar de forma controlada en Producción (`ELVIA LAT`).

---

### Fase 4 — Recuperación
1. Desplegar corrección verificada en Producción (Railway / Netlify / Supabase).
2. Restablecer gradualmente cuentas o integraciones suspendidas tras confirmar credenciales y MFA renovados.
3. Monitorear de forma intensiva durante las siguientes **72 horas** logs de auditoría (`platform_audit_logs`), tasas `401`/`403`/`429`/`5xx` y consumo de IA.

---

### Fase 5 — Notificación Regulatoria y a Clientes B2B

Cuando se confirme una vulneración de seguridad que afecte la confidencialidad, integridad o disponibilidad de datos personales de participantes o empresas cliente:

| Jurisdicción / Marco | Plazo Máximo de Notificación | Contenido Mínimo de la Notificación |
|---|---|---|
| **Contratos Corporativos B2B (Rol Encargado / Data Processor)** | **≤ 48 horas** desde la confirmación (o el plazo menor pactado en el DPA del cliente) | Naturaleza del incidente, categorías y volumen aproximado de registros del *tenant* afectado (jamás datos de otros *tenants*), medidas de contención aplicadas, contacto del IC/DPO y acciones recomendadas. |
| **GDPR — Rol Encargado B2B (Art. 33.2)** | **Sin dilación indebida (objetivo ≤ 24–48 h)** hacia la empresa cliente (**Responsable del Tratamiento / Controller**) | En programas corporativos B2B, ELVIA actúa como *Data Processor*: notifica al cliente Responsable para que este evalúe y, si procede, notifique a la autoridad de control competente dentro de las **≤ 72 horas** del Art. 33.1 (y a los titulares conforme al Art. 34). Cuando ELVIA actúe como Responsable directo (p. ej. contactos comerciales propios B2B), ELVIA notifica a la autoridad competente en **≤ 72 horas**. |
| **México (LFPDPPP y Reglamento)** | **Sin dilación** una vez confirmada una vulneración que afecte de forma significativa los derechos patrimoniales o morales de los titulares. | Naturaleza del incidente, datos personales comprometidos, recomendaciones de autoprotección, acciones correctivas inmediatas y medio de contacto. |
| **Colombia (Ley 1581 de 2012 / SIC)** | Reporte en RNBD / SIC dentro de los **15 días hábiles** siguientes al momento en que se detectaron los incidentes (y notificación oportuna al Responsable B2B). | Descripción del incidente, alcance, controles ejecutados y plan de remediación. |
| **Chile (Ley 19.628 / Ley 21.719) y Perú (Ley 29733 / ANPDP)** | **Sin dilación indebida** conforme a los plazos de notificación de brechas vigentes y acuerdos contractuales con la empresa empleadora. | Alcance técnico, impacto sobre titulares y medidas de mitigación. |
| **EE. UU. Hispano (CCPA/CPRA y leyes estatales de notificación de brechas)** | En el plazo más expedito posible y sin demora irrazonable conforme al estado de residencia de los titulares afectados y al contrato B2B. | Fecha/ventana estimada, tipos de información involucrada y canales de asistencia. |

> **Regla de Confidencialidad Multi-Tenant:** Ningún comunicado enviado a un cliente corporativo contendrá nombres, dominios, métricas ni identificadores de otras organizaciones usuarias de ELVIA.

---

### Fase 6 — Lecciones Aprendidas y Post-Mortem (SLA: ≤ 5 Días Hábiles)
Todo incidente `P0` o `P1` requiere un **Informe Post-Mortem sin culpa (*Blameless Post-Mortem*)** dentro de los 5 días hábiles posteriores al cierre:
1. Línea de tiempo exacta en UTC (detección → triage → contención → erradicación → recuperación).
2. Causa raíz técnica y por qué los controles previos no lo bloquearon antes.
3. Evidencia de no afectación (o alcance exacto verificado) respaldada por `platform_audit_logs`.
4. Acciones preventivas permanentes (nuevos tests en CI, endurecimiento de reglas RLS/triggers, validaciones Zod o controles WAF) con responsable y fecha compromiso.

---

## 5. Controles Preventivos Permanentes y Mantenimiento del Plan

- **Retención y minimización automática**: purga diaria automatizada a 180 días de `cv_results` (`purge_expired_cv_results()`) y planes de emprendimiento (`purge_expired_entrepreneurship_plans()`), verificada en `pg_cron`.
- **Auditoría continua de dependencias**: ejecución bloqueante de `npm audit --omit=dev` en cada Pull Request mediante `.github/workflows/security-audit.yml`.
- **MFA y privilegio mínimo**: roles segregados en `public.administrators` (`staffPermissions.js`), MFA TOTP obligatorio en Portal RR. HH. y campañas comerciales B2B (`verifyAal2`), y soporte `REQUIRE_SUPER_ADMIN_MFA=true` para administración central.
- **Revisión y simulacro (*Tabletop Exercise*)**: este plan se revisa y ejercita al menos **una vez cada 6 meses** o tras cualquier cambio arquitectónico mayor en la plataforma.
