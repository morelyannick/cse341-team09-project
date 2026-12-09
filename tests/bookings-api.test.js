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

const paginationBookings = Array.from({ length: 9 }, (_, index) => ({
  id: `BOOK-PAGE-${String(index + 1).padStart(2, '0')}`,
  scheduleId: 1,
  tripId: 'alpine-panorama',
  ticketClass: index % 2 === 0 ? 'premium' : 'standard',
  selectedDay: 'monday',
  passengers: [{ firstName: 'Alice', lastName: 'Tanaka', email: 'alice@example.com', phone: '111' }],
  createdAt: new Date(Date.UTC(2026, 0, index + 4))
}));

const validBookingInput = (overrides = {}) => ({
  scheduleId: 1,
  tripId: 'alpine-panorama',
  ticketClass: 'premium',
  selectedDay: 'monday',
  passengers: [{ firstName: 'Alice', lastName: 'Tanaka', email: 'alice@example.com', phone: '111' }],
  ...overrides
});

const getWithSession = (role, path) => request(app)
  .get(path)
  .set('Cookie', `kizuna_session=${sessionTokens[role]}`);

const sendWithSession = (method, role, path, body) => request(app)
  [method](path)
  .set('Cookie', `kizuna_session=${sessionTokens[role]}`)
  .send(body);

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

  test('returns the first and second pages with correct pagination metadata', async () => {
    await getDb().collection('bookings').insertMany(paginationBookings);

    const firstPage = await getWithSession('admin', '/api/bookings?page=1');
    const secondPage = await getWithSession('admin', '/api/bookings?page=2');

    expect(firstPage.status).toBe(200);
    expect(firstPage.body.metadata).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 12,
      totalPages: 2
    });
    expect(firstPage.body.bookings).toHaveLength(10);
    expect(firstPage.body.bookings.map((booking) => booking.id)).toEqual([
      'BOOK-PAGE-09',
      'BOOK-PAGE-08',
      'BOOK-PAGE-07',
      'BOOK-PAGE-06',
      'BOOK-PAGE-05',
      'BOOK-PAGE-04',
      'BOOK-PAGE-03',
      'BOOK-PAGE-02',
      'BOOK-PAGE-01',
      'BOOK-BOB-1'
    ]);

    expect(secondPage.status).toBe(200);
    expect(secondPage.body.metadata).toMatchObject({
      page: 2,
      limit: 10,
      totalItems: 12,
      totalPages: 2
    });
    expect(secondPage.body.bookings.map((booking) => booking.id)).toEqual([
      'BOOK-ALICE-2',
      'BOOK-ALICE-1'
    ]);
  });

  test('returns an empty page with valid pagination metadata', async () => {
    await getDb().collection('bookings').insertMany(paginationBookings);
    const response = await getWithSession('admin', '/api/bookings?page=3');

    expect(response.status).toBe(200);
    expect(response.body.bookings).toEqual([]);
    expect(response.body.data).toEqual([]);
    expect(response.body.metadata).toMatchObject({
      page: 3,
      limit: 10,
      totalItems: 12,
      totalPages: 2
    });
  });

  test('filters by ticket class and returns empty results when unmatched', async () => {
    const matching = await getWithSession('admin', '/api/bookings?ticketClass=premium');
    const noMatches = await getWithSession('admin', '/api/bookings?ticketClass=first');

    expect(matching.status).toBe(200);
    expect(matching.body.bookings).toHaveLength(2);
    expect(matching.body.bookings.every((booking) => booking.ticketClass === 'premium')).toBe(true);

    expect(noMatches.status).toBe(200);
    expect(noMatches.body.bookings).toEqual([]);
    expect(noMatches.body.data).toEqual([]);
    expect(noMatches.body.metadata).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 0,
      totalPages: 0,
      ticketClass: 'first'
    });
  });

  test('filters bookings by creation date and returns empty results when unmatched', async () => {
    const matching = await getWithSession('admin', '/api/bookings?date=2026-01-02');
    const noMatches = await getWithSession('admin', '/api/bookings?date=2026-02-01');

    expect(matching.status).toBe(200);
    expect(matching.body.bookings.map((booking) => booking.id)).toEqual(['BOOK-ALICE-2']);
    expect(matching.body.metadata).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 1,
      totalPages: 1,
      date: '2026-01-02'
    });

    expect(noMatches.status).toBe(200);
    expect(noMatches.body.bookings).toEqual([]);
    expect(noMatches.body.data).toEqual([]);
    expect(noMatches.body.metadata).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 0,
      totalPages: 0,
      date: '2026-02-01'
    });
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
});

describe('POST /api/bookings', () => {
    test('creates a valid booking and persists it in the database', async () => {
      const response = await sendWithSession('post', 'alice', '/api/bookings', validBookingInput());

      expect(response.status).toBe(201);
      expect(response.body.booking).toMatchObject({
        scheduleId: 1,
        tripId: 'alpine-panorama',
        ticketClass: 'premium',
        selectedDay: 'monday',
        passengers: [{ email: 'alice@example.com' }]
      });

      const savedBooking = await getDb().collection('bookings').findOne({ id: response.body.booking.id });
      expect(savedBooking).toMatchObject({
        scheduleId: 1,
        tripId: 'alpine-panorama',
        ticketClass: 'premium',
        selectedDay: 'monday'
      });
      expect(savedBooking).not.toBeNull();
    });

    test('rejects invalid booking data without writing to the database', async () => {
      const response = await sendWithSession('post', 'alice', '/api/bookings', validBookingInput({
        scheduleId: 999
      }));

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
      expect(await getDb().collection('bookings').countDocuments()).toBe(bookings.length);
    });

    test('rejects unauthenticated booking creation', async () => {
      const response = await request(app).post('/api/bookings').send(validBookingInput());

      expect(response.status).toBe(401);
      expect(await getDb().collection('bookings').countDocuments()).toBe(bookings.length);
    });
});

describe('PUT /api/bookings/:id', () => {
    test('updates an owned booking and persists the changed fields', async () => {
      const response = await sendWithSession(
        'put',
        'alice',
        '/api/bookings/BOOK-ALICE-1',
        validBookingInput({
          scheduleId: 2,
          ticketClass: 'standard',
          selectedDay: 'saturday'
        })
      );

      expect(response.status).toBe(200);
      expect(response.body.booking).toMatchObject({
        id: 'BOOK-ALICE-1',
        scheduleId: 2,
        ticketClass: 'standard',
        selectedDay: 'saturday'
      });

      const savedBooking = await getDb().collection('bookings').findOne({ id: 'BOOK-ALICE-1' });
      expect(savedBooking).toMatchObject({
        scheduleId: 2,
        ticketClass: 'standard',
        selectedDay: 'saturday'
      });
    });

    test('forbids updating another user’s booking and leaves it unchanged', async () => {
      const response = await sendWithSession(
        'put',
        'alice',
        '/api/bookings/BOOK-BOB-1',
        validBookingInput()
      );

      expect(response.status).toBe(403);
      expect(await getDb().collection('bookings').findOne({ id: 'BOOK-BOB-1' })).toMatchObject({
        scheduleId: 3,
        ticketClass: 'premium',
        passengers: [{ email: 'bob@example.com' }]
      });
    });

    test('allows an administrator to update another user’s booking', async () => {
      const response = await sendWithSession(
        'put',
        'admin',
        '/api/bookings/BOOK-BOB-1',
        validBookingInput({
          scheduleId: 3,
          tripId: 'coastal-breeze',
          ticketClass: 'standard',
          selectedDay: 'friday',
          passengers: [{ firstName: 'Bob', lastName: 'Sato', email: 'bob@example.com', phone: '222' }]
        })
      );

      expect(response.status).toBe(200);
      expect(await getDb().collection('bookings').findOne({ id: 'BOOK-BOB-1' })).toMatchObject({
        ticketClass: 'standard',
        selectedDay: 'friday'
      });
    });

    test('rejects unauthenticated updates and reports missing bookings', async () => {
      const unauthorized = await request(app)
        .put('/api/bookings/BOOK-ALICE-1')
        .send(validBookingInput());
      const missing = await sendWithSession(
        'put',
        'alice',
        '/api/bookings/BOOK-MISSING',
        validBookingInput()
      );

      expect(unauthorized.status).toBe(401);
      expect(missing.status).toBe(404);
    });
});

describe('DELETE /api/bookings/:id', () => {
  test('deletes an owned booking and verifies it no longer exists', async () => {
    const response = await request(app)
      .delete('/api/bookings/BOOK-ALICE-1')
      .set('Cookie', `kizuna_session=${sessionTokens.alice}`);

    expect(response.status).toBe(204);
    expect(await getDb().collection('bookings').findOne({ id: 'BOOK-ALICE-1' })).toBeNull();
  });

  test('forbids deleting another user’s booking and keeps it in the database', async () => {
    const response = await request(app)
      .delete('/api/bookings/BOOK-BOB-1')
      .set('Cookie', `kizuna_session=${sessionTokens.alice}`);

    expect(response.status).toBe(403);
    expect(await getDb().collection('bookings').findOne({ id: 'BOOK-BOB-1' })).not.toBeNull();
  });

  test('allows an administrator to delete another user’s booking', async () => {
    const response = await request(app)
      .delete('/api/bookings/BOOK-BOB-1')
      .set('Cookie', `kizuna_session=${sessionTokens.admin}`);

    expect(response.status).toBe(204);
    expect(await getDb().collection('bookings').findOne({ id: 'BOOK-BOB-1' })).toBeNull();
  });

  test('rejects unauthenticated deletes and reports missing bookings', async () => {
    const unauthorized = await request(app).delete('/api/bookings/BOOK-ALICE-1');
    const missing = await request(app)
      .delete('/api/bookings/BOOK-MISSING')
      .set('Cookie', `kizuna_session=${sessionTokens.alice}`);

    expect(unauthorized.status).toBe(401);
    expect(missing.status).toBe(404);
  });
});

describe('GET /api/bookings/:id', () => {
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
