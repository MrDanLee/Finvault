#!/usr/bin/env bash
# Restauración explícita de un backup de PostgreSQL.
# Uso:
#   RESTORE_CONTAINER=postgres-temporal ./scripts/restore.sh --confirm-restore <archivo.sql.gz>
#   DATABASE_URL=postgresql://... ./scripts/restore.sh --confirm-restore <archivo.sql.gz>
#
# ⚠️ Sobrescribe el contenido de la BD destino. Probar SIEMPRE en staging.
set -euo pipefail

readonly EXIT_USAGE=2
readonly EXIT_INTEGRITY=3
readonly EXIT_CHECKSUM=4
readonly EXIT_RESTORE=5

if [ "$#" -ne 2 ] || [ "$1" != "--confirm-restore" ]; then
  echo "Uso: RESTORE_CONTAINER=<contenedor> $0 --confirm-restore <archivo.sql.gz>" >&2
  echo "  o: DATABASE_URL=<url> $0 --confirm-restore <archivo.sql.gz>" >&2
  exit "$EXIT_USAGE"
fi

FILE="$2"
[ -f "$FILE" ] || { echo "No existe el backup: $FILE" >&2; exit "$EXIT_USAGE"; }

if [ -n "${RESTORE_CONTAINER:-}" ] && [ -n "${DATABASE_URL:-}" ]; then
  echo "Define solo RESTORE_CONTAINER o DATABASE_URL, no ambos" >&2
  exit "$EXIT_USAGE"
fi
if [ -z "${RESTORE_CONTAINER:-}" ] && [ -z "${DATABASE_URL:-}" ]; then
  echo "Debes definir explícitamente RESTORE_CONTAINER o DATABASE_URL" >&2
  exit "$EXIT_USAGE"
fi

for tool in gzip sha256sum awk; do
  command -v "$tool" >/dev/null 2>&1 || { echo "Herramienta requerida no disponible: $tool" >&2; exit "$EXIT_USAGE"; }
done

echo "▶ Verificando la integridad de $FILE"
gzip -t "$FILE" || { echo "El gzip está corrupto" >&2; exit "$EXIT_INTEGRITY"; }

CHECKSUM_FILE="$FILE.sha256"
METADATA_FILE="$FILE.metadata"
EXPECTED_CHECKSUM=""

if [ -f "$CHECKSUM_FILE" ]; then
  EXPECTED_CHECKSUM="$(awk 'NR == 1 { print $1; exit }' "$CHECKSUM_FILE")"
fi
if [ -f "$METADATA_FILE" ]; then
  METADATA_CHECKSUM="$(awk -F= '$1 == "sha256" { print substr($0, index($0, "=") + 1); exit }' "$METADATA_FILE")"
  if [ -n "$EXPECTED_CHECKSUM" ] && [ -n "$METADATA_CHECKSUM" ] && [ "$EXPECTED_CHECKSUM" != "$METADATA_CHECKSUM" ]; then
    echo "Checksum inconsistente entre sidecars" >&2
    exit "$EXIT_CHECKSUM"
  fi
  [ -n "$EXPECTED_CHECKSUM" ] || EXPECTED_CHECKSUM="$METADATA_CHECKSUM"
fi
if [ -n "$EXPECTED_CHECKSUM" ]; then
  [[ "$EXPECTED_CHECKSUM" =~ ^[0-9a-fA-F]{64}$ ]] || { echo "Formato de checksum inválido" >&2; exit "$EXIT_CHECKSUM"; }
  ACTUAL_CHECKSUM="$(sha256sum "$FILE" | awk '{ print $1 }')"
  [ "${ACTUAL_CHECKSUM,,}" = "${EXPECTED_CHECKSUM,,}" ] || { echo "Checksum SHA-256 no coincide" >&2; exit "$EXIT_CHECKSUM"; }
  echo "  checksum SHA-256: OK"
else
  echo "  ADVERTENCIA: backup legado sin checksum; solo se validó gzip" >&2
fi

if [ -n "${RESTORE_CONTAINER:-}" ]; then
  command -v docker >/dev/null 2>&1 || { echo "docker no está disponible" >&2; exit "$EXIT_USAGE"; }
  echo "⚠️  Destino confirmado: contenedor PostgreSQL '$RESTORE_CONTAINER'"
  if ! gzip -dc "$FILE" | docker exec -i "$RESTORE_CONTAINER" sh -c \
    'exec psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" -v ON_ERROR_STOP=1'; then
    echo "La restauración en el contenedor falló" >&2
    exit "$EXIT_RESTORE"
  fi
else
  command -v psql >/dev/null 2>&1 || { echo "psql no está disponible" >&2; exit "$EXIT_USAGE"; }
  echo "⚠️  Destino confirmado: DATABASE_URL proporcionada (valor oculto)"
  if ! gzip -dc "$FILE" | psql -v ON_ERROR_STOP=1 "$DATABASE_URL"; then
    echo "La restauración mediante DATABASE_URL falló" >&2
    exit "$EXIT_RESTORE"
  fi
fi
echo "✅ Restauración completada"
