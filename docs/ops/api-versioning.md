# API versioning

Cuando cambia la API no debemos romper a los clientes que ya la usan (apps
móviles, integraciones). Política:

## Versión actual

- **v1** (actual). Cabecera `X-API-Version: 1` en todas las respuestas.
- `GET /version` → `{ version, commit }`.

## Cómo se versiona

- **Cambios compatibles** (añadir un campo o endpoint): sin cambio de versión.
- **Cambios incompatibles** (renombrar/quitar campos, cambiar tipos o semántica):
  nueva versión bajo prefijo de URL: `/v2/...`. Se mantiene `/v1` durante el
  periodo de deprecación.

## Deprecación

1. Anunciar y documentar la fecha de retirada de `/v1`.
2. Añadir cabecera `Deprecation: true` y `Sunset: <fecha>` en respuestas de v1.
3. Monitorizar el uso de v1 con métricas por ruta antes de retirarla.

## Qué NO romper en v1

- Forma y tipos de los DTOs existentes (los importes siguen en centavos).
- Códigos de estado y formato de error.
- Nombres de cabeceras de autenticación y paginación.
