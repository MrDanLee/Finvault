# Cobertura de tests

## Cómo medir

```bash
npm run test:coverage --workspace=@finvault/api   # backend (provider v8)
cd packages/shared && npx vitest run --coverage    # utilidades compartidas
```

## Estrategia

La cobertura se concentra donde más duele un bug: **la lógica de negocio y el
dinero**. No perseguimos el 100% en glue/UI, sino alta cobertura del núcleo:

- **Lógica financiera** (`balanceDelta`, transferencias atómicas, presupuestos,
  metas, idempotencia de pagos, mapeos de estado): cubierta con tests unitarios
  y de integración.
- **Utilidades de dinero y validación** (`packages/shared`): 100% en `money.ts`
  y `validation.ts`; `date.ts` cubierto.
- **API** (rutas y servicios): tests de integración contra BD real (auth,
  finanzas, notificaciones, websockets, Stripe con gateway falso).

## Edge cases verificados

- Importes en **centavos**: redondeo, negativos, cero, `0.1 + 0.2`, importes
  grandes (sin errores de float).
- Fechas: inicio/fin de mes, febrero bisiesto.
- Validación: emails inválidos, contraseñas débiles, **unicode**.
- Concurrencia: idempotencia de pagos bajo peticiones simultáneas.
- Autorización: acceso cruzado entre usuarios (sockets, pagos) → denegado.

## Suite actual

- API: 116 tests · Web: 3 · Shared: 20 → **139 tests**.
- Objetivo de cobertura del núcleo (servicios + utils): **80%+**.
- El CI ejecuta toda la suite en cada push (matriz Node 20/22).
