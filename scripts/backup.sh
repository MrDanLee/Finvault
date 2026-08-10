#!/usr/bin/env bash
# Backup verificable de PostgreSQL con pg_dump, compresión y retención.
#
# Variables:
#   DATABASE_URL      conexión a la BD (requerida en modo host)
#   BACKUP_CONTAINER  contenedor PostgreSQL; ejecuta pg_dump en él
#   BACKUP_DIR        destino local (def. ./backups)
#   RETENTION_DAYS    días a conservar (def. 30)
#   BACKUP_ENVIRONMENT entorno registrado en metadatos (def. unspecified)
#   BACKUP_LOCK_FILE  lock local (def. BACKUP_DIR/.backup.lock)
#   S3_BUCKET         si está definido, sube el backup a S3
set -euo pipefail

readonly EXIT_CONFIG=2
readonly EXIT_BACKUP=3
readonly EXIT_S3=4
readonly EXIT_LOCK=5

umask 077
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
BACKUP_ENVIRONMENT="${BACKUP_ENVIRONMENT:-unspecified}"
BACKUP_LOCK_FILE="${BACKUP_LOCK_FILE:-$BACKUP_DIR/.backup.lock}"

[[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] || { echo "RETENTION_DAYS debe ser un entero no negativo" >&2; exit "$EXIT_CONFIG"; }
[[ "$BACKUP_ENVIRONMENT" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "BACKUP_ENVIRONMENT contiene caracteres no válidos" >&2; exit "$EXIT_CONFIG"; }

for tool in awk basename date find flock gzip hostname mv rm sha256sum wc; do
  command -v "$tool" >/dev/null 2>&1 || { echo "Herramienta requerida no disponible: $tool" >&2; exit "$EXIT_CONFIG"; }
done

mkdir -p "$BACKUP_DIR"

exec 9>"$BACKUP_LOCK_FILE"
if ! flock -n 9; then
  echo "Ya existe un backup activo para $BACKUP_DIR" >&2
  exit "$EXIT_LOCK"
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
CREATED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
FILE="$BACKUP_DIR/finvault_${STAMP}_$$.sql.gz"
CHECKSUM_FILE="$FILE.sha256"
METADATA_FILE="$FILE.metadata"
TEMP_FILE="$FILE.tmp"
TEMP_CHECKSUM="$CHECKSUM_FILE.tmp"
TEMP_METADATA="$METADATA_FILE.tmp"

cleanup() {
  rm -f -- "$TEMP_FILE" "$TEMP_CHECKSUM" "$TEMP_METADATA"
}
trap cleanup EXIT INT TERM

echo "▶ Backup → $FILE"

# --no-owner / --clean permiten restaurar el dump en otra instancia.
if [ -n "${BACKUP_CONTAINER:-}" ]; then
  command -v docker >/dev/null 2>&1 || { echo "docker no está disponible" >&2; exit "$EXIT_CONFIG"; }
  # Las credenciales se leen dentro del contenedor para respetar .env.prod sin
  # cargar el archivo de secretos en el shell del host.
  if ! docker exec "$BACKUP_CONTAINER" sh -c \
    'exec pg_dump --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --no-owner --clean --if-exists' \
    | gzip >"$TEMP_FILE"; then
    echo "pg_dump o compresión fallaron" >&2
    exit "$EXIT_BACKUP"
  fi
else
  : "${DATABASE_URL:?Falta DATABASE_URL o BACKUP_CONTAINER}"
  command -v pg_dump >/dev/null 2>&1 || { echo "pg_dump no está disponible" >&2; exit "$EXIT_CONFIG"; }
  if ! pg_dump "$DATABASE_URL" --no-owner --clean --if-exists | gzip >"$TEMP_FILE"; then
    echo "pg_dump o compresión fallaron" >&2
    exit "$EXIT_BACKUP"
  fi
fi

# No publicar ni subir un archivo parcial o corrupto.
if ! gzip -t "$TEMP_FILE"; then
  echo "El backup temporal no supera gzip -t" >&2
  exit "$EXIT_BACKUP"
fi
mv -- "$TEMP_FILE" "$FILE"

CHECKSUM="$(sha256sum "$FILE" | awk '{ print $1 }')"
SIZE_BYTES="$(wc -c <"$FILE" | awk '{ print $1 }')"
HOST_NAME="$(hostname)"
BACKUP_NAME="$(basename "$FILE")"

printf '%s  %s\n' "$CHECKSUM" "$BACKUP_NAME" >"$TEMP_CHECKSUM"
{
  printf 'timestamp_utc=%s\n' "$CREATED_AT"
  printf 'hostname=%s\n' "$HOST_NAME"
  printf 'environment=%s\n' "$BACKUP_ENVIRONMENT"
  printf 'size_bytes=%s\n' "$SIZE_BYTES"
  printf 'sha256=%s\n' "$CHECKSUM"
  printf 'backup_file=%s\n' "$BACKUP_NAME"
} >"$TEMP_METADATA"
mv -- "$TEMP_CHECKSUM" "$CHECKSUM_FILE"
mv -- "$TEMP_METADATA" "$METADATA_FILE"

echo "  integridad: OK"
echo "  tamaño: ${SIZE_BYTES} bytes"
echo "  sha256: $CHECKSUM"

if [ -n "${S3_BUCKET:-}" ]; then
  command -v aws >/dev/null 2>&1 || { echo "aws no está disponible; el backup local se conserva en $FILE" >&2; exit "$EXIT_S3"; }
  S3_PREFIX="s3://$S3_BUCKET/postgres"
  if ! aws s3 cp "$FILE" "$S3_PREFIX/$BACKUP_NAME" ||
     ! aws s3 cp "$CHECKSUM_FILE" "$S3_PREFIX/$(basename "$CHECKSUM_FILE")" ||
     ! aws s3 cp "$METADATA_FILE" "$S3_PREFIX/$(basename "$METADATA_FILE")"; then
    echo "La subida S3 falló; el backup local válido se conserva en $FILE" >&2
    exit "$EXIT_S3"
  fi
  echo "  subido a $S3_PREFIX/"
fi

find "$BACKUP_DIR" -type f \( -name 'finvault_*.sql.gz' -o -name 'finvault_*.sql.gz.sha256' -o -name 'finvault_*.sql.gz.metadata' \) -mtime +"$RETENTION_DAYS" -delete
echo "✅ Backup completado (retención ${RETENTION_DAYS}d)"
printf 'BACKUP_FILE=%s\n' "$FILE"
