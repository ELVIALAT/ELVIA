# Documentación de Gobierno y Casos de Uso — Dashboard de Colaborador B2B (V2)

Este documento detalla la gobernanza técnica y funcional del **Dashboard de Colaborador B2B V2 (Ecosistema de Carrera & Bienestar Emocional)** de la plataforma **ELVIA®**.

---

## 🧩 Formato B: Ficha de Módulo — Dashboard de Colaborador B2B

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Dashboard Ejecutivo B2B & Bienestar Emocional del Colaborador (V2). |
| **Responsabilidad** | **Qué resuelve**: Panel unificado de control de carrera para colaboradores corporativos (y programas universitarios). Permite ver el progreso estratégico de autoconocimiento (6 pilares), evaluar la salud mental durante la transición de carrera y medir la compatibilidad (Match) de su currículum frente al mercado.<br>**Qué NO resuelve**: Modificación directa del perfil corporativo de la empresa, descarga o alteración de bases de datos colectivas. |
| **Usuarios** | Roles: `user` (Colaborador B2B / Candidato). |
| **Casos de uso incluidos** | `UC-B2B-EMP-001`, `UC-B2B-EMP-002`. |
| **Datos que toca** | `profiles.bienestar_data` (JSONB), `profiles.job_search_profile` (JSONB), `cv_results` (lectura de historial de match), `saved_jobs` (lectura de estatus de postulaciones). |
| **Endpoints / Capa de Datos** | Encapsulados en `apps/web/src/features/dashboard/api.js` y `apps/web/src/features/wellbeing/api.js` (0 llamadas `supabase.from(...)` directas en `src/pages/`). |
| **Reglas de negocio** | 1. **Modelo 100% B2B**: no existen contadores ni compras de créditos B2C; el acceso a las herramientas se gobierna por `featuresDesbloqueadas` (`progresoLaboral >= 100%` en `ProfileContext`).<br>2. La infografía visual del Proyecto Laboral se habilita al completar el avance requerido en los **6 pilares estratégicos** (`progresoLaboral.js`). |
| **Dependencias** | Supabase JS SDK, `ProfileContext`, `TenantContext`, `@phosphor-icons/react`. |
| **Riesgos** | Fatiga del usuario por completar encuestas emocionales continuas o desinterés en el autoconocimiento. |
| **Definition of Done** | - El Gauge circular de Match refleja análisis reales o estado inicial orientativo.<br>- Los check-ins diarios se almacenan en `profiles.bienestar_data` y muestran cromáticamente con colores armónicos y accesibles. |

---

## 📄 Formato A: Casos de Uso del Colaborador B2B

### 1. UC-B2B-EMP-001: Consulta de Dashboard Ejecutivo y Status de Autoconocimiento
* **ID**: `UC-B2B-EMP-001`
* **Nombre**: Visualización de Dashboard Ejecutivo B2B y Progreso de Autoconocimiento.
* **Actor principal**: `user` (Colaborador B2B).
* **Actores secundarios**: Supabase DB (`features/dashboard/api.js`).
* **Objetivo**: Proveer al colaborador una visión 360° de su avance en el programa de transición laboral, destacando el co-branding institucional de su organización (corporativa o universitaria).
* **Precondiciones**: Usuario autenticado y vinculado a un tenant activo (`company_id`), con onboarding completado y `featuresDesbloqueadas = true` (`progresoLaboral >= 100%`).
* **Flujo principal**:
  1. El Colaborador inicia sesión o accede a la ruta `/dashboard`.
  2. El sistema detecta su contexto de tenant (`TenantContext`) y carga la cabecera según `branding_mode` (`cobranded`, `tenant_only` o `elvia_only`).
  3. El sistema calcula en tiempo real el **Grado de Autoconocimiento** sumando los **6 Pilares Estratégicos** (`utils/progresoLaboral.js`): Mi Perfil (25%), Competencias/Autoconocimiento (15%), Horario Semanal (10%), Gastos/Recursos (10%), Oferta de Valor + Ikigai (30%) y Optimizador de CV (10%).
  4. Muestra el resumen de compatibilidad contra vacantes objetivo (umbral Top Match `≥ 75%`) y acceso rápido a las herramientas de carrera (`LinkedIn® Pro`, `CV vs Vacante`, `Buscar Vacantes`, `Pipeline`, `Simulador de Entrevistas`).
  5. Habilita notificaciones ejecutivas personalizadas según los hitos y pilares del candidato.
* **Flujos alternos**:
  * *Progreso < 100%*: `FeatureLocked` guía al colaborador a completar su Gerente de Proyecto Laboral (`/proyecto-laboral`) para desbloquear `/dashboard` y las herramientas IA.
* **Datos usados**: `perfil`, `jpData` (Career Project Data).
* **Permisos**: Rol `user` propietario (`auth.uid() = id`).
* **Resultado esperado**: Renderizado responsivo del dashboard con co-branding y avance real de los 6 pilares.
* **Criterios de aceptación**: Carga < 1.5s; adaptación móvil completa; 0 llamadas directas a `supabase.from(...)` en la página.
* **Eventos de auditoría**: Registro básico de actividad de sesión sin PII.
* **Pruebas mínimas**: Iniciar sesión con cuenta B2B de prueba y validar co-branding según `branding_mode` y ausencia de componentes de créditos/planes B2C.

---

### 2. UC-B2B-EMP-002: Registro y Monitoreo de Bienestar de Búsqueda
* **ID**: `UC-B2B-EMP-002`
* **Nombre**: Evaluación y registro de estado de ánimo diario y radar semanal.
* **Actor principal**: `user`.
* **Actores secundarios**: Supabase DB.
* **Objetivo**: Ofrecer un espacio seguro y estructurado para registrar la salud mental durante la búsqueda de empleo, proporcionando micro-interacciones interactivas.
* **Precondiciones**: Sesión activa de usuario.
* **Flujo principal**:
  1. En el panel lateral "Soporte Emocional", el colaborador visualiza el **Micro-Calendario Cromático** de los últimos 14 días.
  2. Hace clic en "Check-in diario".
  3. El sistema despliega un selector amigable con 7 emociones codificadas por colores armónicos (Confiado, Motivado, Tranquilo, Cansado, Ansioso, Frustrado, Triste) asociadas a iconos dinámicos de Phosphor.
  4. El usuario selecciona su emoción del día.
  5. El sistema guarda la emoción en el objeto `bienestar_data.checkins` indexada por la fecha actual (`YYYY-MM-DD`).
  6. El micro-calendario se actualiza de inmediato pintando la burbuja del día de hoy con el color correspondiente (ej: verde suave para *Confiado*, azul pastel para *Motivado*).
* **Flujos alternos**:
  * *Registro de Radar Semanal*: El usuario hace clic en "Evaluar mi semana" y califica de 1 a 5 mediante barras interactivas sus 5 ejes críticos de salud mental: Energía, Confianza, Enfoque, Ansiedad y Resiliencia. El sistema calcula y grafica el radar en tiempo real.
* **Datos usados**: `bienestar_data.checkins`, `bienestar_data.radar`.
* **Permisos**: Propietario de la cuenta (`auth.uid() = id`).
* **Resultado esperado**: Persistencia inmediata en el campo `bienestar_data` del perfil de Supabase.
* **Criterios de aceptación**: Las emociones están estandarizadas para evitar inyecciones de strings libres en base de datos.
* **Riesgos**: Exposición involuntaria de estados de vulnerabilidad emocional a la empresa. (Mitigación: **Regla estricta no negociable**: RRHH jamás tiene acceso a datos de bienestar individuales, solo a métricas agregadas anónimas de participación).
* **Pruebas mínimas**: Realizar el check-in diario en la interfaz y validar que persista al recargar la página.

---

## 🔒 Formato D: Reglas de Seguridad (Colaborador B2B)

### 1. SEC-B2B-EMP-001: Anonimato Absoluto en Bienestar y CVs
* **Declaración**: Ningún dato de bienestar emocional (`bienestar_data`), currículos generados (`cv_results`) o conversaciones con ELVIA Chat podrá ser leído, exportado o visualizado por los administradores de RRHH de la empresa contratante.
* **Motivo**: Proteger la privacidad y salud mental del colaborador frente a represalias, y cumplir estrictamente con normativas GDPR y de protección de datos personales.
* **Implementación**: Las políticas RLS de Supabase en `cv_results`, `saved_jobs` y `profiles` restringen las lecturas a nivel de fila exclusivamente a `auth.uid() = user_id`. Los dashboards B2B de RRHH consumen únicamente endpoints agregados (`/api/company/dashboard`) desarrollados en NodeJS que aplican funciones de conteo anónimo.
* **Prueba**: Intentar consultar un registro de `cv_results` perteneciente a un colaborador utilizando el JWT del HR Admin. El sistema debe denegar el acceso.
* **Estado**: Verificado.

### 2. SEC-B2B-EMP-002: Gating Educativo y Protección de Columnas Privilegiadas
* **Declaración**: El acceso a las herramientas de carrera se controla exclusivamente por el progreso del Gerente de Proyecto Laboral (`featuresDesbloqueadas` en `ProfileContext`), y un usuario `authenticated` jamás puede modificar sus columnas privilegiadas (`role`, `company_id`, `is_admin`, `suspended`, `plan`, contadores).
* **Motivo**: Garantizar la metodología de acompañamiento B2B sin flujos B2C de venta de créditos y prevenir escalación de privilegios.
* **Implementación**: `ProfileContext.jsx` + triggers PostgreSQL `20261129000000_guard_privileged_profile_columns.sql` (`ERRCODE 42501`).
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Extensión de Tabla: `profiles` (Columna `bienestar_data` JSONB)
* **Propósito**: Almacenar el historial cromático de check-ins diarios y las evaluaciones semanales de bienestar.
* **Estructura del Objeto JSONB**:
  ```json
  {
    "checkins": {
      "2026-05-26": {
        "emocion": "confiado",
        "timestamp": "2026-05-26T13:52:00Z"
      }
    },
    "radar": {
      "semana_22_2026": {
        "energia": 4,
        "confianza": 5,
        "enfoque": 3,
        "ansiedad": 1,
        "resiliencia": 4,
        "evaluated_at": "2026-05-26T13:54:00Z"
      }
    }
  }
  ```
* **RLS/Políticas**: Solo el propietario (`id = auth.uid()`) posee permisos de lectura y escritura (`UPDATE`) sobre esta columna.

---

## 🤖 Formato G: Interacción con IA (Capa `platform/ai/`)
* **Caso**: Las tareas asistidas por IA accesibles desde el ecosistema del colaborador (optimización Harvard, compatibilidad, LinkedIn® Pro, entrevista) se enrutan por la capa única `services/api/src/platform/ai/`.
* **Proveedor/Modelo**: **Anthropic Claude** (`claude-sonnet-4-6` y `claude-haiku-4-5-20251001`) — **100% Claude en producción B2B** (`AI_NONPII_PROVIDER=claude`) con `piiLock: true` estructural y cero egreso a DeepSeek.
* **Protección PII**: `sanitizarContactoAlucinado` (`platform/ai/shared/pii.js`) remueve correos, URLs y teléfonos no presentes en el CV fuente; `dailyCap` (AI Hard Cap) y ledger `ai_usage` sin almacenamiento de prompts ni PII.
* **Fallback**: Ante indisponibilidad del proveedor, la plataforma devuelve mensaje genérico seguro (sin `err.message` crudo) y preserva los textos originales del usuario.

---

## ⚠️ Formato H: Registro de Riesgos (Dashboard de Colaborador)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-EMP-01** | El usuario confunde el check-in emocional con un reporte obligatorio para RRHH. | Media | UX | Alta | Inclusión de mensaje explícito detallando privacidad y aislamiento: *"Tus datos son 100% privados y cifrados, RRHH nunca los verá"*. | UX Lead | Mitigado |
| **RSK-EMP-02** | Fuga accidental de PII a proveedores de IA no autorizados o alucinación de datos de contacto. | Alta | Privacidad | Baja | `piiLock: true` + `AI_NONPII_PROVIDER=claude` (100% Anthropic Claude sin entrenamiento) + `sanitizarContactoAlucinado` + purga automática a 180 días. | DevSecOps | Mitigado |
