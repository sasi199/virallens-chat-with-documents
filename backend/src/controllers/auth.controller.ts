import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';

import { env } from '../config/env.js';
import { currentUser, SESSION_COOKIE } from '../middleware/authenticate.js';
import * as auth from '../services/auth.service.js';
import type { ApiResponse } from '../types/api.js';
import { validate } from '../utils/validate.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email'));

const registerSchema = z.object({
  name: z.string('Enter your name').trim().min(1, 'Enter your name').max(100),
  email,
  password: z
    .string('Enter a password')
    .min(8, 'Use at least 8 characters for the password')
    .max(128),
});

const loginSchema = z.object({
  email,
  password: z.string('Enter your password').min(1, 'Enter your password').max(128),
});

// httpOnly: page scripts, including injected ones, cannot read the token.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: env.cookieSameSite,
  path: '/api',
};

type UserResponse = Response<ApiResponse<{ user: auth.PublicUser }>>;

function signIn(res: UserResponse, status: number, { user, token }: auth.AuthResult): void {
  res
    .status(status)
    .cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: env.sessionHours * 3_600_000 })
    .json({ success: true, data: { user } });
}

export async function register(req: Request, res: UserResponse): Promise<void> {
  signIn(res, 201, await auth.register(validate(registerSchema, req.body)));
}

export async function login(req: Request, res: UserResponse): Promise<void> {
  const { email, password } = validate(loginSchema, req.body);
  signIn(res, 200, await auth.login(email, password));
}

export async function logout(req: Request, res: Response): Promise<void> {
  await auth.logout(currentUser(req).id);
  res.clearCookie(SESSION_COOKIE, cookieOptions).status(204).end();
}

export function me(req: Request, res: UserResponse): void {
  res.json({ success: true, data: { user: currentUser(req) } });
}
