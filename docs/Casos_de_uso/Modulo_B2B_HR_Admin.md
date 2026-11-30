# Documentación de Gobierno y Casos de Uso — Módulo B2B HR Admin

Este documento detalla de forma exhaustiva la gobernanza técnica y funcional del **Módulo de Administración B2B (HR Admin)** de la plataforma **ELVIA®**, aplicable tanto a programas corporativos (`/empresas/:slug/*`) como universitarios (`/universidades/:slug/*`).

---

## 🧩 Formato B: Ficha de Módulo — B2B HR Admin

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Módulo de Administración Corporativa B2B (`CompanyAdmin` / `features/company-admin/`). |
| **Responsabilidad** | **Qué resuelve**: Autogestión para directores de RRHH / gestores de programa, permitiendo autorizar colaboradores (CSV allowlist), invitar candidatos B2B con `license_days`, revisar analíticas agregadas anónimas y consultar/exportar costos de IA del tenant bajo co-branding.<br>**Qué NO resuelve**: Modificación global de tenants (reservado a `super_admin`), ni acceso a contenido confidencial de los candidatos (CVs, notas de pipeline, bienestar o conversaciones con el mentor IA). |
| **Usuarios** | Rol: `company_admin` (con `company_id` activo). |
| **Casos de uso incluidos** | `UC-B2B-001`, `UC-B2B-002`, `UC-B2B-003`, `UC-B2B-004`. |
| **Datos que toca** | `company_allowlist`, `company_invitations` (con `UNIQUE(company_id, email)`), `profiles` (lectura agregada de adopción/outcomes), `companies`, `ai_usage` (costos agregados por tenant). |
| **Endpoints** | `GET /api/company/branding/:slug`, `GET/PATCH /api/company/profile`, `GET/POST /api/company/users`, `PATCH/DELETE /api/company/users/:id`, `GET/POST /api/company/invitations`, `DELETE /api/company/invitations/:id`, `GET /api/company/dashboard`, `GET /api/company/costs`, `POST /api/company/costs/export`, `GET /api/company/allowlist`, `POST /api/company/allowlist/bulk`, `PATCH/DELETE /api/company/allowlist/:id`, `POST /api/email/invitacion`. |
| **Reglas de negocio** | 1. Cadena obligatoria de middlewares: `auth` → `requireRole('company_admin')` → `requireTenantContext` (bloquea `403 COMPANY_INACTIVE` si la empresa está suspendida) → `requireMFA` (`aal2` si `companies.require_mfa = true`).<br>2. Toda consulta de negocio HR se ejecuta vía `modules/tenancy/tenancy.client.js` + `tenantQuery(db, companyId)`.<br>3. Prohibido exponer PII sensible del candidato (CVs, bienestar, mensajes) al HR Admin.<br>4. Las invitaciones generan enlaces de activación de un solo uso (`/empresas/:slug/activar` o `/universidades/:slug/activar`). |
| **Dependencias** | Backend Express en Railway (Node 22), Supabase PostgreSQL + Auth MFA, Resend (`elvia.lat` con SPF/DKIM/DMARC). |
| **Riesgos** | Escalación de privilegios o acceso cruzado entre tenants. (Mitigación: `tenantQuery` obligatorio + triggers `guard_privileged_profile_columns.sql` + suite de aislamiento `npm run test:isolation`). |
| **Definition of Done** | - Validación estricta de MFA (`aal2`) en tenants Enterprise.<br>- Suspensión de tenant (`is_active = false`) revoca acceso API de inmediato.<br>- Toda acción administrativa sensible queda auditada. |

---

## 📄 Formato A: Casos de Uso del Módulo B2B

### 1. UC-B2B-001: Carga Masiva de Colaboradores Aprobados (CSV Bulk Upload)
* **ID**: `UC-B2B-001`
* **Nombre**: Carga masiva de allowlist vía CSV.
* **Actor principal**: `company_admin` (Director de RRHH).
* **Actores secundarios**: Base de datos de Supabase, Parser CSV del Frontend.
* **Objetivo**: Habilitar a un conjunto de colaboradores de la empresa para que puedan auto-registrarse e iniciar sesión de forma aislada en el portal corporativo.
* **Precondiciones**: El HR Admin ha iniciado sesión con MFA activa, posee permisos de `company_admin` en su perfil y tiene un archivo `.csv` válido con la columna requerida `email`.
* **Flujo principal**:
  1. El HR Admin hace clic en "Cargar CSV" en la sección de Personas.
  2. El sistema despliega un modal interactivo con la opción de descargar la plantilla CSV y un área de arrastre de archivos.
  3. El HR Admin selecciona su archivo local.
  4. El parser en frontend procesa el archivo fila por fila en milisegundos, verifica que contenga la columna `email` y valida el formato del correo mediante regex.
  5. El sistema muestra una vista previa en tiempo real de las primeras 50 filas válidas y el recuento total de correos.
  6. El HR Admin puede indicar una cohorte por defecto (ej: `empresa-demo-2026-05`).
  7. El HR Admin confirma la acción y hace clic en "Cargar entradas".
  8. El sistema envía las filas en un payload JSON al endpoint `/api/company/allowlist/bulk`.
  9. El backend realiza un `UPSERT` en la tabla `company_allowlist` asociándolas al `company_id` del administrador.
  10. El sistema cierra el modal, muestra una notificación toast de éxito con el resumen de registros agregados y refresca el listado de personas.
* **Flujos alternos**:
  * *Falta columna "email" en header*: El sistema detiene el proceso y muestra un error de validación en rojo indicando "Falta columna email en el header".
  * *Correos con formato inválido o duplicados*: El modal detalla una lista de advertencia indicando la línea exacta y el correo fallido, omitiendo esas filas y permitiendo cargar solo las filas correctas.
* **Datos usados**: `email`, `nombre`, `apellido`, `cohort`, `area`, `cargo_actual`.
* **Permisos**: Rol `company_admin` verificado + pertenencia activa en el mismo `company_id`.
* **Resultado esperado**: Los registros se guardan en la tabla `company_allowlist` con estado `pending`.
* **Criterios de aceptación**: 
  * Se bloquean correos que no correspondan al dominio permitido (si aplica).
  * No se procesan archivos de más de 5,000 registros para evitar timeouts.
* **Eventos de auditoría**: Registro en `tenant_audit_log` con acción `allowlist_bulk_upload`, indicando cantidad de filas y ID del administrador.
* **Riesgos**: Exposición accidental de correos personales por error en el CSV. (Mitigación: validación estricta y previsualización obligatoria antes de presionar enviar).
* **Pruebas mínimas**: Subir plantilla CSV correcta con 5 filas; subir CSV con errores sintácticos y verificar listado de errores en modal.

---

### 2. UC-B2B-002: Invitación Individual de Colaborador (Single Invite)
* **ID**: `UC-B2B-002`
* **Nombre**: Invitar colaborador individual de forma branded.
* **Actor principal**: `company_admin`.
* **Actores secundarios**: Resend (API de emails), Supabase Auth.
* **Objetivo**: Invitar de manera formal e individual a un candidato o colaborador con link de activación directo.
* **Precondiciones**: Sesión administrativa activa.
* **Flujo principal**:
  1. El HR Admin hace clic en "Invitar uno" en la sección de Personas.
  2. Rellena los campos obligatorios: Correo y Nombre. Opcional: Cohorte y Cargo.
  3. Hace clic en "Enviar invitación".
  4. El backend intercepta la solicitud y valida que el correo no esté registrado previamente como administrador de otra compañía o superadmin (evita degradación accidental de roles).
  5. Crea el usuario en Supabase Auth de forma inactiva y genera un link de recuperación branded (`recovery` link).
  6. Inserta el registro en `company_invitations` con estado `pending` y `expires_at` a 1 hora.
  7. Invoca a `resendService` para enviar un email premium branded con los colores y logos del tenant (ej: Empresa Demo) y el botón de "Activar mi cuenta".
  8. El listado se actualiza mostrando la invitación en estado "Pendiente".
* **Flujos alternos**:
  * *El usuario ya está activado*: Si el correo ya existía en la base de datos y estaba activo, devuelve código `ALREADY_ACTIVATED` impidiendo reinvitar y sugiriendo inicio directo.
  * *Conflicto de Tenant (Cross-tenant)*: Si el usuario ya está vinculado a otro programa corporativo, se rechaza la invitación para evitar secuestro de datos.
* **Datos usados**: `email`, `nombre`, `cohort`, `company_id`.
* **Permisos**: `company_admin`.
* **Resultado esperado**: Registro creado, email enviado.
* **Criterios de aceptación**: El link generado debe redirigir al dominio branded específico de activación (ej: `/empresas/empresa-demo/activar`).
* **Eventos de auditoría**: Registro en `tenant_audit_log` con acción `user_invited`.
* **Riesgos**: Fallo en el envío de emails por rebote de dominio corporativo.
* **Pruebas mínimas**: Invitar a un correo de pruebas y validar llegada de correo formateado con colores de la compañía.

---

## 🔒 Formato D: Reglas de Seguridad (B2B Admin)

### 1. SEC-B2B-001: Control de Acceso por Rol y Tenant
* **Declaración**: Solo usuarios autenticados con rol `company_admin` y un `company_id` válido coincidente con el del recurso pueden consultar los endpoints `/api/company/*`.
* **Motivo**: Evitar que administradores de una compañía consulten métricas o inviten colaboradores en el tenant de otra compañía competidora.
* **Implementación**: Middleware `requireTenantContext` en backend que extrae el `company_id` del token JWT verificado y lo adjunta en `req.companyId`. Toda consulta de Supabase posterior se filtra explícitamente mediante `.eq('company_id', req.companyId)`.
* **Prueba**: Intentar consultar `/api/company/users` con un JWT perteneciente a otra compañía. Deberá responder `403 Forbidden`.
* **Estado**: Verificado.

### 2. SEC-B2B-002: Aislamiento de Datos por RLS
* **Declaración**: Toda tabla que contenga información de B2B (`company_invitations`, `company_allowlist`, `profiles`) debe tener RLS (Row Level Security) activo en Postgres.
* **Motivo**: Defensa a profundidad. Si el backend tuviese un bug o fuga de contexto, la base de datos misma rechazaría cualquier lectura cruzada basándose en las políticas de Postgres.
* **Implementación**:
  ```sql
  ALTER TABLE company_invitations ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "company_admin_view_own_invitations" ON company_invitations
    FOR SELECT USING (company_id = (SELECT company_id FROM profiles WHERE id = auth.uid()));
  ```
* **Prueba**: Intentar consultar directamente la base de datos vía API REST de Supabase con token de usuario de otra empresa.
* **Estado**: Verificado.

---

## 🌐 Formato E: Contratos de Endpoints (B2B Admin)

### 1. GET /api/company/users
* **Acceso**: `company_admin`
* **Autenticación**: Bearer Token (Supabase JWT) + requireMFA.
* **Input**: Ninguno.
* **Output**:
  ```json
  {
    "users": [
      {
        "id": "u1-uuid...",
        "email_principal": "juan.perez@empresademo.com",
        "nombre1": "Juan",
        "apellido1": "Pérez",
        "role": "user",
        "plan": "pro",
        "suspended": false,
        "usage_count": 14
      }
    ]
  }
  ```
* **Errores**:
  * `401 Unauthorized` (Token expirado o ausente).
  * `403 Forbidden` (No es `company_admin`).
* **Datos Sensibles**: Exclusivamente metadatos básicos de perfil y volumen de uso agregados.
* **Auditoría**: Ninguna (Lectura simple).

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Tabla: `company_allowlist`
* **Propósito**: Lista aprobada de emails corporativos autorizados para registrarse.
* **Campos**:
  * `id` (UUID, PK)
  * `company_id` (UUID, FK -> `companies.id`, Cascade)
  * `email` (TEXT, Unique por compañía)
  * `nombre` (TEXT, nullable)
  * `apellido` (TEXT, nullable)
  * `cohort` (TEXT, nullable)
  * `area` (TEXT, nullable)
  * `cargo_actual` (TEXT, nullable)
  * `status` (TEXT: `'pending'`, `'activated'`, `'revoked'`)
  * `created_at` (TIMESTAMP)
  * `activated_at` (TIMESTAMP, nullable)
* **RLS/Políticas**:
  * Lectura/Escritura reservada a `company_admin` cuyo `company_id` coincida.
* **Índices**: `idx_allowlist_company_email` en `(company_id, email)`.

---

## 🤖 Formato G: Interacción con IA en B2B (Gobernanza)
* **Caso**: Aunque el HR Admin no interactúa directamente con modelos de lenguaje, el módulo garantiza confidencialidad absoluta de las interacciones IA de los candidatos y visibilidad financiera agregada (`/api/company/costs`).
* **Datos Enviados**: El backend prohíbe que el `company_admin` consulte prompts, CVs o respuestas que el candidato haya enviado a la IA en Factoría de CV Harvard, LinkedIn® Pro o Simulador de Entrevistas.
* **Proveedor/Modelo**: **Anthropic Claude 100%** en producción B2B (`AI_NONPII_PROVIDER=claude` + `piiLock: true`), sin entrenamiento con datos de clientes y cero egreso a DeepSeek.
* **Anonimización previa**: No aplica en admin; las métricas de adopción y outcomes en `/api/company/dashboard` son agregadas sin texto libre.

---

## ⚠️ Formato H: Registro de Riesgos (Módulo Admin)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-B2B-01** | Fuga de correos corporativos en carga masiva por intercepción de API. | Alta | Seguridad | Baja | Cifrado TLS 1.3 obligatorio, validación Zod (`allowlistBulk`, máx. 1000 filas/carga) y aislamiento por `tenantQuery`. | DevSecOps | Mitigado |
| **RSK-B2B-02** | Degradación accidental de rol de administrador al ser invitado como candidato. | Crítica | Operacional | Media | Pre-flight check en `POST /api/company/invitations` que bloquea invitaciones si el correo ya es admin o superadmin. | Backend Lead | Cerrado |
| **RSK-B2B-03** | Consumo excesivo de cuota de emails en invitaciones masivas. | Media | Coste | Media | Rate limiter `inviteRateLimit` (20 req/10min por usuario en `/api/email/invitacion`) + `limiterGeneral` en `/api/company/*`. | DevOps | Mitigado |
