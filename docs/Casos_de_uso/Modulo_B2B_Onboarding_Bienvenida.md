# Documentación de Gobierno y Casos de Uso — Módulo B2B Onboarding & Bienvenida

Este documento detalla la gobernanza técnica y funcional del **Módulo de Onboarding, Activación y Bienvenida Corporativa B2B (`BienvenidaOnboarding`, `ActivarCuenta` y `RegistroEmpresa`)** de la plataforma **ELVIA®** (soporte para `/empresas/:slug/*` y `/universidades/:slug/*`).

---

## 🧩 Formato B: Ficha de Módulo — B2B Onboarding

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Onboarding, Activación de Cuenta y Bienvenida Corporativa B2B. |
| **Responsabilidad** | **Qué resuelve**: Activación segura de cuentas invitadas (`/activar`), auto-registro co-brandeado con control de dominio/allowlist (`/registro`) y flujo de bienvenida inmersivo previo al Gerente de Proyecto Laboral.<br>**Qué NO resuelve**: Registro B2C abierto, re-vinculación silenciosa de cuentas existentes ni creación de tenants. |
| **Usuarios** | Roles: `user` (Colaboradores B2B / Estudiantes recién autorizados) y `company_admin` (en `/activar`). |
| **Casos de uso incluidos** | `UC-B2B-ONB-001`, `UC-B2B-ONB-002`. |
| **Datos que toca** | `company_allowlist`, `company_invitations`, `profiles` (creación/activación + `activated_at` + `pii_consent_at`), `companies` (lectura de branding). |
| **Endpoints** | `GET /api/company/registration/:slug`, `POST /api/company/registration/:slug` (5 req/h/IP), `GET /api/company/branding/:slug`, `POST /api/company/confirm-activation`. |
| **Reglas de negocio** | 1. Si el tenant exige `require_allowlist`, solo se permite el registro si el correo figura en `company_allowlist` con estado `'pending'`.<br>2. Al activarse la cuenta (`confirm-activation`), se actualiza `activated_at` y la allowlist/invitación pasa a `'activated'`.<br>3. Bloqueo P0: jamás se realiza auto-relink de un correo existente (responde `409 EMAIL_EXISTS`). |
| **Dependencias** | React + Tailwind CSS, Cloudflare Turnstile (`@marsidev/react-turnstile`), Supabase Auth. |
| **Riesgos** | Registro no autorizado o secuestro de cuentas existentes. (Mitigado por allowlist, rate limit y bloqueo `409 EMAIL_EXISTS`). |
| **Definition of Done** | - Activación co-brandeada dirige a `/:sector/:slug/login?activated=1` (candidatos) o `/:sector/:slug/hr?activated=1` (`company_admin`).<br>- Cero datos personales reales de clientes en documentación o scripts productivos. |

---

## 📄 Formato A: Casos de Uso de Onboarding B2B

### 1. UC-B2B-ONB-001: Registro Autorizado por Dominio y Allowlist
* **ID**: `UC-B2B-ONB-001`
* **Nombre**: Auto-registro de colaborador corporativo con control de dominio y allowlist.
* **Actor principal**: `user` (Colaborador corporativo).
* **Actores secundarios**: Supabase Auth, Base de datos.
* **Objetivo**: Asegurar que solo colaboradores válidos de la empresa asociada puedan registrarse bajo el programa co-branded.
* **Precondiciones**: La empresa cuenta con un tenant activo en ELVIA y ha configurado dominio (`allowed_email_domain`) o lista autorizada (`require_allowlist`).
* **Flujo principal**:
  1. El Colaborador ingresa a la página co-brandeada de registro (ej: `/empresas/:slug/registro` o `/universidades/:slug/registro`).
  2. El sistema carga dinámicamente los estilos y configuraciones del tenant llamando a `GET /api/company/registration/:slug`.
  3. El Colaborador rellena el formulario con su correo autorizado (ej: `colaborador@empresa-demo.com`) y contraseña segura.
  4. Al hacer clic en "Registrarme", el backend valida dominio permitido (si aplica) y existencia en `company_allowlist` en estado `pending`.
  5. Si supera los controles, el backend registra la cuenta en Supabase Auth, marca `company_allowlist` como `activated`, asigna `company_id` en `profiles` y registra `pii_consent_at`.
  6. El Colaborador es redirigido a `/bienvenida`.
* **Flujos alternos**:
  * *Correo no pre-aprobado*: el backend rechaza el registro con `403`.
  * *El correo ya existe*: el backend rechaza cualquier vinculación automática con `409 EMAIL_EXISTS` (defensa P0 anti-secuestro de cuentas).
  * *Activación por invitación (`/empresas/:slug/activar`)*: el usuario abre su enlace de un solo uso, define contraseña con Cloudflare Turnstile, el frontend llama a `POST /api/company/confirm-activation`, cierra sesión temporal de recovery y redirige al login correspondiente.
* **Datos usados**: `email`, `nombre`, `apellido`, `password`.
* **Permisos**: Ninguno (Público autenticado post-validación).
* **Resultado esperado**: Colaborador registrado y asignado al tenant corporativo.
* **Criterios de aceptación**: 
  * Se bloquean registros externos con código HTTP `403 Forbidden`.
  * Consentimiento explícito de términos de privacidad guardado con fecha y versión exacta (`pii_consent_at`).
* **Eventos de auditoría**: Registro en `tenant_audit_log` con acción `user_invited_allowlist_completed`.
* **Pruebas mínimas**: Intentar registrarse con correo inválido o ajeno al allowlist y verificar la respuesta controlada de error.

---

### 2. UC-B2B-ONB-002: Inmersión en Bienvenida Corporativa
* **ID**: `UC-B2B-ONB-002`
* **Nombre**: Visualización de pantalla inmersiva de Bienvenida.
* **Actor principal**: `user`.
* **Actores secundarios**: Frontend Component Canvas.
* **Objetivo**: Proporcionar al colaborador una interfaz ejecutiva y relajante para prepararse mentalmente antes de iniciar el programa de autoconocimiento.
* **Precondiciones**: Registro exitoso.
* **Flujo principal**:
  1. El Colaborador visualiza `BienvenidaOnboarding.jsx` sobre una interfaz editorial luminosa y minimalista (fondo blanco `#FFFFFF` con acentos suaves de color del tenant).
  2. El sistema despliega el mensaje de acompañamiento y recomendaciones claras para aprovechar su sesión de autoconocimiento.
  3. Al pulsar el CTA principal, el Colaborador pasa al Gerente de Proyecto Laboral (`/proyecto-laboral`).
* **Datos usados**: Contexto del tenant (`TenantContext`) y perfil del usuario (`ProfileContext`).
* **Resultado esperado**: Transición fluida hacia los 6 pilares de `/proyecto-laboral`.
* **Pruebas mínimas**: Acceder a `/bienvenida` y validar co-branding y navegación a `/proyecto-laboral`.

---

## 🔒 Formato D: Reglas de Seguridad (Onboarding)

### 1. SEC-B2B-ONB-001: Bloqueo de Relink Silencioso (Defensa P0)
* **Declaración**: Si un colaborador intenta registrarse en un programa corporativo con un email que ya existe en Supabase Auth, `POST /api/company/registration/:slug` jamás vincula la cuenta de forma silenciosa al tenant corporativo; devuelve `409 EMAIL_EXISTS`.
* **Motivo**: Evitar ataques de secuestro de cuentas entre tenants.
* **Implementación**: `services/api/src/modules/tenancy/tenancy.registration.service.js` + rate limit 5 req/h/IP.
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Datos y Entorno de Pruebas
* Los ambientes de prueba/staging utilizan exclusivamente cuentas sintéticas (ej. `candidato-demo@ejemplo.com`) aprovisionadas desde el Panel SuperAdmin (`POST /api/admin/tenants`) o `CompanyAdmin` (`POST /api/company/allowlist/bulk`). Los scripts legacy de prueba están archivados fuera de producción (`services/api/scripts/seeds-legacy/`).

---

## 🤖 Formato G: Interacción con IA en Onboarding
* **Caso**: Extracción automatizada de datos del currículum del candidato (`POST /api/cv/extract-profile`, tarea `cv.extractProfile`) para pre-llenar el perfil inicial.
* **Proveedor/Modelo**: **Anthropic Claude Haiku** (`claude-haiku-4-5-20251001`), **`piiLock: true`** estructural (cero egreso a DeepSeek), con `limiterResumen` + `dailyCap` + `sanitizarContactoAlucinado`.
* **Salida Esperada**: Estructura JSON validada con experiencia, educación, idiomas y competencias.
* **Fallback**: Si falla la IA, el usuario puede completar su perfil manualmente sin bloquear el onboarding.

---

## ⚠️ Formato H: Registro de Riesgos (Onboarding B2B)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-ONB-01** | Abandono del onboarding debido a formularios largos. | Media | UX | Alta | División del Gerente de Proyecto Laboral en **6 pilares** con guardado progresivo. | UX Lead | Mitigado |
| **RSK-ONB-02** | Registro fraudulento utilizando dominios corporativos no autorizados. | Alta | Seguridad | Baja | Validación de `allowed_email_domain`, `require_allowlist`, rate limit (5 req/h/IP) y bloqueo `409 EMAIL_EXISTS`. | DevSecOps | Cerrado |
