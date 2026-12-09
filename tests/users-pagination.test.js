import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const registerAccount = (agent, displayName, email) => agent
  .post('/register')
  .type('form')
  .send({ displayName, email, password: 'valid-password-123' });

const createAdminAgent = async () => {
  const agent = request.agent(app);

  await registerAccount(agent, 'API Administrator', 'admin@example.com');

  await getDb().collection('users').updateOne(
    { email: 'admin@example.com' },
    { $set: { role: 'admin' } }
  );

  return agent;
};

describe('Users API pagination and search', () => {
  test('returns an empty result and correct metadata when a search has no matches', async () => {
    const adminAgent = await createAdminAgent();

    const response = await adminAgent
      .get('/api/users')
      .query({ search: 'no-such-user-12345' });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.metadata).toEqual({
      page: 1,
      limit: 10,
      totalItems: 0,
      totalPages: 0,
      role: 'all',
      search: 'no-such-user-12345'
    });
  });

  test('returns an empty result when the requested page is beyond the last page', async () => {
    const adminAgent = await createAdminAgent();

    await registerAccount(
      request.agent(app),
      'Standard User',
      'standard@example.com'
    );

    const response = await adminAgent
      .get('/api/users')
      .query({ page: 2 });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.metadata).toEqual({
      page: 2,
      limit: 10,
      totalItems: 2,
      totalPages: 1,
      role: 'all',
      search: ''
    });
  });
});
