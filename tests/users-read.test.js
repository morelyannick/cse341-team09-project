import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const registerAccount = (agent, displayName, email) => agent
    .post('/register')
    .type('form')
    .send({ displayName, email, password: 'valid-password-123' });

describe('Users API read endpoints', () => {
      test('denies unauthenticated visitors access to both users API endpoints', async () => {
        const response = await request(app).get('/api/users');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');

        const individualResponse = await request(app).get('/api/users/507f1f77bcf86cd799439011');

        expect(individualResponse.status).toBe(302);
        expect(individualResponse.headers.location).toBe('/login');
    });

    test('rejects an invalid user ID', async () => {
        const adminAgent = request.agent(app);

        await registerAccount(adminAgent, 'API Administrator', 'admin@example.com');

        await getDb().collection('users').updateOne(
            { email: 'admin@example.com' },
            { $set: { role: 'admin' } }
        );

        const response = await adminAgent.get('/api/users/not-a-valid-id');

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Invalid user ID.');
    });

    test('returns 404 when an administrator requests a nonexistent user', async () => {
        const adminAgent = request.agent(app);

        await registerAccount(adminAgent, 'API Administrator', 'admin@example.com');

        await getDb().collection('users').updateOne(
            { email: 'admin@example.com' },
            { $set: { role: 'admin' } }
        );

        const response = await adminAgent.get('/api/users/507f1f77bcf86cd799439011');

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('User not found.');
    });

    test('denies standard users access to both administrator users API endpoints', async () => {
        const agent = request.agent(app);

        await registerAccount(agent, 'Standard User', 'standard@example.com');

        const otherUser = await getDb().collection('users').findOne({
            email: 'standard@example.com'
        });

        const response = await agent.get('/api/users');

        expect(response.status).toBe(403);

        const individualResponse = await agent.get(`/api/users/${otherUser._id}`);

        expect(individualResponse.status).toBe(403);
    });

    test('allows administrators to retrieve users without exposing private authentication data', async () => {
        const adminAgent = request.agent(app);

        await registerAccount(adminAgent, 'API Administrator', 'admin@example.com');

        await getDb().collection('users').updateOne(
            { email: 'admin@example.com' },
            { $set: { role: 'admin' } }
        );

        const standardAgent = request.agent(app);
        await registerAccount(standardAgent, 'Standard User', 'user@example.com');

        const response = await adminAgent.get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.metadata).toEqual({
            page: 1,
            limit: 10,
            totalItems: 2,
            totalPages: 1,
            role: 'all',
            search: ''
        });

        expect(response.body.data).toHaveLength(2);

        for (const user of response.body.data) {
            expect(user).toHaveProperty('_id');
            expect(user).toHaveProperty('displayName');
            expect(user).toHaveProperty('email');
            expect(user).toHaveProperty('role');

            expect(user).not.toHaveProperty('password');
            expect(user).not.toHaveProperty('passwordHash');
            expect(user).not.toHaveProperty('tokenHash');
            expect(user).not.toHaveProperty('sessionToken');
            expect(user).not.toHaveProperty('resetToken');
        }

        const standardUser = await getDb().collection('users').findOne({
            email: 'user@example.com'
        });

        const individualResponse = await adminAgent.get(`/api/users/${standardUser._id}`);

        expect(individualResponse.status).toBe(200);
        expect(individualResponse.body.data._id).toBe(standardUser._id.toString());
        expect(individualResponse.body.data.email).toBe('user@example.com');

        expect(individualResponse.body.data).not.toHaveProperty('password');
        expect(individualResponse.body.data).not.toHaveProperty('passwordHash');
        expect(individualResponse.body.data).not.toHaveProperty('tokenHash');
        expect(individualResponse.body.data).not.toHaveProperty('sessionToken');
        expect(individualResponse.body.data).not.toHaveProperty('resetToken');

        const storedAdmin = await getDb().collection('users').findOne({
            email: 'admin@example.com'
        });

        expect(storedAdmin.passwordHash).toBeDefined();
        expect(storedAdmin.passwordHash).not.toBe('valid-password-123');
    });
});
