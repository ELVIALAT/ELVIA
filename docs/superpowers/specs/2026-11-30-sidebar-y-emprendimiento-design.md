# Especificación de Diseño y Plan de Implementación — Rediseño del Menú Lateral (`Sidebar`) y Módulo Condicional `Emprendimiento`

> **Estado:** **APROBADO** (decisiones confirmadas vía `/grill-me` el 30 de noviembre de 2026).  
> **Decisiones aprobadas:**
> 1. **Sidebar:** Opción 1 — Acordeón por Fases de Carrera + 1 entrada `Emprendimiento` con 4 tabs internos.
> 2. **Disponibilidad de `Emprendimiento`:** **Habilitado para todos los usuarios autenticados** (sin gate oculto en Autoconocimiento; los tabs IA guían con CTA si aún falta CV/Autoconocimiento, mientras Vacantes Remotas y Franquicias funcionan desde el día 1).
> 3. **Vacantes Remotas:** Regla por defecto **`Nativo + C2 + C1`** con **toggle manual opcional para incluir `B2`**.
> 4. **Franquicias:** **MVP administrable desde SuperAdmin** con **kill-switch global y por empresa cliente** (`franchises_enabled`) para encender/apagar sin despliegues mientras se consolidan alianzas (AMF u otras).
> **Fecha:** 30 de noviembre de 2026  
> **Aplica a:** ELVIA® Plataforma SaaS B2B Multi-Tenant (`apps/web/` + `services/api/` + `supabase/migrations/`).

---

## 1. Contexto y Objetivos

1. **Desaturar la navegación lateral (`apps/web/src/components/common/Sidebar.jsx`):** actualmente el menú izquierdo presenta **14 enlaces planos + 2 tarjetas/banners destacados + 4 encabezados de sección**, lo cual genera sobrecarga visual y dificulta la incorporación de nuevos módulos estratégicos.
2. **Incorporar el módulo condicional `Emprendimiento`:** diferenciador B2B clave para programas de *outplacement* y transición ejecutiva (perfiles gerenciales, directivos y especialistas que evalúan consultoría, roles *fractional*, trabajo remoto internacional o inversión en franquicias). El módulo solo aparece en el menú si el candidato manifiesta interés desde **Autoconocimiento**, evitando ruido para quienes buscan únicamente empleo tradicional.

---

## 2. Parte A — Rediseño del Menú Lateral (`Sidebar.jsx`)

### 2.1 Diagnóstico Actual (`Sidebar.jsx`)
- **Elementos visibles hoy:**
  1. Tarjeta destacada: `Autoconocimiento - Gerente de proyecto laboral` (`/proyecto-laboral`)
  2. Grupo *Inicio*: `Dashboard`, `Bienestar`
  3. Grupo *Herramientas*: `LinkedIn® Pro`, `CV vs Vacante`, `Buscar Vacantes`, `Prepara tu Entrevista` *(nota: `/cv-optimizer` ya oculto en Fase 0)*
  4. Grupo *Mi Carrera*: `Mis documentos`, `Mis Vacantes`, `Pipeline`, `Mis Métricas`, `Mentor Experto`
  5. Grupo *Recursos*: `Biblioteca`, `Manual de uso`
  6. Footer condicional: `Admin Panel` (solo `super_admin`)
- **Problemas detectados:**
  - Requiere scroll vertical incluso en laptops de 13–14 pulgadas.
  - Mezcla acciones diarias (*Buscar Vacantes*, *Pipeline*) con acciones puntuales (*Biblioteca*, *Manual de uso*, *Mis Métricas*).
  - Agregar `Emprendimiento` con 4 subsecciones como enlaces planos elevaría el menú a **18–20 ítems**.

### 2.2 Opciones de Rediseño (3 Alternativas)

#### Opción 1 (Recomendada) — Acordeón por Fases de Transición + Tabs Internos
Reorganiza la barra lateral en **5 grupos colapsables limpios** (solo 1 o 2 abiertos a la vez, con auto-expansión del grupo de la ruta actual y memoria en `localStorage`) y consolida `Emprendimiento` como **1 sola entrada** con sus 4 subsecciones en tabs horizontales superiores:

```text
┌────────────────────────────────────┐
│  [Logo ELVIA® / Tenant]            │
├────────────────────────────────────┤
│ ★ Mi Proyecto Laboral        [85%] │  ← CTA compacto con barra progreso
├────────────────────────────────────┤
│  ⌂ Dashboard                       │  ← Acceso directo siempre visible
│  ♡ Bienestar                       │
│                                    │
│  ▸ Preparación & IA           (4)  │  ← Colapsable: LinkedIn® Pro, CV vs Vacante,
│                                    │     Prepara tu Entrevista, Mis Documentos
│  ▾ Búsqueda & Seguimiento     (4)  │  ← Colapsable: Buscar Vacantes, Mis Vacantes,
│     • Buscar Vacantes              │     Pipeline, Mis Métricas
│     • Pipeline                     │
│                                    │
│  ✦ Emprendimiento            [NEW] │  ← Condicional (1 entrada → 4 tabs internos)
│                                    │
│  ▸ Acompañamiento & Ayuda     (3)  │  ← Colapsable: Mentor Experto, Biblioteca,
│                                    │     Manual de uso
├────────────────────────────────────┤
│  [Admin Panel] (solo super_admin)  │
└────────────────────────────────────┘
```

- **Pros:** reduce el ruido visual de 16 bloques a **6–7 líneas visibles**, mantiene las 14 rutas existentes 100% intactas (cero ruptura de links/bookmarks), escala naturalmente para `Emprendimiento` y futuros módulos, curva de aprendizaje cero para perfiles ejecutivos.
- **Contras:** 1 clic adicional si el usuario cambia entre un grupo colapsado y otro (mitigado recordando grupos abiertos por usuario).
- **Esfuerzo estimado:** Bajo (1 PR pequeño, ~1 día).

#### Opción 2 — Rail Lateral Compacto (6 Módulos) + Barra de Tabs Superior
Transforma el sidebar en 6 destinos macro fijos (sin acordeones) y agrupa pantallas hermanas mediante tabs horizontales dentro de la página:
- **6 destinos:** `Inicio` (Dashboard + Bienestar), `Proyecto` (Autoconocimiento + CV Base + Mis Documentos), `Empleabilidad` (Buscar Vacantes + CV vs Vacante + Mis Vacantes + Pipeline), `Marca & Entrevista` (LinkedIn® Pro + Prepara tu Entrevista), `Emprendimiento` *(condicional: 4 tabs)*, `Recursos` (Mentor + Biblioteca + Manual).
- **Pros:** aspecto ultra-moderno estilo Linear/Stripe, cero scroll vertical en cualquier pantalla.
- **Contras:** mayor impacto de refactor en layouts y encabezados de múltiples páginas existentes, riesgo medio de desorientar a usuarios ya familiarizados con los nombres actuales.
- **Esfuerzo estimado:** Medio-Alto (3–4 días).

#### Opción 3 — Sidebar Colapsable a Iconos (*Mini-Rail* 64px ↔ 256px) + Buscador Rápido (`Ctrl+K`)
Mantiene la estructura agrupada de la Opción 1 y agrega un botón de colapsar a barra estrecha de iconos (con tooltips) + paleta rápida `Ctrl+K`.
- **Pros:** maximiza el espacio útil en pantallas de tablas/Kanban (`/pipeline`, `/cv-vs-job`, `/empresa-admin`).
- **Contras:** añade complejidad de estado responsive; útil como **Fase 2 sobre la Opción 1**, no como reemplazo del ordenamiento de grupos.

### 2.3 Matriz Comparativa

| Criterio | Opción 1 (Acordeón + Tabs Emprendimiento) | Opción 2 (6 Módulos + Top Tabs) | Opción 3 (Opción 1 + Mini-Rail) |
|---|---|---|---|
| Reducción de saturación visual | **Alta (-55% altura)** | Muy alta (-65% altura) | Muy alta |
| Compatibilidad con rutas actuales | **100% sin cambios** | Requiere wrappers/redirects | 100% sin cambios |
| Curva de aprendizaje (perfiles ejecutivos) | **Mínima** | Media | Baja-Media |
| Riesgo de regresiones UI | **Muy bajo** | Medio | Bajo |
| **Recomendación** | **✅ Implementar primero (Fase 1)** | Evaluar en v2 | Agregar toggle mini-rail en Fase 2 |

---

## 3. Parte B — Nuevo Módulo Condicional `Emprendimiento`

### 3.1 Activación Condicional desde Autoconocimiento (Gate Inteligente)

Para mantener limpia la experiencia de candidatos orientados a empleo dependiente, el módulo `Emprendimiento` permanece **oculto por defecto** hasta que el candidato opta por explorarlo en su **Gerente de Proyecto Laboral → Autoconocimiento** (`PilarAutoconocimiento.jsx`):

- **Pregunta UX en Autoconocimiento:**
  > *"Además de buscar empleo tradicional, ¿te gustaría explorar rutas independientes como consultoría, dirección fractional, trabajo remoto internacional o franquicias?"*
  - Switch principal: `Sí, quiero explorar opciones de Emprendimiento`
  - Checkboxes de interés específico (opcional, permite pre-enfocar los tabs):
    - `[ ] Consultoría independiente`
    - `[ ] Roles ejecutivos Fractional`
    - `[ ] Trabajo remoto internacional (en mis idiomas nativo/avanzados)`
    - `[ ] Franquicias e inversión de negocio`
- **Persistencia (sin romper shapes existentes de `job_search_profile`):**
  ```json
  {
    "emprendimiento": {
      "habilitado": true,
      "intereses": ["consultoria", "fractional", "remoto", "franquicias"],
      "updated_at": "2026-11-30T10:00:00.000Z"
    }
  }
  ```
- **Regla de visibilidad en `Sidebar.jsx` y `ProfileContext.jsx`:**
  - `emprendimientoHabilitado = Boolean(perfil?.job_search_profile?.emprendimiento?.habilitado)`
  - Si `emprendimientoHabilitado === true` (y el candidato cumple el gating de plataforma `featuresDesbloqueadas`, o acceso directo tras completar Autoconocimiento + CV base — *ver pregunta de decisión #2*), se muestra el ítem **`Emprendimiento`** (`/emprendimiento`) en el `Sidebar`.
  - Si el candidato desmarca la opción, el ítem desaparece del `Sidebar` sin borrar los planes que ya haya generado.

> [!IMPORTANT]
> **Confidencialidad B2B frente a la empresa patrocinadora:** el Portal Corporativo de RRHH (`CompanyAdmin`) **NUNCA** muestra de forma individual si un colaborador activó `Emprendimiento` o qué franquicias/consultorías exploró. En caso de reportarse en el futuro, solo podrá aparecer como métrica agregada anónima con mínimo `k ≥ 5` participantes.

---

### 3.2 Arquitectura de las 4 Subsecciones (`/emprendimiento`)

Una única página orquestadora `apps/web/src/pages/Emprendimiento.jsx` respaldada por `apps/web/src/features/entrepreneurship/` (siguiendo la regla estricta de **0 llamadas `supabase.from(...)` en `src/pages/`**) con **4 tabs internos**:

#### Subsección 1 — Consultoría con IA (2–3 Temas + Mini Business Plan)
- **Propósito:** transformar la experiencia comprobada del candidato en **2 a 3 líneas de consultoría monetizables** con un mini plan de negocio accionable.
- **Insumos reales (sin pedirle al usuario reescribir todo):**
  - Datos estructurados del CV (`job_search_profile.cv_datos_originales.datos` o último CV en `cv_results`).
  - Autoconocimiento (`hard_skills`, `soft_skills`, `oferta_valor`, `industrias`, `areas_funcionales`, `anios_experiencia`, `pais`, `moneda`).
- **Backend & Capa IA:**
  - Endpoint: `POST /api/entrepreneurship/consulting-plan` (`auth`, `limiterOptimize`, `dailyCap`, `validate(schema)`).
  - Tarea en `services/api/src/platform/ai/policy.js`:
    - `entrepreneurship.consultingPlan`: modelo **`claude-sonnet-4-6`**, **`piiLock: true`** (bloqueado estructuralmente a Anthropic Claude), `sanitizarContactoAlucinado`, ledger de costos `ai_usage`.
  - **Salida JSON estructurada (validada con Zod):**
    - `resumen_posicionamiento`: perfil consultor en 3 líneas.
    - `temas` (array de 2–3 objetos):
      1. `titulo` y `nicho_industria`
      2. `problema_critico` que resuelve
      3. `cliente_ideal_icp` (tamaño de empresa, cargo decisor)
      4. `entregables_clave` (3–4 servicios concretos empaquetados)
      5. `modelo_pricing` (rango referencial por proyecto/hora/retainer en moneda local/USD, aclarando que es orientativo)
      6. `plan_30_60_90` (hitos concretos para primeros 90 días)
      7. `validacion_sin_inversion` (3 acciones esta semana para conseguir primera reunión)
- **Persistencia & Exportación:**
  - Guardado en tabla `entrepreneurship_plans` (`user_id`, `plan_type = 'consulting'`, `payload JSONB`, `expires_at = NOW() + 180 days`, RLS por `auth.uid() = user_id`).
  - Descarga PDF profesional client-side mediante `apps/web/src/utils/pdf.js` (`html2pdf.js`).

#### Subsección 2 — Oferta de Valor Fractional + Directorio Curado de Plataformas
- **Propósito:** ayudar a perfiles senior/gerenciales a empaquetar su propuesta como **Ejecutivo Fractional** (ej. *Fractional CFO, COO, CHRO, VP Comercial, CTO*) y conectarlos con plataformas reales que publican mandatos *fractional*.
- **Bloque 2A — Generador IA de Oferta de Valor Fractional:**
  - Endpoint: `POST /api/entrepreneurship/fractional-offer` (`auth`, `limiterOptimize`, `dailyCap`).
  - Tarea IA `entrepreneurship.fractionalOffer`: **`claude-sonnet-4-6`**, **`piiLock: true`**.
  - Genera:
    - Titular ejecutivo Fractional + propuesta de valor para juntas directivas/CEOs.
    - 3 paquetes de dedicación sugeridos (*Asesoría 8h/mes*, *Fractional Parcial 20h/mes*, *Interino de Transformación 40h/mes*) con KPIs esperados.
    - Pitch de 60 segundos + plantilla de mensaje de prospección para LinkedIn® y correo.
    - Checklist de preparación legal/fiscal básica (facturación, NDA, contrato de servicios — con disclaimer de asesoría no legal).
  - Persistido en `entrepreneurship_plans` (`plan_type = 'fractional'`, TTL 180d) y exportable a PDF.
- **Bloque 2B — Directorio Curado de Plataformas Fractional (Sin Scraping Frágil):**
  - *Decisión técnica clave:* las plataformas fractional líderes (*Bolster, Catalant, GoFractional, FractionalJobs.io, Toptal, A.Team*) operan tras autenticación o protecciones anti-bot cuyos ToS prohíben scraping. Hacer scraping violaría términos de servicio y se rompería constantemente.
  - **Solución robusta y legal:** catálogo curado en BD (`fractional_platforms`, editable desde SuperAdmin o seed versionado) con filtros por **especialidad** (Finanzas, Operaciones, Tecnología, Marketing, RRHH, Comercial), **región** (LATAM, USA Hispano, Global Remoto) e **idioma**, con **enlaces profundos de búsqueda pre-construidos** según el rol del candidato y guía rápida de cómo postular en cada plataforma:
    - *FractionalJobs.io* (global/US, liderazgo C-level/VP)
    - *GoFractional* (ejecutivos fractional tech & ops)
    - *Catalant* (consultoría y proyectos ejecutivos corporativos)
    - *Bolster* (on-demand C-suite & board members)
    - *Toptal* (finanzas, producto, ingeniería y management)
    - *Torre.ai* (fuerte en LATAM + USA remoto bilingüe)
    - *Malt* (Europa/España + remoto)
    - *LinkedIn® Jobs (búsqueda dirigida)* con query booleana pre-armada `"Fractional" AND "<Rol>"` + filtro Remoto.

#### Subsección 3 — Vacantes Remotas Internacionales por Idioma (Nativo + Avanzados)
- **Propósito:** acercar oportunidades de trabajo remoto internacional filtradas automáticamente por los idiomas que el candidato domina a nivel **Nativo o Avanzado**, sin scraping ilegal ni frágil.
- **Regla Explícita de Idiomas Elegibles:**
  - Fuente de verdad existente: `job_search_profile.perfil.idiomas` (definido en `apps/web/src/features/career-project/constants.js:65-66`, niveles `['Nativo', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1']`).
  - **Idiomas elegibles = `nivel ∈ {'Nativo', 'C2', 'C1'}`** *(incluye explícitamente el idioma nativo junto con los niveles avanzados C1/C2)*.
  - Si el candidato aún no cargó idiomas en su perfil, se asume su idioma base (`Español — Nativo`) y se muestra un aviso amigable invitándolo a registrar otros idiomas avanzados (ej. Inglés C1/C2, Portugués C1) en `Mi Perfil`.
- **Arquitectura Legal de Agregación (APIs Públicas y Feeds RSS Oficiales):**
  - **Cero scraping no autorizado:** el backend `services/api/src/modules/entrepreneurship/remoteJobs.service.js` consulta **APIs públicas documentadas y feeds RSS oficiales** con atribución de fuente y link directo a la oferta original:
    1. **Remotive Public API** (`https://remotive.com/api/remote-jobs`) — empleos remotos globales, atribución requerida.
    2. **Himalayas API** (`https://himalayas.app/jobs/api`) — empleos remotos con metadatos de zonas horarias y restricciones geográficas.
    3. **Jobicy Public API** (`https://jobicy.com/api/v2/remote-jobs`) — soporta filtro por `geo=latam` / `worldwide` e industria.
    4. **RemoteOK Public API** (`https://remoteok.com/api`) — ofertas remotas globales con tags y rangos salariales (atribución requerida).
    5. **WeWorkRemotely RSS** (`https://weworkremotely.com/remote-jobs.rss`) — feed RSS oficial estructurado.
  - **Cero PII saliente:** las peticiones a estos proveedores envían únicamente palabras clave de rol/categoría (nunca nombre, correo ni CV del candidato).
  - **Detección y Filtrado por Idioma:**
    - Se utiliza la librería `franc` *(ya instalada en `services/api/package.json`)* + metadatos del feed para etiquetar el idioma real de cada vacante (`es`, `en`, `pt`, `fr`, `de`, `it`).
    - Solo se muestran vacantes cuyo idioma coincida con los **idiomas nativo + avanzados** del candidato (permitiendo alternar chips por idioma, ej. `[Todos mis idiomas] [Español (Nativo)] [Inglés (C1)]`).
    - Priorización de vacantes etiquetadas como *Worldwide / LATAM / Americas timezone*.
  - **Rendimiento y Resiliencia:**
    - Caché en servidor (TTL 60 minutos por categoría/fuente) + timeouts estrictos (4s por proveedor) + `Promise.allSettled` (si 1 proveedor cae, los demás siguen respondiendo).
    - **Integración nativa con ELVIA®:** cada vacante remota ofrece dos botones directos: **"Medir compatibilidad (CV vs Vacante)"** y **"Guardar en Pipeline"**.

#### Subsección 4 — Franquicias (Catálogo Administrable por SuperAdmin — Alianza AMF)
- **Propósito:** presentar oportunidades verificadas de inversión en franquicias (preparado desde el día 1 para la alianza con la **Asociación Mexicana de Franquicias — AMF** y futuras asociaciones regionales en Colombia, Chile, Perú, España y USA Hispano).
- **Modelo de Datos (`supabase/migrations/<timestamp>_entrepreneurship_and_franchises.sql`):**
  - Tabla `public.franchises`:
    - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
    - `name TEXT NOT NULL`
    - `slug TEXT UNIQUE NOT NULL`
    - `logo_url TEXT`
    - `sector TEXT NOT NULL` *(Alimentos y Bebidas, Salud y Bienestar, Educación, Servicios B2B, Retail, Tecnología, Otros)*
    - `country TEXT NOT NULL DEFAULT 'MX'`
    - `regions TEXT[] DEFAULT '{}'` *(ciudades/estados disponibles)*
    - `investment_min_usd INTEGER`
    - `investment_max_usd INTEGER`
    - `franchise_fee_usd INTEGER`
    - `royalty_info TEXT`
    - `estimated_roi_months INTEGER`
    - `summary TEXT NOT NULL`
    - `highlights JSONB DEFAULT '[]'`
    - `partner_name TEXT DEFAULT 'Asociación Mexicana de Franquicias (AMF)'`
    - `partner_verified BOOLEAN DEFAULT false`
    - `info_url TEXT` *(validada con `https://`)*
    - `contact_email TEXT`
    - `is_featured BOOLEAN DEFAULT false`
    - `is_active BOOLEAN DEFAULT true`
    - `created_by UUID REFERENCES auth.users(id)`
    - `created_at TIMESTAMPTZ DEFAULT NOW()`, `updated_at TIMESTAMPTZ DEFAULT NOW()`
  - **RLS y Seguridad:**
    - `SELECT` permitido a `authenticated` únicamente donde `is_active = true`.
    - `INSERT / UPDATE / DELETE` bloqueados a `authenticated`; gestionados exclusivamente desde backend `super_admin` (`auth + requireSuperAdminMFA + auditAdmin + requireRole('super_admin')`).
  - Tabla opcional `public.franchise_inquiries` (opt-in explícito del candidato):
    - Registra únicamente cuando el candidato pulsa **"Autorizo que esta franquicia / la AMF me contacte"** con consentimiento explícito registrado (`consent_at`), nunca compartiendo datos automáticamente.
- **Gestión en Panel SuperAdmin (`Admin.jsx` → nuevo tab `Franquicias`):**
  - CRUD completo (Crear / Editar / Activar / Desactivar / Destacar franquicia) + **Importación masiva CSV** para cargar el catálogo de la AMF en minutos sin despliegues de código.
- **Experiencia del Candidato:**
  - Filtros por **Rango de inversión (USD)**, **Sector**, **País** y badge **"Verificada AMF"** cuando `partner_verified = true`.
  - Estado vacío elegante mientras se formaliza la alianza: guía educativa *"Cómo evaluar una franquicia en tu transición laboral"* + formulario de aviso/interés.

---

## 4. Seguridad, Privacidad, Costos y Cumplimiento Enterprise

| Aspecto | Diseño Obligatorio |
|---|---|
| **Aislamiento Multi-Tenant** | `entrepreneurship_plans` bajo RLS estricto `auth.uid() = user_id`. Cero exposición de planes o intereses individuales en `/api/company/*`. |
| **PII-Lock IA** | `entrepreneurship.consultingPlan` y `entrepreneurship.fractionalOffer` marcados `piiLock: true` → bloqueados a Anthropic Claude (`claude-sonnet-4-6`), con `sanitizarContactoAlucinado`. |
| **AI Hard Cap & Rate Limiting** | Todas las rutas IA protegidas con `limiterOptimize` + `dailyCap` + registro en `ai_usage`. Costo estimado por usuario que genera ambos planes: **~\$0.04–\$0.07 USD** (one-shot cacheado/guardado). |
| **Retención 180 días** | `entrepreneurship_plans.expires_at` (`NOW() + 180 días`), integrado en `purge_expired_cv_results()` o función hermana `purge_expired_entrepreneurship_plans()` en `pg_cron`. |
| **Validación y Anti-SSRF** | URLs externas de `remoteJobs.service.js` limitadas a la whitelist fija de 5 APIs/RSS oficiales; URLs de franquicias validadas con `new URL(u).protocol === 'https:'`; salidas renderizadas sin HTML crudo (o sanitizadas con `DOMPurify`). |
| **Cero PII a Terceros de Empleo** | Los conectores de vacantes remotas jamás reciben datos del candidato — solo categoría/rol y se filtran en el servidor de ELVIA®. |

---

## 5. Plan de Implementación por Fases (4 PRs Independientes)

> **Importante:** Ninguna fase se inicia hasta recibir tu aprobación sobre este diseño.

### Fase 1 — Rediseño del Menú Lateral (`PR: feat/sidebar-accordion-redesign`)
- **Alcance:** implementar Opción 1 (Acordeón por Fases de Carrera) en `apps/web/src/components/common/Sidebar.jsx` + persistencia en `localStorage` + preservación exacta de estados `locked` / `featureLocked` / móvil drawer.
- **Pruebas:** unit tests en Vitest verificando auto-expansión del grupo activo, persistencia de estado, modo `locked` y `featureLocked`.
- **Duración estimada:** 0.5 – 1 día.

### Fase 2 — Infraestructura de Datos + Gate en Autoconocimiento + Consultoría & Fractional IA (`PR: feat/entrepreneurship-core-ia`)
- **Alcance:**
  - Migración SQL `entrepreneurship_plans` + `franchises` + `fractional_platforms` + RLS + TTL 180d.
  - Switch condicional en `PilarAutoconocimiento.jsx` + exposición `emprendimientoHabilitado` en `ProfileContext.jsx` + entrada condicional en `Sidebar.jsx`.
  - Módulo backend `services/api/src/modules/entrepreneurship/` + tareas `policy.js` (`piiLock: true`) + tests Jest.
  - Página `Emprendimiento.jsx` con Tab 1 (**Consultoría IA + PDF**) y Tab 2 (**Oferta Fractional IA + Directorio Curado**).
- **Duración estimada:** 2 – 3 días.

### Fase 3 — Vacantes Remotas por Idioma Nativo + Avanzados (`PR: feat/entrepreneurship-remote-jobs`)
- **Alcance:**
  - Conectores legales (`Remotive`, `Himalayas`, `Jobicy`, `RemoteOK`, `WeWorkRemotely RSS`) con caché 60 min, `Promise.allSettled`, detección de idioma (`franc`) y filtro automático por `nivel ∈ {'Nativo', 'C2', 'C1'}`.
  - Tab 3 en `Emprendimiento.jsx` con chips por idioma elegible, filtro de zona horaria/LATAM e integración directa con `CV vs Vacante` y `Pipeline`.
  - Tests unitarios con fixtures mockeados (sin depender de red externa en CI).
- **Duración estimada:** 1.5 – 2 días.

### Fase 4 — Catálogo de Franquicias + Gestión SuperAdmin (Alianza AMF) (`PR: feat/entrepreneurship-franchises-admin`)
- **Alcance:**
  - Endpoints `GET /api/entrepreneurship/franchises` (candidatos) y `/api/admin/franchises` (CRUD + import CSV para `super_admin` con `requireSuperAdminMFA` + `auditAdmin`).
  - Tab 4 (**Franquicias**) en `Emprendimiento.jsx` con filtros (inversión, sector, país, badge AMF) y consentimiento explícito de contacto.
  - Nuevo tab **`Franquicias`** en `Admin.jsx` para gestionar el catálogo AMF sin tocar código.
- **Duración estimada:** 1.5 – 2 días.

---

## 6. Decisiones Rápidas para Aprobación Mañana

Antes de escribir la primera línea de código, solo confirma estas **3 decisiones**:

1. **Menú lateral:** ¿Aprobamos la **Opción 1 (Acordeón por Fases + 1 entrada `Emprendimiento` con 4 tabs internos)**, o prefieres evaluar la Opción 2 o añadir el mini-rail colapsable (Opción 3)?
2. **Desbloqueo de `Emprendimiento`:** ¿Se habilita al llegar al **100% del Proyecto Laboral** (igual que LinkedIn® Pro y CV vs Vacante), o basta con tener **Autoconocimiento + CV base completos** para que pueda generar su plan de consultoría cuanto antes?
3. **Idiomas elegibles en Vacantes Remotas:** Confirmamos regla por defecto **`Nativo + C2 + C1`** *(¿quieres permitir opcionalmente que el usuario active también `B2` mediante un toggle manual en el filtro, manteniendo `Nativo + C2 + C1` como predeterminado?)*.
