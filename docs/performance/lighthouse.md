# Performance audit (Lighthouse / Core Web Vitals)

Objetivo: **95+** en Performance, Accesibilidad, Best Practices y SEO.

## Ejecutar

```bash
npm i -g @lhci/cli
cd apps/web && npm run build && lhci autorun
```

Usa `apps/web/lighthouserc.json`, que arranca el servidor, audita varias páginas
3 veces y comprueba los umbrales (falla el CI si no se cumplen).

## Core Web Vitals (objetivos)

| Métrica                              | Bueno     | Qué mide                              |
| ------------------------------------ | --------- | ------------------------------------- |
| LCP (Largest Contentful Paint)       | < 2.5 s   | Cuándo aparece el contenido principal |
| CLS (Cumulative Layout Shift)        | < 0.1     | Estabilidad visual (saltos de layout) |
| INP / TBT (interactividad)           | < 200 ms  | Respuesta a la interacción            |

## Optimizaciones aplicadas en esta fase

- **Code splitting / lazy loading** de gráficas (Recharts fuera del bundle
  inicial) → menor JS inicial, mejor LCP/TBT.
- **next/image** (AVIF/WebP, lazy) para avatares y assets → menos bytes.
- **Skeletons** en carga (charts) → mejor _perceived performance_ y CLS estable.
- **Compresión** gzip/brotli en la API → respuestas más pequeñas.
- **React Query** (stale-while-revalidate) + **prefetch en hover** → navegación
  percibida como instantánea.
- **Virtualización** de listas largas → evita bloquear el hilo principal.
- **Service Worker** (offline-first) → cargas repetidas desde caché.

## Proceso

1. `lhci autorun` y leer el informe (LCP/CLS/TBT por página).
2. Atacar la métrica peor: imágenes, JS no usado, fuentes, etc.
3. Documentar antes/después y volver a medir.
