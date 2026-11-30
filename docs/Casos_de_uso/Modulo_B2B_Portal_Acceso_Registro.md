# Documentación de Gobierno y Casos de Uso — Portal de Acceso B2B, Autenticación MFA y Registro Co-Branded

Este documento detalla la gobernanza técnica y funcional del **Portal de Acceso B2B, Autenticación MFA y Registro Co-Branded (`LoginHR.jsx`, `LoginEmpresa.jsx`, `ActivarCuenta.jsx`, `RegistroEmpresa.jsx` y `TenantContext.jsx`)** de la plataforma **ELVIA®** (soporte para `/empresas/:slug/*` y `/universidades/:slug/*`).

---

## 🧩 Formato B: Ficha de Módulo — Portal de Acceso B2B & MFA

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Portal de Acceso B2B, Autenticación Multi-Factor (MFA) y Registro Co-Branded. |
| **Responsabilidad** | **Qué resuelve**: Autenticación segura de administradores de empresas (`company_admin`) con enrolamiento y verificación TOTP (`aal2`), acceso de candidatos (`/login`) y activación de invitaciones (`/activar`), bloqueo de candidatos en `/hr`, aislamiento cross-tenant, revocación inmediata ante suspensión (`403 COMPANY_INACTIVE`) y auto-registro co-brandeado rechazando auto-relink silencioso (`409 EMAIL_EXISTS`).<br>**Qué NO resuelve**: Restablecimiento manual de llaves MFA ni creación de tenants (reservado a `super_admin` con `requireSuperAdminMFA`). |
| **Usuarios** | Roles: `company_admin`, `super_admin` (redirigido a `/admin`), `user`. |
| **Casos de uso incluidos** | `UC-B2B-ATH-001`, `UC-B2B-ATH-002`, `UC-B2B-ATH-003`. |
| **Datos que toca** | `profiles.role`, `profiles.company_id`, `companies` (`is_active`, `require_mfa`, `allowed_email_domain`, `require_allowlist`, `require_invite`), `supabase.auth.factors`. |
| **Endpoints** | `GET /api/company/branding/:slug` (incluye `require_mfa`), `POST /api/company/registration/:slug`, `POST /api/company/confirm-activation`, APIs MFA de Supabase Auth (`aal2`). |
| **Reglas de negocio** | 1. **Doble Factor Obligatorio (MFA Enforcement)**: Si el tenant posee `require_mfa = true`, `LoginHR` exige completar TOTP (`aal2`) antes de navegar a `/empresa-admin` y el backend lo refuerza con `requireMFA`. Para `super_admin`, `requireSuperAdminMFA` aplica el mismo principio cuando `REQUIRE_SUPER_ADMIN_MFA=true`.<br>2. **Rechazo de Candidato**: Usuarios con rol `user` no pueden acceder al portal HR (`/hr`).<br>3. **Aislamiento Cruzado y Suspensión**: Un `company_admin` sin `company_id` coincidente con el tenant es bloqueado; si `companies.is_active = false`, el backend responde `403 COMPANY_INACTIVE`.<br>4. **Bloqueo Anti-Relink (Audit P0)**: `POST /api/company/registration/:slug` **jamás** re-vincula cuentas existentes (`409 EMAIL_EXISTS`). |
| **Dependencias** | Supabase Auth MFA APIs (`supabase.auth.mfa`), Cloudflare Turnstile (`@marsidev/react-turnstile`), `TenantContext`, Phosphor Icons. |
| **Riesgos** | Pérdida del dispositivo autenticador (MFA Lockout) por parte del administrador corporativo. |
| **Definition of Done** | - El flujo de MFA transita de forma serializada (sin enrolls duplicados) entre `enroll` (QR) y `verify` (6 dígitos) hasta `aal2`.<br>- Correos existentes en `POST /api/company/registration/:slug` reciben `409 EMAIL_EXISTS` sin modificar cuentas previas. |

---

## 📄 Formato A: Casos de Uso de Acceso, MFA y Registro B2B

### 1. UC-B2B-ATH-001: Autenticación de Administrador B2B con Desafío MFA TOTP
* **ID**: `UC-B2B-ATH-001`
* **Nombre**: Login de HR Admin con enrolamiento y verificación obligatoria de MFA TOTP.
* **Actor principal**: `company_admin`.
* **Actores secundarios**: Supabase Auth (Servidor de MFA).
* **Objetivo**: Asegurar el acceso administrativo a los portales corporativos mediante un segundo factor de autenticación física, protegiendo las bases de datos de empleados.
* **Precondiciones**: Cuenta administrativa pre-aprobada en el sistema. El tenant requiere MFA (`tenant.require_mfa = true`).
* **Flujo principal**:
  1. El Administrador de RRHH ingresa a `/empresas/:slug/hr`.
  2. El sistema recupera el contexto co-branded (colores primarios/secundarios y logos de la compañía) y renderiza el formulario de inicio de sesión.
  3. El Administrador introduce correo y contraseña y presiona "Acceder".
  4. El sistema inicia sesión; el backend detecta el nivel actual `aal1` (Assurance Level 1) e identifica la política de MFA requerida.
  5. **Sub-flujo A: Primer Ingreso (Enrolamiento MFA)**:
     1. El sistema detecta que el usuario no tiene factores MFA registrados.
     2. Despliega la pantalla de enrolamiento presentando un código QR dinámico generado por la API de TOTP de Supabase.
     3. El usuario escanea el QR en su aplicación móvil (ej: Google Authenticator).
     4. Introduce el código de 6 dígitos resultante en la pantalla y presiona "Activar autenticador".
     5. El sistema valida el código mediante `challengeAndVerify`. Al ser correcto, el factor queda marcado como verificado y la sesión asciende a nivel `aal2`.
  6. **Sub-flujo B: Ingresos Posteriores (Verificación MFA)**:
     1. El sistema detecta factores ya verificados y despliega la pantalla de reto de 6 dígitos.
     2. El usuario introduce su token numérico activo.
     3. El sistema valida mediante `supabase.auth.mfa.verify`. Al ser válido, la sesión se eleva a nivel `aal2`.
  7. Al completarse exitosamente la verificación a nivel `aal2`, el sistema redirige al usuario al panel de administración `/empresa-admin`.
* **Flujos alternos**:
  * *Código incorrecto*: El sistema muestra un mensaje de error en rojo: "Código incorrecto o expirado" y permite reintentar sin cerrar la sesión de primer nivel.
* **Datos usados**: `email`, `password`, `mfaCode`.
* **Criterios de aceptación**: Toda la secuencia de MFA debe ocurrir sin recargas completas de la página de React (single-page flow) y el input del código debe autocompletar solo valores numéricos de longitud exacta 6.
* **Pruebas mínimas**: Loguearse con cuenta HR demo y validar la aparición inmediata del código QR y su posterior validación exitosa.

---

### 2. UC-B2B-ATH-002: Bloqueo de Tenant Cruzado y Rechazo de Candidato
* **ID**: `UC-B2B-ATH-002`
* **Nombre**: Aislamiento cross-tenant y restricción de perfiles candidatos en Login HR.
* **Actor principal**: `user` o `company_admin` infractor.
* **Actores secundarios**: `AuthContext`, Supabase Auth.
* **Objetivo**: Neutralizar el acceso no autorizado de colaboradores a las herramientas de control y evitar fugas de datos entre diferentes empresas clientes.
* **Precondiciones**: Intento de inicio de sesión en un slug B2B específico.
* **Flujo principal (Rechazo de Rol Candidato)**:
  1. Un Colaborador regular (`role = 'user'`) intenta loguearse en `/empresas/empresa-demo/hr`.
  2. Introduce sus credenciales y presiona iniciar sesión.
  3. El sistema valida las credenciales básicas de Supabase Auth.
  4. El hook de efecto intercepta que el perfil de usuario tiene el rol `'user'`.
  5. El sistema activa un bloqueo: despliega un banner de advertencia naranja, destruye de inmediato el token de sesión activo ejecutando un `logout()` automático y restringe la navegación.
* **Flujo principal (Aislamiento Cross-Tenant)**:
  1. Un Administrador corporativo de la empresa "A" (`company_id = company_a_uuid`) intenta ingresar a `/empresas/empresa_b/hr`.
  2. El hook de autenticación cruza el ID del tenant asociado al slug del navegador (`company_b_uuid`) contra el `company_id` del perfil de usuario (`company_a_uuid`).
  3. Al detectar la incompatibilidad, el sistema muestra el error: *"Esta cuenta HR no pertenece al programa de [Empresa B]..."*, destruye la sesión y bloquea la navegación.
* **Pruebas mínimas**: Iniciar sesión como candidato regular en la ruta HR de un tenant corporativo y verificar que el sistema cierre la sesión automáticamente e impida el acceso.

---

### 3. UC-B2B-ATH-003: Auto-Registro de Colaborador por Slug (Sin Auto-Relink Silencioso)
* **ID**: `UC-B2B-ATH-003`
* **Nombre**: Auto-registro B2B por slug con validación de allowlist y bloqueo anti-secuestro (`409 EMAIL_EXISTS`).
* **Actor principal**: `user` (Colaborador / Estudiante).
* **Actores secundarios**: Supabase DB, Backend Node.js (`tenancy.registration.service.js`).
* **Objetivo**: Permitir a los colaboradores auto-registrarse bajo co-branding validando su pertenencia al programa y bloqueando cualquier intento de re-vinculación silenciosa de cuentas existentes.
* **Precondiciones**: Registro en allowlist en estado `pending` (si `require_allowlist = true`).
* **Flujo principal**:
  1. El Colaborador ingresa a `/empresas/:slug/registro` (o `/universidades/:slug/registro`).
  2. El sistema carga logos y colores del tenant desde `GET /api/company/registration/:slug`.
  3. El usuario completa nombre, apellido, correo autorizado y contraseña segura, y acepta el aviso de privacidad.
  4. El backend valida `allowed_email_domain`, `company_allowlist` y `require_invite` con rate limit (5 req/h/IP).
  5. Si el correo es nuevo, crea el usuario en Supabase Auth, asigna `role = 'user'` y `company_id`, marca la allowlist como `'activated'` y redirige a `/bienvenida`.
* **Flujo alterno de seguridad (Audit P0 — Correo Existente)**:
  * Si el correo ya existe en Supabase Auth, el backend **NO** modifica ni vincula la cuenta existente: responde `409 Conflict` con código `EMAIL_EXISTS` indicando iniciar sesión o contactar a RRHH.
* **Datos usados**: `email`, `nombre`, `apellido`, `password`.
* **Eventos de auditoría**: Registro en logs administrativos con etiqueta `user_registered_b2b` (sin PII en logs de servidor).
* **Pruebas mínimas**: Verificar bloqueo `403` para correo fuera de allowlist y `409 EMAIL_EXISTS` para correo ya registrado.

---

## 🔒 Formato D: Reglas de Seguridad (Acceso y Auth B2B)

### 1. SEC-B2B-ATH-001: Exigencia de Sesión Multifactorial a Nivel de Base de Datos
* **Declaración**: Para toda tabla que contenga datos corporativos agregados o logs de administración B2B, las políticas de Supabase RLS exigirán que el nivel de autenticación del JWT sea obligatoriamente `aal2` si el tenant lo requiere.
* **Motivo**: Prevenir que un atacante que secuestre una contraseña de administrador (de nivel `aal1`) pueda consultar la base de datos si no cuenta con la llave física MFA.
* **Implementación**:
  ```sql
  CREATE POLICY "Solo accesos con MFA verificado pueden leer logs"
  ON tenant_audit_log FOR SELECT
  USING (
    (SELECT require_mfa FROM companies WHERE id = company_id) = false
    OR auth.jwt() ->> 'aal' = 'aal2'
  );
  ```
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Modificación de Tabla: `companies` (Parámetros de Seguridad y MFA)
* **Propósito**: Configuración de restricciones funcionales y de seguridad por cada tenant corporativo.
* **Columnas Críticas de Gobierno**:
  * `require_mfa` (BOOLEAN): Indica si los administradores de este tenant deben contar obligatoriamente con segundo factor verificado.
  * `allowed_email_domain` (VARCHAR): Dominio de correo exclusivo permitido para el auto-registro (ej: `empresademo.com`).
  * `require_allowlist` (BOOLEAN): Si es true, el auto-registro de colaboradores requiere comprobación estricta de la tabla `company_allowlist`.
  * `support_email` (VARCHAR) & `contact_email` (VARCHAR): Direcciones institucionales para incidencias de enrolamiento.

---

## 🌐 Formato E: Contratos de Endpoints (Registro B2B)

### 1. POST `/api/company/registration/:slug`
* **Acceso**: Público con rate limit estricto (5 req/h/IP) y validación Zod (`companyRegistration`).
* **Input**:
  ```json
  {
    "email": "colaborador@empresa-demo.com",
    "password": "StrongPassword123!",
    "nombre": "Ana",
    "apellido": "García"
  }
  ```
* **Output (Nuevo Registro)**:
  ```json
  {
    "success": true,
    "user_id": "u-uuid..."
  }
  ```
* **Errores**:
  * `400 Bad Request` (Payload inválido o contraseña débil).
  * `403 Forbidden` (El correo no está en allowlist o no coincide con `allowed_email_domain`).
  * `409 Conflict` (`EMAIL_EXISTS` — cuenta existente bloqueada contra auto-relink silencioso).
  * `429 Too Many Requests` (Exceso de intentos por IP).

---

## ⚠️ Formato H: Registro de Riesgos (Acceso & MFA)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-ATH-01** | Bloqueo total de un administrador por pérdida de su token MFA (MFA Lockout). | Alta | Operación | Baja | Protocolo offline de validación de identidad para administradores B2B, permitiendo al Superadmin revocar el factor MFA en Supabase mediante una OTP protegida en el CRM central. | Superadmin | Mitigado |
| **RSK-ATH-02** | Evasión de validaciones de allowlist al registrarse por métodos alternativos (OAuth/Google). | Alta | Seguridad | Media | Bloqueo absoluto de inicios de sesión sociales en rutas B2B en Supabase Auth, forzando la autenticación por contraseña tradicional con validación sintáctica de correo en el endpoint. | Security Lead | Mitigado |
