import axios, { type AxiosRequestConfig } from 'axios';

/**
 * Cliente HTTP hacia la API.
 *
 * - `withCredentials: true` envía la cookie httpOnly del refresh token.
 * - El access token vive solo en memoria (no en localStorage, para reducir el
 *   riesgo de XSS) y se adjunta como Bearer en cada petición.
 * - Si una respuesta es 401, se intenta refrescar el access token una vez y se
 *   reintenta la petición original (single-flight: una sola llamada de refresh
 *   aunque caduquen varias peticiones a la vez).
 */
const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export const api = axios.create({ baseURL: BASE_URL, withCredentials: true });

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

interface RefreshResponse {
  accessToken: string;
}

/**
 * Llama a /auth/refresh con un axios "limpio" (sin interceptores) para evitar
 * recursión. Devuelve el nuevo access token o null si no hay sesión válida.
 */
export async function refreshSession(): Promise<string | null> {
  try {
    const { data } = await axios.post<RefreshResponse>(
      '/auth/refresh',
      {},
      { baseURL: BASE_URL, withCredentials: true },
    );
    setAccessToken(data.accessToken);
    return data.accessToken;
  } catch {
    setAccessToken(null);
    return null;
  }
}

// Single-flight: comparte una única promesa de refresh entre peticiones simultáneas.
let refreshPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const asError = error instanceof Error ? error : new Error(String(error));
    if (!axios.isAxiosError(error) || !error.response || !error.config) {
      return Promise.reject(asError);
    }

    const original = error.config as AxiosRequestConfig & { _retry?: boolean };
    const isAuthRoute =
      original.url?.includes('/auth/login') || original.url?.includes('/auth/refresh');

    if (error.response.status === 401 && !original._retry && !isAuthRoute) {
      original._retry = true;
      refreshPromise ??= refreshSession().finally(() => {
        refreshPromise = null;
      });
      const newToken = await refreshPromise;
      if (newToken) {
        original.headers = { ...original.headers, Authorization: `Bearer ${newToken}` };
        return api.request(original);
      }
    }

    return Promise.reject(error);
  },
);
