import type { ErrorRequestHandler } from 'express';
import multer from 'multer';

import { env } from '../config/env.js';
import type { ApiFailure } from '../types/api.js';
import { AppError } from '../utils/app-error.js';

/** Client errors raised by Express itself, e.g. malformed JSON or an oversized body. */
function isHttpClientError(err: unknown): err is Error & { status: number } {
  return (
    err instanceof Error &&
    'expose' in err &&
    err.expose === true &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  );
}

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof multer.MulterError) {
    return err.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'FILE_TOO_LARGE', `Files can be up to ${env.maxUploadMb} MB`)
      : new AppError(400, 'INVALID_UPLOAD', err.message);
  }
  if (isHttpClientError(err)) return new AppError(err.status, 'BAD_REQUEST', err.message);
  return new AppError(500, 'INTERNAL_SERVER_ERROR', 'Something went wrong');
}

/** Must be registered last. Express 5 also forwards rejected async handlers here. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = toAppError(err);
  const { statusCode, code, message, fields } = appError;

  // Log unexpected errors in full; clients only receive the safe message.
  if (appError !== err && statusCode >= 500) console.error(err);

  const body: ApiFailure = { success: false, error: { code, message, ...(fields && { fields }) } };
  res.status(statusCode).json(body);
};
