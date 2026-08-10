# Auditoría local de imágenes Docker

Fecha: 2026-07-25

SHA usado como tag: `3b97172290ae034978cce5b5107f1bb7e9a0cdd5`

## Alcance

- No se publicó ninguna imagen.
- No se ejecutó ningún despliegue.
- No se leyó ni modificó ningún `.env` real.
- Se utilizaron exclusivamente credenciales efímeras de prueba.
- Los contenedores y la red temporal se eliminaron al terminar.

El worktree contenía cambios sin confirmar durante la auditoría. El tag prueba
la mecánica que utiliza el workflow, pero el contenido de estas imágenes incluye
esos cambios y no es reproducible únicamente desde el SHA indicado hasta que el
worktree se confirme.

Este documento conserva los resultados de la ejecución original del
2026-07-25. Posteriormente, `ENV HOSTNAME=0.0.0.0` se preparó en el worktree y se
validó localmente con build, bind, healthcheck y acceso por loopback correctos.
Ese fix continúa sin confirmar en Git; por tanto, ni la prueba posterior ni los
demás cambios del worktree deben atribuirse todavía a `HEAD`.

## Correspondencia con GitHub Actions

El workflow utiliza:

```yaml
context: .
file: apps/${{ matrix.app }}/Dockerfile
tags: ghcr.io/<owner>/<repo>-${{ matrix.app }}:${{ env.DEPLOY_SHA }}
```

La auditoría usó el mismo contexto, los mismos Dockerfiles y el mismo esquema de
tag. La diferencia intencionada es que `docker build` cargó las imágenes solo en
el motor local; no se usó `--push`.

Hashes de los Dockerfiles auditados:

| Archivo | SHA-256 |
| --- | --- |
| `apps/api/Dockerfile` | `E6D40DDB4CAD4F96927F5C64F0DB6ED348679521269C65249D8294EBC5F46672` |
| `apps/web/Dockerfile` | `2A092C7BA7AF8DC51647E9A3D65E58C8D9019FCF11A0926666D8BDFD22A99131` |

## Comandos de build

```powershell
docker build --progress=plain `
  --file apps/api/Dockerfile `
  --tag ghcr.io/mrdanlee/finvault-api:3b97172290ae034978cce5b5107f1bb7e9a0cdd5 .

docker build --progress=plain `
  --file apps/web/Dockerfile `
  --tag ghcr.io/mrdanlee/finvault-web:3b97172290ae034978cce5b5107f1bb7e9a0cdd5 .
```

Motor utilizado:

- Docker Engine `29.6.1`
- Buildx `0.35.0-desktop.2`
- Plataforma resultante: `linux/amd64`

Los builds auditados utilizaron caché local caliente:

| Imagen | Resultado | Duración | Tamaño local |
| --- | --- | ---: | ---: |
| API | Correcto | 3,58 s | 201.513.093 bytes (192,18 MiB) |
| Web | Correcto | 2,64 s | 74.440.641 bytes (70,99 MiB) |

Una ejecución anterior sin todas las capas calientes también completó ambos
Dockerfiles. Los tiempos anteriores no se cronometraron de forma estructurada y
no se usan como métrica en esta tabla.

## Prueba de ejecución

Se creó una red aislada y contenedores temporales con nombres
`finvault-audit-*`. PostgreSQL y Redis no publicaron puertos en el host. La API
recibió únicamente valores de prueba mediante `docker run -e`.

### API

| Comprobación | Resultado |
| --- | --- |
| Usuario del contenedor | `fastify` |
| Health Docker | `running/healthy` |
| Tiempo hasta healthy | 6,46 s |
| PostgreSQL | `ok` |
| Redis | `ok` |
| `/health` | HTTP correcto; versión igual al SHA |
| `/ready` | `ready` |
| `/build` | SHA y entorno `production` correctos |
| `/metrics` | Métricas Prometheus disponibles |

La API dispone de `HEALTHCHECK` nativo en su Dockerfile.

Advertencia esperada en logs:

```text
Stripe no configurado: la facturación está desactivada
```

### Web

| Comprobación | Resultado |
| --- | --- |
| Usuario del contenedor | `nextjs` |
| Proceso | Arranca correctamente |
| Tiempo informado por Next.js | 718 ms |
| Respuesta desde la interfaz activa | 31.134 bytes |
| Healthcheck de Compose | Falla |
| Healthcheck nativo en la imagen | No existe |

Next.js escucha en el hostname interno del contenedor:

```text
Local:   http://<container-hostname>:3000
Network: http://<container-hostname>:3000
```

El healthcheck de producción consulta `http://127.0.0.1:3000/`, que devuelve
`connection refused`. La aplicación está levantada, pero Docker la marca como
`unhealthy`.

## Errores y advertencias encontrados

1. **Bloqueante:** el healthcheck web no coincide con la dirección en la que
   escucha Next.js.
2. La imagen web no incluye un `HEALTHCHECK` nativo; depende de Compose.
3. `npm ci` informó 17 vulnerabilidades: 6 moderadas, 9 altas y 2 críticas.
   Deben analizarse antes de publicar, sin aplicar actualizaciones automáticas.
4. Se mostraron avisos de paquetes obsoletos, incluidos `git-raw-commits`,
   `jpeg-exif`, `uuid`, `glob` y `recharts`.
5. Next.js avisó de que no detecta su plugin en la configuración de ESLint.
6. La API pesa 192,18 MiB porque copia el árbol completo de `node_modules`,
   incluidas herramientas de desarrollo necesarias actualmente para ejecutar
   Prisma durante el despliegue.
7. El worktree sucio impide afirmar que el contenido corresponda de forma
   reproducible al commit usado como tag.
8. Dos consultas finales de inventario usaron inicialmente argumentos/formato
   Go Template inválidos (`docker image ls` con dos repositorios y `join` con
   comillas incorrectas). No alteraron imágenes; se corrigieron con
   `docker image inspect <api-tag> <web-tag> --format '{{.RepoTags}} {{.Size}}'`.

## Cambio mínimo recomendado

No aplicado durante esta auditoría:

```diff
diff --git a/apps/web/Dockerfile b/apps/web/Dockerfile
@@
 ENV NODE_ENV=production
 ENV PORT=3000
+ENV HOSTNAME=0.0.0.0
```

Después de aplicarlo deben repetirse:

1. Build de la imagen web.
2. Arranque con el healthcheck de `docker-compose.prod.yml`.
3. Comprobación de estado `running/healthy`.
4. Smoke test desde el host a través del puerto enlazado a loopback.

## Limpieza

Se eliminaron todos los contenedores y redes `finvault-audit-*`. Los
contenedores locales preexistentes `finvault-postgres` y `finvault-redis` no se
modificaron.
