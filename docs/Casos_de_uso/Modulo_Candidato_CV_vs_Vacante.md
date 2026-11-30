# Documentación de Gobierno y Casos de Uso — CV vs Vacante (NLP Keyword Analysis)

Este documento detalla la gobernanza técnica y funcional del **Módulo CV vs Vacante (`CVvsJob` & `JobMatches`)** de la plataforma **ELVIA®**.

---

## 🧩 Formato B: Ficha de Módulo — CV vs Vacante

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | CV vs Vacante (NLP Keyword Analysis & Adaptación de CV). |
| **Responsabilidad** | **Qué resuelve**: Comparación semántica de un CV frente a una vacante, cálculo de puntuación de compatibilidad ATS (umbral Top Match / adaptación **`≥ 75%`**), desglose de dimensiones, keywords críticas/complementarias, generación de CV adaptado y sincronización con `/pipeline`.<br>**Qué NO resuelve**: Envío directo de postulaciones a bolsas de empleo externas. |
| **Usuarios** | Roles: `user` (Colaborador B2B autenticado con Proyecto Laboral al 100%). |
| **Casos de uso incluidos** | `UC-CAN-NLP-001`, `UC-CAN-NLP-002`, `UC-CAN-NLP-003`. |
| **Datos que toca** | `cv_results` (TTL 180 días), `saved_jobs`, `job_checks` (score en caché por `job_key`). |
| **Endpoints** | `POST /api/jobs/fetch-url` (extracción SSRF-safe + `limiterMatch`), `POST /api/cv/match` (análisis completo y CV adaptado con `limiterMatch` + `dailyCap`), `POST /api/jobs/compatibility` (score rápido con caché, `limiterMatch` + `dailyCap`). |
| **Reglas de negocio** | 1. **Acceso 100% B2B autenticado**: ruta `/cv-vs-job` protegida con `guard: 'private'` y `gated: true` (`featuresDesbloqueadas = progresoLaboral >= 100%`); sin flujo anónimo B2C.<br>2. **Umbral unificado `≥ 75%`**: la adaptación de CV, guardado destacado y pre-selección para entrevista requieren compatibilidad `≥ 75%`.<br>3. **Protección SSRF (`jobs.ssrf.js`)**: `/api/jobs/fetch-url` solo permite dominios de bolsas de empleo whitelisteados por HTTPS y bloquea IPs privadas/locales. |
| **Dependencias** | **Anthropic Claude Sonnet** (`cv.match`, `piiLock: true`), Supabase DB & Auth, `jobs.ssrf.js`, `DOMPurify`. |
| **Riesgos** | Tiempos de respuesta lentos por parsing web de URLs de empleo externas. |
| **Definition of Done** | - El desglose dimensional de compatibilidad cubre de forma correcta las 4 dimensiones críticas: *Hard Skills, Soft Skills, Experiencia, Formato ATS*.<br>- La vacante se puede guardar en el Pipeline en menos de 1s con vinculación del Score NLP. |

---

## 📄 Formato A: Casos de Uso de CV vs Vacante

### 1. UC-CAN-NLP-001: Medir Compatibilidad de CV frente a Vacante
* **ID**: `UC-CAN-NLP-001`
* **Nombre**: Análisis y Score de Compatibilidad CV vs Vacante.
* **Actor principal**: `user` (Candidato).
* **Actores secundarios**: **Anthropic Claude Sonnet** (`POST /api/cv/match`, `piiLock: true`).
* **Objetivo**: Evaluar la compatibilidad del CV con una vacante del mercado, identificando el % de encaje (`≥ 75%` para adaptación), dimensiones y brechas principales.
* **Precondiciones**: Sesión B2B iniciada, `featuresDesbloqueadas = true` y descripción de vacante pegada o cargada vía URL permitida.
* **Flujo principal**:
  1. El Candidato selecciona su CV guardado, sube un archivo nuevo o pega el texto directamente.
  2. Elige el método de entrada de vacante: Pegar texto o Pegar Link (validado por whitelist SSRF en `POST /api/jobs/fetch-url`).
  3. Presiona "Analizar compatibilidad" invocando `POST /api/cv/match`.
  4. El sistema muestra el Score global y habilita las pestañas de *CV Adaptado* (si score `≥ 75%`), *Análisis* y *Keywords*.
* **Flujos alternos**:
  * *Compatibilidad `< 75%`*: El sistema muestra el diagnóstico completo y brechas, pero bloquea la generación del CV adaptado indicando que se requiere mínimo 75% de afinidad.
  * *URL no permitida o protegida*: `jobs.ssrf.js` bloquea dominios fuera de whitelist y sugiere pegar el texto de la oferta manualmente.
* **Datos usados**: `tailoredCV`, `matchScore`, `dimensiones`, `analisis`.
* **Pruebas mínimas**: Analizar una vacante de prueba y validar que las fortalezas y brechas se rendericen; verificar que al hacer clic en una brecha se despliegue la caja de ayuda contextual de color ámbar.

---

### 2. UC-CAN-NLP-002: Clasificación de Palabras Clave Críticas y Complementarias
* **ID**: `UC-CAN-NLP-002`
* **Nombre**: Visualización de Keywords categorizadas y Pills de colores.
* **Actor principal**: `user`.
* **Actores secundarios**: Ninguno.
* **Objetivo**: Proveer un mapa visual inmediato de las habilidades técnicas exigidas por el ATS que el candidato ya posee frente a las que le faltan.
* **Precondiciones**: Análisis de compatibilidad completado con éxito.
* **Flujo principal**:
  1. El Candidato ingresa a la pestaña "Keywords".
  2. El sistema renderiza dos secciones bien delimitadas por separadores visuales:
     * **Keywords Críticas**: Competencias obligatorias exigidas por el algoritmo ATS.
     * **Skills Complementarias**: Habilidades accesorias sugeridas.
  3. Dentro de cada sección, las palabras clave se desglosan en:
     * **✓ Presentes en tu CV**: Renderizadas como pastillas (Pills) de color verde suave (`bg-emerald-50 text-emerald-700`).
     * **✗ Faltan en tu CV / Para agregar**: Pastillas de color rojo suave (`bg-red-50 text-red-600`) para críticas, y ámbar suave (`bg-amber-50 text-amber-700`) para complementarias.
  4. El candidato puede ver de inmediato cuáles palabras debe insertar de forma manual para saltar el filtro.
* **Datos usados**: `keywords.criticas.presentes`, `keywords.criticas.ausentes`, `keywords.complementarias.presentes`, `keywords.complementarias.ausentes`.
* **Pruebas mínimas**: Validar visualmente que las Pills se dividan correctamente por color y correspondan a las habilidades reales extraídas de la vacante.

---

### 3. UC-CAN-NLP-003: Guardado Directo al Pipeline de Postulaciones
* **ID**: `UC-CAN-NLP-003`
* **Nombre**: Guardar vacante analizada directamente en el Pipeline.
* **Actor principal**: `user`.
* **Actores secundarios**: Supabase DB.
* **Objetivo**: Añadir la vacante al CRM personal de postulaciones vinculando el Score de compatibilidad y los datos de la empresa de forma automática.
* **Precondiciones**: Análisis completado y usuario con sesión iniciada.
* **Flujo principal**:
  1. En la parte inferior del resultado del análisis, el Candidato hace clic en "+ Guardar vacante en Pipeline".
  2. El sistema despliega un mini-formulario pre-llenado con el nombre de la empresa y la posición provistos por la vacante.
  3. El Candidato selecciona la etapa actual del proceso (ej: `'Descubierto'`, `'Apliqué'`, `'En entrevistas'`).
  4. Presiona "Guardar".
  5. El backend realiza la inserción en la tabla `saved_jobs` y, a su vez, guarda en `job_checks` el Score NLP y la lista de fortalezas.
  6. La interfaz se actualiza mostrando: *"✓ Vacante guardada en tu Pipeline"*.
* **Datos usados**: `company`, `title`, `matchScore`, `fortalezas`, `estado`.
* **Resultado esperado**: Postulación creada y asociada de forma cruzada con las métricas NLP.
* **Pruebas mínimas**: Guardar una vacante en etapa "Apliqué" y navegar a `/pipeline` para validar que figure de inmediato con el Score correcto en la columna correspondiente.

---

## 🔒 Formato D: Reglas de Seguridad (CV vs Vacante)

### 1. SEC-NLP-001: Aislamiento Multitenant en Consulta de Vacantes
* **Declaración**: Las postulaciones y chequeos NLP guardados en `saved_jobs` y `job_checks` están restringidos bajo políticas RLS estrictas en Postgres. Ningún usuario externo, administrador de RRHH corporativo o tercero ajeno a la cuenta podrá consultar el listado de empresas a las que postula el candidato.
* **Motivo**: Mantener el sigilo absoluto del candidato en procesos de transición laboral externa frente a su empresa actual.
* **Implementación**: 
  ```sql
  ALTER TABLE saved_jobs ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "user_owns_saved_jobs" ON saved_jobs 
    FOR ALL USING (auth.uid() = user_id);
  ```
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Tabla: `job_checks`
* **Propósito**: Relación de compatibilidad NLP cruzada entre el CV y una postulación del Pipeline.
* **Campos**:
  * `id` (UUID, PK)
  * `job_key` (UUID, FK -> `saved_jobs.id`, Cascade)
  * `user_id` (UUID, FK -> `profiles.id`, Cascade)
  * `score` (INTEGER, Score de match NLP obtenido)
  * `motivos` (TEXT[], lista de fortalezas o justificaciones)
  * `created_at` (TIMESTAMP)

---

## 🤖 Formato G: Interacción con IA en CV vs Vacante
* **Caso**: Análisis NLP cruzado y generación de currículum adaptado (`cv.match` y `jobs.compatibility`).
* **Proveedor/Modelo**: **Anthropic Claude** (`claude-sonnet-4-6` para `cv.match`, `claude-haiku-4-5-20251001` para compatibilidad rápida) con **`piiLock: true`** estructural y `AI_NONPII_PROVIDER=claude`.
* **Protección PII y Costos**: `sanitizarContactoAlucinado`, caché en `job_checks`, `limiterMatch` y `dailyCap` (AI Hard Cap).
* **Fallback**: Ante fallo del proveedor IA, responde error controlado sin exponer `err.message` interno.

---

## ⚠️ Formato H: Registro de Riesgos (CV vs Vacante)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-NLP-01** | SSRF o bloqueos HTTP al cargar URLs de vacantes en `/api/jobs/fetch-url`. | Alta | Seguridad / UX | Media | Whitelist estricta de dominios de empleo y bloqueo de IPs privadas en `jobs.ssrf.js`, `limiterMatch` y aviso para pegado manual. | Security / Backend | Mitigado |
| **RSK-NLP-02** | Alucinación de habilidades o datos de contacto en el CV adaptado. | Media | Calidad / PII | Baja | Prompts estrictos en **Anthropic Claude** + `sanitizarContactoAlucinado` + umbral mínimo `75%`. | AI / Security | Cerrado |
