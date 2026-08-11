#!/usr/bin/env bash
# Renderiza a stdout una configuración determinista de FinVault.
# Uso: bash scripts/render-nginx.sh <staging|production> [--http-only]
set -euo pipefail

ENVIRONMENT="${1:-}"
MODE="${2:-}"

case "$ENVIRONMENT" in
  staging)
    WEB_DOMAIN='staging.finvault.mrdanlee.dev'
    API_DOMAIN='api.staging.finvault.mrdanlee.dev'
    CERT_NAME='staging.finvault.mrdanlee.dev'
    ;;
  production)
    WEB_DOMAIN='finvault.mrdanlee.dev'
    API_DOMAIN='api.finvault.mrdanlee.dev'
    CERT_NAME='finvault.mrdanlee.dev'
    ;;
  *)
    echo 'Uso: render-nginx.sh <staging|production> [--http-only]' >&2
    exit 2
    ;;
esac

case "$MODE" in
  '') TEMPLATE='infra/nginx/finvault.conf.template' ;;
  --http-only) TEMPLATE='infra/nginx/finvault-http.conf.template' ;;
  *)
    echo "Opción no válida: $MODE" >&2
    exit 2
    ;;
esac

[ -f "$TEMPLATE" ] || {
  echo "No existe la plantilla: $TEMPLATE" >&2
  exit 1
}

sed \
  -e "s/__WEB_DOMAIN__/$WEB_DOMAIN/g" \
  -e "s/__API_DOMAIN__/$API_DOMAIN/g" \
  -e "s/__CERT_NAME__/$CERT_NAME/g" \
  "$TEMPLATE"
