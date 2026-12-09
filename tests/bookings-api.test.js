import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const sessionTokens = {
  admin: 'booking-test-admin-session',
  alice: 'booking-test-alice-session',
  bob: 'booking-test-bob-session'
};

const bookings = [
  {
    id: 'BOOK-ALICE-1',
    scheduleId: 1,
    tripId: 'alpine-panorama',
    ticketClass: 'premium',
    selectedDay: 'monday',
    passengers: [{ firstName: 'Alice', lastName: 'Tanaka', email: 'alice@example.com', phone: '111' }],
    createdAt: new Date('2026-01-01T00:00:00.000Z')
  },
  {
    id: 'BOOK-ALICE-2',
    scheduleId: 2,
    tripId: 'alpine-panorama',
    ticketClass: 'standard',
    selectedDay: 'tuesday',
    passengers: [{ firstName: 'Alice', lastName: 'Tanaka', email: 'ALICE@example.com', phone: '111' }],
    createdAt: new Date('2026-01-02T00:00:00.000Z')
  },
  {
    id: 'BOOK-BOB-1',
    scheduleId: 3,
    tripId: 'coastal-breeze',
    ticketClass: 'premium',
    selectedDay: 'wednesday',
    passengers: [{ firstName: 'Bob', lastName: 'Sato', email: 'bob@example.com', phone: '222' }],
    createdAt: new Date('2026-01-03T00:00:00.000Z')
  }
];

const getWithSession = (role, path) => request(app)
  .get(path)
  .set('Cookie', `kizuna_session=${sessionTokens[role]}`);

beforeEach(async () => {
  const db = getDb();
  for (const [role, email] of [
    ['admin', 'admin@example.com'],
    ['alice', 'alice@example.com'],
    ['bob', 'bob@example.com']
  ]) {
    const result = await db.collection('users').insertOne({
      displayName: role,
      email,
      role,
      createdAt: new Date()
    });

    await db.collection('sessions').insertOne({
      tokenHash: createHash('sha256').update(sessionTokens[role]).digest('hex'),
      userId: result.insertedId,
      expiresAt: new Date(Date.now() + 60_000)
    });
  }

  await db.collection('bookings').insertMany(bookings);
});

describe('GET /api/bookings', () => {
  test('allows an administrator to view every booking', async () => {
    const response = await getWithSession('admin', '/api/bookings');

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((booking) => booking.id).sort()).toEqual([
      'BOOK-ALICE-1',
      'BOOK-ALICE-2',
      'BOOK-BOB-1'
    ]);
    expect(response.body.bookings[0]).toMatchObject({
      scheduleId: 3,
      tripId: 'coastal-breeze',
      ticketClass: 'premium',
      passengers: [{ email: 'bob@example.com' }]
    });
  });

  test('limits standard users to their own bookings', async () => {
    const response = await getWithSession('alice', '/api/bookings');

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((booking) => booking.id).sort()).toEqual([
      'BOOK-ALICE-1',
      'BOOK-ALICE-2'
    ]);
    expect(response.body.bookings.every((booking) =>
      booking.passengers.some((passenger) => passenger.email.toLowerCase() === 'alice@example.com')
    )).toBe(true);
  });

  test('rejects unauthenticated requests', async () => {
    const response = await request(app).get('/api/bookings');

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Unauthorized');
  });
});

describe('GET /api/bookings/:id', () => {
  test('allows an administrator to view any booking', async () => {
    const response = await getWithSession('admin', '/api/bookings/BOOK-BOB-1');

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      id: 'BOOK-BOB-1',
      scheduleId: 3,
      tripId: 'coastal-breeze',
      ticketClass: 'premium',
      selectedDay: 'wednesday',
      passengers: [{ firstName: 'Bob', email: 'bob@example.com' }]
    });
  });

  test('allows a standard user to view their own booking', async () => {
    const response = await getWithSession('alice', '/api/bookings/BOOK-ALICE-1');

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      id: 'BOOK-ALICE-1',
      scheduleId: 1,
      tripId: 'alpine-panorama',
      selectedDay: 'monday',
      passengers: [{ firstName: 'Alice', email: 'alice@example.com' }]
    });
  });

  test('forbids a standard user from viewing another user’s booking', async () => {
    const response = await getWithSession('alice', '/api/bookings/BOOK-BOB-1');

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
  });

  test('returns not found for a missing booking and unauthorized for a guest', async () => {
    const missing = await getWithSession('admin', '/api/bookings/BOOK-MISSING');
    const unauthorized = await request(app).get('/api/bookings/BOOK-ALICE-1');

    expect(missing.status).toBe(404);
    expect(missing.body.error).toBe('Booking not found');
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.error).toBe('Unauthorized');
  });
});
