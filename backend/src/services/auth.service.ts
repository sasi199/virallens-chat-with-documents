import { prisma } from '../database/prisma.js';
import { Prisma, type User } from '../generated/prisma/client.js';
import { AppError } from '../utils/app-error.js';
import { hashPassword, verifyPassword } from './password.service.js';
import { issueToken, readToken } from './token.service.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function toPublicUser({ id, email, name, createdAt }: User): PublicUser {
  return { id, email, name, createdAt };
}

function authResult(user: User): AuthResult {
  return {
    user: toPublicUser(user),
    token: issueToken({ userId: user.id, tokenVersion: user.tokenVersion }),
  };
}

export async function register(input: {
  email: string;
  password: string;
  name: string;
}): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await prisma.user.create({
      data: { email: input.email, name: input.name, passwordHash },
    });
    return authResult(user);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw error;
  }
}

// Compared when the email is unknown, so response time does not reveal which emails exist.
const unknownUserHash = hashPassword('unknown-user');

export async function login(email: string, password: string): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await verifyPassword(password, user?.passwordHash ?? (await unknownUserHash));
  if (!user || !matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  return authResult(user);
}

/** Signs the user out everywhere by invalidating every token issued so far. */
export async function logout(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
}

/** Returns null unless the token is valid and its user still exists and has not signed out. */
export async function authenticateToken(token: unknown): Promise<PublicUser | null> {
  const session = readToken(token);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.tokenVersion !== session.tokenVersion) return null;
  return toPublicUser(user);
}
