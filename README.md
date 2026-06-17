<div align="center">

# 🏦 FinVault

**Sistema Fintech de Pagos y Analíticas**

_Plataforma de gestión financiera personal: cuentas, transacciones, presupuestos, metas de ahorro y pagos reales con Stripe._

[![CI](https://img.shields.io/badge/CI-pending-lightgrey)](#)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)](https://www.typescriptlang.org/)

</div>

---

## 📖 Sobre el proyecto

FinVault es una aplicación fintech full-stack construida con estándares de ingeniería de nivel senior.
Permite a los usuarios gestionar cuentas bancarias, registrar y categorizar transacciones, definir
presupuestos y metas de ahorro, recibir notificaciones en tiempo real y procesar pagos reales con Stripe.

Este repositorio es un **monorepo** que aloja el frontend, el backend y el código compartido.

## 🧱 Stack tecnológico

| Capa            | Tecnologías                                                        |
| --------------- | ------------------------------------------------------------------ |
| **Lenguaje**    | TypeScript (modo estricto)                                         |
| **Frontend**    | Next.js 14+ (App Router), Tailwind CSS, shadcn/ui, Recharts        |
| **Backend**     | Fastify, Prisma ORM, Pino                                          |
| **Datos**       | PostgreSQL, Redis                                                  |
| **Tiempo real** | Socket.io, Server-Sent Events                                     |
| **Pagos**       | Stripe API                                                         |
| **Infra**       | Docker, docker-compose, GitHub Actions                            |
| **Calidad**     | ESLint, Prettier, Husky, commitlint, Vitest, Playwright           |
| **Observab.**   | Sentry, logging estructurado, métricas Prometheus                 |

## 📂 Arquitectura del monorepo

```
finvault/
├── apps/
│   ├── api/          # Backend Fastify + Prisma (API REST + WebSockets)
│   └── web/          # Frontend Next.js 14 (App Router)
├── packages/
│   └── shared/       # Tipos y utilidades compartidas entre web y api
├── docs/             # Documentación técnica y ADRs
├── docker-compose.yml
├── turbo.json        # Orquestación de tareas del monorepo
└── package.json      # Workspace raíz
```

## 🚀 Cómo empezar

### Requisitos previos

- [Node.js](https://nodejs.org/) >= 20
- [npm](https://www.npmjs.com/) >= 10
- [Docker](https://www.docker.com/) y Docker Compose

### Instalación

```bash
# 1. Clonar el repositorio
git clone https://github.com/<tu-usuario>/finvault.git
cd finvault

# 2. Instalar dependencias (workspaces)
npm install

# 3. Copiar y configurar variables de entorno
cp .env.example .env

# 4. Levantar PostgreSQL y Redis
docker compose up -d postgres redis

# 5. Aplicar migraciones y seeds
npm run db:migrate
npm run db:seed

# 6. Arrancar en modo desarrollo (web + api)
npm run dev
```

| Servicio | URL                     |
| -------- | ----------------------- |
| Web      | http://localhost:3000   |
| API      | http://localhost:3001   |

## 🧪 Scripts principales

| Comando             | Descripción                                       |
| ------------------- | ------------------------------------------------- |
| `npm run dev`       | Arranca web y api en modo desarrollo              |
| `npm run build`     | Compila todos los paquetes                        |
| `npm run lint`      | Linter en todo el monorepo                        |
| `npm run typecheck` | Verificación de tipos                             |
| `npm run test`      | Ejecuta los tests con Vitest                      |
| `npm run format`    | Formatea el código con Prettier                   |

## 🗺️ Roadmap

El proyecto se construye en **150 commits** divididos en 8 fases. Ver el detalle en
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

1. 🏗️ Cimientos del castillo — _Setup y fundaciones_ ← **fase actual**
2. 🔐 El muro de seguridad — _Autenticación y autorización_
3. 🏰 El corazón del sistema — _Lógica de negocio_
4. ⚡ Tiempo real y notificaciones
5. 💳 Integración con Stripe
6. 🚀 Rendimiento y escalabilidad
7. 📊 Observabilidad y DevOps
8. ✨ Toque final y lanzamiento

## 🤝 Contribuir

Este proyecto usa [Conventional Commits](https://www.conventionalcommits.org/). Antes de cada commit
se ejecutan automáticamente lint y formateo mediante Husky.

## 📄 Licencia

Distribuido bajo licencia MIT. Ver [`LICENSE`](LICENSE).
