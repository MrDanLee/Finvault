# Demo: vídeo y capturas

Material de presentación para el README y el portafolio. Los binarios (mp4/gif/
png) se añaden en `docs/demo/assets/` (no versionar vídeos pesados; usar enlace
externo si superan ~10 MB).

## Guion del vídeo (2–3 min)

1. **Landing (0:00–0:15)** — hero, propuesta de valor, CTA "Empezar gratis".
2. **Registro y onboarding (0:15–0:40)** — alta, checklist de primeros pasos.
3. **Crear cuenta + transacción (0:40–1:10)** — optimistic update, toast.
4. **Dashboard en tiempo real (1:10–1:40)** — gráficas, dos pestañas: una crea
   una transacción y la otra se actualiza sola (WebSocket).
5. **Presupuestos y alertas (1:40–2:10)** — barra de progreso, notificación en
   vivo al excederse.
6. **Facturación con Stripe (2:10–2:40)** — planes, Stripe Elements, feature
   premium desbloqueada.
7. **Detalles WOW (2:40–3:00)** — Cmd+K command palette, dark mode, i18n, PWA
   instalable, `/docs` OpenAPI.

## Checklist de capturas (light + dark)

- [ ] Landing page
- [ ] Dashboard con datos
- [ ] Página de transacciones (lista virtualizada)
- [ ] Estadísticas (gráficas)
- [ ] Presupuestos
- [ ] Centro de notificaciones (dropdown)
- [ ] Planes y precios
- [ ] Facturación (Stripe Elements)
- [ ] Command palette (Cmd+K)
- [ ] Swagger UI (`/docs`)

## Cómo grabar

```bash
docker compose --profile full up -d     # levanta todo
npm run db:seed --workspace=@finvault/api  # datos de demo
# Grabar con OBS / Loom a 1920×1080, 30fps. Exportar GIFs con gifski.
```
