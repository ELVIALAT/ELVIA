# Spec — Manual de Identidad ELVIA + Nueva Landing Luminosa Mobile-First + Gobernanza en Marketing Studio

**Fecha:** 2026-12-05  
**Estado:** Aprobado por Dirección de Producto — Etapa 1 de 3 (*1° Identidad + Landing Luminosa → 2° Plataforma Responsiva → 3° PWA / App Móvil Capacitor*).

## 1. Problema a Resolver
La Landing pública actual (`Landing2.jsx` y `features/landing/components/*`) presenta patrones visuales asociados a plantillas generadas con IA (*vibecoding*): fondo oscuro pesado, píldoras con `<Sparkle />`, titulares divididos en dos colores neón, subtítulos extensos difíciles de escanear en pantallas móviles (`360px`–`390px`), botones escalonados de distinto ancho en celular y exceso de tarjetas anidadas. Además, persisten activos antiguos sin uso de `Optima` en `apps/web/public/` y referencias puntuales `ELVIA®` en cabeceras/correos legacy.

## 2. Solución de Diseño y Arquitectura
1. **Manual de Identidad Canónico (`DESIGN.md` + `apps/web/public/LOGOS/README.md` + tokens `elvia-*` en `tailwind.config.js`)**:
   - Define la estética **"Esencia ELVIA: Calma Ejecutiva y Claridad Humana"**, 100 % luminosa, con proporción `85 %` superficies claras (`#FAF9F6` / `#F4F8FB` / `#FFFFFF`), `12 %` tinta Azul ELVIA (`#0B1F36` / `#031D48`) y `3 %` acento del Arco Puente (`#00B4B8` / `#007A7D` accesible AA), tipografía única `Plus Jakarta Sans` en *sentence case* y objetivos táctiles `≥ 48px`.
2. **Dos Ediciones Luminosas + Dos Enfoques Comerciales gobernados desde `Marketing & GTM Studio`**:
   - **`landing_edition`**: `'editorial'` (*Luz Cálida Editorial `#FAF9F6`*, predeterminada) | `'executive'` (*Claridad Ejecutiva B2B `#F4F8FB` con anclas `#0B1F36`*).
   - **`landing_focus`**: `'hr_corporate'` (*Outplacement Corporativo RR. HH. / CHRO*, predeterminado) | `'exec_transition'` (*Empleabilidad Institucional y Transición Ejecutiva*).
   - Persistidos en `public.landing_config`, legibles públicamente vía `GET /api/public/landing-config` (y política RLS `public_read_landing_seo_config` actualizada en Staging), editables en `/admin → Marketing & GTM Studio` (`PUT /api/admin/marketing/landing-experience`, `marketing:manage`, auditado en `platform_audit_logs`) y previsualizables por query params `?preview_edition=...&preview_focus=...`.
3. **Rediseño Integral *Mobile-First* de `Landing2` (`ES` ↔ `EN`)**:
   - **Navbar luminoso** con logo vectorial `/LOGOS/ELVIA_logo_fondo_transparente.svg`, selector `ES | EN` accesible y cajón móvil limpio con botones de `48px`.
   - **Hero limpio y respirable**: titular sereno en *sentence case* con tracking `-0.03em`, subtítulo conciso para móvil, CTAs simétricos `w-full sm:w-auto min-h-[48px]` y **Artefacto Editorial Interactivo de 3 vistas** (*01 · Ruta del Participante*, *02 · CV Estándar Harvard*, *03 · Panel RR. HH. Cero PII*).
   - **Secciones rediseñadas sin ruido visual**: Métricas tabulares limpias (`StatsStrip`), Comparativa responsiva en tarjetas móviles / tabla editorial desktop (`ComparativaSection`), Ecosistema interactivo limpio sin cajas anidadas (`SuiteHerramientasSection`), Mentoría Humana con fotografía limpia sin badges encima (`MentorExpertoSection`), Comunidad Luminosa (`ComunidadSection`), Audiencias Institucionales (`AudienciasSection`), Arquitectura de Confidencialidad (`SeguridadSection`), Contacto Comercial (`ContactoComercial`) y Footer (`FooterLanding`).
4. **Higiene de Marca y Seguridad Pública**:
   - Eliminación de archivos huérfanos `Avatar Optima.png`, `Avatar Optima.webp` y `Optima video mentor 0.mp4`.
   - Limpieza de cadenas residuales `ELVIA®` en `Header.jsx`, `TabResumen.jsx`, `interview/constants.js`, `requireTenantContext.js`, `nurture.js`, `waitlist.js` y prompts asociados.
   - Publicación de `apps/web/public/.well-known/security.txt` (RFC 9116).

## 3. Criterios de Éxito Verificables
- `0` elementos `<Sparkle />`, `0` orbes `blur-[120px]`, `0` referencias a `Optima` o `ELVIA®` en `Landing2` y módulos limpiados.
- Paridad `ES` ↔ `EN` completa verificada en tests automatizados para ambas ediciones (`editorial` y `executive`) y ambos enfoques comerciales.
- Todos los botones interactivos principales cumplen `min-h-[48px]` y ancho completo parejo `w-full sm:w-auto` en viewport móvil.
- `46+` suites Jest en API + `37+` archivos Vitest en Web + `vite build` + `npm audit --omit=dev` (`0` vulns) en verde.
