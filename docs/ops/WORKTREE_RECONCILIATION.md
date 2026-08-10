# FinVault — Worktree Reconciliation

Fecha: 2026-08-10

## Alcance y estado Git

Esta reconciliación no inicia la FASE 1 ni descarta cambios. Al comenzar la
reconciliación, antes de preparar el primer commit documental, el índice estaba
vacío (`git diff --cached` no devolvía cambios).

Estado observado antes de crear este documento:

- 17 archivos tracked modificados: 540 inserciones y 174 eliminaciones.
- 10 rutas untracked mostradas por Git; al expandir directorios, `infra/`
  contiene 2 archivos y `oracle/` contiene 2 archivos.
- El fix de `apps/web/Dockerfile` es el único cambio funcional completamente
  validado y listo para aislar.
- Todo cambio marcado **NO COMMITIR todavía** debe conservarse en el worktree.
- `oracle/` queda explícitamente fuera de toda la secuencia.

## Inventario completo

| Ruta | Estado | Categoría | Decisión |
|---|---:|---|---|
| `.env.prod.example` | M | configuración de entorno | **NO COMMITIR todavía**; validar contrato y fixtures |
| `.github/workflows/deploy.yml` | M | GitHub Actions | **NO COMMITIR todavía**; depende de todas las fases operativas |
| `README.md` | M | memoria/documentación canónica | diferir hasta que la arquitectura descrita esté validada |
| `apps/api/src/config/env.ts` | M | health/readiness/versionado | **NO COMMITIR todavía**; unificar `APP_VERSION` con el `/version` existente |
| `apps/api/src/routes/health.test.ts` | M | health/readiness/versionado | **NO COMMITIR todavía**; depende del contrato anterior |
| `apps/api/src/routes/health.ts` | M | health/readiness/versionado | **NO COMMITIR todavía**; añade `/build` y duplica identidad con `/version` |
| `apps/api/src/test/env.ts` | M | health/readiness/versionado | **NO COMMITIR todavía**; depende del esquema de entorno |
| `apps/web/Dockerfile` | M | fix web healthcheck | listo para commit aislado; validación completa superada |
| `apps/web/src/lib/api.ts` | M | Nginx/infra | **NO COMMITIR todavía**; cambio funcional a API same-origin |
| `apps/web/src/lib/realtime.tsx` | M | Nginx/infra | **NO COMMITIR todavía**; cambio funcional a Socket.IO same-origin |
| `docker-compose.prod.yml` | M | configuración de entorno; Docker Compose; health/readiness/versionado; Nginx/infra | **NO COMMITIR todavía**; requiere separación manual por hunks |
| `docs/ops/backups.md` | M | backup/restore | **NO COMMITIR todavía**; alinear con scripts ya validados |
| `docs/ops/deployment.md` | M | deploy; configuración de entorno; GitHub Actions; Nginx/infra | **NO COMMITIR todavía**; documento multifase y conflicto de usuario SSH |
| `scripts/backup.sh` | M | backup/restore | **NO COMMITIR todavía**; falta prueba real de backup/restore |
| `scripts/deploy.sh` | M | deploy; configuración de entorno; backup/restore; health/readiness/versionado | **NO COMMITIR todavía**; lógica entrelazada y no validada integralmente |
| `scripts/restore.sh` | M | backup/restore | **NO COMMITIR todavía**; operación destructiva no ejecutada y faltan guardas |
| `scripts/smoke.sh` | M | health/readiness/versionado | **NO COMMITIR todavía**; depende del contrato de versión y necesita retries/timeouts |
| `AGENTS.md` | ?? | memoria/documentación canónica | incluir en el commit documental canónico |
| `docs/ops/ARCHITECTURE_DECISIONS.md` | ?? | memoria/documentación canónica | incluir en el commit documental canónico |
| `docs/ops/CURRENT_DEPLOYMENT_AUDIT.md` | ?? | auditorías | incluir en commit de auditorías |
| `docs/ops/CURRENT_STATE.md` | ?? | memoria/documentación canónica | incluir en el commit documental canónico |
| `docs/ops/DEPENDENCY_SECURITY_TRIAGE.md` | ?? | auditorías | incluir como triage provisional; no afirmar cero vulnerabilidades |
| `docs/ops/DEPLOYMENT_MASTER_PLAN.md` | ?? | memoria/documentación canónica | incluir en el commit documental canónico |
| `docs/ops/DOCKER_IMAGE_AUDIT.md` | ?? | auditorías | incluir en commit de auditorías |
| `docs/ops/NEXT_TASK.md` | ?? | memoria/documentación canónica | **NO COMMITIR en su estado actual**; describe un bloqueo ya cerrado |
| `docs/ops/SESSION_HANDOFF.md` | ?? | memoria/documentación canónica | incluir en el commit documental canónico |
| `docs/ops/WORKTREE_RECONCILIATION.md` | ?? | memoria/documentación canónica | incluir en el commit documental canónico |
| `infra/nginx/finvault-http.conf.template` | ?? | Nginx/infra | **NO COMMITIR todavía**; falta render y `nginx -t` |
| `infra/nginx/finvault.conf.template` | ?? | Nginx/infra | **NO COMMITIR todavía**; falta render, TLS y prueba de proxy |
| `scripts/render-nginx.sh` | ?? | Nginx/infra | **NO COMMITIR todavía**; depende de las plantillas |
| `scripts/validate-env.sh` | ?? | configuración de entorno | **NO COMMITIR todavía**; falta matriz válida/inválida |
| `oracle/create-finvault.cmd` | ?? | Oracle/no relacionado | fuera de la secuencia; conservar sin tocar |
| `oracle/metadata.json` | ?? | Oracle/no relacionado | fuera de la secuencia; conservar sin tocar |

## Dependencias y separación segura

### `docker-compose.prod.yml`

No debe entrar completo en un solo commit. La separación exige staging manual
por patch (`git add -p` con edición del patch, o patches temporales revisados):

1. **Contrato de entorno**: `POSTGRES_*` obligatorios,
   `${FINVAULT_ENV_FILE:-.env.prod}`, `DATABASE_URL` y `REDIS_URL` obligatorios.
2. **Hardening de red**: `ports: !reset []` para PostgreSQL/Redis y
   `ports: !override` enlazados a `127.0.0.1` para API/web.
3. **Health/versionado**: healthcheck de PostgreSQL y
   `APP_VERSION: ${IMAGE_TAG:?...}`. La línea `APP_VERSION` no se debe preparar
   hasta resolver el contrato `/version` frente a `/build`.
4. **Same-origin web**: eliminación de `env_file` del servicio web y
   `NEXT_PUBLIC_API_URL: ''`. Debe viajar con la integración Nginx/web, no con
   el contrato base de secretos.

Los cambios 1, 3 y los puertos de API están próximos dentro del mismo hunk;
`git add -p` por sí solo puede no separarlos. Debe usarse la opción `e` y revisar
el patch resultante antes de preparar el índice.

### `docs/ops/deployment.md`

La reescritura mezcla cuatro fases. Separar por secciones:

- entorno y `.env.prod` con el contrato de entorno;
- preparación, bundle, SHA y rollback con deploy;
- GitHub environments/SSH/GHCR con GitHub Actions;
- Nginx, DNS y certificados con Nginx/infra.

Antes de cualquier commit hay que reconciliar el usuario operativo descrito
como `deploy` con el estado canónico actual: `ubuntu` en staging y `root` en
producción son transitorios. No se debe presentar `deploy` como ya existente.

### `scripts/deploy.sh`

El diff mezcla validación de entorno, Compose, verificación de digest, backup,
migraciones, smoke test, registro de SHA y rollback. Las funciones comparten
variables y orden de ejecución; partirlo ahora produciría commits no
ejecutables. Conservar el archivo completo sin preparar y reconstruir sus
cambios en la FASE que corresponda, en commits compilables y probables.

### Health/versionado

`env.ts`, `health.ts`, sus tests, `docker-compose.prod.yml`, `smoke.sh` y
`deploy.sh` forman una unidad de contrato. Existe ya un endpoint `/version`
basado en `GIT_SHA`, mientras el cambio pendiente añade `/build` basado en
`APP_VERSION`. No preparar ningún hunk hasta elegir una única fuente y adaptar
tests, Compose, smoke y deploy conjuntamente.

### Web same-origin y Nginx

`apps/web/src/lib/api.ts`, `apps/web/src/lib/realtime.tsx`, ambas plantillas
Nginx, `scripts/render-nginx.sh` y los hunks web/loopback de Compose dependen
entre sí. Son cambios funcionales no cubiertos por la validación del Dockerfile.

### Documentación dinámica

`NEXT_TASK.md` describe el healthcheck ya cerrado. Debe actualizarse solo cuando
se autorice el siguiente trabajo; no debe entrar obsoleto en el commit de
memoria. `CURRENT_STATE.md` y `SESSION_HANDOFF.md` sí reflejan la validación.

## Secuencia exacta propuesta

Solo los commits 1 a 3 están destinados a la reconciliación inmediata, y aun
ellos requieren autorización explícita. Los commits 4 en adelante son la cola
ordenada para fases posteriores y están **NO COMMITIR todavía**.

### 1. `docs(ops): record canonical deployment context`

Archivos:

- `AGENTS.md`
- `docs/ops/ARCHITECTURE_DECISIONS.md`
- `docs/ops/CURRENT_STATE.md`
- `docs/ops/DEPLOYMENT_MASTER_PLAN.md`
- `docs/ops/SESSION_HANDOFF.md`
- `docs/ops/WORKTREE_RECONCILIATION.md`

Excluir `NEXT_TASK.md` hasta reemplazar el objetivo ya finalizado.

Pruebas previas: revisar enlaces Markdown, buscar secretos/llaves privadas y
confirmar que hosts, dominios, rutas y decisiones coinciden entre documentos.
Dependencias: ninguna.

### 2. `docs(ops): add deployment and image audit records`

Archivos:

- `docs/ops/CURRENT_DEPLOYMENT_AUDIT.md`
- `docs/ops/DOCKER_IMAGE_AUDIT.md`
- `docs/ops/DEPENDENCY_SECURITY_TRIAGE.md`

Pruebas previas: cotejar comandos y resultados con `CURRENT_STATE.md`; dejar
explícito que el resultado de seguridad es provisional si no hubo respuesta
autoritaria del registro. Dependencia: commit 1.

### 3. `fix(web): bind standalone server to all container interfaces`

Archivo y hunk único:

```diff
 ENV NODE_ENV=production
 ENV PORT=3000
+ENV HOSTNAME=0.0.0.0
```

La normalización de newline final pertenece al mismo archivo y puede incluirse.

Pruebas previas: reconstruir `finvault-web:healthcheck-audit-20260810`; arrancar
contenedor temporal; comprobar bind `0.0.0.0:3000`; ejecutar el healthcheck de
producción sobre `127.0.0.1:3000`; esperar `healthy`; publicar únicamente
`127.0.0.1:3000:3000`; obtener HTTP 200 desde host; eliminar contenedor y tag.
Estas pruebas ya pasaron el 2026-08-10. Dependencias: ninguna funcional; se
ordena después de la memoria para conservar el contexto de auditoría.

### 4. `chore(config): define the VPS environment contract` — NO COMMITIR

Archivos/hunks: `.env.prod.example`, `scripts/validate-env.sh`, hunks de contrato
de entorno de `docker-compose.prod.yml` y sección de entorno de
`docs/ops/deployment.md`.

Pruebas: fixtures válidos e inválidos sin secretos; `bash -n`; validación de
variables requeridas/opcionales; `docker compose ... config` con valores de
prueba. Dependencia: commit 3; inicio explícito de FASE 1.

### 5. `feat(ops): restrict production services to internal and loopback networks` — NO COMMITIR

Archivos/hunks: exclusivamente `!reset []`, `!override` a `127.0.0.1` y
healthcheck PostgreSQL en `docker-compose.prod.yml`.

Pruebas: `docker compose config`; levantar stack temporal; verificar ausencia de
puertos públicos de PostgreSQL/Redis y acceso API/web solo por loopback;
healthchecks sanos. Dependencia: commit 4.

### 6. `feat(api): expose immutable build identity` — NO COMMITIR

Archivos/hunks: `apps/api/src/config/env.ts`, `apps/api/src/routes/health.ts`,
`apps/api/src/routes/health.test.ts`, `apps/api/src/test/env.ts`, línea de versión
en Compose y, una vez decidido el contrato, los hunks correspondientes de
`scripts/smoke.sh`. Antes debe sustituirse la implementación duplicada por una
sola fuente (`GIT_SHA` o `APP_VERSION`) y un solo contrato de endpoint.

Pruebas: tests de rutas, typecheck, build API, imagen Docker con SHA de prueba,
respuesta exacta del endpoint y fallo del smoke con SHA distinta. Dependencia:
commits 4 y 5.

### 7. `feat(ops): add validated atomic database backups` — NO COMMITIR

Archivos/hunks: `scripts/backup.sh` y secciones de creación/retención de
`docs/ops/backups.md`.

Pruebas: `bash -n`; backup contra PostgreSQL temporal con datos de prueba;
`gzip -t`; comprobar publicación atómica, retención y fallo limpio; no usar
bases reales. Dependencia: commit 5.

### 8. `feat(ops): guard database restore operations` — NO COMMITIR

Archivos/hunks: `scripts/restore.sh` y secciones de restauración de
`docs/ops/backups.md`. Añadir antes confirmación explícita, identificación del
destino y checksum/metadata según el master plan.

Pruebas: `bash -n`; restauración únicamente contra PostgreSQL temporal; comparar
datos; verificar rechazo de gzip corrupto y cancelación. Dependencia: commit 7.

### 9. `feat(ops): verify deployment readiness and build identity` — NO COMMITIR

Archivos: resto de `scripts/smoke.sh` tras el commit 6. Añadir retries, timeouts
y respuestas esperadas antes de prepararlo.

Pruebas: servidor temporal con respuestas sanas, transitorias, erróneas y
timeout; validar códigos permitidos y SHA. Dependencia: commit 6.

### 10. `feat(ops): add nginx reverse proxy configuration` — NO COMMITIR

Archivos/hunks: `infra/nginx/finvault-http.conf.template`,
`infra/nginx/finvault.conf.template`, `scripts/render-nginx.sh`, hunks same-origin
y loopback de `docker-compose.prod.yml`, y sección Nginx de
`docs/ops/deployment.md`.

Pruebas: render con dominios staging de prueba; `nginx -t` en contenedor
temporal; proxy HTTP/API/Socket.IO; confirmar que métricas y servicios internos
no quedan públicos. Dependencias: commits 5 y 6.

### 11. `feat(web): route production clients through the same-origin proxy` — NO COMMITIR

Archivos: `apps/web/src/lib/api.ts`, `apps/web/src/lib/realtime.tsx` y hunk web
de `docker-compose.prod.yml` que elimina secretos y deja la URL pública vacía.

Pruebas: tests/unit build web, imagen Docker, navegación y autenticación contra
Nginx temporal, Socket.IO y Playwright same-origin. Dependencia: commit 10.

### 12. `feat(ops): deploy immutable images with verified rollback` — NO COMMITIR

Archivos/hunks: `scripts/deploy.sh` y secciones deploy/rollback de
`docs/ops/deployment.md`. Reconstruir el diff por pasos; no preparar el archivo
entrelazado actual.

Pruebas: `bash -n`/ShellCheck; simulación local con tags SHA y digest; primer
deploy, migración, fallo de health, rollback y persistencia atómica de
`.deployed_sha`; nunca contra VPS o BD real. Dependencias: commits 4 a 11.

### 13. `ci(deploy): promote immutable images through staging` — NO COMMITIR

Archivos/hunks: `.github/workflows/deploy.yml` y sección GitHub Actions/SSH de
`docs/ops/deployment.md`.

Pruebas: parser/linter de Actions; revisión de permisos GHCR; verificar que
`workflow_run.head_sha` gobierna checkout, tags y promoción; ambientes staging
y production; known_hosts sin `ssh-keyscan` dinámico ni
`StrictHostKeyChecking=no`; prueba con mocks o runner sin despliegue. Reconciliar
si `SSH_HOST`/`SSH_USER` son Secrets o Variables y los usuarios transitorios.
Dependencia: commit 12.

### 14. `docs(ops): document the validated VPS deployment flow` — NO COMMITIR

Archivos: `README.md`, secciones restantes de `docs/ops/deployment.md` y un
`docs/ops/NEXT_TASK.md` actualizado en una tarea autorizada.

Pruebas: enlaces, comandos, coherencia con ADR y con el pipeline ya validado;
no afirmar readiness antes de pruebas reales autorizadas. Dependencia: commit
13.

## Cambios fuera de la secuencia

- Todo `oracle/`: no relacionado y pendiente de revisión independiente.
- Cualquier `.env.prod`, clave SSH, token GHCR o secreto real: no aparece en el
  inventario y nunca debe prepararse.
- `NEXT_TASK.md` actual: conservar sin borrar, pero no preparar hasta actualizar
  el objetivo cerrado.
- Commits 4 a 14: conservar en el worktree; no preparar hasta abrir y validar su
  fase explícitamente.

## Riesgos restantes

1. El worktree mezcla muchas fases; un `git add .` produciría un commit no
   reproducible y debe evitarse.
2. Los archivos multifase requieren edición de patch; una selección por archivo
   no basta.
3. `/build`/`APP_VERSION` duplica `/version`/`GIT_SHA` y puede hacer que smoke y
   rollback validen identidades distintas.
4. El workflow depende de scripts, Compose e infraestructura aún no validados y
   contiene decisiones pendientes sobre Secrets frente a Variables y usuarios
   SSH.
5. Backup/restore no tiene todavía una prueba completa ni todas las guardas; no
   debe tocar una base real.
6. Nginx no ha pasado `nginx -t` ni pruebas de proxy/TLS; los cambios web
   same-origin son funcionales.
7. El triage de dependencias no es autoritativo si `npm audit` no obtuvo una
   respuesta completa del registro.
8. Una imagen con tag SHA construida desde este worktree sucio no representa
   exactamente un commit y no debe publicarse.

## Siguiente acción exacta

Tras autorización explícita, preparar **solo** los archivos del commit 1 con
`git add -- <lista explícita>`, revisar `git diff --cached`, y detenerse para
aprobación antes de ejecutar el commit. No usar `git add .`. Después repetir la
revisión para el commit 2 y, finalmente, preparar únicamente el hunk de
`apps/web/Dockerfile` para el commit 3. No iniciar el commit 4 ni la FASE 1.
