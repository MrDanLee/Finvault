# Load testing con k6

Validamos que la API aguanta carga y cumple objetivos de latencia antes de
producción. "Un junior hace que funcione; un senior hace que funcione rápido con
miles de usuarios".

## Ejecutar

Requiere el binario de [k6](https://k6.io/docs/get-started/installation/).

```bash
# Levanta la API y la BD, crea un usuario demo (seed), y luego:
k6 run -e BASE_URL=http://localhost:3001 \
       -e EMAIL=demo@finvault.dev -e PASSWORD=Segura123 \
       apps/api/k6/load-test.js
```

El script (`apps/api/k6/load-test.js`) simula usuarios concurrentes que hacen
login y consultan `/stats/summary` y `/transactions`, con una rampa hasta 50 VUs
(virtual users). Súbelo a 1000 para una prueba de estrés.

## Métricas clave

- **p95 / p99**: el percentil 95/99 de latencia. Más representativo que la media:
  "el 95% de los usuarios ve <200ms". Un p99 alto delata picos puntuales (GC,
  contención de locks, cache miss).
- **http_req_failed**: tasa de error. Objetivo < 1%.
- **throughput** (req/s): cuántas peticiones por segundo se sostienen.

## Objetivos (thresholds)

Definidos en el script; k6 falla si no se cumplen:

| Métrica              | Objetivo   |
| -------------------- | ---------- |
| p95 latencia         | < 200 ms   |
| p99 latencia         | < 500 ms   |
| tasa de error        | < 1 %      |

## Qué hacer si falla

1. Identificar el endpoint lento (k6 desglosa por petición + logs/tracing).
2. `EXPLAIN ANALYZE` la query (ver `query-analysis.md`).
3. Revisar caché (¿hit ratio bajo?), índices, N+1, y tamaño del pool.
4. Re-ejecutar para confirmar la mejora (documentar antes/después).
