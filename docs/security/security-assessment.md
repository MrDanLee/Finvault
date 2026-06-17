# Security Assessment — FinVault

Revisión de seguridad previa al lanzamiento. Fecha: 2026-06-17.

## OWASP Top 10 — cobertura

| Riesgo | Mitigación en FinVault |
| ------ | ---------------------- |
| A01 Broken Access Control | Auth JWT + RBAC (`authorize`), feature flags por plan, ownership checks en cada query (`where: { userId }`). |
| A02 Cryptographic Failures | Contraseñas con bcrypt; datos sensibles cifrados AES-256; secretos fuera del código (env). TLS/HSTS en prod. |
| A03 Injection | Prisma (consultas parametrizadas), validación Zod en cada endpoint, sanitización de inputs. |
| A04 Insecure Design | Idempotencia en pagos, transacciones ACID, dinero en centavos, rate limiting. |
| A05 Security Misconfiguration | Helmet (CSP estricta, HSTS, COOP/CORP), CORS restringido, headers OWASP, usuario no-root en Docker. |
| A06 Vulnerable Components | `npm audit` en CI (gate en high/critical de producción), Dependabot recomendado. |
| A07 Auth Failures | Access/refresh tokens, rotación con detección de reúso, verificación de email, reset de un solo uso, rate limit en login. |
| A08 Data Integrity Failures | Webhooks de Stripe con verificación de firma + idempotencia; CI con lint/type/test/build. |
| A09 Logging & Monitoring | Logging estructurado (Pino), correlation IDs, Sentry, métricas Prometheus, audit log. |
| A10 SSRF | La API no hace fetch a URLs controladas por el usuario. |

## Auditoría de dependencias

`npm audit` (2026-06-17):

- **Producción** (`npm audit --omit=dev`): solo vulnerabilidades **moderate**
  (transitivas de `node-cron`). El gate de CI falla con high/critical de
  producción → build limpio.
- **Dev** (test tooling): 1 high + 1 critical en `vite`/`vitest`, que **no se
  despliegan**. Se actualizarán al subir de versión mayor de Vitest.

## Gestión de secretos

- Nunca en el repo: `.env`, `.env.prod` están en `.gitignore`.
- Validación con Zod al arrancar: la app no levanta con secretos ausentes/mal
  formados.
- Cabeceras sensibles redactadas en logs (`authorization`, `cookie`).

## Hallazgos y acciones

| Severidad | Hallazgo | Acción |
| --------- | -------- | ------ |
| Baja | `node-cron` con dependencia moderate | Migrar tareas a BullMQ (repeatable jobs) — ya disponible. |
| Baja | Vitest/vite con CVE dev | Actualizar major de Vitest. |
| Info | Falta 2FA | Backlog: TOTP para cuentas. |

## Pentesting básico realizado

- Rutas protegidas sin token → 401 (testeado).
- Acceso a recursos de otro usuario → no posible (ownership en queries; testeado
  en sockets y pagos).
- Webhook con firma inválida → 400 (testeado).
- Rate limiting activo en login/registro.
