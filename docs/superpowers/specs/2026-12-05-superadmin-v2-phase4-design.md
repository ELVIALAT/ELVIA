# Super Admin v2 — Fase 4: Soporte Inteligente End-to-End (Triage L1 con IA + Helpdesk L2 con SLA)

**Fecha**: 2026-12-05
**Rama**: `superadmin-v2-phase4` (apilada sobre `superadmin-v2-phase3`, PR hacia `main`)
**Referencia maestra**: `docs/superpowers/specs/2026-12-04-superadmin-v2-design.md` (Sección Fase 4)

---

## 1. Objetivo Ejecutivo

Transformar la bandeja plana de consultas B2B en un circuito **End-to-End de Soporte Corporativo Inteligente** que conecta el **Portal de RR. HH. (Nivel 1 — Triage con IA)** con el **Centro de Control Super Admin (Nivel 2 — Helpdesk con SLA, hilos, notas privadas y Copiloto IA)**:

1. **Triage Inteligente L1 en Portal RR. HH. (`ProgramTools.jsx` + `/api/program/hr/support/triage`)**:
   - Selector obligatorio de categoría al abrir solicitud:
     - `operational_doubt` — Duda operativa del programa
     - `technical_issue` — Incidencia técnica de plataforma
     - `data_roster_change` — Alta / ajuste de nómina o datos
     - `billing_contract` — Contrato, cupos o facturación
   - Agente **Deflector L1 con IA (`TASKS.SUPPORT_L1_TRIAGE`)**: ante dudas operativas (o a petición del líder HR), responde al instante cruzando los indicadores reales del programa de su empresa (`report(db, req)`), respetando idioma (`es` neutro con tuteo `tú` / `en` corporativo neutro) y la **regla anti-"Super Admin"** (jamás menciona `"Super Admin"` ni pide a RR. HH. enviar invitaciones desde un panel interno). Permite marcar `"¡Resuelto!"` sin abrir ticket o escalar en 1 clic a ticket formal.
   - Hilo conversacional visible para RR. HH. en cada consulta registrada (`GET/POST /api/program/hr/tickets/:id/messages`), **aislado por `tenantQuery(db, req.companyId)` y filtrando estrictamente `is_internal = false`**.

2. **Helpdesk Corporativo L2 en Super Admin (`B2BSupportTab.jsx` + `/api/program/admin/tickets/*`)**:
   - **Clasificación y SLA automático** (`sla_due_at` al crear o cambiar prioridad en tickets abiertos):
     - `urgent`: 4 horas
     - `high`: 8 horas
     - `normal`: 24 horas
     - `low`: 48 horas
     - Estado calculado en tiempo real: `ok`, `at_risk` (≤ 25 % de ventana restante o ≤ 2h), `breached` (`now > sla_due_at` mientras no esté `resolved`), `met` (`resolved_at <= sla_due_at`) o `resolved_late` (`resolved_at > sla_due_at`).
   - **Asignación de analista (`assigned_to`)**: selector de miembros activos en `public.administrators` con roles `super_admin`, `support`, `customer_success` o `kam`.
   - **Hilo unificado (`company_support_messages`)**:
     - **Respuesta externa al cliente (`is_internal = false`)**: requiere `support:manage`, marca primera atención (`attended_at`), permite actualizar estado (`working` o `resolved`), envía correo transaccional bilingüe (`buildSupportReplyEmail`) vía Resend al `requester_email` del ticket y queda visible en el Portal de RR. HH.
     - **Nota interna privada (`is_internal = true`)**: visible únicamente para staff interno autorizado; bloqueada estructuralmente en el endpoint de RR. HH. y protegida con `CHECK` en PostgreSQL (`author_type = 'elvia_staff'`).
   - **Copiloto IA L2 (`POST /api/program/admin/tickets/:id/copilot`, `TASKS.SUPPORT_L2_COPILOT`)**: redacta un borrador empático, ejecutivo y listo para editar por el analista en el idioma del tenant (`es` neutro con `tú` o `en` corporativo), usando el contexto del ticket y los mensajes públicos del hilo.

---

## 2. Arquitectura de Datos (`20261205070000_superadmin_v2_phase4_smart_support_l1_l2.sql`)

### 2.1 Extensión retrocompatible de `public.company_support_tickets`
- `category text NOT NULL DEFAULT 'general' CHECK (category IN ('operational_doubt', 'technical_issue', 'data_roster_change', 'billing_contract', 'general'))`
- `priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent'))`
- `description text NULL CHECK (description IS NULL OR char_length(description) <= 4000)`
- `requester_user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL`
- `requester_email text NULL`
- `requester_name text NULL`
- `assigned_to uuid NULL REFERENCES public.administrators(id) ON DELETE SET NULL`
- `sla_due_at timestamptz NULL` (backfill `created_at + interval '24 hours'` en filas existentes)
- `last_reply_at timestamptz NULL`
- `ai_triage_attempted boolean NOT NULL DEFAULT false`
- Índices parciales y de FK (`assigned_to`, `requester_user_id`, `sla_due_at` en tickets activos).

### 2.2 Nueva tabla `public.company_support_messages`
- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `ticket_id uuid NOT NULL REFERENCES public.company_support_tickets(id) ON DELETE CASCADE`
- `company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE`
- `author_type text NOT NULL CHECK (author_type IN ('hr_requester', 'elvia_staff', 'ai_l1'))`
- `author_id uuid NULL`
- `author_label text NOT NULL CHECK (char_length(btrim(author_label)) BETWEEN 1 AND 120)`
- `body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000)`
- `is_internal boolean NOT NULL DEFAULT false`
- `email_sent_at timestamptz NULL`
- `created_at timestamptz NOT NULL DEFAULT now()`
- Constraint `CHECK (NOT (is_internal = true AND author_type <> 'elvia_staff'))`.
- Trigger `trg_support_message_tenant_match` (`SECURITY DEFINER`, `SET search_path = ''`): verifica que `NEW.company_id` coincida exactamente con `company_support_tickets.company_id` del `ticket_id`.
- RLS estricto: `ENABLE ROW LEVEL SECURITY`, `REVOKE ALL FROM PUBLIC, anon, authenticated`, `GRANT SELECT, INSERT, UPDATE TO service_role`.

---

## 3. Invariantes de Seguridad, Privacidad y RBAC

1. **Aislamiento Multi-Tenant y Confidencialidad de Notas Internas**:
   - `GET/POST /api/program/hr/tickets/:id/messages` opera exclusivamente con `tenantQuery(db, req.companyId)` y aplica `.eq('is_internal', false)` en toda lectura; un usuario `company_admin` jamás puede leer notas internas ni consultar tickets de otra organización.
   - `requester_email` en respuestas de `/api/program/admin/tickets` se enmascara (`c***@dominio`) para roles distintos de `super_admin` y `support` (quienes gestionan la atención directa), evitando exposición innecesaria de PII.
2. **Alcance por Cartera para `kam`**:
   - Cuando `req.staffRole === 'kam'` (`!hasStaffPermission(role, 'companies:view_all')`), `GET /admin/tickets`, `GET /admin/tickets/:id/messages` y notas internas en `POST /admin/tickets/:id/messages` validan que `company_contracts.kam_id = req.user.id`. Si el ticket pertenece a otra empresa, responde `403` / lista vacía sin filtrar metadatos.
3. **Permisos Granulares L2**:
   - `support:view` (`super_admin`, `support`, `customer_success`, `kam`): lectura de bandeja e hilo (acotado por `kam_id` para `kam`).
   - `support:manage` (`super_admin`, `support`): cambio de estado/prioridad/asignación, envío de respuestas externas por correo a RR. HH., notas internas globales y uso del Copiloto IA L2.
   - `kam` y `customer_success`: pueden dejar **notas internas (`is_internal: true`)** sobre tickets de cuentas bajo su gestión (`companies:manage_assigned` validando `kam_id = req.user.id` para `kam`/`customer_success`), pero reciben `403` si intentan enviar respuestas externas al cliente (`is_internal: false`).
4. **Auditoría SOC 2 sin PII**:
   - Eventos registrados en `platform_audit_logs` (`category: 'support'`): `support.ticket_updated`, `support.reply_sent`, `support.internal_note_added`. Cualquier email de destinatario se registra únicamente con `hashIdentifier(...)` (`HMAC-SHA256`).
5. **Paridad i18n y Neutralidad**:
   - Paridad 1:1 exacta entre `apps/web/src/i18n/locales/es/hrPortal.json` y `en/hrPortal.json` (validada por `LocaleContext.test.jsx`), tuteo neutro (`tú`), cero voseo, cero `"Super Admin"` en superficie o prompts de RR. HH.
