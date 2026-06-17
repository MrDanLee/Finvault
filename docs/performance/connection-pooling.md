# Connection pooling

## El problema

PostgreSQL tiene un límite de conexiones (≈100 por defecto). Cada instancia de
la API y cada worker abre conexiones; bajo carga, abrir una conexión nueva por
petición agota el límite y añade latencia (handshake TCP + auth).

El _connection pooling_ es como un **valet parking**: en vez de que cada
petición aparque su propio coche (conexión), se reutiliza un conjunto pequeño de
conexiones ya abiertas.

## Estrategia en FinVault

Dos niveles:

1. **Pool del cliente Prisma.** Prisma mantiene su propio pool. Se ajusta con
   `connection_limit` en la URL. Por defecto usa `núm_cpus * 2 + 1`.

2. **PgBouncer (producción).** Un pooler externo en modo _transaction_ multiplexa
   miles de conexiones de cliente sobre unas pocas conexiones reales a Postgres.

```
App (Prisma pool) ──► PgBouncer :6432 (transaction mode) ──► PostgreSQL :5432
```

## Configuración

Dos URLs (ver `.env`):

- `DATABASE_URL` → **pooled**. En producción apunta a PgBouncer:
  `postgresql://user:pass@pgbouncer:6432/finvault?pgbouncer=true&connection_limit=20`
- `DIRECT_URL` → **directa** a Postgres `:5432`. La usan las **migraciones**,
  porque PgBouncer en modo transaction no soporta sentencias preparadas ni DDL.

En local ambas apuntan a la misma instancia (`localhost:5432`).

El `schema.prisma` declara ambas:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")  // runtime (pooled)
  directUrl = env("DIRECT_URL")    // migraciones (directa)
}
```

## Dimensionado del pool

Regla práctica: `connection_limit` por instancia tal que
`instancias * connection_limit < max_connections de Postgres`, dejando margen
para migraciones y herramientas. Con PgBouncer el límite de cliente puede ser
alto porque el pooler protege a Postgres.
