# Auditoría del despliegue actual de FinVault

Fecha de auditoría: 2026-07-25

Commit base (`HEAD`): `3b97172290ae034978cce5b5107f1bb7e9a0cdd5`

Alcance: FASE 0, inspección sin cambios funcionales

## 1. Resumen ejecutivo

FinVault es un monorepo npm/Turborepo con una web Next.js, una API Fastify,
PostgreSQL, Redis y un paquete TypeScript compartido. Las imágenes se construyen
con Dockerfiles multi-stage y el despliegue previsto utiliza GitHub Actions,
GHCR, Docker Compose, OVH para staging y Hetzner para producción.

El diseño objetivo es razonable: construir una sola vez, etiquetar por SHA,
validar en staging y promover exactamente las mismas imágenes a producción. El
worktree actual contiene avances en esa dirección, pero están sin confirmar y
mezclan trabajo correspondiente a varias fases posteriores. Por ello hay que
distinguir dos estados:

- **Estado confirmado en `HEAD`:** el deploy de staging se ejecuta en el runner
  de GitHub en vez del VPS, se publica también `latest` y la selección del SHA
  presenta riesgos con eventos `workflow_run`.
- **Estado actual del worktree:** incorpora SSH para ambos entornos, bundle
  operativo, tag SHA, backup previo, Compose endurecido, Nginx y endpoints de
  build; sin embargo, estos cambios todavía no forman una unidad reproducible
  desde Git y contienen inconsistencias pendientes.

No debe ejecutarse un despliegue real desde este worktree hasta ordenar,
revisar y confirmar los cambios por fases.

### Estado posterior a la auditoría

Este informe conserva como evidencia la instantánea observada el 2026-07-25
sobre el commit base indicado y un worktree sucio. Desde entonces se confirmó
en Git únicamente la memoria canónica del proyecto. El fix web
`ENV HOSTNAME=0.0.0.0` fue preparado y validado empíricamente en el worktree
local, pero todavía no forma parte de `HEAD`. Los demás cambios funcionales
descritos aquí siguen sin confirmar y sus recomendaciones siguen pendientes.

## 2. Arquitectura observada en el worktree auditado

```text
GitHub
├── CI
│   ├── Node 20 y 22
│   ├── PostgreSQL 16 y Redis 7 como services
│   ├── migraciones y seed
│   ├── lint, typecheck, tests y build
│   └── npm audit informativo
└── Deploy
    ├── build API y web
    ├── push a GHCR con tag SHA
    ├── SSH a OVH staging
    │   ├── bundle de Compose, scripts e infra
    │   ├── backup, migraciones y deploy
    │   └── smoke tests
    ├── Playwright contra la web de staging
    └── SSH a Hetzner production
        ├── mismas imágenes SHA
        ├── backup, migraciones y deploy
        └── smoke tests
```

La rama de datos usa volúmenes persistentes:

- `postgres_data` para PostgreSQL.
- `redis_data` para AOF de Redis.

El Compose combinado mantiene una sola red bridge, `finvault`, compartida por
los cuatro servicios. En el override actual, PostgreSQL y Redis no publican
puertos; API y web se enlazan únicamente a `127.0.0.1`.

## 3. Flujo actual de CI

### Job de calidad

- Se ejecuta en Node 20 y 22 con `fail-fast: false`.
- Levanta PostgreSQL y Redis con healthchecks.
- Crea un `.env` efímero dentro del runner.
- Genera Prisma Client, construye `packages/shared`, aplica migraciones, ejecuta
  seed y comprueba el estado de migraciones.
- Ejecuta lint, typecheck, tests y build.

### Job de seguridad

Ejecuta dos auditorías, pero ambas terminan en `|| true`. Las vulnerabilidades
no bloquean CI. La auditoría Docker local ya registró:

- 6 vulnerabilidades moderadas.
- 9 vulnerabilidades altas.
- 2 vulnerabilidades críticas.

Este resultado requiere análisis controlado; no se deben actualizar versiones
automáticamente.

## 4. Flujo de CD preparado en el worktree auditado

El workflow presente en el worktree:

1. Obtiene `DEPLOY_SHA` desde `workflow_run.head_sha` o `github.sha`.
2. Hace checkout explícito de ese SHA.
3. Construye API y web en una matriz.
4. Publica únicamente tags con el SHA completo.
5. Usa los environments `staging` y `production`.
6. Instala una clave SSH y un `known_hosts` proporcionados por GitHub.
7. Envía un bundle operativo a `/opt/finvault/app`.
8. Despliega en OVH, ejecuta smoke y luego Playwright.
9. Despliega el mismo SHA en Hetzner solo si staging y E2E finalizan bien.

Permisos explícitos del job de build:

- `contents: read`
- `packages: write`

Los VPS deben autenticarse previamente en GHCR con un token limitado a
`read:packages`; el workflow remoto no hace login.

### Nombres actuales de GitHub

Secrets consumidos por el workflow:

- `SSH_PRIVATE_KEY`
- `SSH_KNOWN_HOSTS`
- `SSH_HOST`
- `SSH_USER`

Variables consumidas:

- `API_URL`
- `WEB_URL`

La configuración externa confirmada propone que `SSH_HOST` y `SSH_USER` sean
variables, no secrets. El workflow actual todavía los lee desde `secrets`.

## 5. Dockerfiles

### API

- Base `node:20-alpine`.
- Genera Prisma Client durante la etapa de dependencias.
- Construye `packages/shared` y la API con tsup.
- Usa `tini` y usuario no root `fastify`.
- Incluye un healthcheck nativo a `/health`.
- Copia todo `node_modules`, incluidas herramientas de desarrollo.
- Tamaño observado: 192,18 MiB.

La presencia de Prisma CLI en el árbol completo permite ejecutar
`npx prisma migrate deploy` desde la imagen, a costa de tamaño y superficie.

### Web

- Base `node:20-alpine`.
- Construye Next.js en modo `standalone`.
- Usa `tini` y usuario no root `nextjs`.
- Tamaño observado: 70,99 MiB.
- No define un `HEALTHCHECK` nativo; depende de Compose.

La prueba local confirmó que Next.js escucha en el hostname interno del
contenedor. El healthcheck de Compose consulta `127.0.0.1:3000` y falla, aunque
la aplicación esté sirviendo tráfico por la interfaz del contenedor. Este es un
bloqueo para considerar sano el servicio web.

## 6. Docker Compose

### Compose base

Está orientado también a desarrollo y contiene defaults convenientes pero
inseguros para producción:

- `POSTGRES_USER=finvault`
- `POSTGRES_PASSWORD=finvault`
- `POSTGRES_DB=finvault`
- PostgreSQL publicado en todas las interfaces.
- Redis publicado en todas las interfaces.
- API y web publicadas en todas las interfaces.
- Imágenes con fallback `${IMAGE_TAG:-latest}`.
- Frontend con fallback a `http://localhost:3001`.

### Override de producción preparado en el worktree auditado

Al proporcionar `.env.prod.example` y `IMAGE_TAG`, `docker compose config`
resuelve correctamente:

- PostgreSQL sin puertos publicados.
- Redis sin puertos publicados.
- API en `127.0.0.1:3001`.
- Web en `127.0.0.1:3000`.
- Imágenes API/web con el tag suministrado.
- Healthchecks y límites de logs.
- Volúmenes persistentes de PostgreSQL y Redis.

El override exige `POSTGRES_*`, `DATABASE_URL`, `REDIS_URL` e `IMAGE_TAG`. Usa
las etiquetas YAML específicas de Compose `!reset` y `!override`, por lo que se
debe documentar una versión mínima compatible de Docker Compose.

Todos los servicios comparten una única red. La web no necesita acceso directo
a PostgreSQL ni Redis, por lo que una separación de redes sería una mejora de
defensa en profundidad.

## 7. Variables de entorno

### Obligatorias para la API

- `DATABASE_URL`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `COOKIE_SECRET`
- `ENCRYPTION_KEY`

### Exigidas por el despliegue/Compose actual

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `DATABASE_URL`
- `DIRECT_URL` (Prisma la requiere para migraciones)
- `REDIS_URL`
- `WEB_URL`
- `API_URL`
- `IMAGE_TAG`, inyectada por `deploy.sh`

### Con defaults en la aplicación

- `NODE_ENV`
- `REDIS_URL`
- `API_PORT`
- `API_HOST`
- `APP_VERSION`
- `LOG_LEVEL`
- `JWT_ACCESS_EXPIRES_IN`
- `JWT_REFRESH_EXPIRES_IN`
- `BCRYPT_ROUNDS`
- `WEB_URL`
- `API_URL`

Algunos defaults de aplicación son apropiados para desarrollo, pero no deberían
ocultar omisiones en un VPS. El validador de despliegue sin confirmar aplica un
contrato más estricto.

### Opcionales o desactivables

- `DATABASE_REPLICA_URL`
- `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`
- `GITHUB_CLIENT_ID` y `GITHUB_CLIENT_SECRET`
- `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRICE_PRO`
- `STRIPE_PRICE_ENTERPRISE`
- `SENTRY_DSN`
- `S3_BUCKET`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

Stripe se desactiva si no existe el par de claves secretas; OAuth registra cada
proveedor solo si existe su par de credenciales; Sentry no se inicializa sin
DSN. La clave publicable de Stripe vacía desactiva Stripe.js en la web.

### Inconsistencias de identidad de build

Existen dos mecanismos:

- `/version` usa `GIT_SHA`, que el workflow y Compose no propagan.
- `/build` usa `APP_VERSION`, inyectada desde `IMAGE_TAG` en el override actual.

En consecuencia, `/version` devuelve `commit: "dev"` en producción mientras el
endpoint nuevo `/build` puede devolver el SHA. Debe elegirse y documentarse un
único contrato antes de las fases de smoke/versionado.

## 8. Health, readiness, metrics y documentación

### `/health`

Es una liveness correcta: informa estado del proceso, uptime, timestamp y, en el
worktree, `APP_VERSION`. No consulta dependencias.

### `/ready`

Consulta PostgreSQL y Redis, pero solo PostgreSQL determina el código HTTP.
Cuando Redis cae, `checks.cache` pasa a `down` y la respuesta puede seguir
siendo HTTP 200. Esto contradice el criterio posterior que exige que readiness
falle si PostgreSQL o Redis no están disponibles.

### `/metrics`

Expone métricas Prometheus sin autenticación:

- métricas de proceso;
- histograma de duración HTTP;
- contador de peticiones.

No existen Prometheus, Grafana, Loki ni Promtail en Compose. La futura
configuración Nginx debe decidir si `/metrics` será público.

### Swagger

Swagger UI se registra en `/docs` y su JSON en `/docs/json`. El smoke actual
acepta 200 o 302 para `/docs`.

## 9. Prisma

- Usa PostgreSQL.
- `DATABASE_URL` es la conexión principal.
- `DIRECT_URL` se usa como conexión directa para migraciones.
- Existe soporte opcional para `DATABASE_REPLICA_URL`.
- Hay once directorios de migración más `migration_lock.toml`.
- CI genera Prisma Client, aplica migraciones, ejecuta seed y comprueba estado.
- El deploy ejecuta Prisma dentro del contenedor API, evitando depender de
  `pg_dump` o Prisma instalados en el host.

El rollback de imágenes no revierte migraciones. Las migraciones desplegadas
deben ser compatibles hacia atrás.

## 10. Playwright

- Base local por defecto: `http://localhost:3000`.
- En CI usa `PLAYWRIGHT_BASE_URL`.
- Ejecuta Chromium.
- Tiene dos reintentos en CI y trazas en el primer reintento.
- Existen tres pruebas de autenticación/landing.

La cobertura E2E es pequeña para aprobar una promoción automática a producción.
No valida explícitamente `/api`, WebSocket, persistencia, migraciones ni un flujo
autenticado exitoso.

## 11. Scripts operativos

### `deploy.sh`

El worktree valida entorno y archivo, descarga imágenes SHA, inspecciona
RepoDigests, arranca datos, crea backup, migra, levanta servicios, ejecuta health
y smoke, y conserva `.deployed_sha`.

Deuda pendiente:

- no comprueba todas las herramientas requeridas;
- no comprueba espacio libre;
- no ejecuta un preflight explícito de Compose antes del pull;
- no usa `trap` general para errores;
- reintentos e intervalos de health están fijados;
- `.deployed_sha` no se escribe de forma atómica;
- verificar que existe un RepoDigest no fija el despliegue a ese digest;
- el rollback no puede revertir el esquema;
- el primer despliegue no tiene imagen previa.

### `smoke.sh`

Comprueba `/health`, `/ready`, `/metrics`, `/build` y `/docs`, y puede comparar
`EXPECTED_VERSION`. Carece de timeout, reintentos, User-Agent identificable,
resumen del body y comprobación TLS explícita.

### `backup.sh`

Permite ejecutar `pg_dump` dentro del contenedor PostgreSQL o desde el host.
Escribe un temporal, valida gzip y hace rename. Mantiene retención y S3 opcional.

Pendiente:

- checksum SHA-256;
- metadatos;
- bloqueo contra ejecuciones concurrentes;
- permisos explícitos;
- política clara si S3 falla.

### `restore.sh`

Comprueba existencia y gzip antes de restaurar. No exige confirmación explícita,
no valida checksum y puede sobrescribir accidentalmente la base indicada.

## 12. Riesgos observados y pendientes

1. **Worktree no reproducible:** hay cambios de múltiples fases sin confirmar.
   El workflow activo en GitHub no coincide necesariamente con la auditoría.
2. **Healthcheck web fallido durante esta auditoría:** la web arrancó, pero
   Compose la marcó `unhealthy` por el bind de Next.js. El fix posterior fue
   validado localmente, pero sigue sin confirmar en Git.
3. **Vulnerabilidades conocidas:** 2 críticas y 9 altas no bloquean CI.
4. **Deploy confirmado en `HEAD` defectuoso:** staging intenta desplegar desde
   el runner y no mediante SSH al OVH.
5. **Identidad duplicada:** `/version` y `/build` usan variables distintas.
6. **Readiness tolera Redis caído:** contradice el contrato objetivo.
7. **Usuarios/permisos remotos:** OVH usa actualmente `ubuntu` y producción
   `root`; el workflow/documentación del worktree asume parcialmente `deploy`.
8. **Preparación de `/opt`:** el usuario `ubuntu` no podrá crear directorios en
   `/opt` sin permisos previamente provisionados.
9. **Restauración destructiva fácil:** `restore.sh` no requiere confirmación.
10. **Métricas públicas:** la plantilla Nginx actual no protege `/metrics`.

## 13. Discrepancias entre documentación y código

| Tema | Documentación/contexto | Código actual |
| --- | --- | --- |
| Usuario staging | `ubuntu` | Workflow lee un secret genérico; guía dice `deploy` |
| Usuario producción | `root` | Workflow lee un secret genérico; guía dice `deploy` |
| Host y usuario SSH | Variables de environment preferidas | Workflow usa secrets |
| Entorno seguro | `.env.prod` en ambos VPS | Coincide en el worktree |
| URL del frontend | `NEXT_PUBLIC_API_URL` por dominio | Web de producción usa `/api` del mismo origen y Compose la vacía |
| Versión desplegada | Endpoint seguro por SHA | `/version` usa `GIT_SHA`; `/build` usa `APP_VERSION` |
| Readiness | PostgreSQL y Redis obligatorios | Redis caído no produce 503 |
| Rollback | Automático | Solo revierte imágenes, nunca el esquema |
| Nginx | Configuraciones por entorno | Hay una plantilla genérica combinada, sin provisionado |
| Observabilidad | Prometheus/Grafana futuros | Solo existe `/metrics` |
| Estado del pipeline | Flujo SSH completo | Solo existe sin confirmar; `HEAD` conserva el flujo anterior |

## 14. Deuda técnica

- Ordenar los cambios sin confirmar en unidades revisables.
- Definir una fuente única para SHA/versión/build time.
- Corregir el healthcheck web.
- Hacer que readiness refleje la política decidida para Redis.
- Auditar dependencias vulnerables sin incrementos automáticos.
- Reducir el tamaño de la imagen API sin romper migraciones.
- Separar redes frontend/backend/datos si resulta compatible.
- Ampliar Playwright antes de usarlo como única puerta funcional.
- Añadir ShellCheck al flujo o documentar excepciones.
- Definir versión mínima de Docker Compose.
- Convertir scripts de backup/restore en un procedimiento verificable.
- Provisionar ambos VPS de forma reproducible.
- Crear runbooks específicos de deploy, rollback, backup y restore.

## 15. Cambios imprescindibles

1. Congelar y revisar el worktree actual antes de cualquier despliegue.
2. Completar FASE 1 con un contrato único de `.env.prod`.
3. Completar FASE 2 y corregir el healthcheck web.
4. Asegurar que un SHA único identifica checkout, imágenes y endpoint.
5. Corregir el deploy remoto y los usuarios/permisos reales de los VPS.
6. Endurecer restauraciones antes de operar con datos reales.
7. Resolver o aceptar explícitamente las vulnerabilidades críticas/altas.
8. Validar DNS, TLS, GHCR y acceso SSH antes del primer deploy.

## 16. Cambios opcionales

- Separar redes Docker.
- Añadir healthcheck nativo al Dockerfile web.
- Optimizar capas y dependencias de la imagen API.
- Añadir SBOM, firma o attestations de imágenes.
- Añadir Prometheus/Grafana tras estimar recursos.
- Migrar de scripts shell a Ansible solo si el provisionado crece.
- Añadir réplicas de lectura cuando exista una necesidad real.

## 17. Orden recomendado de implementación

1. **Reconciliar el worktree:** separar o descartar de forma consciente los
   cambios previos; no mezclarlos en un único commit.
2. **FASE 1:** normalizar `.env.prod` y documentar variables.
3. **FASE 2:** consolidar Compose, exposición de puertos, redes y healthchecks.
4. **FASE 3:** endurecer `deploy.sh`.
5. **FASE 4:** completar backup y restore.
6. **FASES 5 y 6:** unificar smoke, health, readiness y versión.
7. **FASE 7:** finalizar GitHub Environments y workflow.
8. **FASE 8:** provisionar servidores y migrar gradualmente a `deploy`.
9. **FASE 9:** configurar Nginx, DNS y HTTPS.
10. **FASE 10:** aplicar hardening sin arriesgar el acceso SSH.
11. **FASE 11:** añadir observabilidad proporcional a los VPS.
12. **FASE 12:** completar los runbooks.

Cada fase debe terminar con diff, pruebas y una decisión explícita antes de
continuar.

## 18. Archivos propuestos para la siguiente fase

Para FASE 1:

- `.env.prod.example`
- `docker-compose.yml`
- `docker-compose.prod.yml`
- `apps/api/src/config/env.ts`, solo si el contrato exige ajustar validación
- `docs/ops/ENVIRONMENT_CONFIGURATION.md`

También debe revisarse `scripts/validate-env.sh`, actualmente sin confirmar,
pero cualquier cambio funcional en él pertenece a FASE 1 y no a esta auditoría.

## 19. Dudas bloqueantes

No hay dudas bloqueantes para cerrar FASE 0.

Antes de ejecutar fases remotas será necesario verificar externamente:

- que los environments de GitHub existen con los nombres acordados;
- que OVH permite operar `/opt/finvault` al usuario `ubuntu`;
- que se ha definido un procedimiento seguro para dejar de usar `root` en
  producción;
- que ambos VPS pueden descargar de GHCR;
- que los DNS de staging apuntan a `151.80.87.150`.

Estas verificaciones no requieren secretos en el repositorio ni en el chat.
