#!/usr/bin/env bash
# Backup de PostgreSQL con pg_dump, compresión y retención.
#
# Variables:
#   DATABASE_URL      conexión a la BD (requerida en modo host)
#   BACKUP_CONTAINER  contenedor PostgreSQL; ejecuta pg_dump en él
#   BACKUP_DIR        destino local (def. ./backups)
#   RETENTION_DAYS    días a conservar (def. 30)
#   S3_BUCKET         si está definido, sube el backup a S3
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
STAMP="$(date +%Y%m%d_%H%M%S)"
FILE="$BACKUP_DIR/finvault_$STAMP.sql.gz"
TEMP_FILE="$FILE.tmp"

mkdir -p "$BACKUP_DIR"
trap 'rm -f "$TEMP_FILE"' EXIT
echo "▶ Backup → $FILE"

# --no-owner / --clean permiten restaurar el dump en otra instancia.
if [ -n "${BACKUP_CONTAINER:-}" ]; then
  # Las credenciales se leen dentro del contenedor para respetar .env.prod sin
  # cargar el archivo de secretos en el shell del host.
  docker exec "$BACKUP_CONTAINER" sh -c \
    'exec pg_dump --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --no-owner --clean --if-exists' \
    | gzip > "$TEMP_FILE"
else
  : "${DATABASE_URL:?Falta DATABASE_URL o BACKUP_CONTAINER}"
  pg_dump "$DATABASE_URL" --no-owner --clean --if-exists | gzip > "$TEMP_FILE"
fi

# No publicar ni subir un archivo parcial o corrupto.
gzip -t "$TEMP_FILE"
mv "$TEMP_FILE" "$FILE"
echo "  integridad: OK"
echo "  tamaño: $(du -h "$FILE" | cut -f1)"

if [ -n "${S3_BUCKET:-}" ]; then
  aws s3 cp "$FILE" "s3://$S3_BUCKET/postgres/"
  echo "  subido a s3://$S3_BUCKET/postgres/"
fi

find "$BACKUP_DIR" -name 'finvault_*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
echo "✅ Backup completado (retención ${RETENTION_DAYS}d)"
printf 'BACKUP_FILE=%s\n' "$FILE"
