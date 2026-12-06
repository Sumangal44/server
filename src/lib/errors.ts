import type { ContentfulStatusCode } from 'hono/utils/http-status';

export class AppError extends Error {
  readonly statusCode: ContentfulStatusCode;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: ContentfulStatusCode, code: string, message?: string, details?: unknown) {
    super(message ?? code);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code = 'BAD_REQUEST', message = 'Bad request', details?: unknown) =>
  new AppError(400, code, message, details);

export const unauthorized = (code = 'UNAUTHORIZED', message = 'Unauthorized') =>
  new AppError(401, code, message);

export const forbidden = (
  code = 'FORBIDDEN',
  message = 'You do not have access to this resource',
) => new AppError(403, code, message);

export const notFound = (code = 'NOT_FOUND', message = 'Resource not found') =>
  new AppError(404, code, message);

export const conflict = (code = 'CONFLICT', message = 'Resource already exists') =>
  new AppError(409, code, message);
