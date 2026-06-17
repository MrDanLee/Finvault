#!/usr/bin/env bash
# Backup de PostgreSQL con pg_dump, compresión y retención.
#
# Pensado para ejecutarse por cron cada 6h:
#   0 */6 * * *  /app/scripts/backup.sh >> /var/log/finvault-backup.log 2>&1
#
# Variables:
#   DATABASE_URL   conexión a la BD (requerida)
#   BACKUP_DIR     destino local (def. ./backups)
#   RETENTION_DAYS días a conservar (def. 30)
#   S3_BUCKET      si está, sube el backup a S3 (almacenamiento externo)
set -euo pipefail

: "${DATABASE_URL:?Falta DATABASE_URL}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
STAMP="$(date +%Y%m%d_%H%M%S)"
FILE="$BACKUP_DIR/finvault_$STAMP.sql.gz"

mkdir -p "$BACKUP_DIR"
echo "▶ Backup → $FILE"

# --no-owner / --clean para un dump restaurable en cualquier instancia.
pg_dump "$DATABASE_URL" --no-owner --clean --if-exists | gzip > "$FILE"
echo "  tamaño: $(du -h "$FILE" | cut -f1)"

# Almacenamiento externo (un backup en el mismo disco no es un backup).
if [ -n "${S3_BUCKET:-}" ]; then
  aws s3 cp "$FILE" "s3://$S3_BUCKET/postgres/"
  echo "  subido a s3://$S3_BUCKET/postgres/"
fi

# Retención: borra backups locales más antiguos que RETENTION_DAYS.
find "$BACKUP_DIR" -name 'finvault_*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
echo "✅ Backup completado (retención ${RETENTION_DAYS}d)"
