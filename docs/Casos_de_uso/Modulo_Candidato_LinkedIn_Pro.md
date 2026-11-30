# Documentación de Gobierno y Casos de Uso — LinkedIn® Pro & Auditor de Perfil

Este documento detalla la gobernanza técnica y funcional del **Módulo LinkedIn® Pro & Auditor de Perfil (`LinkedinPro`, `features/linkedin/` y `services/api/src/modules/linkedin/`)** de la plataforma **ELVIA®**.

---

## 🧩 Formato B: Ficha de Módulo — LinkedIn® Pro

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | **LinkedIn® Pro** & Auditor de Perfil. |
| **Responsabilidad** | **Qué resuelve**: Importación del perfil de LinkedIn® (mediante PDF oficial exportado o entrada estructurada), auditoría IA en 5 secciones críticas (Titular, Extracto, Experiencia, Habilidades, Educación), puntaje global, sugerencias ejecutivas listas para copiar, reporte PDF (`html2pdf.js`) e historial de análisis.<br>**Qué NO resuelve**: Modificación directa en linkedin.com ni scraping no autorizado de perfiles. |
| **Usuarios** | Roles: `user` (Colaboradores B2B autenticados). |
| **Casos de uso incluidos** | `UC-CAN-LKD-001`, `UC-CAN-LKD-002`, `UC-CAN-LKD-003`. |
| **Datos que toca** | `linkedin_analyses` (historial de auditorías) y `profiles.job_search_profile` (contexto laboral). |
| **Endpoints** | `POST /api/linkedin/extraer-pdf`, `POST /api/linkedin/analizar`, `GET /api/linkedin/historial`, `GET /api/linkedin/uso-mes`, `POST /api/linkedin/guardar-reporte`, `GET /api/linkedin/ultimo-analisis`. |
| **Reglas de negocio** | 1. **Gating Metodológico (100% B2B)**: acceso desbloqueado exclusivamente al alcanzar **100%** del Gerente de Proyecto Laboral (`featuresDesbloqueadas` en `ProfileContext`, sin planes de pago B2C).<br>2. Control de consumo mensual (`/uso-mes`) + `limiterOptimize`.<br>3. Cruza dinámicamente el perfil con el `contextoLaboral` del Proyecto Laboral. |
| **Dependencias** | **Anthropic Claude** (`linkedin.extraer` Haiku `piiLock: true` + `linkedin.analizar` Sonnet vía `platform/ai/`), Supabase DB & Auth, `html2pdf.js`. |
| **Riesgos** | Intentar parsear PDFs maliciosos o archivos PDF corruptos subidos por los usuarios. |
| **Definition of Done** | - El historial muestra la fecha, campos analizados y permite restaurar la vista completa de resultados con un solo clic.<br>- Las sugerencias de redacción se muestran entrecomilladas con un diseño premium y Phosphor Icons (`Sparkle`). |

---

## 📄 Formato A: Casos de Uso de LinkedIn Pro

### 1. UC-CAN-LKD-001: Carga y Decodificación de Perfil (PDF / Pegado Mágico)
* **ID**: `UC-CAN-LKD-001`
* **Nombre**: Importación y decodificación express de perfil de LinkedIn.
* **Actor principal**: `user` (Candidato).
* **Actores secundarios**: **Anthropic Claude Haiku** (`linkedin.extraer`, `piiLock: true`).
* **Objetivo**: Acelerar el proceso de auditoría extrayendo las 5 secciones del perfil de LinkedIn® desde su exportación oficial en PDF.
* **Precondiciones**: El candidato ha desbloqueado el módulo completando el 100% de su Gerente de Proyecto Laboral (`featuresDesbloqueadas = true`).
* **Flujo principal**:
  1. El Candidato sube el PDF exportado desde LinkedIn® (*Perfil → Más → Guardar en PDF*).
  2. El frontend llama a `POST /api/linkedin/extraer-pdf` (protegido con `auth` + `limiterOptimize`).
  3. El backend extrae el texto y lo estructura con **Anthropic Claude Haiku** (`piiLock: true`) en las 5 secciones.
  4. El formulario manual queda pre-llenado para revisión antes de auditar.
* **Flujos alternos**:
  * *Pegado Mágico*: El candidato selecciona la pestaña "Pegado Mágico", hace Ctrl+A en su LinkedIn web, lo pega en el área de texto y la IA limpia todo el código web y publicidad sobrante, estructurando las secciones de inmediato.
* **Datos usados**: Archivo PDF o string blob.
* **Pruebas mínimas**: Pegar un perfil raw con texto residual de la web y verificar que se complete el formulario manual de 5 campos perfectamente estructurado.

---

### 2. UC-CAN-LKD-002: Auditoría de Perfil y Sugerencias de Redacción
* **ID**: `UC-CAN-LKD-002`
* **Nombre**: Auditoría del perfil con Inteligencia Artificial.
* **Actor principal**: `user`.
* **Actores secundarios**: **Anthropic Claude Sonnet** (`linkedin.analizar`).
* **Objetivo**: Obtener una calificación ATS y recomendaciones concretas para optimizar la visibilidad del perfil ante reclutadores.
* **Precondiciones**: Formulario de secciones rellenado.
* **Flujo principal**:
  1. El Candidato ejecuta el análisis en **LinkedIn® Pro** (`POST /api/linkedin/analizar`).
  2. El backend procesa el perfil cruzando los datos con su `contextoLaboral` (ej: sector deseado).
  3. El sistema despliega el Score global en un ScoreRing premium con color de prioridad (Verde, Azul, Ámbar, Rojo).
  4. Muestra un "Top de 3 acciones prioritarias" para mejorar de inmediato.
  5. Desglosa los resultados por cada sección cargada, detallando:
     * *Diagnóstico*: Análisis situacional de la sección.
     * *Fortalezas*: Puntos fuertes actuales.
     * *Qué mejorar*: Errores detectados.
     * *Sugerencia de redacción*: Un ejemplo textual optimizado por la IA listo para copiar y pegar.
* **Datos usados**: Campos de las 5 secciones, `contextoLaboral`.
* **Criterios de aceptación**: Toda sugerencia de redacción debe ajustarse estrictamente a los límites de caracteres de LinkedIn (Headline: 220, About: 2,600).
* **Pruebas mínimas**: Analizar un titular corto (ej: "Líder de Producto") y validar que la IA recomiende incluir palabras clave (SaaS, LATAM, años de exp) en la sección "Qué mejorar" y ofrezca una sugerencia de redacción de menos de 220 caracteres.

---

### 3. UC-CAN-LKD-003: Consulta e Historial de Auditorías
* **ID**: `UC-CAN-LKD-003`
* **Nombre**: Guardado y restauración de auditorías desde el Historial.
* **Actor principal**: `user`.
* **Actores secundarios**: Supabase DB.
* **Objetivo**: Evitar que el usuario pierda sus sugerencias de redacción anteriores, permitiendo restaurarlas al instante.
* **Precondiciones**: El candidato ha realizado al menos una auditoría previamente.
* **Flujo principal**:
  1. Al cargar el módulo, el sistema busca en `linkedin_analyses` los últimos 10 análisis del usuario.
  2. Muestra un panel superior "Historial de análisis" con un contador dinámico.
  3. Al hacer clic en desplegar, lista los análisis indicando la fecha, la puntuación obtenida y los campos analizados.
  4. El Candidato presiona "Ver" sobre una entrada.
  5. El sistema restaura en pantalla la vista completa de resultados y sugerencias de redacción tal y como se obtuvieron en esa fecha, sin volver a consumir tokens de IA.
* **Datos usados**: Listado de la tabla `linkedin_analyses`.
* **Pruebas mínimas**: Realizar un análisis, recargar la página, desplegar el historial y hacer clic en ver. Comprobar que los diagnósticos y sugerencias de redacción se rendericen de forma idéntica en pantalla de forma instantánea.

---

## 🔒 Formato D: Reglas de Seguridad (LinkedIn® Pro)

### 1. SEC-LKD-001: Bloqueo de Acceso Progresivo (Progress-based Gate)
* **Declaración**: Solo se permite acceder a **LinkedIn® Pro** cuando el candidato ha completado el **100%** de su Gerente de Proyecto Laboral (`featuresDesbloqueadas = true` en `ProfileContext`, modelo 100% B2B).
* **Motivo**: Garantizar que la auditoría de LinkedIn® cruce los datos con el autoconocimiento, oferta de valor y CV base reales del candidato.
* **Implementación**: `routes/registry.jsx` (`guard: 'private'`, `gated: true`) + componente `FeatureLocked`.
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Tabla: `linkedin_analyses`
* **Propósito**: Persistencia del historial de auditorías de LinkedIn® Pro.
* **Campos**: `id`, `user_id`, `puntaje_global`, `resumen_global`, `top_acciones`, `secciones` (JSONB), `campos_analizados`, `created_at`.
* **RLS/Políticas**: Solo el propietario (`auth.uid() = user_id`) posee permisos de lectura y escritura.

---

## 🤖 Formato G: Interacción con IA en LinkedIn® Pro
* **Caso**: Extracción PDF (`linkedin.extraer`) y auditoría/reescritura de secciones (`linkedin.analizar`).
* **Proveedor/Modelo**: **Anthropic Claude** (`claude-haiku-4-5-20251001` con `piiLock: true` + `claude-sonnet-4-6` bajo `AI_NONPII_PROVIDER=claude`).
* **Validación Posterior**: Validación Zod en entrada (`linkedin.schemas.js`), `limiterOptimize` y verificación estructural del JSON de salida antes de persistir en `linkedin_analyses`.

---

## ⚠️ Formato H: Registro de Riesgos (LinkedIn Pro)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-LKD-01** | El usuario sube un PDF que no es el exportado por LinkedIn. | Media | UX | Alta | Captura elegante de errores de parseo web en NodeJS y alerta clara al usuario sugiriendo el Pegado Mágico. | Frontend Lead | Mitigado |
| **RSK-LKD-02** | Exceso de coste por pegados de texto gigantescos (>20,000 caracteres). | Media | Coste | Media | Aplicación de limitación estricta de `maxLength` por campo de texto y sanitización del payload del Pegado Mágico. | Backend Lead | Cerrado |
