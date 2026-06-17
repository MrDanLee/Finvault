# Post-mortem y lecciones aprendidas — FinVault

## Métricas del proyecto

| Métrica | Valor |
| ------- | ----- |
| Commits | 149 (plan de 150) |
| Archivos TS/TSX | 211 |
| Líneas TS/TSX | ~13.600 |
| Ficheros de test | 25 (≈139 tests) |
| Migraciones de BD | 11 |
| Fases | 8 (cimientos → lanzamiento) |

## Qué salió bien

- **Arquitectura por capas y servicios puros.** Separar lógica (servicios) de
  transporte (rutas) hizo el código testeable de verdad: la mayoría de bugs se
  cazaron con tests unitarios rápidos.
- **Dinero en centavos desde el día 1.** Cero errores de coma flotante.
- **Abstracción del proveedor de pagos (gateway).** Permitió implementar y
  testear TODA la lógica de Stripe (idempotencia, webhooks, dunning) con un fake,
  sin depender de la red ni de claves reales.
- **Degradación elegante.** Redis/Stripe/Sentry opcionales: la app arranca y
  funciona aunque falten, lo que simplifica enormemente desarrollo y tests.
- **Verificación continua.** Lint + typecheck + tests + build tras cada commit
  mantuvieron `main` siempre verde.

## Qué fue difícil

- **Columna generada `search_vector`.** Vive solo en SQL, no en el schema de
  Prisma, así que `migrate dev` intentaba borrarla. Solución: migraciones
  escritas a mano + `migrate deploy`. Lección: documentarlo para el equipo.
- **`exactOptionalPropertyTypes`.** Obliga a construir objetos condicionalmente
  (`...(x ? { x } : {})`) en vez de pasar `undefined`. Más verboso pero más
  correcto.
- **Tipos de librerías.** BullMQ (tipos condicionales irreducibles con genéricos)
  y el override de content-type parser de Fastify para el webhook crudo costaron
  iteración.
- **Body crudo para webhooks.** El parser encapsulado no bastó; hubo que capturar
  `rawBody` a nivel global para verificar la firma de Stripe.

## Qué haría diferente

- Introducir **TanStack Query** desde el principio en el front (se migró tarde;
  conviven `useAsync` y `useQuery`).
- Definir **esquemas de respuesta** (Zod/JSON Schema) en las rutas desde el
  inicio para enriquecer OpenAPI automáticamente.
- Añadir **2FA** y rotación de claves de cifrado en el roadmap inicial.

## Próximos pasos

- Unificar el data-fetching del front en React Query.
- E2E completos en CI contra un entorno efímero.
- Cobertura con umbral mínimo como gate de CI.
- 2FA (TOTP) y panel de administración con las métricas de negocio.
