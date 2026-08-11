# FinVault — Docker Production Design

## Alcance

Staging y producción combinan, en este orden:

```bash
docker compose \
  --env-file .env.prod \
  -f docker-compose.yml \
  -f docker-compose.prod.yml \
  --profile full
```

El archivo base conserva la experiencia de desarrollo. El overlay elimina sus
fallbacks inseguros y aplica el aislamiento necesario en ambos VPS.

Se requiere Docker Compose `2.24.4` o posterior porque el overlay usa las
etiquetas de merge `!reset` y `!override`. El campo superior `version` no se usa:
Compose valida siempre contra la especificación que implementa el CLI instalado.

## Imágenes inmutables

El overlay redefine las imágenes de API y web con `IMAGE_TAG` obligatorio:

```text
ghcr.io/mrdanlee/finvault-api:${IMAGE_TAG:?IMAGE_TAG es obligatorio}
ghcr.io/mrdanlee/finvault-web:${IMAGE_TAG:?IMAGE_TAG es obligatorio}
```

Por tanto, la combinación de producción no puede recurrir a `latest`. El valor
debe ser el SHA exacto promovido por el pipeline.

## Puertos

| Servicio | Publicación en staging/production |
|---|---|
| PostgreSQL | Ninguna |
| Redis | Ninguna |
| API | `127.0.0.1:3001:3001` |
| Web | `127.0.0.1:3000:3000` |

`!reset []` elimina las publicaciones de PostgreSQL y Redis heredadas del
archivo de desarrollo. `!override` sustituye completamente las publicaciones
de API y web para impedir que sobreviva un bind a todas las interfaces.

Los binds loopback permiten que un Nginx futuro ejecutado en el host acceda a
web y API sin exponer directamente los contenedores a Internet.

## Redes

```text
frontend: web ↔ api
backend:  api ↔ postgres/redis
```

- `web` solo pertenece a `frontend`.
- `api` pertenece a `frontend` y `backend`.
- `postgres` y `redis` solo pertenecen a `backend`.
- `backend` usa `internal: true`, por lo que los servicios de datos no tienen
  salida directa fuera de esa red.

La API mantiene salida a través de `frontend`, necesaria para integraciones
externas opcionales. `docker compose run --rm api ...` hereda ambas redes y
continúa pudiendo resolver `postgres` y `redis`.

## Healthchecks

- PostgreSQL usa los valores efectivos `POSTGRES_USER` y `POSTGRES_DB`.
- Redis conserva `redis-cli ping` del archivo base.
- API comprueba `http://127.0.0.1:3001/health` dentro del contenedor.
- Web comprueba `http://127.0.0.1:3000/` dentro del contenedor.

El healthcheck web es compatible con el fix confirmado en `3679636`:
`HOSTNAME=0.0.0.0` hace que el servidor standalone acepte la conexión realizada
contra loopback dentro del contenedor.

## Reinicio, recursos y logs

Todos los servicios heredan `restart: unless-stopped` del archivo base. Esto
reinicia contenedores tras fallos o reinicios del daemon, pero respeta una parada
administrativa explícita.

Los límites están expresados como atributos de servicio (`cpus` y `mem_limit`),
que Docker Compose aplica directamente a los contenedores:

| Servicio | CPU | Memoria |
|---|---:|---:|
| PostgreSQL | 1.0 | 1 GiB |
| Redis | 0.5 | 512 MiB |
| API | 1.0 | 768 MiB |
| Web | 1.0 | 512 MiB |

El máximo agregado es 3.5 CPU y 2.75 GiB. En el VPS de staging de 4 vCPU y
8 GiB deja margen para Docker, el sistema operativo y operaciones de despliegue.

La sección `deploy` de la especificación es opcional y una implementación puede
ignorarla fuera de Swarm. Por ese motivo no se usa para estos límites. Se usan
los atributos de servicio compatibles con Docker Compose no-Swarm.

Todos los servicios usan `json-file` con rotación:

- PostgreSQL/Redis: 3 archivos de 10 MiB.
- API/web: 5 archivos de 10 MiB.

## Contrato de entorno

Compose recibe `.env.prod` tanto para interpolación mediante `--env-file` como
para el entorno de la API mediante `env_file`. El overlay exige explícitamente
`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `REDIS_URL`
e `IMAGE_TAG`; el validador de FASE 1 comprueba el contrato completo antes del
deploy.

La web no recibe `.env.prod` completo: ese archivo contiene secretos que el
frontend no necesita. Solo se le pasan variables explícitas y públicas mediante
la definición Compose.

Los defaults inseguros del archivo base solo existen para desarrollo y quedan
sustituidos por el overlay en staging/production.

## Promoción inmutable de la web

La web no recibe una URL de API específica del entorno. El navegador usa
`/api`, `/socket.io` y `/api/stream` bajo el origen de la web, y Nginx reenvía
esas rutas a la API. Por tanto, Compose no inyecta `NEXT_PUBLIC_API_URL` y la
misma imagen web puede promoverse de staging a producción.

## Evidencia runtime

Validación local completada el 2026-08-10 con un proyecto Compose aislado,
credenciales sintéticas y un override temporal no versionado. Para evitar una
colisión con otro proyecto local, el override cambió únicamente los nombres de
contenedor y los puertos publicados del host a `127.0.0.1:13001` para API y
`127.0.0.1:13000` para web; los puertos internos y el resto del diseño se
mantuvieron sin cambios.

Resultados:

- PostgreSQL, Redis, API y web alcanzaron `running/healthy`.
- `/health`, `/ready` y `/metrics` devolvieron HTTP 200.
- La web devolvió HTTP 200 desde el loopback del host.
- `docker compose run --rm --no-deps api` resolvió y abrió conexiones TCP hacia
  `postgres:5432` y `redis:6379`.
- Docker confirmó que PostgreSQL y Redis no tenían puertos publicados.
- La web pertenecía exclusivamente a `frontend`; la API pertenecía a
  `frontend` y `backend`; `backend` permaneció como red interna.
- Docker aplicó los límites de CPU y memoria, `restart: unless-stopped` y la
  rotación `json-file` documentados para los cuatro servicios.
- Contenedores, redes, volúmenes, tags de imagen y archivos sintéticos de la
  auditoría fueron eliminados completamente.
- Los contenedores preexistentes protegidos conservaron exactamente su ID,
  estado, fecha de arranque y contador de reinicios.
