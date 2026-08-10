# FinVault — Environment Configuration

## Contrato canónico

Staging y producción usan el mismo archivo:

```text
/opt/finvault/app/.env.prod
```

El nombre y las claves son iguales en ambos VPS; solo cambian los valores. El
archivo real no se guarda en Git. `.env.prod.example` es la única plantilla
versionada y sus valores `CHANGE_ME` son deliberadamente inválidos.

Antes de usar un archivo en un VPS:

```bash
chmod 600 /opt/finvault/app/.env.prod
bash scripts/validate-env.sh /opt/finvault/app/.env.prod
```

El validador lee el archivo sin exportar ni imprimir sus secretos.

## Clasificación

### Obligatorias en staging y producción

| Variable | Consumidor | Regla |
|---|---|---|
| `NODE_ENV` | API | Debe ser `production`. |
| `POSTGRES_USER` | Compose/PostgreSQL | Usuario del servicio interno. |
| `POSTGRES_PASSWORD` | Compose/PostgreSQL | Aleatoria, mínimo 24 caracteres. |
| `POSTGRES_DB` | Compose/PostgreSQL | Base de datos interna. |
| `DATABASE_URL` | API y Prisma | Conexión runtime al servicio `postgres`. |
| `DIRECT_URL` | Prisma migrate | Igual a `DATABASE_URL` mientras no exista PgBouncer. |
| `REDIS_URL` | API | `redis://redis:6379` con el Compose actual. |
| `API_HOST` | API | `0.0.0.0` dentro del contenedor. |
| `API_PORT` | API/Compose | `3001` con las imágenes actuales. |
| `WEB_PORT` | Compose | `3000` con las imágenes actuales. |
| `JWT_ACCESS_SECRET` | API | Secreto aleatorio de al menos 32 caracteres. |
| `JWT_REFRESH_SECRET` | API | Secreto distinto, aleatorio y de al menos 32 caracteres. |
| `COOKIE_SECRET` | API | Secreto aleatorio de al menos 32 caracteres. |
| `ENCRYPTION_KEY` | API | Exactamente 64 caracteres hexadecimales (32 bytes). |
| `WEB_URL` | API | URL HTTPS pública de la web. |
| `API_URL` | API | URL HTTPS pública de la API. |
| `NEXT_PUBLIC_API_URL` | Web | URL pública; debe coincidir con `API_URL`. |
| `NEXT_PUBLIC_SITE_URL` | Web | URL pública; debe coincidir con `WEB_URL`. |

### Secretas

- Siempre: `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
  `COOKIE_SECRET` y `ENCRYPTION_KEY`.
- Si se configuran: `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_SECRET`,
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` y `SENTRY_DSN`.
- Las credenciales que use AWS CLI para S3 también son secretas, pero no son
  leídas directamente por FinVault y deben gestionarse mediante el mecanismo de
  credenciales de AWS del servidor, no añadirse a esta plantilla.

### Públicas

- `WEB_URL`, `API_URL`, `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_SITE_URL`.
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, si Stripe está habilitado.
- `GOOGLE_CLIENT_ID` y `GITHUB_CLIENT_ID`, si OAuth está habilitado.
- Puertos, nombres internos de servicio, nombres de base de datos e IDs de
  precio de Stripe no son secretos, aunque siguen siendo configuración.

### Opcionales

| Variables | Comportamiento sin configurar |
|---|---|
| `DATABASE_REPLICA_URL` | La API usa solo `DATABASE_URL`. |
| `LOG_LEVEL` | La API usa `info`. |
| `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | Se usan `15m` y `7d`. |
| `BCRYPT_ROUNDS` | Se usa `12`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth queda deshabilitado; deben aparecer juntos. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth queda deshabilitado; deben aparecer juntos. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe queda deshabilitado; deben aparecer juntos. |
| `STRIPE_PRICE_PRO`, `STRIPE_PRICE_ENTERPRISE` | Los planes correspondientes no pueden contratarse. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe.js no se carga en la web. |
| `SENTRY_DSN` | Sentry no se inicializa. |
| `S3_BUCKET` | Los backups no se suben a S3. |

No se introducen flags artificiales para desactivar integraciones: campos
vacíos conservan el comportamiento opcional que ya implementa la aplicación.

### Derivadas u operativas

- `DATABASE_URL` y `DIRECT_URL` se construyen con `POSTGRES_USER`, la contraseña
  URL-encoded, el host interno `postgres`, el puerto `5432` y `POSTGRES_DB`.
- `NEXT_PUBLIC_API_URL` replica `API_URL`; `NEXT_PUBLIC_SITE_URL` replica
  `WEB_URL`.
- `IMAGE_TAG`, `APP_VERSION` y `GIT_SHA` describen la identidad del artefacto y
  no pertenecen al archivo de secretos. Su contrato definitivo corresponde a
  una fase posterior.
- `FINVAULT_ENV_FILE` y `ENV_FILE` seleccionan el archivo para Compose/deploy;
  el valor canónico en los VPS es `.env.prod`.
- `BACKUP_DIR`, `BACKUP_CONTAINER`, `RETENTION_DAYS`, `HEALTH_URL` y `SMOKE_URL`
  son parámetros operativos de scripts, no configuración de arranque de la
  aplicación.

### Solo desarrollo, CI o test

- `POSTGRES_PORT` y `REDIS_PORT`: publicación local de servicios de desarrollo.
- `PLAYWRIGHT_BASE_URL`: destino de Playwright.
- `CI`: comportamiento del runner y del reporter.
- Los secretos deterministas `test-*` y `ci-*` solo son aceptables con
  `NODE_ENV=test`; la validación de producción los rechaza.

## Valores públicos por entorno

| Variable | Staging | Production |
|---|---|---|
| `WEB_URL` | `https://staging.finvault.mrdanlee.dev` | `https://finvault.mrdanlee.dev` |
| `API_URL` | `https://api.staging.finvault.mrdanlee.dev` | `https://api.finvault.mrdanlee.dev` |
| `NEXT_PUBLIC_API_URL` | `https://api.staging.finvault.mrdanlee.dev` | `https://api.finvault.mrdanlee.dev` |
| `NEXT_PUBLIC_SITE_URL` | `https://staging.finvault.mrdanlee.dev` | `https://finvault.mrdanlee.dev` |

Ejemplo de staging, omitiendo secretos:

```dotenv
NODE_ENV=production
WEB_URL=https://staging.finvault.mrdanlee.dev
API_URL=https://api.staging.finvault.mrdanlee.dev
NEXT_PUBLIC_API_URL=https://api.staging.finvault.mrdanlee.dev
NEXT_PUBLIC_SITE_URL=https://staging.finvault.mrdanlee.dev
```

Ejemplo de producción, omitiendo secretos:

```dotenv
NODE_ENV=production
WEB_URL=https://finvault.mrdanlee.dev
API_URL=https://api.finvault.mrdanlee.dev
NEXT_PUBLIC_API_URL=https://api.finvault.mrdanlee.dev
NEXT_PUBLIC_SITE_URL=https://finvault.mrdanlee.dev
```

## PostgreSQL y Prisma

Con el Compose actual, ambas URLs apuntan directamente a PostgreSQL:

```dotenv
DATABASE_URL=postgresql://USUARIO:CONTRASENA_URL_ENCODED@postgres:5432/BASE
DIRECT_URL=postgresql://USUARIO:CONTRASENA_URL_ENCODED@postgres:5432/BASE
```

`POSTGRES_USER` y `POSTGRES_DB` deben coincidir con `USUARIO` y `BASE`. Si la
contraseña contiene caracteres reservados de URL, debe codificarse en las dos
URLs. Cuando exista PgBouncer, `DATABASE_URL` podrá apuntar al pool y
`DIRECT_URL` deberá seguir apuntando a PostgreSQL; ese cambio no pertenece a
FASE 1.

## Generación de secretos

Ejecutar cada comando por separado en una terminal segura y copiar su salida
directamente al `.env.prod` del VPS. No reutilizar valores entre staging y
producción ni entre variables.

```bash
# POSTGRES_PASSWORD: hexadecimal, aleatoria y segura dentro de una URL
openssl rand -hex 32

# JWT access secret
openssl rand -base64 48

# JWT refresh secret (ejecutar de nuevo; no reutilizar el access secret)
openssl rand -base64 48

# Cookie secret
openssl rand -base64 48

# ENCRYPTION_KEY: 32 bytes representados como 64 caracteres hexadecimales
openssl rand -hex 32
```

Los comandos generan secretos reales solo cuando un administrador los ejecuta;
este documento no contiene ninguna salida ni secreto generado.

## Validación fail-fast

`scripts/validate-env.sh` rechaza variables ausentes o duplicadas, placeholders,
secretos cortos o conocidos, URLs públicas sin HTTPS, inconsistencias entre las
URLs públicas, conexiones PostgreSQL incoherentes con los nombres de Compose,
configuraciones parciales de OAuth/Stripe y permisos distintos de `600` o `400`.

La API aplica además validación condicional al arrancar: en `production`
rechaza placeholders, secretos débiles, HTTP y esquemas de conexión inválidos.
En desarrollo y test conserva los defaults locales y fixtures deterministas.
