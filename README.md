<div align="center">

# 🏦 FinVault

**Sistema Fintech de Pagos y Analíticas**

_Plataforma full-stack de gestión financiera: cuentas, transacciones, presupuestos, metas de ahorro, notificaciones en tiempo real y pagos reales con Stripe._

[![CI](https://github.com/finvault/finvault/actions/workflows/ci.yml/badge.svg)](https://github.com/finvault/finvault/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/tests-139%20passing-success)](#-testing)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md)

</div>

---

## ✨ Demo

> 🎬 Vídeo y capturas en [`docs/demo/`](docs/demo/README.md).

Una app fintech completa, desplegable y de nivel producción: tiempo real,
pagos, observabilidad y rendimiento optimizado.

## 📖 Sobre el proyecto

FinVault es una aplicación fintech construida con estándares de ingeniería senior,
desarrollada en **150 commits** a lo largo de 8 fases. Un **monorepo** con
frontend, backend y código compartido.

### Funcionalidades destacadas

- 💰 **Cuentas y transacciones** con saldos atómicos (dinero en centavos) y
  transferencias ACID.
- 📊 **Analíticas**: dashboard, gráficas (Recharts), presupuestos, metas,
  búsqueda full-text y exportación CSV/PDF.
- ⚡ **Tiempo real**: WebSockets (Socket.io) + SSE, notificaciones en vivo,
  toasts y actualización automática entre pestañas.
- 🔐 **Seguridad bancaria**: JWT con rotación, OAuth, RBAC, cifrado AES-256,
  rate limiting distribuido, headers OWASP, audit log.
- 💳 **Stripe**: suscripciones, métodos de pago (Elements), webhooks firmados,
  **idempotencia**, dunning y feature flags por plan.
- 🚀 **Rendimiento**: caché multinivel (memoria + Redis), índices estratégicos,
  keyset pagination, DataLoader, lazy loading, virtualización, PWA offline.
- 📈 **Observabilidad**: logging estructurado, correlation IDs, Sentry, métricas
  Prometheus, health/readiness probes.
- ✨ **Toque final**: i18n (es/en), accesibilidad WCAG 2.1, command palette
  (⌘K), landing page, onboarding, dark mode.

## 🧱 Stack tecnológico

| Capa            | Tecnologías                                                  |
| --------------- | ------------------------------------------------------------ |
| **Lenguaje**    | TypeScript (modo estricto)                                   |
| **Frontend**    | Next.js 15 (App Router), Tailwind, shadcn/ui, Recharts, TanStack Query |
| **Backend**     | Fastify, Prisma ORM, Pino, BullMQ                            |
| **Datos**       | PostgreSQL, Redis                                            |
| **Tiempo real** | Socket.io, Server-Sent Events                               |
| **Pagos**       | Stripe (Subscriptions, Elements, Webhooks)                  |
| **Infra**       | Docker multi-stage, docker-compose, GitHub Actions          |
| **Calidad**     | ESLint, Prettier, Husky, commitlint, Vitest, Playwright     |
| **Observab.**   | Sentry, Prometheus, logging estructurado                    |

## 📂 Arquitectura del monorepo

```
finvault/
├── apps/
│   ├── api/          # Backend Fastify + Prisma (REST + WebSockets + SSE)
│   └── web/          # Frontend Next.js 15 (App Router, PWA)
├── packages/
│   └── shared/       # Tipos y utilidades compartidas (DRY end-to-end)
├── docs/             # Arquitectura, performance, seguridad, ops, runbooks
├── scripts/          # deploy, backup, restore, smoke
├── docker-compose.yml · docker-compose.prod.yml
└── turbo.json        # Orquestación de tareas del monorepo
```

Decisiones técnicas y diagramas en [`docs/`](docs/) — destacan
[`ARCHITECTURE.md`](docs/ARCHITECTURE.md), [performance](docs/performance/),
[security](docs/security/security-assessment.md) y [runbooks](docs/ops/runbooks.md).

## 🚀 Cómo empezar

### Requisitos

- Node.js ≥ 20 · npm ≥ 10 · Docker + Docker Compose

### Instalación

```bash
git clone https://github.com/<tu-usuario>/finvault.git
cd finvault
npm install
cp .env.example .env

docker compose up -d postgres redis   # dependencias
npm run db:migrate && npm run db:seed # esquema + datos demo
npm run dev                           # web + api
```

| Servicio        | URL                          |
| --------------- | ---------------------------- |
| Web             | http://localhost:3000        |
| API             | http://localhost:3001        |
| API docs        | http://localhost:3001/docs   |
| Métricas        | http://localhost:3001/metrics |

O todo en contenedores: `docker compose --profile full up -d`.

## 🧪 Testing

```bash
npm run test                              # toda la suite (Vitest)
npm run test:coverage --workspace=@finvault/api  # con cobertura
npm run test:e2e --workspace=@finvault/web       # E2E (Playwright)
```

139 tests (API 116 · Web 3 · Shared 20). Estrategia en
[`docs/testing/coverage.md`](docs/testing/coverage.md).

## 🛠️ Scripts principales

| Comando             | Descripción                          |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Arranca web y api en desarrollo      |
| `npm run build`     | Compila todos los paquetes           |
| `npm run lint`      | Linter en todo el monorepo           |
| `npm run typecheck` | Verificación de tipos                |
| `npm run test`      | Tests con Vitest                     |
| `npm run format`    | Formatea con Prettier                |

## 🗺️ Las 8 fases

1. 🏗️ Cimientos del castillo — _setup y fundaciones_
2. 🔐 El muro de seguridad — _auth y autorización_
3. 🏰 El corazón del sistema — _lógica de negocio_
4. ⚡ Tiempo real y notificaciones
5. 💳 Integración con Stripe
6. 🚀 Rendimiento y escalabilidad
7. 📊 Observabilidad y DevOps
8. ✨ Toque final y lanzamiento

## 🚢 Despliegue

Vercel (web) + Railway/Fly.io (API) + Neon/Supabase (PostgreSQL) + Upstash
(Redis). Guía completa en [`docs/ops/deployment.md`](docs/ops/deployment.md).
Pipeline CI/CD con build de imágenes → staging → E2E → producción y rollback.

## 🤝 Contribuir

Lee la [guía de contribución](CONTRIBUTING.md). Usamos
[Conventional Commits](https://www.conventionalcommits.org/); Husky ejecuta lint,
formateo y validación del mensaje antes de cada commit.

## 📄 Licencia

MIT — ver [LICENSE](LICENSE).

<div align="center">

_"No es sobre aprender 150 cosas. Es sobre construir UNA cosa extraordinaria, 150 veces mejor."_

</div>
