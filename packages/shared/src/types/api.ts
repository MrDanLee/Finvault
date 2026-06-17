/**
 * Tipos genéricos de la API: envoltorios de respuesta y paginación.
 */

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
}

export interface Paginated<T> {
  items: T[];
  /** Cursor para pedir la siguiente página (null si no hay más). */
  nextCursor: string | null;
}

export type ApiResult<T> = { data: T } | { error: ApiError };
