/**
 * Utilidades de sanitización de entradas.
 *
 * Defensa en profundidad:
 *  - SQL injection → lo previene Prisma con consultas parametrizadas.
 *  - XSS → el output se escapa en el frontend; aquí limpiamos caracteres
 *    peligrosos (bytes nulos, control) y ofrecemos `escapeHtml` para cualquier
 *    contenido que el servidor llegue a renderizar.
 */

// Caracteres de control C0 (incluye el byte nulo) y DEL (0x7F).
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = new RegExp('[\\u0000-\\u001F\\u007F]', 'g');

/** Quita bytes nulos y caracteres de control, normaliza Unicode y recorta. */
export function sanitizeString(value: string): string {
  return value.replace(CONTROL_CHARS, '').normalize('NFC').trim();
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa caracteres con significado en HTML para prevenir XSS al renderizar. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);
}

/**
 * Recorre un valor recursivamente saneando todos los strings.
 * No altera la estructura; solo limpia el contenido textual.
 */
export function sanitizeDeep<T>(value: T): T {
  if (typeof value === 'string') {
    return sanitizeString(value) as T;
  }
  if (Array.isArray(value)) {
    return (value as unknown[]).map((item) => sanitizeDeep(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = sanitizeDeep(val);
    }
    return out as T;
  }
  return value;
}
