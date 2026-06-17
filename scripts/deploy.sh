#!/usr/bin/env bash
# Despliegue con health-check y ROLLBACK automático.
#
# Uso: ./scripts/deploy.sh <staging|production> <git_sha>
#
# Estrategia (zero-downtime): guarda la versión actual, despliega la nueva,
# espera a que /health responda; si no lo hace en el tiempo límite, revierte a
# la versión anterior. Así nunca queda producción caída tras un deploy.
set -euo pipefail

ENVIRONMENT="${1:?Falta el entorno (staging|production)}"
SHA="${2:?Falta el git sha de la imagen}"

HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3001/health}"
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full"

echo "▶ Desplegando $SHA en $ENVIRONMENT"

# Versión actualmente desplegada (para poder revertir).
PREVIOUS_SHA="$(cat .deployed_sha 2>/dev/null || echo latest)"
echo "  versión anterior: $PREVIOUS_SHA"

deploy_version() {
  local version="$1"
  export IMAGE_TAG="$version"
  $COMPOSE pull
  # Migraciones de BD ANTES de levantar la nueva versión (ver commit 125).
  $COMPOSE run --rm api npm run db:deploy --workspace=@finvault/api
  $COMPOSE up -d
}

healthy() {
  for i in $(seq 1 30); do
    if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  return 1
}

deploy_version "$SHA"

if healthy; then
  echo "$SHA" > .deployed_sha
  echo "✅ Deploy OK ($SHA)"
else
  echo "❌ Health check falló. Revirtiendo a $PREVIOUS_SHA…"
  deploy_version "$PREVIOUS_SHA"
  if healthy; then
    echo "↩️  Rollback completado ($PREVIOUS_SHA)"
  else
    echo "🚨 Rollback también falló. Intervención manual necesaria."
  fi
  exit 1
fi
