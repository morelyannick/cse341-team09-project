import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const registerAccount = (displayName, email, password = 'valid-password-123') =>
  request(app)
    .post('/register')
    .type('form')
    .send({ displayName, email, password });

describe('User registration', () => {
  test('creates an account with normalized information and a hashed password', async () => {
    const response = await registerAccount(
      '  Test User  ',
      '  TEST@EXAMPLE.COM  '
    );

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/dashboard');

    const user = await getDb().collection('users').findOne({
      email: 'test@example.com'
    });

    expect(user).not.toBeNull();
    expect(user.displayName).toBe('Test User');
    expect(user.role).toBe('user');
    expect(user.passwordHash).toBeDefined();
    expect(user.passwordHash).not.toBe('valid-password-123');
    expect(user.passwordHash).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
    expect(user.createdAt).toBeInstanceOf(Date);
  });

  test('rejects invalid registration without creating an account', async () => {
    const response = await registerAccount(
      'Test User',
      'invalid-email',
      'short'
    );

    expect(response.status).toBe(400);

    const userCount = await getDb().collection('users').countDocuments();

    expect(userCount).toBe(0);
  });

  test('rejects duplicate email addresses without creating a second account', async () => {
    const firstResponse = await registerAccount(
      'First User',
      'duplicate@example.com'
    );

    expect(firstResponse.status).toBe(302);

    const secondResponse = await registerAccount(
      'Second User',
      'DUPLICATE@example.com'
    );

    expect(secondResponse.status).toBe(409);

    const matchingUsers = await getDb().collection('users')
      .countDocuments({ email: 'duplicate@example.com' });

    expect(matchingUsers).toBe(1);
  });
});
