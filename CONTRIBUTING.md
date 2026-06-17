# Guía de contribución

¡Gracias por tu interés en FinVault! Esta guía resume cómo trabajar en el repo.

## Requisitos

- Node.js ≥ 20, npm ≥ 10, Docker.
- Lee el [README](README.md) para el setup inicial.

## Flujo de trabajo

1. Crea una rama desde `main`: `git checkout -b feat/mi-cambio`.
2. Haz cambios pequeños y enfocados.
3. Asegúrate de que pasa todo en local:
   ```bash
   npm run lint && npm run typecheck && npm run test && npm run build
   ```
4. Abre un Pull Request hacia `main`. El CI debe estar verde.

## Conventional Commits

Los mensajes siguen [Conventional Commits](https://www.conventionalcommits.org/)
(lo valida `commitlint` vía Husky):

```
<tipo>: <descripción en imperativo>

# tipos: feat, fix, docs, style, refactor, perf, test, ci, ops, security, build, chore
```

Ejemplos: `feat: añadir exportación a PDF`, `fix: corregir saldo en transferencias`.

## Estilo de código

- TypeScript en **modo estricto**; sin `any` salvo casos justificados.
- ESLint + Prettier se ejecutan en pre-commit (lint-staged). No los desactives.
- **Dinero siempre en centavos** (enteros), nunca floats.
- Lógica de negocio en `services/` (testeable); las rutas solo orquestan.
- Comentarios que expliquen el _porqué_, no el _qué_.

## Tests

- Añade tests para la lógica nueva (Vitest). Casos límite incluidos.
- Tests de integración de API contra BD real; usa el gateway falso para Stripe.
- E2E con Playwright para flujos críticos de UI.

## Base de datos

- Cambios de esquema → migración Prisma. **Nota:** la columna generada
  `search_vector` exige migraciones escritas a mano + `prisma migrate deploy`
  (no uses `migrate dev` en tablas que la contengan). Ver
  [`docs/POSTMORTEM.md`](docs/POSTMORTEM.md).

## Seguridad

- Nunca comitees secretos (`.env`, `.env.prod` están ignorados).
- Reporta vulnerabilidades de forma privada al mantenedor, no en issues públicos.
