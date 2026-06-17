# Arquitectura de FinVault

Este documento describe la arquitectura técnica de FinVault y las decisiones de
diseño que la sustentan. Para el detalle de cada decisión, ver los
[ADRs](./adr/).

## Visión general

FinVault es un **monorepo** que contiene dos aplicaciones y un paquete compartido:

```
┌─────────────────────────────────────────────────────────────┐
│                          MONOREPO                            │
│                                                              │
│   apps/web (Next.js 14)         apps/api (Fastify)           │
│   ┌──────────────────┐          ┌──────────────────┐         │
│   │  App Router      │  HTTP /  │  Rutas REST      │         │
│   │  Server Comps    │  WS      │  WebSockets      │         │
│   │  Tailwind +      │ ───────▶ │  Prisma ORM      │         │
│   │  shadcn/ui       │          │  Pino logger     │         │
│   └──────────────────┘          └────────┬─────────┘         │
│            │                             │                   │
│            └──────────┬──────────────────┘                   │
│                       ▼                                      │
│            packages/shared (tipos + utils)                   │
│                                                              │
└───────────────────────────────┬──────────────────────────────┘
                                 │
                  ┌──────────────┴──────────────┐
                  ▼                             ▼
            PostgreSQL 16                   Redis 7
            (datos)                         (caché, colas)
```

## Componentes

### `apps/web` — Frontend (Next.js 14, App Router)

- **Renderizado**: React Server Components por defecto; client components solo
  donde hay interactividad.
- **Estilos**: Tailwind CSS con tokens de diseño en variables CSS; componentes
  base de shadcn/ui.
- **Tema**: claro/oscuro mediante `next-themes` y la clase `.dark`.
- **Estructura**: `src/app` (rutas), `src/components` (UI), `src/lib`
  (utilidades), `src/hooks`.

### `apps/api` — Backend (Fastify)

- **Framework**: Fastify por su rendimiento y su sistema de plugins.
- **Persistencia**: Prisma ORM sobre PostgreSQL.
- **Logging**: Pino (JSON estructurado en producción, `pino-pretty` en dev).
- **Configuración**: variables de entorno validadas con Zod al arrancar.
- **Estructura**: `src/routes`, `src/plugins`, `src/services`, `src/utils`,
  `src/config`, `src/db`.

### `packages/shared` — Código compartido

- Tipos (DTOs y enums) y utilidades (dinero, validación, fechas) usados por web
  y api. Garantiza _type safety_ de extremo a extremo y evita duplicación.

## Decisiones transversales

| Tema             | Decisión                                              | ADR  |
| ---------------- | ----------------------------------------------------- | ---- |
| Estructura repo  | Monorepo con Turborepo + npm workspaces               | 0001 |
| Dinero           | Importes en centavos (enteros), nunca floats          | 0002 |
| Backend          | Fastify en lugar de Express                           | 0003 |
| Tipado           | TypeScript estricto en todo el monorepo               | 0004 |

## Flujo de datos (ejemplo: crear transacción)

1. El usuario envía el formulario en `apps/web`.
2. La web llama a `POST /transactions` en `apps/api`.
3. La API valida el payload (Zod) y, dentro de una transacción de base de datos,
   inserta la transacción y actualiza el saldo de la cuenta de forma atómica.
4. La API responde con el DTO tipado definido en `packages/shared`.

## Roadmap por fases

El proyecto se construye en 150 commits divididos en 8 fases. La **Fase 1
(Cimientos)** —cubierta por este documento— establece monorepo, tooling,
contenedores, CI, esquema de datos y los esqueletos de web y api.
