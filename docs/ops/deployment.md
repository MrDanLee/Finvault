# Despliegue a producción

Arquitectura de despliegue recomendada (separar front, back y datos):

```
Vercel (web/Next.js)  ──►  Railway o Fly.io (API/Fastify + worker)
                             │
                             ├─► Neon o Supabase (PostgreSQL + réplica)
                             └─► Upstash o Railway (Redis)
```

## 1. Base de datos (Neon / Supabase)

1. Crear el proyecto Postgres. Copiar la **connection string pooled** y la
   **directa**.
2. `DATABASE_URL` (pooled, `?pgbouncer=true`), `DIRECT_URL` (directa),
   `DATABASE_REPLICA_URL` (réplica de lectura, opcional).
3. Aplicar migraciones: `npm run db:deploy --workspace=@finvault/api`.

## 2. Redis (Upstash)

- Crear la instancia y poner su URL en `REDIS_URL`.

## 3. API + worker (Railway / Fly.io)

- Desplegar con `apps/api/Dockerfile`.
- Variables: copiar de `.env.prod.example` (secretos reales).
- Exponer el puerto 3001; health check en `/health`, readiness en `/ready`.
- Configurar el cron de backups (`scripts/backup.sh`).

## 4. Web (Vercel)

- Importar el repo; root `apps/web` (monorepo).
- `NEXT_PUBLIC_API_URL=https://api.finvault.app`,
  `NEXT_PUBLIC_SITE_URL=https://finvault.app`,
  `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=…`.
- Vercel construye con `output: standalone` y sirve la PWA.

## 5. Dominio y SSL

1. Comprar el dominio (p. ej. `finvault.app`).
2. Apuntar `finvault.app` → Vercel; `api.finvault.app` → Railway/Fly (CNAME/A).
3. SSL automático (Let's Encrypt) en ambos proveedores.
4. Actualizar `WEB_URL`/`API_URL`/CORS y el endpoint de webhooks en Stripe.

## 6. Post-deploy

- Smoke test: `./scripts/smoke.sh https://api.finvault.app`.
- Verificar `/docs` (OpenAPI), `/metrics`, Sentry recibiendo eventos.
- Configurar el webhook de Stripe a `https://api.finvault.app/webhooks/stripe`.

El pipeline `.github/workflows/deploy.yml` automatiza build de imágenes →
staging → E2E → producción (con aprobación) y rollback ante health check fallido.
