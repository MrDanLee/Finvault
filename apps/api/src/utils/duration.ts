/**
 * Convierte duraciones cortas tipo '15m', '7d', '30s', '12h' a milisegundos.
 * Útil para calcular expiraciones a partir de las variables de entorno.
 */
const UNIT_MS = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
} as const;

export function durationToMs(value: string): number {
  const match = /^(\d+)\s*([smhd])$/.exec(value.trim());
  if (!match) {
    throw new Error(`Duración inválida: "${value}" (usa formatos como 15m, 7d)`);
  }
  const amount = Number(match[1]);
  const unit = match[2] as keyof typeof UNIT_MS;
  return amount * UNIT_MS[unit];
}
