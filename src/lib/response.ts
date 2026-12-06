import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: ErrorBody;
}

export const success = <T>(c: Context, data: T, status: ContentfulStatusCode = 200) =>
  c.json({ success: true, data } satisfies ApiResponse<T>, status);

export const failure = (
  c: Context,
  status: ContentfulStatusCode,
  code: string,
  message: string,
  details?: unknown,
) =>
  c.json(
    {
      success: false,
      error: { code, message, ...(details !== undefined ? { details } : {}) },
    } satisfies ApiError,
    status,
  );
