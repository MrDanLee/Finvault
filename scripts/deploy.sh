#!/usr/bin/env bash
# Despliega un SHA exacto en staging o producción.
# Uso: ./scripts/deploy.sh <staging|production> <git_sha>
set -euo pipefail

readonly EXIT_USAGE=2
readonly EXIT_PREFLIGHT=10
readonly EXIT_PULL=20
readonly EXIT_BACKUP=30
readonly EXIT_MIGRATION=40
readonly EXIT_STARTUP=50
readonly EXIT_HEALTH=60
readonly EXIT_SMOKE=70
readonly EXIT_ROLLBACK=80

PHASE="bootstrap"
LOCK_ACQUIRED=0
STATE_TEMP=""

log() {
  printf '%s [%s] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$PHASE" "$*"
}

fail() {
  local code="$1"
  shift
  log "ERROR: $*"
  exit "$code"
}

cleanup() {
  local exit_code=$?
  [ -z "$STATE_TEMP" ] || rm -f -- "$STATE_TEMP"
  if [ "$LOCK_ACQUIRED" -eq 1 ]; then
    rm -f -- "$DEPLOY_LOCK_DIR/pid"
    rmdir -- "$DEPLOY_LOCK_DIR" 2>/dev/null || true
  fi
  exit "$exit_code"
}
trap cleanup EXIT INT TERM

if [ "$#" -ne 2 ]; then
  fail "$EXIT_USAGE" "Uso: $0 <staging|production> <git_sha>"
fi

ENVIRONMENT="$1"
REQUESTED_SHA="$2"

if [ "$ENVIRONMENT" != "staging" ] && [ "$ENVIRONMENT" != "production" ]; then
  fail "$EXIT_USAGE" "Entorno no válido: $ENVIRONMENT"
fi
if [[ ! "$REQUESTED_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  fail "$EXIT_USAGE" "El git_sha debe contener exactamente 40 caracteres hexadecimales minúsculos"
fi

ENV_FILE="${ENV_FILE:-.env.prod}"
DEPLOY_STATE_FILE="${DEPLOY_STATE_FILE:-.deployed_sha}"
DEPLOY_LOCK_DIR="${DEPLOY_LOCK_DIR:-.deploy.lock}"
BACKUP_DIR="${BACKUP_DIR:-../backups}"
BACKUP_CONTAINER="${BACKUP_CONTAINER:-finvault-postgres}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3001/health}"
SMOKE_URL="${SMOKE_URL:-http://127.0.0.1:3001}"
HEALTH_RETRIES="${HEALTH_RETRIES:-30}"
HEALTH_INTERVAL="${HEALTH_INTERVAL:-2}"
MIN_FREE_MB="${MIN_FREE_MB:-1024}"
COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-finvault}"

export FINVAULT_ENV_FILE="$ENV_FILE"
export IMAGE_TAG="$REQUESTED_SHA"

COMPOSE=(
  docker compose
  --project-name "$COMPOSE_PROJECT_NAME"
  --env-file "$ENV_FILE"
  -f docker-compose.yml
  -f docker-compose.prod.yml
  --profile full
)

require_positive_integer() {
  local name="$1" value="$2"
  [[ "$value" =~ ^[1-9][0-9]*$ ]] || fail "$EXIT_PREFLIGHT" "$name debe ser un entero positivo"
}

require_nonnegative_integer() {
  local name="$1" value="$2"
  [[ "$value" =~ ^[0-9]+$ ]] || fail "$EXIT_PREFLIGHT" "$name debe ser un entero no negativo"
}

PHASE="preflight"
for tool in bash docker curl date df awk gzip mkdir mv rm rmdir seq sleep; do
  command -v "$tool" >/dev/null 2>&1 || fail "$EXIT_PREFLIGHT" "Herramienta requerida no disponible: $tool"
done
docker compose version >/dev/null 2>&1 || fail "$EXIT_PREFLIGHT" "docker compose no está disponible"

for script in scripts/validate-env.sh scripts/backup.sh scripts/smoke.sh; do
  [ -r "$script" ] || fail "$EXIT_PREFLIGHT" "Script auxiliar no legible: $script"
done

require_positive_integer HEALTH_RETRIES "$HEALTH_RETRIES"
require_positive_integer HEALTH_INTERVAL "$HEALTH_INTERVAL"
require_nonnegative_integer MIN_FREE_MB "$MIN_FREE_MB"

if ! mkdir -- "$DEPLOY_LOCK_DIR" 2>/dev/null; then
  lock_pid="$(awk 'NR == 1 { print; exit }' "$DEPLOY_LOCK_DIR/pid" 2>/dev/null || true)"
  if [[ "$lock_pid" =~ ^[1-9][0-9]*$ ]] && kill -0 "$lock_pid" 2>/dev/null; then
    fail "$EXIT_PREFLIGHT" "Ya existe un deploy activo con PID $lock_pid"
  fi
  log "Retirando lock huérfano: $DEPLOY_LOCK_DIR"
  rm -f -- "$DEPLOY_LOCK_DIR/pid"
  rmdir -- "$DEPLOY_LOCK_DIR" 2>/dev/null || fail "$EXIT_PREFLIGHT" "No se pudo retirar el lock huérfano"
  mkdir -- "$DEPLOY_LOCK_DIR" || fail "$EXIT_PREFLIGHT" "No se pudo adquirir el lock de deploy"
fi
LOCK_ACQUIRED=1
printf '%s\n' "$$" >"$DEPLOY_LOCK_DIR/pid"

[ -f "$ENV_FILE" ] || fail "$EXIT_PREFLIGHT" "No existe el archivo de entorno: $ENV_FILE"
if ! bash scripts/validate-env.sh "$ENV_FILE"; then
  fail "$EXIT_PREFLIGHT" "El contrato de entorno no es válido"
fi
if ! "${COMPOSE[@]}" config --quiet; then
  fail "$EXIT_PREFLIGHT" "La configuración Compose no es válida"
fi

mapfile -t REQUESTED_IMAGES < <("${COMPOSE[@]}" config --images)
image_count=0
for image in "${REQUESTED_IMAGES[@]}"; do
  case "$image" in
    ghcr.io/*-api:"$REQUESTED_SHA" | ghcr.io/*-web:"$REQUESTED_SHA")
      image_count=$((image_count + 1))
      ;;
    ghcr.io/*)
      fail "$EXIT_PREFLIGHT" "Referencia de imagen no ligada al SHA solicitado: $image"
      ;;
  esac
done
[ "$image_count" -eq 2 ] || fail "$EXIT_PREFLIGHT" "Compose debe resolver exactamente las imágenes API y web del SHA solicitado"

free_mb="$(df -Pk . | awk 'NR == 2 { print int($4 / 1024); exit }')"
[[ "$free_mb" =~ ^[0-9]+$ ]] || fail "$EXIT_PREFLIGHT" "No se pudo calcular el espacio libre"
if [ "$free_mb" -lt "$MIN_FREE_MB" ]; then
  fail "$EXIT_PREFLIGHT" "Espacio insuficiente: ${free_mb} MiB libres; mínimo ${MIN_FREE_MB} MiB"
fi
log "Preflight correcto: SHA=$REQUESTED_SHA, espacio_libre=${free_mb}MiB"

PREVIOUS_SHA=""
if [ -e "$DEPLOY_STATE_FILE" ]; then
  [ -f "$DEPLOY_STATE_FILE" ] || fail "$EXIT_PREFLIGHT" "$DEPLOY_STATE_FILE no es un archivo regular"
  IFS= read -r PREVIOUS_SHA <"$DEPLOY_STATE_FILE" || true
  [[ "$PREVIOUS_SHA" =~ ^[0-9a-f]{40}$ ]] || fail "$EXIT_PREFLIGHT" "$DEPLOY_STATE_FILE contiene un SHA inválido"
  extra_state="$(awk 'NR > 1 && NF { print; exit }' "$DEPLOY_STATE_FILE")"
  [ -z "$extra_state" ] || fail "$EXIT_PREFLIGHT" "$DEPLOY_STATE_FILE contiene datos adicionales"
  log "Versión anterior registrada: $PREVIOUS_SHA"
else
  log "Primer despliegue: no existe una versión anterior registrada"
fi

inspect_pulled_images() {
  local image repo_digests
  for image in "${REQUESTED_IMAGES[@]}"; do
    case "$image" in
      ghcr.io/*)
        repo_digests="$(docker image inspect --format '{{json .RepoDigests}}' "$image" 2>/dev/null || true)"
        if [ -n "$repo_digests" ] && [ "$repo_digests" != "[]" ]; then
          log "Imagen descargada con RepoDigests disponibles: $image"
        else
          log "ADVERTENCIA: $image no expone RepoDigests locales; el despliegue sigue seleccionando el tag SHA, no un digest"
        fi
        ;;
    esac
  done
}

wait_for_health() {
  local attempt
  for attempt in $(seq 1 "$HEALTH_RETRIES"); do
    if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
      log "Health correcto en intento $attempt/$HEALTH_RETRIES"
      return 0
    fi
    [ "$attempt" -eq "$HEALTH_RETRIES" ] || sleep "$HEALTH_INTERVAL"
  done
  return 1
}

rollback_application() {
  [ -n "$PREVIOUS_SHA" ] || return 1
  PHASE="rollback"
  log "Intentando rollback de contenedores a $PREVIOUS_SHA"
  log "El rollback de imágenes no revierte ni restaura el esquema de base de datos"
  export IMAGE_TAG="$PREVIOUS_SHA"
  if ! "${COMPOSE[@]}" pull api web; then
    log "ERROR: no se pudieron descargar las imágenes anteriores"
    return 1
  fi
  if ! "${COMPOSE[@]}" up -d api web; then
    log "ERROR: no se pudieron restaurar los contenedores anteriores"
    return 1
  fi
  if ! wait_for_health; then
    log "ERROR: health falló después del rollback"
    return 1
  fi
  if ! EXPECTED_SHA="$PREVIOUS_SHA" bash scripts/smoke.sh "$SMOKE_URL"; then
    log "ERROR: smoke falló después del rollback"
    return 1
  fi
  log "Rollback de aplicación completado: $PREVIOUS_SHA"
  return 0
}

post_start_failure() {
  local phase="$1" original_code="$2" message="$3"
  PHASE="$phase"
  log "ERROR: $message"
  if [ -z "$PREVIOUS_SHA" ]; then
    log "No se intenta rollback: es el primer despliegue y no existe SHA previo"
    exit "$original_code"
  fi
  if rollback_application; then
    log "El rollback de aplicación tuvo éxito; $DEPLOY_STATE_FILE conserva $PREVIOUS_SHA"
    exit "$original_code"
  fi
  PHASE="rollback"
  log "ERROR: el rollback de aplicación falló; se requiere intervención manual"
  exit "$EXIT_ROLLBACK"
}

PHASE="pull"
log "Descargando imágenes exactas para $REQUESTED_SHA"
if ! "${COMPOSE[@]}" pull api web; then
  fail "$EXIT_PULL" "No se pudieron descargar las imágenes exactas"
fi
inspect_pulled_images

PHASE="startup-data"
if ! "${COMPOSE[@]}" up -d --wait postgres redis; then
  fail "$EXIT_STARTUP" "No se pudieron iniciar PostgreSQL y Redis"
fi

PHASE="backup"
mkdir -p -- "$BACKUP_DIR"
if ! backup_output="$(BACKUP_ENVIRONMENT="$ENVIRONMENT" BACKUP_CONTAINER="$BACKUP_CONTAINER" BACKUP_DIR="$BACKUP_DIR" bash scripts/backup.sh)"; then
  fail "$EXIT_BACKUP" "El backup previo a migraciones falló"
fi
mapfile -t backup_paths < <(printf '%s\n' "$backup_output" | awk '/^BACKUP_FILE=/ { sub(/^BACKUP_FILE=/, ""); print }')
[ "${#backup_paths[@]}" -eq 1 ] || fail "$EXIT_BACKUP" "backup.sh debe devolver exactamente una línea BACKUP_FILE=<ruta>"
BACKUP_FILE="${backup_paths[0]}"
[ -n "$BACKUP_FILE" ] && [ -f "$BACKUP_FILE" ] || fail "$EXIT_BACKUP" "backup.sh devolvió una ruta inexistente: $BACKUP_FILE"
if ! gzip -t -- "$BACKUP_FILE"; then
  fail "$EXIT_BACKUP" "El backup generado no supera gzip -t: $BACKUP_FILE"
fi
log "Backup previo validado: $BACKUP_FILE"

PHASE="migration"
if ! "${COMPOSE[@]}" run --rm api npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma; then
  log "ERROR: migración fallida; se conserva el backup $BACKUP_FILE"
  log "No se levanta la nueva aplicación y no se intenta downgrade ni restauración automática"
  exit "$EXIT_MIGRATION"
fi

PHASE="startup-application"
if ! "${COMPOSE[@]}" up -d api web; then
  post_start_failure "startup" "$EXIT_STARTUP" "No se pudo levantar la nueva aplicación"
fi

PHASE="health"
if ! wait_for_health; then
  post_start_failure "health" "$EXIT_HEALTH" "La nueva aplicación no alcanzó health"
fi

PHASE="smoke"
if ! EXPECTED_SHA="$REQUESTED_SHA" bash scripts/smoke.sh "$SMOKE_URL"; then
  post_start_failure "smoke" "$EXIT_SMOKE" "Los smoke tests de la nueva aplicación fallaron"
fi

PHASE="finalize"
STATE_TEMP="${DEPLOY_STATE_FILE}.tmp.$$"
umask 077
printf '%s\n' "$REQUESTED_SHA" >"$STATE_TEMP"
mv -f -- "$STATE_TEMP" "$DEPLOY_STATE_FILE"
STATE_TEMP=""
log "Deploy completado y estado actualizado atómicamente: $REQUESTED_SHA"
