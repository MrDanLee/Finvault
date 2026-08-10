#!/usr/bin/env bash
# Valida el contrato completo de /opt/finvault/app/.env.prod sin cargar secretos.
# Uso: bash scripts/validate-env.sh [archivo]
set -euo pipefail

ENV_FILE="${1:-.env.prod}"
[ -f "$ENV_FILE" ] || {
  echo "No existe el archivo de entorno: $ENV_FILE" >&2
  exit 1
}

required=(
  NODE_ENV
  POSTGRES_USER
  POSTGRES_PASSWORD
  POSTGRES_DB
  DATABASE_URL
  DIRECT_URL
  REDIS_URL
  API_HOST
  API_PORT
  WEB_PORT
  JWT_ACCESS_SECRET
  JWT_REFRESH_SECRET
  COOKIE_SECRET
  ENCRYPTION_KEY
  WEB_URL
  API_URL
  NEXT_PUBLIC_API_URL
  NEXT_PUBLIC_SITE_URL
)

value_of() {
  local key="$1"
  awk -v key="$key" '
    $0 ~ "^[[:space:]]*" key "=" {
      sub("^[[:space:]]*" key "=", "")
      sub("\r$", "")
      print
      exit
    }
  ' "$ENV_FILE"
}

fail=0

if ! awk '
  { sub(/\r$/, "") }
  /^[[:space:]]*(#|$)/ { next }
  $0 !~ /^[[:space:]]*[A-Za-z_][A-Za-z0-9_]*=.*/ { invalid=1 }
  END { exit invalid }
' "$ENV_FILE"; then
  echo "El archivo contiene líneas que no siguen el formato CLAVE=valor" >&2
  fail=1
fi

for key in "${required[@]}"; do
  count="$(grep -Ec "^[[:space:]]*${key}=" "$ENV_FILE" || true)"
  value="$(value_of "$key")"
  if [ "$count" -ne 1 ]; then
    echo "$key debe aparecer exactamente una vez" >&2
    fail=1
  elif [ -z "$value" ]; then
    echo "Falta un valor para la variable obligatoria: $key" >&2
    fail=1
  elif [[ "$value" =~ [Cc][Hh][Aa][Nn][Gg][Ee][_-]?[Mm][Ee] ]] ||
       [[ "$value" =~ [Rr][Ee][Pp][Ll][Aa][Cc][Ee][_-]?[Mm][Ee] ]]; then
    echo "$key todavía contiene un placeholder" >&2
    fail=1
  fi
done

[ "$(value_of NODE_ENV)" = production ] || {
  echo "NODE_ENV debe ser production en .env.prod" >&2
  fail=1
}

for key in JWT_ACCESS_SECRET JWT_REFRESH_SECRET COOKIE_SECRET; do
  value="$(value_of "$key")"
  if [ "${#value}" -lt 32 ] || [[ "$value" =~ ^(finvault|password|postgres|secret|test-|ci-) ]]; then
    echo "$key debe ser aleatorio y tener al menos 32 caracteres" >&2
    fail=1
  fi
done

encryption_key="$(value_of ENCRYPTION_KEY)"
if [[ ! "$encryption_key" =~ ^[0-9a-fA-F]{64}$ ]]; then
  echo "ENCRYPTION_KEY debe contener exactamente 64 caracteres hexadecimales" >&2
  fail=1
fi

postgres_password="$(value_of POSTGRES_PASSWORD)"
if [ "${#postgres_password}" -lt 24 ] || [[ "$postgres_password" =~ ^(finvault|password|postgres|secret)$ ]]; then
  echo "POSTGRES_PASSWORD debe ser aleatoria y tener al menos 24 caracteres" >&2
  fail=1
fi

postgres_user="$(value_of POSTGRES_USER)"
postgres_db="$(value_of POSTGRES_DB)"
database_url="$(value_of DATABASE_URL)"
direct_url="$(value_of DIRECT_URL)"
for key in DATABASE_URL DIRECT_URL; do
  value="$(value_of "$key")"
  if [[ "$value" != "postgresql://${postgres_user}:"*"@postgres:5432/${postgres_db}"* ]]; then
    echo "$key debe apuntar a ${postgres_user}@postgres:5432/${postgres_db}" >&2
    fail=1
  elif [[ "$value" == "postgresql://${postgres_user}:@"* ]]; then
    echo "$key no puede contener una contraseña vacía" >&2
    fail=1
  fi
done
if [ "$database_url" != "$direct_url" ]; then
  echo "DATABASE_URL y DIRECT_URL deben ser idénticas mientras no exista PgBouncer" >&2
  fail=1
fi

redis_url="$(value_of REDIS_URL)"
if [[ "$redis_url" != redis://redis:6379* ]] && [[ "$redis_url" != rediss://* ]]; then
  echo "REDIS_URL debe apuntar al servicio redis interno o usar rediss://" >&2
  fail=1
fi

for key in WEB_URL API_URL NEXT_PUBLIC_API_URL NEXT_PUBLIC_SITE_URL; do
  value="$(value_of "$key")"
  if [[ "$value" != https://* ]]; then
    echo "$key debe utilizar HTTPS" >&2
    fail=1
  fi
done

if [ "$(value_of NEXT_PUBLIC_API_URL)" != "$(value_of API_URL)" ]; then
  echo "NEXT_PUBLIC_API_URL debe coincidir con API_URL" >&2
  fail=1
fi
if [ "$(value_of NEXT_PUBLIC_SITE_URL)" != "$(value_of WEB_URL)" ]; then
  echo "NEXT_PUBLIC_SITE_URL debe coincidir con WEB_URL" >&2
  fail=1
fi

for pair in 'GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET' 'GITHUB_CLIENT_ID GITHUB_CLIENT_SECRET' 'STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET'; do
  read -r first second <<<"$pair"
  first_value="$(value_of "$first")"
  second_value="$(value_of "$second")"
  if [ -n "$first_value" ] && [ -z "$second_value" ] || [ -z "$first_value" ] && [ -n "$second_value" ]; then
    echo "$first y $second deben configurarse juntos o quedar ambos vacíos" >&2
    fail=1
  fi
done

platform="$(uname -s 2>/dev/null || true)"
if [[ "$platform" != MINGW* ]] && [[ "$platform" != MSYS* ]] && [[ "$platform" != CYGWIN* ]] &&
   command -v stat >/dev/null 2>&1; then
  mode="$(stat -c '%a' "$ENV_FILE" 2>/dev/null || true)"
  if [ -n "$mode" ] && [ "$mode" != 600 ] && [ "$mode" != 400 ]; then
    echo "$ENV_FILE debe tener permisos 600 o 400; actuales: $mode" >&2
    fail=1
  fi
fi

[ "$fail" -eq 0 ] || exit 1
echo "Contrato de entorno válido: $ENV_FILE"
