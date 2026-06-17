#!/usr/bin/env bash
# Restauración de un backup de PostgreSQL.
# Uso: DATABASE_URL=... ./scripts/restore.sh <archivo.sql.gz>
#
# ⚠️ Sobrescribe el contenido de la BD destino. Probar SIEMPRE en staging antes.
set -euo pipefail

: "${DATABASE_URL:?Falta DATABASE_URL}"
FILE="${1:?Falta el archivo de backup (.sql.gz)}"
[ -f "$FILE" ] || { echo "No existe: $FILE"; exit 1; }

echo "⚠️  Restaurando $FILE en la BD destino…"
gunzip -c "$FILE" | psql "$DATABASE_URL"
echo "✅ Restauración completada"
