# Documentación de Gobierno y Casos de Uso — Creador de CV Harvard-Style (CVDesdeCero)

Este documento detalla la gobernanza técnica y funcional de la **Factoría de CV Harvard-Style ATS-Friendly (`CVDesdeCero`, `features/cv/` y `services/api/src/modules/cv/`)** de la plataforma **ELVIA®**. *(Nota: la ruta legacy `/cv-optimizer` permanece oculta del menú en Fase 0 del refactor).*

---

## 🧩 Formato B: Ficha de Módulo — Factoría de CV Harvard (`CVDesdeCero`)

| Campo | Respuesta |
| :--- | :--- |
| **Módulo** | Factoría de CV Harvard-Style ATS-Friendly (`CVDesdeCero`). |
| **Responsabilidad** | **Qué resuelve**: Asistente paso a paso de construcción de CV Harvard, importación/extracción inteligente desde PDF/DOCX, optimización asistida de resumen y experiencias (fórmula STAR/Google), fusión con Oferta de Valor, evaluación interactiva en tiempo real y exportación PDF client-side (`html2pdf.js`) y Word (`.docx`).<br>**Qué NO resuelve**: Plantillas gráficas no-ATS (se ciñe estrictamente al estándar sobrio Harvard ATS-Friendly). |
| **Usuarios** | Roles: `user` (Colaboradores B2B / Candidatos). |
| **Casos de uso incluidos** | `UC-CAN-CV-001`, `UC-CAN-CV-002`, `UC-CAN-CV-003`. |
| **Datos que toca** | `profiles.job_search_profile.cv_borrador`, `profiles.job_search_profile.cv_datos_originales`, `profiles.cv_path` (Storage bucket privado `cvs`, ruta `${userId}/cv_original.txt`), `cv_results` (con TTL `expires_at = NOW() + 180 días`). |
| **Endpoints** | `POST /api/cv/extract-profile`, `POST /api/cv/generar`, `POST /api/cv/optimizar-resumen`, `POST /api/cv/optimizar-experiencia`, `POST /api/cv/fusionar-resumen`, `POST /api/cv/carta`, `GET /api/cv/download/:id`. Capa frontend encapsulada en `apps/web/src/features/cv/api.js`. |
| **Reglas de negocio** | 1. **Anti-scraping por identidad (`mismatch: true`)**: alerta cuando el CV cargado no coincide con el titular de la cuenta.<br>2. **Auto-guardado** progresivo del borrador en `profiles.job_search_profile.cv_borrador` vía `cvApi.saveDraft`.<br>3. **PII-Lock + Anti-Alucinación**: toda invocación IA corre en **Anthropic Claude** (`piiLock: true`), aplica `sanitizarContactoAlucinado` (`platform/ai/shared/pii.js`) y está acotada por `dailyCap` + rate-limit.<br>4. **Retención 180 días**: resultados en `cv_results` purgados automáticamente por `pg_cron` (`purge_expired_cv_results()`) y respaldo cron `/api/admin/cron/purge-expired-cvs` (que también purga archivos huérfanos >180d en Storage `cvs`, protegiendo `profiles.cv_path`). |
| **Dependencias** | **Anthropic Claude** (`claude-sonnet-4-6` / `claude-haiku-4-5-20251001` vía `platform/ai/`), Supabase Storage privado `cvs`, `html2pdf.js` (PDF client-side vía `apps/web/src/utils/pdf.js`), `docx` (Word en backend). |
| **Riesgos** | Consumo excesivo de tokens IA o alucinación de datos de contacto. (Mitigado con `dailyCap`, rate limiting y `sanitizarContactoAlucinado`). |
| **Definition of Done** | - Doble verificación de identidad en extracción.<br>- Optimización de resumen/experiencia con diff visual.<br>- 0 llamadas directas `supabase.from(...)` en páginas; 100% encapsulado en `features/cv/api.js`. |

---

## 📄 Formato A: Casos de Uso de Creador de CV

### 1. UC-CAN-CV-001: Creación de Currículum e Importación NLP
* **ID**: `UC-CAN-CV-001`
* **Nombre**: Creación de Currículum desde cero e Importación/Extracción NLP.
* **Actor principal**: `user` (Candidato).
* **Actores secundarios**: **Anthropic Claude Haiku** (`cv.extractProfile`, `piiLock: true`), Supabase Storage (`cvs`).
* **Objetivo**: Permitir al usuario rellenar los datos de su CV de forma interactiva, o acelerarlo arrastrando su CV existente para que el motor extraiga la información estructurada.
* **Precondiciones**: Sesión activa de usuario.
* **Flujo principal**:
  1. El Candidato ingresa a la ruta `/cv-desde-cero`.
  2. El sistema comprueba si ya existe un currículum previo; si es así, avisa con un banner de confirmación antes de sobreescribir.
  3. El Candidato arrastra un archivo local `.pdf` o `.docx` en la zona de carga de archivos.
  4. El frontend envía el binario en un payload multipart al endpoint `POST /api/cv/extract-profile`.
  5. El backend parsea el texto, invoca a **Anthropic Claude Haiku** (`piiLock: true`) y extrae una estructura JSON válida (Nombre, correo, teléfono, experiencias con fecha, educación, habilidades e idiomas).
  6. El backend e hilos de frontend realizan la verificación cruzada de identidad normalizada de los nombres.
  7. El formulario se pre-llena de forma instantánea con todos sus datos estructurados y el Candidato avanza por el Wizard de 6 pasos.
* **Flujos alternos**:
  * *Mismatch de identidad de currículum*: Si el nombre extraído del archivo difiere sustancialmente del nombre de la cuenta (`profiles.nombre1`), el sistema despliega un banner crítico detallando: *"¡Atención! Detectamos que el CV pertenece a otra persona"* (Defensa contra scraping y robo de identidad).
* **Datos usados**: Archivo binario (PDF/Word), `nombre`, `apellido`, `email`, `experiencias`, `educacion`, `habilidades`, `idiomas`.
* **Permisos**: Rol `user` o `company_admin`.
* **Resultado esperado**: Datos estructurados cargados en el formulario del Wizard.
* **Eventos de auditoría**: Registro en `tenant_audit_log` con acción `cv_profile_extraction`.
* **Pruebas mínimas**: Cargar PDF del perfil y verificar pre-llenado total del Wizard. Cargar PDF ajeno y verificar disparo de mismatch.

---

### 2. UC-CAN-CV-002: Optimización del Resumen Profesional con IA
* **ID**: `UC-CAN-CV-002`
* **Nombre**: Optimización de resumen profesional mediante LLM.
* **Actor principal**: `user`.
* **Actores secundarios**: **Anthropic Claude Sonnet** (`claude-sonnet-4-6`).
* **Objetivo**: Tomar un borrador informal de perfil y transformarlo en un resumen ejecutivo potente alineado con la fórmula STAR e HBS.
* **Precondiciones**: El Candidato ha escrito al menos 20 caracteres en el cuadro de texto de Resumen.
* **Flujo principal**:
  1. El Candidato se posiciona en el Paso 2 (Resumen Profesional).
  2. Hace clic en "Optimizar con IA" (Sparkle / Magic Wand Icon).
  3. El frontend llama al endpoint `POST /api/cv/optimizar-resumen` (o `POST /api/cv/fusionar-resumen` para integrar la Oferta de Valor).
  4. El LLM reescribe el perfil bajo directrices específicas (años de experiencia, competencias core, logros numéricos e impacto, estilo sobrio).
  5. El frontend recibe el texto y renderiza un cuadro comparativo dinámico (**Diff visual**) donde se marcan en negrita las palabras nuevas sugeridas por la IA.
  6. El Candidato revisa, ajusta si es necesario y hace clic en "Aplicar cambios".
* **Datos usados**: `resumen`.
* **Resultado esperado**: Resumen profesional optimizado y guardado en el borrador de datos.
* **Criterios de aceptación**: El Diff visual debe ser limpio, rápido y destacar las palabras añadidas de forma cromática.
* **Pruebas mínimas**: Optimizar un resumen corto de 30 palabras y validar que el resultado sea formal, contenga logros teóricos y se resalte con Diff en pantalla.

---

### 3. UC-CAN-CV-003: Análisis de Calidad en Tiempo Real (Harvard Scoring)
* **ID**: `UC-CAN-CV-003`
* **Nombre**: Análisis y Score interactivo de calidad del CV en tiempo real.
* **Actor principal**: `user`.
* **Actores secundarios**: Módulo de análisis del Frontend.
* **Objetivo**: Medir la robustez del CV del usuario frente a filtros ATS e incorporar métricas directas STAR de gestión durante su edición.
* **Precondiciones**: Edición activa en el Wizard.
* **Flujo principal**:
  1. A medida que el usuario escribe, el frontend evalúa la calidad asignando hasta 100 puntos en 6 pilares:
     * *Encabezado (18 pts)*: Completitud de datos y teléfono con indicativo.
     * *Resumen (20 pts)*: Largo y datos cuantificables.
     * *Experiencia (30 pts)*: Mínimo de roles, uso de verbos de acción y números.
     * *Educación (15 pts)*: Formación completa.
     * *Habilidades (10 pts)*: Cantidad ideal paraATS (mínimo 5).
     * *Idiomas (7 pts)*: ATS pre-filtrado de idiomas con nivel CEFR.
  2. Despliega un panel lateral derecho interactivo con un anillo circular de Score cromático (Verde para Excelente, Ámbar para Bueno, Rojo para Incompleto).
  3. Muestra una lista dinámica de recomendaciones en tiempo real: *"Cuantifica al menos un logro con números (ej: Incrementé ventas 18%)"*, *"Empieza cada logro con un verbo de acción: Lideré, Implementé..."*.
  4. El Score se actualiza automáticamente al solucionar las advertencias.
* **Datos usados**: Datos en edición.
* **Pruebas mínimas**: Redactar una experiencia sin números y comprobar que se visualice la recomendación; agregar un número (ej: "15%") y validar que desaparezca la advertencia y suba el Score de inmediato.

---

## 🔒 Formato D: Reglas de Seguridad (Creador de CV)

### 1. SEC-CV-001: Validación Antiscraping por Mismatch de Identidad (Doble Capa)
* **Declaración**: Se prohíbe de forma absoluta que un usuario procese o extraiga de forma masiva currículos pertenecientes a otros profesionales con el fin de recopilar bases de datos o vulnerar la privacidad de terceros.
* **Motivo**: Proteger los datos de contacto y la trayectoria de profesionales, evitando campañas de spam o robo de identidad.
* **Implementación**: 
  * *Capa 1 (Backend)*: El endpoint de extracción compara el nombre del archivo y del texto parseado contra el perfil de Supabase. Si hay discrepancia, devuelve `mismatch: true`.
  * *Capa 2 (Frontend)*: Se normalizan los strings eliminando tildes y caracteres especiales, comparando las primeras palabras del nombre y apellido. Si no coinciden, se bloquea la importación silenciosa de datos y se muestra un modal crítico de advertencia.
* **Estado**: Verificado.

---

## 💾 Formato F: Especificaciones de Tabla

### 1. Tabla: `cv_results`
* **Propósito**: Almacenar el historial de currículos generados y optimizados por los usuarios, manteniendo la trazabilidad ATS.
* **Campos**:
  * `id` (UUID, PK)
  * `user_id` (UUID, FK -> `profiles.id`, Cascade)
  * `tipo` (TEXT: `'optimize'` | `'match'`)
  * `optimized_cv` (TEXT, contenido optimizado del currículum)
  * `metadata` (JSONB: `{ matchScore, changes, recommendations }`)
  * `company_id` (UUID, FK nullable -> `companies.id`, RLS enabled)
  * `created_at` (TIMESTAMP)
* **RLS/Políticas**:
  * Los usuarios candidatos solo pueden leer/escribir sus propios registros.
  * Los administradores de la empresa asociada no tienen acceso a la lectura ni exportación de esta tabla de forma individual.

---

## 🤖 Formato G: Interacción con IA en Factoría de CV Harvard
* **Caso**: Extracción de perfil (`cv.extractProfile`), generación/optimización de CV Harvard (`cv.optimize` / `POST /api/cv/generar`) y mejora de resumen/experiencia.
* **Proveedor/Modelo**: **Anthropic Claude** (`claude-sonnet-4-6` y `claude-haiku-4-5-20251001`) vía `services/api/src/platform/ai/`, con **`piiLock: true`** estructural y `AI_NONPII_PROVIDER=claude` (100% Claude en B2B, cero entrenamiento con datos de clientes).
* **Validación Posterior**: `sanitizarContactoAlucinado` (`platform/ai/shared/pii.js`) elimina emails, URLs y teléfonos inventados por la IA que no figuren en el CV fuente; `dailyCap` (AI Hard Cap) y ledger `ai_usage` controlan costos.
* **Fallback**: Si falla la llamada al LLM, la API responde con mensaje genérico seguro (sin `err.message` crudo) y preserva el borrador estructurado del usuario.

---

## ⚠️ Formato H: Registro de Riesgos (Creador de CV)

| ID | Riesgo | Severidad | Impacto | Probabilidad | Mitigación | Dueño | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RSK-CV-01** | Consumo excesivo de tokens IA por abuso automatizado. | Alta | Coste | Media | Rate limiters (`limiterOptimize`, `limiterResumen`) + `dailyCap` (AI Hard Cap) en todas las rutas `/api/cv/*`. | DevOps | Mitigado |
| **RSK-CV-02** | Alucinaciones de datos de contacto o certificaciones ficticias en el CV. | Crítica | Reputación / PII | Baja | `sanitizarContactoAlucinado` + vista previa obligatoria antes de confirmar (`confirmarYGuardar`). | Product / Security | Cerrado |
