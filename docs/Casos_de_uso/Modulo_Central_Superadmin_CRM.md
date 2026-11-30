# Documentación de Gobierno y Casos de Uso — Portal Superadmin & CRM B2B

Este documento detalla la gobernanza técnica y funcional del **Portal Superadmin, CRM Multi-Tenant, Costos de IA y Base de Conocimiento (`Admin.jsx`, `modules/admin/` & `elvia_knowledge`)** de la plataforma **ELVIA®**.

---

## 🧩 Formato B: Ficha de Módulo — Superadmin Portal

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Portal Superadmin & CRM Multi-Tenant (Admin Dashboard). |
| **Responsabilidad** | **Qué resuelve**: Panel de control global del ecosistema para administradores generales. Permite monitorear la salud e integraciones del sistema en tiempo real (`UC-ADM-001`), dar de alta y configurar tenants B2B mediante un asistente multi-tenant (`UC-ADM-002`), eliminar usuarios bajo protocolo OTP de alta seguridad (`UC-ADM-003`), monitorear costos de IA (`ai-cost`), administrar configuraciones y empresas, cargar documentos PDF/TXT a la base de conocimiento textual (`elvia_knowledge`), ejecutar crons administrativos (retención de 180 días y triggers de correo) y auditar logs.<br>**Qué NO resuelve**: Edición directa de esquemas DDL en PostgreSQL. |
| **Usuarios** | Roles: `super_admin` (`superadmin@elvia.lat`, activo en `administrators.is_active = true`). |
| **Casos de uso incluidos** | `UC-ADM-001`, `UC-ADM-002`, `UC-ADM-003`, `UC-ADM-004`. |
| **Datos que toca** | `companies`, `administrators`, `profiles`, `deletion_audit_log`, `elvia_knowledge`, `knowledge_logs`, `tenant_audit_log`, `ai_usage_ledger`. |
| **Endpoints** | `GET /api/admin/system-status`, `GET /api/admin/ai-cost`, `GET /api/admin/companies`, `PATCH /api/admin/companies/:id`, `POST /api/admin/companies/:id/logo`, `GET /api/admin/tenants/check-slug/:slug`, `POST /api/admin/tenants`, `POST /api/admin/config`, `DELETE /api/admin/users/:id`, `POST /api/admin/users/delete-otp-request/:id`, `POST /api/admin/knowledge/upload`, `GET /api/admin/knowledge/logs`, `GET /api/admin/audit-log`, `POST /api/admin/cron/email-triggers`, `POST /api/admin/cron/purge-expired-cvs`. |
| **Reglas de negocio** | 1. **MFA, Rol Activo y Auditoría Mandatoria**: Todos los endpoints bajo `/api/admin/*` exigen `auth` + `requireRole('super_admin')` (verificado exclusivamente contra `administrators.is_active = true`, nunca vía fallback a `profiles.role`) + `requireSuperAdminMFA` (activo cuando `REQUIRE_SUPER_ADMIN_MFA=true`, TOTP en `AdminLogin`) + `auditAdmin`.<br>2. **Borrado Protegido (OTP)**: Para eliminar permanentemente una cuenta de usuario, el superadmin solicita un token OTP de un solo uso enviado por correo, confirmando antes del borrado en cascada.<br>3. **Paginación de Auditorías**: Toda consulta de auditoría usa `.range()` obligatorio (máximo 100 registros por página).<br>4. **Purga de Retención 180 días**: `POST /api/admin/cron/purge-expired-cvs` purga resultados vencidos (>180 días) en `cv_results` y archivos huérfanos en el bucket `cvs` protegiendo los CVs maestros activos en `profiles.cv_path` (soporta modo `dryRun` estricto). |
| **Dependencias** | Supabase Admin Client (`service_role`), Anthropic Claude API, Resend (OTPs y correos de bienvenida a HR), `pdf-parse` (extracción de texto en chunks para `elvia_knowledge`). |
| **Riesgos** | Compromiso de credenciales de Superadmin o destrucción de cuentas por error operativo. |
| **Definition of Done** | - El sistema registra en `deletion_audit_log` el hash SHA-256 del correo del usuario borrado para cumplimiento GDPR/LFPDPPP.<br>- El asistente de creación de tenants crea la compañía (`require_mfa` configurable), crea el `company_admin` y envía un correo co-branded con enlace de activación (`/empresas/:slug/activar` o `/universidades/:slug/activar`), sin enviar contraseñas temporales en texto claro. |

---

## 📄 Formato A: Casos de Uso de Superadmin

### 1. UC-ADM-001: Chequeo de Salud del Sistema (Integraciones)
* **ID**: `UC-ADM-001`
* **Nombre**: Chequeo de Salud de Integraciones Externas.
* **Actor principal**: `super_admin`.
* **Actores secundarios**: Supabase Auth/DB, Anthropic Claude API, Resend API, Sentry.
* **Objetivo**: Monitorear en tiempo real la disponibilidad y latencia de todas las APIs e integraciones críticas que operan en el ecosistema.
* **Precondiciones**: Sesión activa con privilegios de `super_admin` (y TOTP verificado si `REQUIRE_SUPER_ADMIN_MFA=true`).
* **Flujo principal**:
  1. El Superadmin ingresa a la pestaña "Estado del Sistema".
  2. El frontend realiza una llamada a `GET /api/admin/system-status`.
  3. El backend ejecuta pruebas de conectividad y lectura rápida en Supabase DB/Auth.
  4. Valida la configuración activa de Anthropic Claude (`ANTHROPIC_API_KEY` / `AI_NONPII_PROVIDER=claude`), Resend y Sentry.
  5. Mide la latencia de respuesta en milisegundos.
  6. Devuelve un mapa con el estatus individual de cada recurso (`'active'`, `'configured'`, `'inactive'`, `'error'`).
  7. El frontend renderiza un listado cromático visual de salud con widgets descriptivos.
* **Datos usados**: Configuración y estatus del sistema.
* **Pruebas mínimas**: Consultar el endpoint y validar que el widget de base de datos muestre `'active'` indicando la latencia exacta de respuesta (ej: `Latency: 28ms`) y que Anthropic figure configurado.

---

### 2. UC-ADM-002: Alta Transaccional de Tenant B2B (Multi-tenant Wizard)
* **ID**: `UC-ADM-002`
* **Nombre**: Creación transaccional de nueva empresa y administrador HR.
* **Actor principal**: `super_admin`.
* **Actores secundarios**: Supabase Auth Admin, Resend Service.
* **Objetivo**: Configurar de extremo a extremo una nueva corporación o universidad en el portal, automatizando el onboarding seguro del `company_admin`.
* **Precondiciones**: Formulario de tenant rellenado (Nombre de empresa, sector `empresa`/`universidad`, slug único, dominio corporativo permitido, configuración `require_mfa` y datos del HR Admin).
* **Flujo principal**:
  1. El Superadmin ingresa al Wizard de Creación de Tenants (`B2BTab.jsx`).
  2. Ingresa el slug deseado; el frontend espera la pre-validación en tiempo real contra `GET /api/admin/tenants/check-slug/:slug` antes de habilitar el avance del Paso 1.
  3. Rellena los datos de branding (colores hexadecimales, co-branding, logo) y configura el toggle `require_mfa` (MFA obligatorio para el portal HR) en el Paso 3, y presiona "Crear Tenant".
  4. El backend ejecuta el alta en base de datos (`POST /api/admin/tenants`):
     * Inserta la empresa en la tabla `companies` (incluyendo `require_mfa`).
     * Crea el usuario auth para el HR Admin y lo registra en `administrators` (`role = 'company_admin'`, `is_active = true`, `company_id`) y en `profiles`.
     * Genera un enlace seguro de activación/recuperación de contraseña apuntando al portal co-branded (`https://www.elvia.lat/empresas/:slug/activar` o `/universidades/:slug/activar`).
  5. El backend invoca a Resend y envía un correo co-branded de bienvenida al HR Admin con el enlace de activación (sin incluir contraseñas en texto claro), devolviendo `email_sent: true/false` en la respuesta.
  6. Devuelve respuesta de éxito y el Superadmin visualiza la empresa en la lista de corporaciones (o un aviso controlado si el correo debe reenviarse).
* **Flujos alternos**:
  * *Slug duplicado*: Se rechaza la solicitud de inmediato con error `409 Conflict`.
* **Datos usados**: Metadatos de la compañía, bandera `require_mfa`, y datos del administrador HR.
* **Resultado esperado**: Empresa creada, administrador HR notificado con enlace de activación seguro y trazabilidad `email_sent`.
* **Eventos de auditoría**: Registro en `tenant_audit_log` con acción `tenant_created`.
* **Pruebas mínimas**: Crear una empresa de prueba con `require_mfa: true` y validar que el enlace enviado apunte a `/empresas/:slug/activar` y que al activar su contraseña el `company_admin` sea redirigido al login HR con flujo TOTP.

---

### 3. UC-ADM-003: Eliminación Segura de Cuentas mediante OTP y GDPR Compliance
* **ID**: `UC-ADM-003`
* **Nombre**: Eliminación permanente de usuarios protegida por OTP.
* **Actor principal**: `super_admin`.
* **Actores secundarios**: Supabase Auth Admin, Resend Service.
* **Objetivo**: Eliminar permanentemente una cuenta a petición del usuario protegiendo al sistema de destrucciones accidentales mediante una doble confirmación por token.
* **Precondiciones**: Solicitud formal de borrado por parte del titular.
* **Flujo principal**:
  1. El Superadmin localiza al usuario en el CRM y hace clic en "Eliminar cuenta".
  2. El sistema llama a `POST /api/admin/users/delete-otp-request/:id`.
  3. El backend genera un código OTP criptográfico seguro de un solo uso asociado a la ID del superadmin y lo persiste en caché por 10 minutos.
  4. Envía el código al email del superadmin mediante Resend: *"Código OTP de confirmación para eliminar la cuenta"*.
  5. El sistema despliega un modal en el frontend solicitando el código recibido.
  6. El Superadmin ingresa el código OTP y confirma la acción.
  7. El backend valida el OTP; si es correcto:
     * Calcula el hash SHA-256 del correo del usuario objetivo para trazabilidad sin PII.
     * Inserta la auditoría en `deletion_audit_log` con estado `'completed'`.
     * Invoca al cliente admin de Supabase para borrar permanentemente al usuario de `auth.users` (borrado en cascada RLS activo).
  8. El modal se cierra y el usuario desaparece de la base de datos de forma limpia.
* **Datos usados**: `deleted_user_email_hash`, `admin_email`, `otp`.
* **Pruebas mínimas**: Intentar eliminar un usuario con un OTP inválido y validar el rechazo controlado HTTP 403. Ingresar OTP correcto y verificar el registro de hash SHA-256 en la tabla de auditoría.

---

### 4. UC-ADM-004: Gestión de Base de Conocimiento Textual (`elvia_knowledge`)
* **ID**: `UC-ADM-004`
* **Nombre**: Carga de documentos PDF/TXT en chunks textuales para contexto del Mentor.
* **Actor principal**: `super_admin`.
* **Actores secundarios**: `pdf-parse`, Supabase DB (`elvia_knowledge`, `knowledge_logs`).
* **Objetivo**: Mantener actualizada la base de conocimiento metodológica de ELVIA® sin exponer PII de clientes.
* **Flujo principal**:
  1. El Superadmin sube un archivo PDF o TXT en `POST /api/admin/knowledge/upload`.
  2. El backend extrae el texto plano y lo fragmenta en chunks indexados para búsqueda textual (sin dependencia de embeddings vectoriales externos).
  3. Registra la operación en `knowledge_logs`, auditable vía `GET /api/admin/knowledge/logs`.

---

## 🔒 Formato D: Reglas de Seguridad (Superadmin)

### 1. SEC-ADM-001: Restricción Absoluta de Endpoints por Rol Activo y MFA
* **Declaración**: Ningún endpoint bajo `/api/admin/*` podrá responder a tokens cuyo usuario no sea `super_admin` activo (`administrators.is_active = true`) y con factor TOTP validado cuando `REQUIRE_SUPER_ADMIN_MFA=true`.
* **Motivo**: Prevenir escalaciones de privilegios y garantizar revocación inmediata si un superadmin es desactivado (el fallback a `profiles.role` jamás concede `super_admin`).
* **Implementación**: Cadena `auth` → `requireRole('super_admin')` → `requireSuperAdminMFA` → `auditAdmin` en `services/api/src/modules/admin/` + triggers PostgreSQL `guard_privileged_profile_columns`.
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Tabla: `deletion_audit_log`
* **Propósito**: Trazabilidad legal de la eliminación permanente de cuentas para cumplimiento de normativas internacionales de privacidad (GDPR / LFPDPPP).
* **Campos**:
  * `id` (UUID, PK)
  * `deleted_user_id` (UUID)
  * `deleted_user_email_hash` (TEXT, Hash SHA-256 del email borrado)
  * `deleted_user_email_domain` (TEXT, Dominio del email)
  * `admin_id` (UUID, FK -> `profiles.id`)
  * `admin_email` (TEXT)
  * `status` (TEXT: `'pending'`, `'completed'`, `'failed'`)
  * `completed_at` (TIMESTAMP)
* **RLS**: Protegida estrictamente. Lecturas solo permitidas a Superadmin.

---

## ⚠️ Formato H: Registro de Riesgos (Superadmin Portal)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-ADM-01** | Destrucción involuntaria de cuentas administrativas por errores tipográficos en CRM. | Alta | Operacional | Media | Exigencia obligatoria de token OTP criptográfico por email antes de borrar cualquier registro. | Security Lead | Mitigado |
| **RSK-ADM-02** | Fuga del token de bypass de Supabase (`SUPABASE_SERVICE_ROLE_KEY`). | Crítica | Seguridad | Baja | Alojamiento exclusivo de claves en variables de entorno seguras de Railway (encriptadas en reposo y tránsito), prohibiendo su inclusión en commits. | DevOps | Cerrado |
