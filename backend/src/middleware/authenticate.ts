import type { Request, RequestHandler } from 'express';

import { authenticateToken, type PublicUser } from '../services/auth.service.js';
import { AppError } from '../utils/app-error.js';

export const SESSION_COOKIE = 'virallens_session';

const usersByRequest = new WeakMap<Request, PublicUser>();

function unauthenticated(): AppError {
  return new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
}

/** Rejects the request unless it carries a valid session cookie. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const user = await authenticateToken(req.cookies[SESSION_COOKIE]);
  if (!user) throw unauthenticated();
  usersByRequest.set(req, user);
  next();
};

/** The signed-in user. This is the only source of a user ID: never read one from request input. */
export function currentUser(req: Request): PublicUser {
  const user = usersByRequest.get(req);
  if (!user) throw unauthenticated();
  return user;
}
