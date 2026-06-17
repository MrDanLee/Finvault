# ADR-0004: TypeScript en modo estricto en todo el monorepo

- **Estado**: aceptado
- **Fecha**: 2026-06-17

## Contexto

Un sistema fintech debe minimizar los errores en tiempo de ejecución. TypeScript
sin `strict` deja pasar `null`/`undefined` no controlados, `any` implícitos y
otros fallos que se detectan tarde.

## Decisión

Activar `strict: true` y comprobaciones adicionales (`noUncheckedIndexedAccess`,
`noImplicitOverride`, `noUnusedLocals`, `exactOptionalPropertyTypes`, etc.) en un
`tsconfig.base.json` que todos los paquetes extienden.

## Consecuencias

- ✅ Muchos errores se detectan en tiempo de compilación, no en producción.
- ✅ Mejor autocompletado y refactors más seguros.
- ⚠️ Más fricción inicial: hay que tipar y manejar casos límite explícitamente.
- ⚠️ Algunas librerías con tipos pobres requieren _wrappers_ o `skipLibCheck`.
