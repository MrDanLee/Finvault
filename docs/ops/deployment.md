# Despliegue de staging a producción

## Flujo canónico

```text
CI exitoso en main
  → resolver el SHA validado
  → checkout de ese SHA
  → build único de API y web
  → push de ambas imágenes a GHCR con tag SHA
  → deploy del SHA a staging OVH
  → smoke interno + verificación pública
  → Playwright contra staging
  → aprobación opcional de production
  → deploy del mismo SHA a Hetzner
  → smoke interno + verificación pública
```

Production nunca reconstruye, retaggea ni selecciona `latest`. El job
`resolve-deploy-sha` publica el único `DEPLOY_SHA`: para `workflow_run` usa
`workflow_run.head_sha`; para `workflow_dispatch` usa el SHA completo indicado
o, si se omite, el commit del ref seleccionado.

## Entornos actuales

| Environment | Proveedor | Host | Usuario actual | Aplicación | API |
|---|---|---|---|---|---|
| `staging` | OVH | `151.80.87.150` | `ubuntu` | `https://staging.finvault.mrdanlee.dev` | `https://api.staging.finvault.mrdanlee.dev` |
| `production` | Hetzner | `167.233.200.108` | `root` | `https://finvault.mrdanlee.dev` | `https://api.finvault.mrdanlee.dev` |

El path de aplicación en ambos VPS es `/opt/finvault/app`. El uso de `root` en
production es transitorio, no el diseño objetivo.

## GitHub Environments

Crear los environments `staging` y `production` con los mismos nombres de
secret y variable, pero valores aislados.

### Secrets de ambos environments

| Secret | Contenido |
|---|---|
| `SSH_PRIVATE_KEY` | Clave privada dedicada a GitHub Actions. |
| `SSH_KNOWN_HOSTS` | Host key verificada fuera del workflow. |

No guardar `SSH_HOST` ni `SSH_USER` como secrets: no son confidenciales y el
workflow los lee de variables. No ejecutar `ssh-keyscan` en el workflow ni usar
`StrictHostKeyChecking=no`.

### Variables de staging

```text
SSH_HOST=151.80.87.150
SSH_USER=ubuntu
WEB_URL=https://staging.finvault.mrdanlee.dev
API_URL=https://api.staging.finvault.mrdanlee.dev
```

### Variables de production

```text
SSH_HOST=167.233.200.108
SSH_USER=root
WEB_URL=https://finvault.mrdanlee.dev
API_URL=https://api.finvault.mrdanlee.dev
```

Configurar required reviewers en el environment `production` si se desea
aprobación manual. Esa protección se administra en GitHub, no en el YAML.

## Prerequisitos de cada VPS

- `/opt/finvault/app` existe y el usuario actual puede escribir en él.
- `/opt/finvault/app/.env.prod` existe, tiene permisos `600` o `400` y contiene
  los valores propios del environment.
- Docker y Docker Compose cumplen las versiones documentadas.
- La clave pública `github-actions-finvault` está autorizada para el usuario.
- La host key guardada en `SSH_KNOWN_HOSTS` coincide con el VPS.
- El daemon puede descargar las imágenes `ghcr.io/mrdanlee/finvault-{api,web}`.

Si GHCR es privado, realizar una vez en el VPS un login de lectura con un token
limitado a `read:packages`. No pasar ese token por argumentos ni guardarlo en el
repositorio o en el bundle.

Antes de habilitar el workflow deben funcionar DNS, TLS y Nginx para `WEB_URL`
y `API_URL`. `deploy.sh` siempre ejecuta primero su smoke completo por loopback,
incluido `/metrics`. Después, el runner verifica públicamente `/health`,
`/ready` y `/version`; no solicita `/metrics`, que Nginx mantiene privado.

## Build e identidad

El job de build usa permisos `contents: read` y `packages: write`, autentica en
GHCR mediante `GITHUB_TOKEN` y publica solo:

```text
ghcr.io/mrdanlee/finvault-api:<DEPLOY_SHA>
ghcr.io/mrdanlee/finvault-web:<DEPLOY_SHA>
```

La API recibe `GIT_SHA=<DEPLOY_SHA>` como build arg. No se publica `latest` y no
se vuelve a ejecutar ningún build después de validar staging.

## Bundle operativo

El build crea una vez `finvault-deploy.tgz` con:

```text
.env.prod.example
docker-compose.yml
docker-compose.prod.yml
infra/
scripts/
```

Ese mismo artifact se descarga en los jobs de staging y production. Se extrae
sobre `/opt/finvault/app` sin `rsync --delete`. El bundle no contiene ni elimina:

- `.env.prod`;
- `.deployed_sha`;
- backups;
- volúmenes o datos persistentes;
- secretos.

Después de extraerlo, el VPS ejecuta exactamente:

```bash
bash ./scripts/deploy.sh staging <DEPLOY_SHA>
bash ./scripts/deploy.sh production <DEPLOY_SHA>
```

Cada comando se ejecuta solo en su environment correspondiente. Nunca se llama
a `deploy.sh staging` desde el runner local de GitHub Actions.

## Staging, E2E y production

El job de staging mantiene un lock `finvault-deploy-staging` durante deploy,
smoke público y Playwright. Esto impide que otro run sustituya staging mientras
se valida el SHA actual.

Playwright usa exclusivamente:

```text
PLAYWRIGHT_BASE_URL=${{ vars.WEB_URL }}
```

Production depende del éxito completo de staging y usa su propio lock
`finvault-deploy-production`, con `cancel-in-progress: false`. Dos deploys de
production no se pisan y uno en curso nunca se cancela por un run nuevo.

## Resúmenes y datos sensibles

Cada etapa escribe en `$GITHUB_STEP_SUMMARY` el environment, SHA, tags de imagen
y resultado. Los summaries no incluyen claves SSH, `known_hosts`, `.env.prod`,
credenciales de GHCR ni respuestas que puedan contener configuración interna.

## Migración futura al usuario deploy

El objetivo es usar un usuario `deploy` dedicado en ambos VPS. La migración se
hará por servidor:

1. Crear `deploy` y autorizar `github-actions-finvault`.
2. Conceder acceso a Docker y escritura controlada en `/opt/finvault/app` y el
   directorio de backups.
3. Probar acceso en una segunda sesión y ejecutar preflight sin desplegar.
4. Validar CI/CD end to end en staging.
5. Cambiar `SSH_USER` del GitHub Environment correspondiente.
6. Solo después retirar el acceso anterior.

No se deshabilita `root` ni el usuario `ubuntu` como parte de FASE 7.
