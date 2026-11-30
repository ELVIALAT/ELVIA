# Documentación de Gobierno y Casos de Uso — Waitlist & Sistema de Referidos (Legacy / Deprecado en Frontend)

> **Estado actual (Modo 100% B2B — ELVIA®)**: Este módulo B2C está **deprecado en el frontend de producción**. La ruta `/waitlist` redirige automáticamente a `/` (`Landing2.jsx` en `modoComercial: true`), donde la captación comercial B2B se atiende mediante `POST /api/email/contacto-comercial` (rate limit estricto de 3 peticiones / 10 min por IP). Los endpoints `/api/waitlist` permanecen montados en el backend únicamente para lectura histórica/auditoría por `super_admin` y telemetría agregada sin PII de vistas de landing.

Este documento conserva la gobernanza histórica y técnica del **Módulo de Lista de Espera & Motor de Referidos (Waitlist & Referral Engine)** de la plataforma **ELVIA®**.

---

## 🧩 Formato B: Ficha de Módulo — Waitlist & Referidos (Legacy)

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Lista de Espera & Motor de Referidos (Legacy B2C — reemplazado en frontend por captación comercial B2B). |
| **Responsabilidad** | **Estado actual**: En frontend, `/waitlist` redirige a `/` (`Landing2.jsx`, `modoComercial: true`) con formulario corporativo `POST /api/email/contacto-comercial`. En backend, `/api/waitlist` conserva lectura administrativa de leads históricos (`GET /api/waitlist` restringido a `super_admin`) y tracking agregado de visitas.<br>**Qué NO resuelve**: No crea cuentas ni perfiles en Supabase Auth; el acceso a ELVIA® es exclusivamente B2B por invitación corporativa o universitaria. |
| **Usuarios** | Roles: `super_admin` (Auditor de leads históricos), Público (solo redirección a landing comercial B2B y `POST /api/email/contacto-comercial`). |
| **Casos de uso incluidos** | `UC-WT-001` (Legacy), `UC-WT-002` (Legacy), `UC-WT-003` (Captación Comercial B2B vigente). |
| **Datos que toca** | `waitlist_leads` (solo lectura histórica / compatibilidad). |
| **Endpoints** | • **Vigente B2B**: `POST /api/email/contacto-comercial` (Rate limit: 3 req / 10 min / IP, validación estricta y correo vía Resend).<br>• **Legacy backend**: `GET /api/waitlist` (`super_admin`), `POST /api/waitlist`, `GET /api/waitlist/check-code/:code`, `POST /api/waitlist/track`. |
| **Reglas de negocio** | 1. **Modo 100% B2B**: Ningún usuario final puede auto-registrarse B2C desde la landing; el punto de contacto comercial es `POST /api/email/contacto-comercial`.<br>2. **Rate Limiting Estricto**: Máximo 3 envíos / 10 min por IP en contacto comercial B2B y 5 registros / hora por IP en el endpoint legacy de waitlist.<br>3. **Dominio unificado**: Cualquier enlace generado apunta exclusivamente a `FRONTEND_URL` (`https://www.elvia.lat`). |
| **Dependencias** | Resend (correos transaccionales en `elvia.lat`), `express-rate-limit`. |
| **Riesgos** | Spam de formularios públicos o abuso de cuota de correo transaccional (mitigado por rate-limit + Cloudflare WAF/Turnstile). |
| **Definition of Done** | - `/waitlist` redirige limpiamente a `/` sin exponer copy B2C.<br>- `POST /api/email/contacto-comercial` valida entradas, aplica rate limit y envía notificación comercial sin exponer PII en logs. |

---

## 📄 Formato A: Casos de Uso de Lista de Espera

### 1. UC-WT-001: Registro en Waitlist y Asignación de Código de Referido
* **ID**: `UC-WT-001`
* **Nombre**: Registro en Waitlist y generación de código viral de referido.
* **Actor principal**: Candidato anónimo.
* **Actores secundarios**: Supabase Admin SDK, Resend Service.
* **Objetivo**: Capturar un nuevo prospecto B2C e incentivar la viralidad mediante un enlace exclusivo de recomendación.
* **Precondiciones**: Formulario de Landing de Lista de Espera completado.
* **Flujo principal**:
  1. El Candidato ingresa sus datos (Nombre, Apellido, Indicativo, Teléfono, País, Email, Situación laboral, y Aceptación de Políticas).
  2. Presiona "Unirme a la lista de espera".
  3. El backend valida el formato de correo mediante regex y bloquea errores tipográficos obvios (ej: terminados en `.con` en vez de `.com`).
  4. Valida que el email no esté duplicado en la tabla `waitlist_leads`.
  5. Genera un código de referidos determinístico de 8 dígitos (ej: `MAR-T5X8`).
  6. Inserta el registro en la base de datos mediante el bypass admin.
  7. El backend prepara un enlace viral branded: `https://elvia.lat/waitlist?ref=MAR-T5X8`.
  8. Llama de forma asíncrona a `sendWelcomeWaitlistEmail` para notificar al usuario.
  9. Devuelve respuesta HTTP 201 con el código de referido y el link para compartir.
* **Flujos alternos**:
  * *Correo duplicado*: El backend responde de inmediato con HTTP 400 y mensaje controlado: *"Este correo electrónico ya está registrado en la lista de espera"*.
* **Datos usados**: `nombre`, `apellido`, `telefono`, `pais`, `email`, `situacion`, `referred_by`.
* **Pruebas mínimas**: Intentar registrarse dos veces con el mismo correo y validar el disparo del bloqueo controlado por duplicidad.

---

### 2. UC-WT-002: Validación de Código de Referido en Registro
* **ID**: `UC-WT-002`
* **Nombre**: Validación de código de referido / invitación en onboarding.
* **Actor principal**: Candidato en registro.
* **Actores secundarios**: Supabase DB.
* **Objetivo**: Verificar que un código de referido proporcionado por el usuario en la URL o formulario existe y es válido en el sistema.
* **Precondiciones**: Código introducido en los parámetros de consulta.
* **Flujo principal**:
  1. El frontend extrae el código del parámetro de consulta (ej: `?ref=CODE`).
  2. Llama al endpoint `/api/waitlist/check-code/:code`.
  3. El backend realiza una consulta exacta en `waitlist_leads` buscando el `referral_code`.
  4. Si existe, responde `{ valid: true }`.
  5. El frontend visualiza el código como válido de forma interactiva y lo asocia al payload de registro.
* **Flujos alternos**:
  * *Código inexistente*: Si no hay coincidencias, devuelve HTTP 404 `{ valid: false }` y el frontend alerta al usuario.
* **Pruebas mínimas**: Consultar el endpoint con un código aleatorio inválido y confirmar la respuesta `{ valid: false }`.

---

### 3. UC-WT-003: Captación Comercial B2B Vigente (`Landing2`)
* **ID**: `UC-WT-003`
* **Nombre**: Solicitud de demostración o contacto comercial B2B desde `https://www.elvia.lat`.
* **Actor principal**: Directivo de RRHH / Compras corporativas o universitarias.
* **Actores secundarios**: `POST /api/email/contacto-comercial`, Resend Service.
* **Objetivo**: Canalizar leads empresariales en modo 100% B2B con protección anti-spam.
* **Flujo principal**:
  1. El visitante accede a `/` (o intenta `/waitlist`, que redirige automáticamente a `/`).
  2. Completa el formulario comercial en `Landing2.jsx` (`modoComercial: true`).
  3. El backend valida los campos, aplica rate limit (3 solicitudes / 10 min por IP) y envía el correo transaccional al equipo comercial de ELVIA® vía Resend sin registrar PII en logs.

---

## 🔒 Formato D: Reglas de Seguridad (Waitlist)

### 1. SEC-WT-001: Rate Limiting por IP Anti-Spam
* **Declaración**: El endpoint `POST /api/waitlist` debe contar con un límite estricto de máximo 5 peticiones por hora por dirección IP.
* **Motivo**: Prevenir que competidores o bots bombardeen el portal con miles de correos falsos, saturando el saldo de emails del servicio Resend y corrompiendo la base de datos de marketing con leads basura.
* **Implementación**: Middleware `express-rate-limit` configurado por IP de cliente.
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Tabla: `waitlist_leads`
* **Propósito**: Registro centralizado de prospectos B2C e incentivos de referidos.
* **Campos**:
  * `id` (UUID, PK)
  * `nombre` (TEXT, 2-100 chars)
  * `apellido` (TEXT, 2-100 chars)
  * `email` (TEXT, Unique)
  * `telefono` (TEXT, nullable)
  * `pais` (TEXT)
  * `situacion` (TEXT)
  * `origen` (TEXT)
  * `referral_code` (TEXT, Unique)
  * `referred_by` (TEXT, nullable, FK -> `waitlist_leads.referral_code`)
  * `created_at` (TIMESTAMP)
