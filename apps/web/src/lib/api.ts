import axios from 'axios';

/**
 * Cliente HTTP hacia la API.
 *
 * - `withCredentials: true` envía la cookie httpOnly del refresh token.
 * - El access token vive solo en memoria (no en localStorage, para reducir el
 *   riesgo de XSS) y se adjunta como Bearer en cada petición.
 */
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
  withCredentials: true,
});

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
