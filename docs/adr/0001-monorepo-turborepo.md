# ADR-0001: Usar un monorepo con Turborepo

- **Estado**: aceptado
- **Fecha**: 2026-06-17

## Contexto

FinVault tiene frontend (Next.js) y backend (Fastify) que comparten tipos y
utilidades. Mantenerlos en repos separados obligaría a publicar paquetes y
sincronizar versiones manualmente, con riesgo de desincronización de contratos.

## Decisión

Usar un **monorepo** gestionado con **npm workspaces** para la instalación de
dependencias y **Turborepo** para orquestar y cachear las tareas (`build`,
`lint`, `test`, `typecheck`). Estructura: `apps/*` para aplicaciones y
`packages/*` para código compartido.

## Consecuencias

- ✅ Un único `npm install`; los tipos compartidos se actualizan al instante.
- ✅ Caché de tareas y ejecución en paralelo aceleran el desarrollo y el CI.
- ✅ Un solo pipeline de CI y un solo historial de versiones.
- ⚠️ La configuración inicial es más compleja (workspaces, project references).
- ⚠️ Requiere disciplina para no acoplar paquetes que deberían ser independientes.
