# Health, readiness, smoke e identidad de build

## Contrato operativo

- `GET /health`: liveness. Devuelve HTTP 200 mientras el proceso responde y no
  consulta PostgreSQL ni Redis.
- `GET /ready`: readiness. Comprueba PostgreSQL y Redis de forma independiente;
  devuelve HTTP 503 si cualquiera falla.
- `GET /metrics`: métricas Prometheus.
- `GET /version`: identidad canónica del artefacto desplegado.

`/build` no forma parte del contrato. La única fuente de identidad es
`GIT_SHA`; `APP_VERSION` no se utiliza.

## Identidad

La API expone únicamente:

```json
{
  "apiVersion": 1,
  "gitSha": "<sha Git completo>",
  "environment": "production"
}
```

El Dockerfile acepta `GIT_SHA` como build arg y lo conserva en la imagen.
Durante el despliegue, Compose iguala `GIT_SHA` al `IMAGE_TAG` obligatorio. Así
el endpoint y el tag seleccionado por deploy usan el mismo SHA.

## Smoke post-deploy

```bash
EXPECTED_SHA=<sha Git completo> bash scripts/smoke.sh https://api.example.com
```

El smoke exige HTTP 200 de `/health`, `/ready`, `/metrics` y `/version`. Cuando
`EXPECTED_SHA` está definido también exige coincidencia exacta con `gitSha`.
`scripts/deploy.sh` siempre lo define, tanto para la versión nueva como durante
un rollback.

Variables configurables:

| Variable | Default | Uso |
| --- | ---: | --- |
| `SMOKE_RETRIES` | `5` | Intentos por endpoint. |
| `SMOKE_INTERVAL` | `2` | Segundos entre intentos. |
| `SMOKE_TIMEOUT` | `5` | Timeout de conexión y petición. |
| `SMOKE_USER_AGENT` | `FinVault-Smoke/1.0` | Identificación HTTP. |

Los errores no imprimen cuerpos de respuesta ni configuración sensible.
