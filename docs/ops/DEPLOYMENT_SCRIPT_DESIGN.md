# FinVault — Deployment Script Design

## Alcance y contrato CLI

El despliegue mantiene la interfaz usada por GitHub Actions:

```bash
./scripts/deploy.sh <staging|production> <git_sha>
```

`git_sha` debe contener exactamente 40 caracteres hexadecimales minúsculos. El
script exporta ese valor como `IMAGE_TAG`; Compose no puede recurrir a `latest`.

El script no despliega por digest. Tras el pull registra si Docker dispone de
`RepoDigests`, que aportan evidencia local del contenido descargado, pero
Compose sigue seleccionando las imágenes mediante el tag SHA.

## Fases y orden

1. `bootstrap`: argumentos, entorno permitido y formato del SHA.
2. `preflight`: herramientas, lock, `.env.prod`, `validate-env.sh`, resolución
   de Compose, referencias de imagen y espacio libre.
3. `pull`: descarga de las imágenes API/web del SHA exacto.
4. `startup-data`: inicio y espera de health de PostgreSQL y Redis.
5. `backup`: consumo de `BACKUP_FILE=<ruta>` y comprobación del `.sql.gz` con
   `gzip -t`.
6. `migration`: `prisma migrate deploy` en un contenedor one-off de API.
7. `startup-application`: sustitución de los contenedores API/web.
8. `health`: espera configurable del endpoint de salud.
9. `smoke`: ejecución de `scripts/smoke.sh`.
10. `finalize`: escritura atómica de `.deployed_sha`.

Cada log incluye timestamp UTC y fase. El script usa `set -euo pipefail`, no usa
`set -x` y no carga ni imprime secretos del archivo de entorno.

## Preflight

Antes de tocar contenedores se exige:

- entorno `staging` o `production`;
- SHA válido;
- herramientas y scripts auxiliares disponibles;
- `.env.prod` presente y válido;
- `docker compose config` válido con `IMAGE_TAG` igual al SHA solicitado;
- exactamente dos imágenes GHCR, API y web, terminadas en el SHA solicitado;
- espacio libre igual o superior a `MIN_FREE_MB`.

El umbral predeterminado es 1024 MiB. Puede reducirse o aumentarse según el VPS,
pero debe ser un entero no negativo.

## Lock local

`.deploy.lock` se crea atómicamente con `mkdir` y contiene el PID. Un segundo
deploy falla mientras ese PID siga activo. Si el proceso murió, la siguiente
ejecución retira el lock huérfano y continúa. El trap de salida elimina el lock
y los archivos de estado temporales; nunca inicia un rollback.

Este lock protege un VPS concreto y no sustituye la concurrencia de GitHub
Actions.

## Backup y migraciones

`scripts/backup.sh` se ejecuta antes de migrar. El deploy exige exactamente una
línea `BACKUP_FILE=<ruta>`, comprueba que sea un archivo y repite `gzip -t`. No
necesita `pg_dump` en el host porque el backup lo ejecuta dentro del contenedor
de PostgreSQL.

Si la migración falla:

- se conserva el backup;
- no se levanta la nueva aplicación;
- `.deployed_sha` no cambia;
- no se ejecuta downgrade ni restauración automática.

Una migración aplicada puede no ser compatible con la imagen anterior. Por eso
rollback de contenedores no equivale a rollback del esquema y las migraciones
deben ser compatibles hacia atrás.

## Health, smoke y rollback

Health solo comprueba `HEALTH_URL`; readiness y demás endpoints pertenecen al
smoke test. Los reintentos usan `HEALTH_RETRIES` y `HEALTH_INTERVAL`.

Se intenta rollback únicamente si API/web ya se intentaron sustituir y existe
un SHA anterior válido. El rollback:

1. descarga API/web del SHA anterior;
2. recrea solo esos contenedores;
3. espera health;
4. ejecuta smoke;
5. no ejecuta migraciones ni restaura la base.

Un rollback sano deja `.deployed_sha` con el SHA anterior. Si falla, el script
termina con código 80 y solicita intervención manual.

En el primer despliegue no existe SHA anterior. Un fallo posterior al startup se
registra explícitamente y no intenta un rollback ficticio.

## Estado desplegado

`.deployed_sha` se acepta solo si contiene una única línea con un SHA válido. Se
actualiza mediante archivo temporal y `mv` únicamente después de health y smoke
correctos. Un pull, backup, migración, startup, health o smoke fallido nunca lo
actualiza.

## Variables configurables

| Variable | Default | Propósito |
|---|---|---|
| `ENV_FILE` | `.env.prod` | Archivo de entorno. |
| `DEPLOY_STATE_FILE` | `.deployed_sha` | Estado del último deploy sano. |
| `DEPLOY_LOCK_DIR` | `.deploy.lock` | Lock local. |
| `COMPOSE_PROJECT_NAME` | `finvault` | Proyecto Compose. |
| `BACKUP_DIR` | `../backups` | Destino de backups. |
| `BACKUP_CONTAINER` | `finvault-postgres` | Contenedor que ejecuta `pg_dump`. |
| `HEALTH_URL` | `http://127.0.0.1:3001/health` | Endpoint de health. |
| `SMOKE_URL` | `http://127.0.0.1:3001` | Base URL de smoke. |
| `HEALTH_RETRIES` | `30` | Número de intentos. |
| `HEALTH_INTERVAL` | `2` | Segundos entre intentos. |
| `MIN_FREE_MB` | `1024` | Espacio libre mínimo. |

## Códigos de salida

| Código | Significado |
|---:|---|
| `2` | Argumentos, entorno o SHA inválidos. |
| `10` | Preflight fallido. |
| `20` | Pull fallido. |
| `30` | Backup ausente, corrupto o fallido. |
| `40` | Migración fallida. |
| `50` | Startup de datos o aplicación fallido. |
| `60` | Health fallido; rollback sano si existía versión anterior. |
| `70` | Smoke fallido; rollback sano si existía versión anterior. |
| `80` | Rollback fallido. |

Un rollback exitoso conserva el código de la fase original para que CI no trate
el despliegue fallido como éxito.
