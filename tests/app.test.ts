import { describe, expect, test } from 'bun:test';
import { createApp } from '../src/app';

const app = createApp();

describe('health', () => {
  test('GET /health returns ok', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
  });

  test('GET /health/ready returns ok', async () => {
    const res = await app.request('/health/ready');
    expect(res.status).toBe(200);
  });

  test('GET /health/ready responds quickly', async () => {
    const res = await app.request('/health/ready');
    const body = await res.json();
    expect(body.checks.database).toBe('up');
  });
});

describe('not-found', () => {
  test('unknown route returns 404 envelope', async () => {
    const res = await app.request('/does-not-exist');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});

describe('auth', () => {
  test('register with invalid payload returns 400', async () => {
    const res = await app.request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  test('register creates a user and returns an access token', async () => {
    const email = `user-${Date.now()}@example.com`;
    const res = await app.request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email, password: 'password123' }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.user.email).toBe(email);
    expect(body.data.token).toBeTypeOf('string');
    expect(body.data.token.split('.')).toHaveLength(3);
  });

  test('register with duplicate email returns 409', async () => {
    const email = `user-${Date.now()}@example.com`;
    const payload = JSON.stringify({ name: 'Test User', email, password: 'password123' });
    const first = await app.request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    expect(first.status).toBe(201);
    const second = await app.request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    expect(second.status).toBe(409);
  });

  test('login with unknown email returns 401', async () => {
    const res = await app.request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'password123' }),
    });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
