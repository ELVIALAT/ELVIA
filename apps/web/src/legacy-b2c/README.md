# Archivo Legacy B2C — Centro de Control ELVIA

Este directorio resguarda las vistas administrativas orientadas al lanzamiento B2C directo que fueron retiradas de la navegación activa de Super Admin 2.0 (enfoque B2B Enterprise), sin perder la lógica construida para una reactivación futura.

## Componentes archivados

1. **`SubscriptionsTab.jsx`**
   - **Propósito**: Seguimiento de conversión Free → Premium, distribución de planes (`semanal`, `mensual`, `trimestral`, `free`) y estimación de cartera B2C.
   - **Tablas / columnas consultadas**: `subscriptions` y campos en `profiles` (`plan`, `usage_count`).
2. **`WaitlistTab.jsx`**
   - **Propósito**: Auditoría de leads de lista de espera, visitas de landing, embudo de simulaciones y top embajadores por referidos.
   - **Tablas y endpoints consultados**: `waitlist_leads` (vía `GET /api/waitlist`), `landing_stats` (`views`) y `landing_events` (`simulation_completed`).

## Cómo reactivar cuando inicie la fase B2C

1. Mueve o importa nuevamente `SubscriptionsTab.jsx` y `WaitlistTab.jsx` desde `apps/web/src/components/admin/tabs/` (ajustando sus importaciones relativas de `../components/admin/shared/...` a `../shared/...`).
2. Agrega las capacidades y entradas de navegación correspondientes en `apps/web/src/features/staff/permissions.js` (`ADMIN_NAV_GROUPS`) y en `services/api/src/modules/identity/staffPermissions.js` para los roles que deban operar B2C (por ejemplo, `super_admin`, `marketing`, `finance`).
3. Conecta los endpoints backend con paginación y agregados server-side (evitando consultas masivas a `profiles` o `landing_events` en el montaje inicial) y vuelve a incluir los casos `suscripciones` y `waitlist` en `apps/web/src/pages/Admin.jsx`.
