import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const registerAccount = (agent, displayName, email) => agent
    .post('/register')
    .type('form')
    .send({ displayName, email, password: 'valid-password-123' });

const registerAdmin = async (agent, displayName, email) => {
    await registerAccount(agent, displayName, email);

    await getDb().collection('users').updateOne(
        { email },
        { $set: { role: 'admin' } }
    );

    await agent.post('/logout');

    const login = await agent.post('/login')
        .type('form')
        .send({ email, password: 'valid-password-123' });

    expect(login.status).toBe(302);
    expect(login.headers.location).toBe('/admin/dashboard');
};

const insertUser = async (displayName, email, role = 'user') => {
    const result = await getDb().collection('users').insertOne({
        displayName,
        email,
        passwordHash: 'test-password-hash',
        role,
        createdAt: new Date()
    });

    return result.insertedId.toString();
};

describe('user management endpoints', () => {
    test('redirects guests to login when updating or deleting users', async () => {
        const agent = request.agent(app);
        const userId = '507f1f77bcf86cd799439011';

        const update = await agent.patch(`/api/users/${userId}`)
            .send({ displayName: 'Updated Name' });

        expect(update.status).toBe(302);
        expect(update.headers.location).toBe('/login');

        const deletion = await agent.delete(`/api/users/${userId}`);

        expect(deletion.status).toBe(302);
        expect(deletion.headers.location).toBe('/login');
    });

    test('allows users to update their own display name and email', async () => {
        const agent = request.agent(app);
        await registerAccount(agent, 'Original Name', 'original@example.com');

        const user = await getDb().collection('users')
            .findOne({ email: 'original@example.com' });

        const response = await agent.patch(`/api/users/${user._id}`)
            .send({
                displayName: 'Updated Name',
                email: 'updated@example.com'
            });

        expect(response.status).toBe(200);
        expect(response.body.user.displayName).toBe('Updated Name');
        expect(response.body.user.email).toBe('updated@example.com');

        const updatedUser = await getDb().collection('users')
            .findOne({ _id: user._id });

        expect(updatedUser.displayName).toBe('Updated Name');
        expect(updatedUser.email).toBe('updated@example.com');
    });

    test('prevents users from changing their own role', async () => {
        const agent = request.agent(app);
        await registerAccount(agent, 'Regular User', 'regular@example.com');

        const user = await getDb().collection('users')
            .findOne({ email: 'regular@example.com' });

        const response = await agent.patch(`/api/users/${user._id}`)
            .send({ role: 'admin' });

        expect(response.status).toBe(400);

        const unchangedUser = await getDb().collection('users')
            .findOne({ _id: user._id });

        expect(unchangedUser.role).toBe('user');
    });

    test('prevents regular users from updating or deleting another account', async () => {
        const agent = request.agent(app);
        await registerAccount(agent, 'Regular User', 'regular@example.com');

        const otherUserId = await insertUser(
            'Another User',
            'another@example.com'
        );

        const update = await agent.patch(`/api/users/${otherUserId}`)
            .send({ displayName: 'Unauthorized Change' });

        expect(update.status).toBe(403);

        const deletion = await agent.delete(`/api/users/${otherUserId}`);

        expect(deletion.status).toBe(403);

        const otherUser = await getDb().collection('users')
            .findOne({ email: 'another@example.com' });

        expect(otherUser).not.toBeNull();
        expect(otherUser.displayName).toBe('Another User');
    });

    test('allows administrators to update and delete other users', async () => {
        const agent = request.agent(app);
        await registerAdmin(agent, 'Admin User', 'admin@example.com');

        const otherUserId = await insertUser(
            'Managed User',
            'managed@example.com'
        );

        const update = await agent.patch(`/api/users/${otherUserId}`)
            .send({ displayName: 'Managed Updated' });

        expect(update.status).toBe(200);
        expect(update.body.user.displayName).toBe('Managed Updated');

        const deletion = await agent.delete(`/api/users/${otherUserId}`);

        expect(deletion.status).toBe(200);
        expect(deletion.body.loggedOut).toBe(false);

        const deletedUser = await getDb().collection('users')
            .findOne({ email: 'managed@example.com' });

        expect(deletedUser).toBeNull();
    });

    test('prevents administrators from deleting their own accounts', async () => {
        const agent = request.agent(app);
        await registerAdmin(agent, 'Admin User', 'admin@example.com');

        const admin = await getDb().collection('users')
            .findOne({ email: 'admin@example.com' });

        const response = await agent.delete(`/api/users/${admin._id}`);

        expect(response.status).toBe(409);

        const remainingAdmin = await getDb().collection('users')
            .findOne({ email: 'admin@example.com' });

        expect(remainingAdmin).not.toBeNull();
        expect(remainingAdmin.role).toBe('admin');
    });

    test('returns appropriate errors for invalid and nonexistent user IDs', async () => {
        const agent = request.agent(app);
        await registerAccount(agent, 'Regular User', 'regular@example.com');

        const invalidUpdate = await agent.patch('/api/users/not-an-id')
            .send({ displayName: 'Updated Name' });

        expect(invalidUpdate.status).toBe(400);

        const invalidDelete = await agent.delete('/api/users/not-an-id');

        expect(invalidDelete.status).toBe(400);

        const missingId = '507f1f77bcf86cd799439011';

        const missingUpdate = await agent.patch(`/api/users/${missingId}`)
            .send({ displayName: 'Updated Name' });

        expect(missingUpdate.status).toBe(404);

        const missingDelete = await agent.delete(`/api/users/${missingId}`);

        expect(missingDelete.status).toBe(404);
    });

    test('allows users to delete their own accounts and ends their sessions', async () => {
        const agent = request.agent(app);
        await registerAccount(agent, 'Self Delete User', 'self-delete@example.com');

        const user = await getDb().collection('users')
            .findOne({ email: 'self-delete@example.com' });

        const response = await agent.delete(`/api/users/${user._id}`);

        expect(response.status).toBe(200);
        expect(response.body.loggedOut).toBe(true);

        const deletedUser = await getDb().collection('users')
            .findOne({ email: 'self-delete@example.com' });

        expect(deletedUser).toBeNull();

        const dashboard = await agent.get('/dashboard');

        expect(dashboard.status).toBe(302);
        expect(dashboard.headers.location).toBe('/login');
    });
});
