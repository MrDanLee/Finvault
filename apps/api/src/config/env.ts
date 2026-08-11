import { z } from 'zod';

const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
);

const productionPlaceholder = /change[_-]?me|replace[_-]?me|example\.com/i;
const insecureSecret = /^(?:finvault|password|postgres|secret|test(?:-|$)|ci(?:-|$))/i;

/**
 * Esquema de validación de variables de entorno de la API.
 *
 * Si falta una variable obligatoria o tiene un formato inválido, la app
 * falla al arrancar con un mensaje claro en vez de romperse en runtime.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

    // Base de datos
    DATABASE_URL: z.string().url(),

    // Redis
    REDIS_URL: z.string().url().default('redis://localhost:6379'),

    // Servidor
    API_PORT: z.coerce.number().int().positive().default(3001),
    API_HOST: z.string().default('0.0.0.0'),
    GIT_SHA: z.string().trim().min(1).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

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
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    GITHUB_CLIENT_ID: optionalString,
    GITHUB_CLIENT_SECRET: optionalString,

    // Observabilidad (opcional).
    SENTRY_DSN: optionalString,

    // Stripe (opcional; la facturación se activa si hay clave secreta).
    STRIPE_SECRET_KEY: optionalString,
    STRIPE_WEBHOOK_SECRET: optionalString,
    // IDs de precio de Stripe para cada plan de pago.
    STRIPE_PRICE_PRO: optionalString,
    STRIPE_PRICE_ENTERPRISE: optionalString,
  })
  .superRefine((env, ctx) => {
    const addIssue = (key: keyof typeof env, message: string): void => {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message });
    };

    for (const [idKey, secretKey] of [
      ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
      ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
    ] as const) {
      if (Boolean(env[idKey]) !== Boolean(env[secretKey])) {
        addIssue(idKey, `${idKey} y ${secretKey} deben configurarse juntos`);
      }
    }

    if (env.NODE_ENV !== 'production') return;

    for (const key of [
      'DATABASE_URL',
      'REDIS_URL',
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'COOKIE_SECRET',
      'ENCRYPTION_KEY',
      'WEB_URL',
      'API_URL',
    ] as const) {
      if (productionPlaceholder.test(env[key])) {
        addIssue(key, 'No se permiten placeholders en producción');
      }
    }

    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'COOKIE_SECRET'] as const) {
      if (env[key].length < 32 || insecureSecret.test(env[key])) {
        addIssue(key, 'Debe ser un secreto aleatorio de al menos 32 caracteres');
      }
    }

    for (const key of ['WEB_URL', 'API_URL'] as const) {
      if (!env[key].startsWith('https://')) {
        addIssue(key, 'Debe utilizar HTTPS en producción');
      }
    }

    if (!env.DATABASE_URL.startsWith('postgresql://')) {
      addIssue('DATABASE_URL', 'Debe utilizar el esquema postgresql://');
    }
    if (!/^rediss?:\/\//.test(env.REDIS_URL)) {
      addIssue('REDIS_URL', 'Debe utilizar el esquema redis:// o rediss://');
    }
    if (!/^[0-9a-f]{40}$/.test(env.GIT_SHA)) {
      addIssue('GIT_SHA', 'Debe ser el SHA Git completo de 40 caracteres en producción');
    }
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Valida `process.env` contra el esquema y devuelve un objeto tipado.
 * Llama a esta función una sola vez al arrancar el servidor.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (source.NODE_ENV === 'production') {
    const required = [
      'DATABASE_URL',
      'REDIS_URL',
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'COOKIE_SECRET',
      'ENCRYPTION_KEY',
      'WEB_URL',
      'API_URL',
    ] as const;
    const missing = required.filter((key) => !source[key]?.trim());
    if (missing.length > 0) {
      throw new Error(
        `❌ Variables de entorno inválidas:\n${missing
          .map((key) => `  - ${key}: Obligatoria en producción`)
          .join('\n')}`,
      );
    }
  }

  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`❌ Variables de entorno inválidas:\n${issues}`);
  }

  return parsed.data;
}
