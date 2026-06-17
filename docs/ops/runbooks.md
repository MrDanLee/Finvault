# Runbooks de incidentes

Pasos concretos para cuando algo falla. No teoría: qué mirar y qué hacer, en
orden. Cada runbook asume acceso a logs (con `requestId`), métricas (`/metrics`)
y Sentry.

---

## 🔴 La API no responde / 5xx masivos

1. **Confirmar alcance:** `GET /health` y `/ready` de cada instancia.
   - `/health` falla → el proceso está caído → el orquestador debería
     reiniciarlo; si no, reiniciar manualmente.
   - `/ready` falla con `database: down` → ir a "Base de datos caída".
2. **Mirar Sentry**: ¿un error nuevo dominante? Identificar el deploy que lo
   introdujo (correlación temporal) → considerar **rollback** (`scripts/deploy.sh`
   revierte solo si el health check falla; si no, desplegar el SHA anterior).
3. **Métricas:** `http_requests_total` por `status`, latencia p99, memoria/event
   loop en `/metrics`. ¿Saturación de CPU/memoria? Escalar instancias.

## 🟠 API lenta (latencia alta)

1. `/metrics` → `http_request_duration_seconds` p95/p99 por ruta. Identificar la
   ruta lenta.
2. ¿BD? Revisar conexiones del pool y queries lentas (`EXPLAIN ANALYZE`, ver
   `docs/performance/query-analysis.md`).
3. ¿Caché? Si Redis está caído, todo va a la BD (degradación esperada pero
   lenta). Revisar `redis-cli ping` y reconectar.
4. Mitigación rápida: subir réplicas de lectura / instancias; activar más caché.

## 🔴 Base de datos caída

1. `pg_isready`; revisar el contenedor/servicio de Postgres y su disco.
2. La app responde `/ready` 503 → el balanceador deja de enviarle tráfico
   (correcto). NO reiniciar la app en bucle.
3. Si la instancia está corrupta: restaurar el último backup
   (`scripts/restore.sh`, ver `docs/ops/backups.md`) en una instancia sana y
   repuntar `DATABASE_URL`.
4. Postmortem: causa raíz, RPO/RTO reales.

## 🟠 Cola de trabajos atascada (emails/reportes)

1. Revisar Redis (BullMQ usa Redis). `redis-cli ping`.
2. Revisar logs del worker: ¿jobs en `failed`? Los reintentos son exponenciales
   (3 intentos). Inspeccionar el error de `Email job falló`.
3. Reencolar manualmente si procede tras corregir la causa.

## 🔴 Pagos fallando (Stripe)

1. Revisar el panel de Stripe (estado de la cuenta, errores de API).
2. Verificar `STRIPE_WEBHOOK_SECRET`: si los webhooks devuelven 400 "Firma
   inválida", el secreto no coincide con el endpoint configurado en Stripe.
3. Reproceso de webhooks: Stripe reintenta automáticamente; nuestro handler es
   idempotente (`ProcessedWebhookEvent`), así que reenviarlos es seguro.
4. Dunning: los fallos de cobro notifican al usuario automáticamente.

## Escalado y contactos

- On-call rota semanalmente (ver calendario del equipo).
- Severidad 1 (caída total): avisar al canal #incidentes y abrir postmortem.
