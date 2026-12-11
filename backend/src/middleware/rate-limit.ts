import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';

import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
import { currentUser } from './authenticate.js';

const skip = (): boolean => env.nodeEnv === 'test';
const tooMany: RequestHandler = (_req, _res, next) => {
  next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests. Please wait and try again'));
};

/** Slows password guessing. */
export const authLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ''),
  skip,
  handler: tooMany,
});

/** Caps paid AI calls. Use after `authenticate`. */
export const questionLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => currentUser(req).id,
  skip,
  handler: tooMany,
});
