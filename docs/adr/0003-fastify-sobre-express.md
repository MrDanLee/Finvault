# ADR-0003: Usar Fastify en lugar de Express

- **Estado**: aceptado
- **Fecha**: 2026-06-17

## Contexto

Necesitamos un framework HTTP para la API. Express es el estándar histórico,
pero su rendimiento, su soporte de TypeScript y su validación integrada son
limitados frente a alternativas modernas.

## Decisión

Usar **Fastify** como framework del backend.

## Consecuencias

- ✅ Mayor rendimiento (serialización JSON optimizada) y menor overhead.
- ✅ Sistema de plugins y encapsulación que favorece una arquitectura modular.
- ✅ Soporte de primera clase para TypeScript y validación de esquemas.
- ✅ Logger Pino integrado, alineado con nuestra estrategia de observabilidad.
- ⚠️ Ecosistema de middlewares más pequeño que el de Express (se mitiga con los
  plugins oficiales `@fastify/*`).
