# Super Admin v2 — Fase 5: `ELVIA Marketing & GTM Studio`

**Fecha**: 2026-12-05
**Rama**: `superadmin-v2-phase5` (apilada sobre `superadmin-v2-phase4`, PR hacia `main`)
**Referencia maestra**: `docs/superpowers/specs/2026-12-04-superadmin-v2-design.md` (Sección Fase 5)

---

## 1. Objetivo Ejecutivo

Convertir `Marketing Hub` (`MarketingTab.jsx` + `/api/admin/marketing/*` + `/api/public/*`) en **`ELVIA Marketing & GTM Studio`**, una suite operativa B2B completa que ejecuta acciones reales de creación editorial, generación de demanda, captura de leads y habilitación comercial:

1. **Funnel B2B & CRM Ligero de Leads (`marketing_b2b_leads`)**:
   - Embudo en tiempo real (`new → contacted → demo_scheduled → proposal → won / lost`) cruzado con la adopción de licencias de clientes activos (`campaigns-summary`).
   - Alta manual, asignación a `kam` (`assigned_kam_id`), notas comerciales y captura automática idempotente vía **Webhook autenticado Meta / WhatsApp / Web** (`GET/POST /api/public/webhooks/leads` protegido con `crypto.timingSafeEqual` sobre `MARKETING_WEBHOOK_VERIFY_TOKEN` y `MARKETING_WEBHOOK_SECRET`, *fail-closed*).
2. **Fábrica Editorial conectada en vivo a `/biblioteca` e `/infografias` (`marketing_content_items`)**:
   - Creación, edición, previsualización visual (artículos estructurados + infografías ejecutivas renderizadas en React/SVG exportables a PDF con `html2pdf.js`) y **publicación/despublicación en 1 clic** (`draft` ↔ `published` ↔ `archived`).
   - Investigación verificada opcional con **Firecrawl** (`FIRECRAWL_API_KEY`, `/v1/search`) + redacción bilingüe (`es` neutro con `tú` / `en` corporativo) mediante `TASKS.MARKETING_CONTENT_FACTORY` en Claude Sonnet (`piiLock: true`, prohibido inventar URLs o citas fuera de las fuentes verificadas).
   - Consumo vivo desde `GET /api/public/content` en `Biblioteca.jsx` e `Infografias.jsx` (sumándose sin fricción al catálogo base y sin usar `dangerouslySetInnerHTML`).
3. **Calendario Social & Agente Director Creativo B2B (`marketing_social_posts` + `TASKS.MARKETING_CREATIVE_DIRECTOR`)**:
   - Planificación de piezas (`linkedin`, `instagram`, `youtube`, `newsletter`, `webinar`) en formatos `post`, `carousel`, `video_script`, `article` y `event`, con estados (`idea`, `draft`, `approved`, `scheduled`, `published`).
   - Asistente **Director Creativo B2B** que redacta copys, carruseles por lámina y guiones con la voz empática y ejecutiva de `ELVIA`.
4. **Email Marketing Comercial B2B en Subdominio Dedicado (`marketing_email_campaigns`) + SEO**:
   - Envío real por Resend exclusivamente a prospectos B2B en `marketing_b2b_leads` con `unsubscribed_at IS NULL` (**jamás** a candidatos/participantes de `profiles`).
   - Remitente dedicado `MARKETING_FROM_EMAIL` (ej. `ELVIA <hola@comunidad.elvia.lat>`) para aislar la reputación del dominio transaccional, bloqueo optimista anti-doble envío (`status = 'draft' -> 'sending'`), tope de seguridad por lote (100 destinatarios), cabecera `List-Unsubscribe` y baja en 1 clic (`GET/POST /api/public/marketing/unsubscribe/:token`).
   - Conserva el gestor SEO (`seo_title`, `seo_meta_description`).
5. **Playbooks GTM Accionables (`marketing_gtm_playbooks`)**:
   - Biblioteca viva de secuencias outbound, guiones de descubrimiento, manejo de objeciones (confidencialidad, seguridad SOC 2/RLS) y expansión de cuentas para `marketing`, `kam` y `customer_success` (incluye 3 playbooks iniciales pre-sembrados).

---

## 2. Matriz RBAC y Seguridad

| Acción / Recurso | `super_admin` / `marketing` (`marketing:manage`) | `kam` (`marketing:view_assigned`) | `customer_success` (`marketing:view_assigned`) | `support` / `finance` |
|---|---|---|---|---|
| Resumen de campañas B2B | Global (agregado sin nombres de clientes para `marketing`) | Solo su cartera (`kam_id = req.user.id`) | Cartera activa | `403` |
| CRM Leads B2B | Lectura/escritura total + asignación KAM | Lectura y cambio de `stage`/`notes` **solo en leads con `assigned_kam_id = req.user.id`** | Solo lectura de leads asignados | `403` |
| Fábrica Biblioteca & Infografías | Crear, generar con IA, editar, publicar/archivar | Solo lectura de publicados | Solo lectura de publicados | `403` |
| Calendario Social & Director Creativo IA | Crear, generar con IA, programar, cambiar estado | Solo lectura | Solo lectura | `403` |
| Campañas Email B2B & SEO | Crear y disparar envíos + editar SEO | `403` | `403` | `403` |
| Playbooks GTM | Lectura + creación/edición | Lectura completa | Lectura completa | `403` |

### Invariantes de Seguridad y Privacidad
1. **Aislamiento de Participantes Outplacement**: las campañas comerciales leen únicamente `public.marketing_b2b_leads`; jamás consultan ni envían correo comercial a `public.profiles` ni `public.company_allowlist`.
2. **Webhook Fail-Closed y Timing-Safe**: `/api/public/webhooks/leads` devuelve `503` si `MARKETING_WEBHOOK_SECRET` / `MARKETING_WEBHOOK_VERIFY_TOKEN` no están configuradas y compara credenciales con `crypto.timingSafeEqual`.
3. **Cero XSS**: las infografías y artículos se almacenan como JSON estructurado (`sections_es`/`sections_en`, `infographic_spec`) y se renderizan como componentes React puros (cero `dangerouslySetInnerHTML`). Todas las URLs (`cta_url`, `cover_image_url`, citas) se validan con `new URL(...)` exigiendo protocolo `https:` / `http:`.
4. **Auditoría SOC 2 sin PII**: toda acción mutante registra evento en `platform_audit_logs` (`category: 'marketing'`) hasheando emails con `hashIdentifier` (`HMAC-SHA256`).
