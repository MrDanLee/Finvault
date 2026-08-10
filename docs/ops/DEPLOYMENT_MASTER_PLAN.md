# FinVault – Deployment Master Plan

## Objetivo

Construir una infraestructura de nivel profesional para FinVault, preparada
para portfolio y producción, utilizando un pipeline completo de CI/CD con
despliegues inmutables, rollback automático, staging independiente y buenas
prácticas DevOps.

## Estado actual del proyecto

### Stack

- Monorepo
- Next.js 15
- Fastify
- PostgreSQL
- Redis
- Prisma
- Docker
- GitHub Actions
- GHCR (GitHub Container Registry)

## Arquitectura objetivo

```text
                    GitHub
                       │
                       ▼
              GitHub Actions (CI)
        Lint · Typecheck · Tests · Build · npm audit
                       │
                       ▼
             Build Docker Images
                       │
                       ▼
             GitHub Container Registry
                 │                 │
                 ▼                 ▼
          OVH VPS (STAGING)   Hetzner VPS (PRODUCTION)
                 │
                 ▼
           Smoke Tests
        /health · /ready · /metrics
                 │
           Playwright E2E
                 │
          Si todo está OK
                 ▼
      Deploy automático a Producción
```

## Infraestructura

### Producción

Proveedor: Hetzner Cloud.

Dominios:

- `finvault.mrdanlee.dev`
- `api.finvault.mrdanlee.dev`

### Staging

Proveedor: OVH VPS.

Características:

- Ubuntu 26.04
- 4 vCPU
- 8 GB RAM
- 75 GB NVMe

Datos del servidor:

- IP: `151.80.87.150`
- Hostname: `vps-3b1e7a88.vps.ovh.net`
- Docker instalado
- GitHub CLI instalado
- SSH funcionando

Dominios:

- `staging.finvault.mrdanlee.dev`
- `api.staging.finvault.mrdanlee.dev`

## Repositorio

Actualmente está clonado. Su ubicación definitiva debe ser:

```text
/opt/finvault/app
```

No se utilizará el directorio home del usuario como ubicación definitiva.

## Estructura objetivo del servidor

```text
/opt/finvault
├── app/
├── backups/
├── logs/
├── config/
└── scripts/
```

Los backups, los logs y el código deben permanecer separados.

## Estado del pipeline

### CI

- Lint
- Typecheck
- Tests
- Build
- `npm audit`

### Deploy

- Build de imágenes Docker
- Publicación en GHCR
- Deploy a staging
- Smoke tests
- Playwright
- Deploy a producción

## Deploy de referencia en Git

La versión confirmada en Git de `scripts/deploy.sh` ofrece como base:

- Despliegue mediante `IMAGE_TAG`
- Rollback automático
- Migraciones Prisma
- Health check
- Almacenamiento de la versión previa en `.deployed_sha`

Flujo confirmado en Git:

1. Pull de imágenes.
2. Ejecución de migraciones.
3. `docker compose up -d`.
4. Espera de `/health`.
5. Rollback si falla.

## Smoke test

La versión confirmada en Git comprueba:

- `/health`
- `/ready`
- `/metrics`

En el worktree actual sin confirmar hay cambios preparados para comprobar la
versión, la documentación y la información de build. Esos cambios todavía no
forman parte de `HEAD`, no están validados como contrato definitivo y siguen
pendientes de reconciliación y pruebas.

Objetivos pendientes:

- Comprobar la versión.
- Comprobar la documentación Swagger, si está habilitada.
- Comprobar el endpoint de información de build.

## Backups

La versión confirmada en Git de `scripts/backup.sh` incluye:

- `pg_dump`
- Compresión con gzip
- Retención automática
- Subida opcional a S3

También existe `scripts/restore.sh`.

Preparado en el worktree actual sin confirmar, pero todavía pendiente de prueba
integral y commit:

- verificación de integridad mediante `gzip -t`;
- creación obligatoria de un backup antes de las migraciones.

Trabajo futuro:

- Ejecutar una restauración automática de prueba en staging.
- Documentar el procedimiento de recuperación.

## Objetivos de infraestructura

### 1. Seguridad

Implementar:

- UFW
- Fail2Ban
- Acceso SSH únicamente mediante claves
- Login por contraseña desactivado
- Permisos mínimos
- Secretos fuera del repositorio

### 2. Reverse proxy

Instalar Nginx y configurar:

- HTTPS
- Let's Encrypt
- TLS moderno
- Redirección HTTP a HTTPS
- Cabeceras OWASP
- Compresión

### 3. Docker

Revisar Docker Compose con los siguientes objetivos:

- Eliminar defaults inseguros.
- Unificar variables mediante `.env.prod`.
- Revisar redes.
- Revisar volúmenes.
- Limitar la exposición de puertos.
- Mejorar la organización.

### 4. Observabilidad

Ya existe `/metrics`.

Posteriormente se instalarán:

- Prometheus
- Grafana

Esta fase no debe requerir modificaciones en la aplicación.

### 5. Health

Mejorar `/health` para devolver:

- Estado de PostgreSQL
- Estado de Redis
- Versión desplegada
- Uptime
- Estado general

Ejemplo:

```json
{
  "status": "ok",
  "postgres": "up",
  "redis": "up",
  "version": "git-sha",
  "uptime": 12345
}
```

### 6. Deploy

Modificar `scripts/deploy.sh` para implementar este flujo:

```text
Pull de imágenes
        ↓
Verificación de digest
        ↓
Backup de PostgreSQL
        ↓
Migraciones
        ↓
Deploy
        ↓
Health
        ↓
Smoke
        ↓
Rollback
```

El backup previo, su comprobación de integridad, la verificación de digests y el
smoke test desde el propio servidor están preparados en el worktree actual sin
confirmar. No forman parte todavía de `HEAD` y deben considerarse pendientes
hasta que se separen por fase, se validen y se confirmen en Git.

## Variables de entorno

Cada VPS mantiene su propio `/opt/finvault/app/.env.prod`; staging y producción
comparten el contrato de variables, pero no sus valores ni secretos.

Se evitarán defaults inseguros dentro de Docker Compose.

## Objetivo final

Conseguir una infraestructura equivalente a la utilizada en empresas modernas,
con las siguientes características:

- CI/CD completo
- Docker profesional
- Despliegues inmutables
- Rollback automático
- Staging independiente
- Backups automatizados
- Restauración documentada
- Monitorización
- HTTPS
- Seguridad endurecida
- Observabilidad
- Infraestructura reproducible

## Forma de trabajar

Antes de modificar código:

1. Analizar el impacto.
2. Mantener la compatibilidad con el pipeline existente.
3. Evitar romper GitHub Actions.
4. Priorizar cambios pequeños y revisables.
5. Explicar el motivo técnico de cada modificación.

El objetivo no es únicamente que el proyecto funcione, sino que la
infraestructura y el despliegue reflejen prácticas profesionales de ingeniería
y sirvan como pieza destacada de un portfolio técnico.
