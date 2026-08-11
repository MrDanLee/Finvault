#!/usr/bin/env bash
# Smoke test post-deploy para disponibilidad e identidad del artefacto.
# Uso: EXPECTED_SHA=<sha40> ./scripts/smoke.sh <base_url>
set -euo pipefail

BASE_URL="${1:?Falta la URL base}"
BASE_URL="${BASE_URL%/}"
EXPECTED_SHA="${EXPECTED_SHA:-}"
SMOKE_RETRIES="${SMOKE_RETRIES:-5}"
SMOKE_INTERVAL="${SMOKE_INTERVAL:-2}"
SMOKE_TIMEOUT="${SMOKE_TIMEOUT:-5}"
SMOKE_USER_AGENT="${SMOKE_USER_AGENT:-FinVault-Smoke/1.0}"

for tool in curl grep mktemp rm seq sleep; do
  command -v "$tool" >/dev/null 2>&1 || { echo "Herramienta smoke no disponible: $tool" >&2; exit 2; }
done
for value in "$SMOKE_RETRIES" "$SMOKE_INTERVAL" "$SMOKE_TIMEOUT"; do
  [[ "$value" =~ ^[1-9][0-9]*$ ]] || { echo "Configuración smoke inválida" >&2; exit 2; }
done
if [ -n "$EXPECTED_SHA" ] && [[ ! "$EXPECTED_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "EXPECTED_SHA debe ser un SHA Git completo de 40 caracteres" >&2
  exit 2
fi

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TEMP_DIR"' EXIT INT TERM

request() {
  local path="$1" body_file="$2" attempt code="curl-error"
  for attempt in $(seq 1 "$SMOKE_RETRIES"); do
    if code="$(curl --silent --show-error --output "$body_file" --write-out '%{http_code}' \
      --connect-timeout "$SMOKE_TIMEOUT" --max-time "$SMOKE_TIMEOUT" \
      --user-agent "$SMOKE_USER_AGENT" "$BASE_URL$path" 2>"$TEMP_DIR/curl.err")" &&
      [ "$code" = 200 ]; then
      echo "  ✓ $path → 200 (intento $attempt/$SMOKE_RETRIES)"
      return 0
    fi
    [ "$attempt" -eq "$SMOKE_RETRIES" ] || sleep "$SMOKE_INTERVAL"
  done
  echo "  ✗ $path no respondió HTTP 200 tras $SMOKE_RETRIES intentos (último estado: ${code:-curl-error})" >&2
  return 1
}

echo "▶ Smoke test en $BASE_URL"
failed=0
for path in /health /ready /metrics; do
  request "$path" "$TEMP_DIR/${path#/}.body" || failed=1
done

if request /version "$TEMP_DIR/version.body"; then
  if [ -n "$EXPECTED_SHA" ] && ! grep -Fq "\"gitSha\":\"$EXPECTED_SHA\"" "$TEMP_DIR/version.body"; then
    echo "  ✗ /version no coincide con EXPECTED_SHA" >&2
    failed=1
  elif [ -n "$EXPECTED_SHA" ]; then
    echo "  ✓ gitSha → $EXPECTED_SHA"
  fi
else
  failed=1
fi

if [ "$failed" -ne 0 ]; then
  echo "❌ Smoke test falló" >&2
  exit 1
fi
echo "✅ Smoke test OK"
