/**
 * Endpoints del navegador.
 *
 * Producción usa siempre el origen de la página. Nginx elimina el prefijo
 * `/api` antes de reenviar HTTP/SSE y enruta la ruta estándar de Socket.IO.
 * Desarrollo conserva el API local en un puerto separado.
 */
const LOCAL_API_ORIGIN = 'http://localhost:3001';

export const API_BASE_URL = process.env.NODE_ENV === 'production' ? '/api' : LOCAL_API_ORIGIN;

export const SOCKET_ORIGIN = process.env.NODE_ENV === 'production' ? undefined : LOCAL_API_ORIGIN;

export const dashboardStreamUrl = (token: string): string =>
  `${API_BASE_URL}/stream/dashboard?token=${encodeURIComponent(token)}`;
