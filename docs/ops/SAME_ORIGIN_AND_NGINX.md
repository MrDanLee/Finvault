# Same-origin y Nginx

## Contrato del navegador

La imagen web es idéntica en staging y producción. No contiene el dominio de
ningún entorno ni requiere `NEXT_PUBLIC_API_URL` o `NEXT_PUBLIC_SITE_URL`.
La metadata compartible no incorpora URLs absolutas específicas del entorno:

| Tráfico | URL del navegador | Destino Nginx |
|---|---|---|
| Aplicación web | `/` | `127.0.0.1:3000` |
| API HTTP | `/api/*` | `127.0.0.1:3001/*` |
| SSE | `/api/stream/*` | `127.0.0.1:3001/stream/*` |
| Socket.IO | `/socket.io/*` | `127.0.0.1:3001/socket.io/*` |

En desarrollo, el cliente usa explícitamente `http://localhost:3001`. Fastify
mantiene sus rutas raíz actuales; el prefijo `/api` existe solo en Nginx.

El endpoint SSE disponible es `/stream/dashboard`. Actualmente no existe un
consumidor web activo, pero `dashboardStreamUrl()` construye su futura URL
same-origin y Nginx desactiva buffering, caché y gzip para el stream.

## Exposición pública

El dominio web ofrece la UI y las rutas same-origin. El subdominio API se
mantiene para clientes externos, callbacks y webhooks. Ambos usan los headers
`Host`, `X-Real-IP`, `X-Forwarded-For` y `X-Forwarded-Proto`.

`/metrics` no es público: Nginx devuelve 404 tanto para `/api/metrics` en el
dominio web como para `/metrics` en el subdominio API. El endpoint continúa
disponible en `127.0.0.1:3001/metrics` para smoke local y una futura integración
de observabilidad restringida.

PostgreSQL y Redis no intervienen en Nginx y conservan sus redes internas sin
puertos publicados.

## Render determinista

```bash
bash scripts/render-nginx.sh staging > /tmp/finvault-nginx.conf
bash scripts/render-nginx.sh production > /tmp/finvault-nginx.conf
```

El renderer acepta solo `staging` o `production`, selecciona los dominios
canónicos y escribe exclusivamente a stdout. No lee secretos ni instala o
sobrescribe configuración del sistema.

Antes de disponer de certificados, el modo HTTP sirve el challenge ACME y
redirige el resto a HTTPS:

```bash
bash scripts/render-nginx.sh staging --http-only > /tmp/finvault-http.conf
```

Tras apuntar DNS al VPS, instalar Certbot, crear `/var/www/certbot`, emitir los
certificados de ambos dominios y validar con `nginx -t` antes de recargar. No se
guardan certificados ni claves en Git.

## Límites y timeouts

- Cuerpo máximo: 10 MiB.
- Socket.IO: upgrade HTTP/1.1 y timeouts de lectura/escritura de una hora.
- SSE: buffering, caché y gzip desactivados; timeout de lectura de una hora.
- Respuestas generales: gzip para texto, JSON, JavaScript, CSS, XML y SVG.
- No se añade CSP en esta fase.
