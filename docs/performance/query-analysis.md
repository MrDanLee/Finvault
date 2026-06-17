# Análisis de queries (EXPLAIN ANALYZE)

Diagnóstico del plan de ejecución de las consultas más frecuentes. Se reproduce
con `npm run db:explain` (en `apps/api`).

## Metodología

`EXPLAIN ANALYZE` muestra cómo PostgreSQL ejecuta una query realmente: qué
índices usa, si hace _sequential scan_ (lee toda la tabla) o _index scan_, y los
tiempos reales. Es el equivalente a "diagnosticar por qué el coche va lento".

Buscamos, en las queries calientes:

- Evitar **Seq Scan** sobre tablas grandes (señal de índice faltante).
- Evitar **Sort** costosos cuando un índice puede devolver ya ordenado.
- Tiempos de ejecución estables al crecer la tabla.

## Hallazgos

### 1. Listado de transacciones (keyset pagination)

```
SELECT * FROM transactions WHERE "userId" = $1 ORDER BY date DESC, id DESC LIMIT 50
```

Plan observado (tabla pequeña en desarrollo):

```
Limit
  -> Sort  (Sort Key: date DESC, id DESC)
       -> Seq Scan on transactions  (Filter: "userId" = ...)
```

**Diagnóstico:** con pocos registros el planner elige Seq Scan + Sort. A escala,
esto degrada: el orden `date DESC, id DESC` no está cubierto por un índice. El
índice `(userId, date)` ayuda al filtro pero no resuelve el desempate por `id`.

**Acción (commit 97):** índice compuesto `(userId, date, id)` que cubre filtro y
orden de la paginación por cursor → Index Scan sin Sort.

### 2. Estadísticas por categoría

```
SELECT "categoryId", SUM("amountCents") FROM transactions
WHERE "userId" = $1 AND type = 'EXPENSE' AND date >= $2 GROUP BY "categoryId"
```

**Diagnóstico:** filtra por `userId + type + date`. El índice `(userId, date)`
sirve parcialmente, pero la agregación recorre muchas filas.

**Acción (commit 97):** índice parcial/compuesto `(userId, categoryId, date)`
para acelerar el agrupado por categoría dentro de un rango.

### 3. Notificaciones no leídas

```
SELECT * FROM notifications WHERE "userId" = $1 AND read = false ORDER BY "createdAt" DESC
```

**Diagnóstico:** ya existe `@@index([userId, read])`; el orden por `createdAt`
provoca un Sort pequeño. Aceptable; se observa para el futuro.

## Próximos pasos

- Commit 97: añadir los índices estratégicos identificados.
- Commit 100: invalidación de caché por evento para no recomputar agregados.
- Commit 112: load testing con k6 para validar a escala (p95/p99).
