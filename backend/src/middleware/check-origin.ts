import type { RequestHandler } from 'express';

import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/** CSRF protection: CORS hides responses from other sites but does not stop their requests. */
export const checkOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');
  if (origin && !SAFE_METHODS.includes(req.method) && !env.corsOrigins.includes(origin)) {
    throw new AppError(403, 'ORIGIN_NOT_ALLOWED', 'This origin is not allowed');
  }
  next();
};
