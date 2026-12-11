import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from '../../src/services/password.service.js';
import { issueToken, readToken } from '../../src/services/token.service.js';

const SECRET = process.env.JWT_SECRET ?? '';
const payload = { sub: 'user', iss: 'virallens', ver: 0 };

describe('passwords', () => {
  it('are hashed with a random salt and can be verified', async () => {
    const first = await hashPassword('correct horse');
    const second = await hashPassword('correct horse');
    expect(first).not.toContain('correct horse');
    expect(first).not.toBe(second);
    expect(await verifyPassword('correct horse', first)).toBe(true);
    expect(await verifyPassword('wrong horse', first)).toBe(false);
  });

  it('never match a malformed hash', async () => {
    expect(await verifyPassword('', '')).toBe(false);
  });
});

describe('tokens', () => {
  it('round-trip the session', () => {
    expect(readToken(issueToken({ userId: 'user', tokenVersion: 3 }))).toEqual({
      userId: 'user',
      tokenVersion: 3,
    });
  });

  it.each([
    ['missing', undefined],
    ['malformed', 'abc'],
    ['signed with another secret', jwt.sign(payload, 'x'.repeat(32))],
    ['unsigned', jwt.sign(payload, '', { algorithm: 'none' })],
    ['expired', jwt.sign(payload, SECRET, { expiresIn: -1 })],
    ['from another issuer', jwt.sign({ ...payload, iss: 'other' }, SECRET)],
  ])('are rejected when %s', (_name, token) => {
    expect(readToken(token)).toBeNull();
  });
});
