# ADR-0002: Representar el dinero en centavos (enteros)

- **Estado**: aceptado
- **Fecha**: 2026-06-17

## Contexto

Los números de coma flotante (`float`/`double`) no representan exactamente los
decimales: `0.1 + 0.2 === 0.30000000000000004`. En una aplicación financiera,
estos errores de redondeo son inaceptables: el dinero SIEMPRE debe cuadrar.

## Decisión

Almacenar y operar todos los importes como **enteros en centavos**. Los campos
de base de datos se nombran con el sufijo `Cents` (p. ej. `balanceCents`,
`amountCents`). La conversión a/desde unidades y el formateo localizado se
centralizan en `packages/shared/src/utils/money.ts`.

## Consecuencias

- ✅ Aritmética exacta: sumas, restas y comparaciones sin errores de redondeo.
- ✅ Una única fuente de verdad para formatear moneda (`formatMoney`).
- ⚠️ Hay que convertir en los límites del sistema (UI ↔ centavos) con cuidado.
- ⚠️ Operaciones como porcentajes o divisiones requieren redondeo explícito y
  documentado.
