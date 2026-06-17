import { z } from 'zod';

/**
 * Esquema de validación de variables de entorno de la API.
 *
 * Si falta una variable obligatoria o tiene un formato inválido, la app
 * falla al arrancar con un mensaje claro en vez de romperse en runtime.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // Base de datos
  DATABASE_URL: z.string().url(),

  // Redis
  REDIS_URL: z.string().url().default('redis://localhost:6379'),

  // Servidor
  API_PORT: z.coerce.number().int().positive().default(3001),
  API_HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // JWT
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // Cookies y hashing
  COOKIE_SECRET: z.string().min(16),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  // Cifrado AES-256 de datos sensibles: 32 bytes en hex (64 caracteres).
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'Debe ser 64 caracteres hexadecimales (32 bytes)'),

  // URLs públicas
  WEB_URL: z.string().url().default('http://localhost:3000'),
  API_URL: z.string().url().default('http://localhost:3001'),

  // OAuth (opcional; cada proveedor se activa si tiene sus credenciales)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),

  // Observabilidad (opcional).
  SENTRY_DSN: z.string().optional(),

  // Stripe (opcional; la facturación se activa si hay clave secreta).
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  // IDs de precio de Stripe para cada plan de pago.
  STRIPE_PRICE_PRO: z.string().optional(),
  STRIPE_PRICE_ENTERPRISE: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Valida `process.env` contra el esquema y devuelve un objeto tipado.
 * Llama a esta función una sola vez al arrancar el servidor.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`❌ Variables de entorno inválidas:\n${issues}`);
  }

  return parsed.data;
}
