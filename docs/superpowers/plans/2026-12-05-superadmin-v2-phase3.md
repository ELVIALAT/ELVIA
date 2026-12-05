# Super Admin 2.0 — Fase 3 (FinOps: Revenue & P&L + Costo IA 2.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or sequential verified execution. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the complete B2B SaaS FinOps suite in `/admin`: contract financials, manual/recurring OPEX, monthly P&L & per-client Gross Margin crossed with live AI costs, Google Cloud Chirp 3 HD TTS telemetry, granular AI cost breakdowns (model, task, anonymized/scoped top users), and automated monthly AI budget alerts (70% / 90% / 100%) via Resend.

**Architecture:** Additive PostgreSQL migration (`20261205050000`) keeping financial columns out of `company_portfolio` to preserve RBAC confidentiality; pure math helpers in `finopsMath.js` and `platform/ai/cost/report.js`; Express routes gated by `revenue:view` / `revenue:manage` and `ai_cost:view` / `ai_cost:manage` with `Cache-Control: no-store` and SOC 2 `platform_audit_logs` events; React tabs (`RevenueTab.jsx` and `AiCostTab.jsx` 2.0) with zero direct `supabase.from` calls.

**Tech Stack:** PostgreSQL / Supabase (`RLS`, `SECURITY INVOKER`/`DEFINER` RPCs), Node.js 22 + Express + Zod + Jest, React 18 + Vite + Tailwind CSS + Phosphor Icons + Vitest.

---

### Task 1: Database Migration (`20261205050000_superadmin_v2_phase3_finops_and_ai_budgets.sql`)
- [ ] Add financial columns and CHECK constraints to `public.company_contracts`.
- [ ] Create `public.finance_expenses` with RLS and `service_role`-only grants.
- [ ] Create `public.ai_cost_budgets` with partial unique indexes (`global` and per `company_id`), RLS, and `service_role`-only grants.
- [ ] Create `public.ai_usage_period_summary`, `public.ai_usage_by_task`, and `public.ai_usage_top_users` with `SET search_path = ''` and `REVOKE EXECUTE FROM PUBLIC, anon, authenticated`.
- [ ] Apply migration to Staging (`ELVIA LAT Ref`, `evkxbvrbncbtpyvirzee`) via `supabase_mcp` and verify metadata/privileges.

### Task 2: AI Cost 2.0 Telemetry, Breakdowns & Budget Alert Engine
- [ ] Extend `services/api/src/platform/ai/cost/rates.js` (`chirp-3-hd`, `tts-1`), `ledger.js` (`google_tts`, `openai_tts`), and `report.js` (`aggregateByModel`, `aggregateByTask`, `aggregateTopUsers`).
- [ ] Instrument `services/api/src/modules/interview/interview.tts.js` to record synthesized characters via `recordCost` (`fire-and-forget`) and clean legacy `ELVIA` comments.
- [ ] Add `buildAiBudgetAlertEmail` in `services/api/src/platform/email/transactional.js` (bilingual `es`/`en`, HTML-escaped).
- [ ] Upgrade `services/api/src/modules/admin/admin.aiCost.js` (`GET /ai-cost` 2.0, `GET/PUT/DELETE /ai-cost/budgets`, `POST /ai-cost/budgets/check`, `evaluateAiBudgetsAndNotify`) and wire `POST /api/admin/cron/check-ai-budgets` in `admin.cron.js`.
- [ ] Write unit & endpoint tests in `services/api/tests/modules/adminPhase3FinopsAndAiCost.test.js`.

### Task 3: Revenue, Contract Financials, OPEX & Real-Time P&L API
- [ ] Create `services/api/src/modules/admin/finopsMath.js` for MRR/ARR normalization, monthly active contract checks, AR/overdue calculation, per-tenant Gross Margin, and EBITDA.
- [ ] Create `services/api/src/modules/admin/admin.revenue.js` (`GET /revenue/summary`, `PATCH /revenue/contracts/:companyId`, `POST/PATCH/DELETE /revenue/expenses`, `POST /revenue/expenses/clone-recurring`) and mount in `admin.routes.js`.
- [ ] Expand `services/api/tests/modules/adminPhase3FinopsAndAiCost.test.js` covering RBAC (`super_admin` vs `finance` vs `kam`/`marketing`/`support` 403), P&L accuracy, recurring OPEX cloning, and audit events.

### Task 4: Frontend `RevenueTab.jsx` & `AiCostTab.jsx` 2.0
- [ ] Create `apps/web/src/components/admin/tabs/RevenueTab.jsx` and wire into `apps/web/src/pages/Admin.jsx`.
- [ ] Upgrade `apps/web/src/components/admin/tabs/AiCostTab.jsx` with 2.0 breakdowns (Tenants, Modelos & Voz TTS, Tareas, Top Usuarios, Presupuestos y Alertas 70/90/100%).
- [ ] Create `apps/web/src/components/admin/tabs/Phase3FinOps.test.jsx` verifying KPI rendering, contract financial modal, OPEX form, AI breakdowns, and `super_admin`-only budget editing controls.

### Task 5: Living Documentation, Verification, PR & `@claude` Audit
- [ ] Update `docs/superpowers/HANDOFF_ACTUAL.md`, `docs/superpowers/ESTADO_REFACTOR.md`, `CLAUDE.md`, and `AGENTS.md`.
- [ ] Run full backend (`npm run check ; npm test`) and frontend (`npx vitest run ; npm run build`) verification + `git diff --check`.
- [ ] Push `superadmin-v2-phase3`, open PR targeting `main`, trigger `@claude` security/FinOps review, remediate any findings, and verify green CI.
