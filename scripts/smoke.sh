#!/usr/bin/env bash
# Smoke test post-deploy: comprueba que los endpoints críticos responden.
# Uso: ./scripts/smoke.sh <base_url>
set -euo pipefail

BASE_URL="${1:?Falta la URL base}"
fail=0

check() {
  local path="$1" expected="$2"
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL$path")"
  if [ "$code" = "$expected" ]; then
    echo "  ✓ $path → $code"
  else
    echo "  ✗ $path → $code (esperado $expected)"
    fail=1
  fi
}

echo "▶ Smoke test en $BASE_URL"
check /health 200
check /ready 200
check /metrics 200

if [ "$fail" -ne 0 ]; then
  echo "❌ Smoke test falló"
  exit 1
fi
echo "✅ Smoke test OK"
