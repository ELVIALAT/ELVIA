## Resumen técnico del PR

- **Qué cambia:**
- **Módulos / rutas afectadas:**
- **Migraciones SQL:** (si aplica, indicar si requiere aplicarse en Staging/Prod)
- **Variables de entorno:** (si aplica, indicar nuevas vars o cambios)

## Verificación ejecutada

- [ ] Backend (`cd services/api ; npm run check ; npm test`) en verde
- [ ] Frontend (`cd apps/web ; $env:VITE_SUPABASE_URL=''; $env:VITE_SUPABASE_ANON_KEY=''; npx vitest run ; npm run build`) en verde
- [ ] Si cambió interfaz/copy en `es` o `en`: sin voseo (`tú` estándar), sin `ELVIA®` ni `Optima`, y paridad i18n verificada

## Documentación técnica (obligatorio en cada PR)

- [ ] Actualizado [`docs/superpowers/HANDOFF_ACTUAL.md`](docs/superpowers/HANDOFF_ACTUAL.md) (§9 Registro de Cambios por PR y secciones técnicas afectadas)
- [ ] Actualizado [`docs/superpowers/ESTADO_REFACTOR.md`](docs/superpowers/ESTADO_REFACTOR.md) (si cambiaron hitos o conteos de pruebas)
- [ ] Sincronizados [`AGENTS.md`](AGENTS.md) y [`CLAUDE.md`](CLAUDE.md) (si cambiaron arquitectura, módulos o reglas/invariantes)
