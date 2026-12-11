import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { prisma } from '../../src/database/prisma.js';
import { app, resetDatabase, signUp } from '../helpers/app.js';

const account = { name: 'Asha', email: 'Asha@Example.com', password: 'password123' };

beforeEach(resetDatabase);

describe('registration', () => {
  it('creates an account, signs in, and returns no secrets', async () => {
    const res = await request(app).post('/api/auth/register').send(account).expect(201);
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Asha',
      email: 'asha@example.com',
      createdAt: expect.any(String),
    });
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    const saved = await prisma.user.findFirstOrThrow();
    expect(saved.passwordHash).not.toContain(account.password);
  });

  it('rejects an email already used, in any letter case', async () => {
    await request(app).post('/api/auth/register').send(account).expect(201);
    const again = { ...account, email: 'ASHA@example.com' };
    const res = await request(app).post('/api/auth/register').send(again).expect(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    ['email', { ...account, email: 'nope' }],
    ['password', { ...account, password: 'short' }],
    ['name', { ...account, name: ' ' }],
    ['email', { name: 'Asha', password: 'password123' }],
  ])('names the invalid field: %s', async (field, body) => {
    const res = await request(app).post('/api/auth/register').send(body).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
  });

  it('rejects a request without a body', async () => {
    await request(app).post('/api/auth/register').expect(400);
  });
});

describe('login and logout', () => {
  beforeEach(() => signUp('asha@example.com'));

  it('signs in with the right password', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ email: 'ASHA@example.com', password: 'password123' })
      .expect(200);
    const res = await agent.get('/api/auth/me').expect(200);
    expect(res.body.data.user.email).toBe('asha@example.com');
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const attempt = (email: string) =>
      request(app).post('/api/auth/login').send({ email, password: 'wrong-password' }).expect(401);
    const wrongPassword = await attempt('asha@example.com');
    const unknownEmail = await attempt('nobody@example.com');
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('invalidates the token on logout, even if it was copied', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'password123' });
    const cookie = String(res.headers['set-cookie']).split(';')[0] ?? '';
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
    await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
  });
});

describe('protected routes', () => {
  const id = '00000000-0000-4000-8000-000000000000';

  it.each([
    ['get', '/api/auth/me'],
    ['post', '/api/auth/logout'],
    ['get', '/api/documents'],
    ['post', '/api/documents'],
    ['get', `/api/documents/${id}`],
    ['delete', `/api/documents/${id}`],
    ['post', `/api/documents/${id}/versions`],
    ['get', `/api/documents/${id}/versions/${id}/file`],
    ['post', `/api/documents/${id}/versions/${id}/retry`],
    ['get', '/api/chats'],
    ['post', '/api/chats'],
    ['get', `/api/chats/${id}`],
    ['patch', `/api/chats/${id}`],
    ['delete', `/api/chats/${id}`],
    ['post', `/api/chats/${id}/messages`],
  ] as const)('%s %s needs a session', async (method, path) => {
    const res = await request(app)[method](path).expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects changes sent from another website', async () => {
    const agent = await signUp('asha2@example.com');
    const res = await agent.post('/api/auth/logout').set('Origin', 'http://evil.test').expect(403);
    expect(res.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
    await agent.post('/api/auth/logout').set('Origin', 'http://localhost:3000').expect(204);
  });
});

describe('health', () => {
  it('reports that the API and database work', async () => {
    await request(app).get('/api/health').expect(200);
    const res = await request(app).get('/api/health/ready').expect(200);
    expect(res.body.data).toMatchObject({ ready: true, database: 'ok' });
  });
});
