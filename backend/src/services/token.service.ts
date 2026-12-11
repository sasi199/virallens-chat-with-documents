import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';

const ISSUER = 'virallens';

export interface Session {
  userId: string;
  tokenVersion: number;
}

function secret(): string {
  if (!env.jwtSecret) throw new Error('JWT_SECRET is not set');
  return env.jwtSecret;
}

export function issueToken({ userId, tokenVersion }: Session): string {
  return jwt.sign({ ver: tokenVersion }, secret(), {
    algorithm: 'HS256',
    issuer: ISSUER,
    subject: userId,
    expiresIn: env.sessionHours * 60 * 60,
  });
}

/** Returns null for a token that is missing, malformed, expired or wrongly signed. */
export function readToken(token: unknown): Session | null {
  if (typeof token !== 'string') return null;
  try {
    const payload = jwt.verify(token, secret(), { algorithms: ['HS256'], issuer: ISSUER });
    if (typeof payload === 'string' || !payload.sub || typeof payload.ver !== 'number') return null;
    return { userId: payload.sub, tokenVersion: payload.ver };
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}
