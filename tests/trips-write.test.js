import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const PASSWORD = 'valid-password-123';
let accountCount = 0;

// Registers a fresh account and returns a Supertest agent that keeps its session
// cookie. For 'admin', the role is set in the temporary database; the session reads
// the role on every request, so the same agent becomes an admin right away.
async function signIn(role) {
  accountCount += 1;
  const email = `${role}-writer-${accountCount}@example.com`;
  const agent = request.agent(app);
  await agent.post('/register').type('form').send({ displayName: `Test ${role}`, email, password: PASSWORD });
  if (role === 'admin') {
    await getDb().collection('users').updateOne({ email }, { $set: { role: 'admin' } });
  }
  return agent;
}

const trips = () => getDb().collection('trips');
const schedules = () => getDb().collection('schedules');

// A complete, valid new trip. Each test copies it and changes only what it needs.
const newTrip = () => ({
  id: 'lantern-coast-express',
  name: 'Lantern Coast Express',
  description: 'Evening run along the Kansai coast.',
  region: 'kansai',
  startStation: 'osaka',
  endStation: 'wakayama',
  duration: '2 hours',
  distance: 95,
  bestSeason: 'Summer',
  highlights: ['Sunset over the bay'],
  operatingMonths: [8, 6, 7, 7]
});

// The editable fields of a seeded trip, as a valid PUT body.
async function editableFields(id) {
  const { _id, id: ignored, createdAt, updatedAt, __v, imageUrl, ...fields } = await trips().findOne({ id });
  return fields;
}

describe('POST /api/trips (create)', () => {
  test('an admin creates a trip: 201, the saved trip in the body, and the record in the database', async () => {
    const admin = await signIn('admin');

    const response = await admin.post('/api/trips').send(newTrip());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ id: 'lantern-coast-express', name: 'Lantern Coast Express', bestSeason: 'summer' });

    const saved = await trips().findOne({ id: 'lantern-coast-express' });
    expect(saved).toMatchObject({
      name: 'Lantern Coast Express',
      region: 'kansai',
      startStation: 'osaka',
      endStation: 'wakayama',
      distance: 95,
      bestSeason: 'summer',
      operatingMonths: [6, 7, 8]
    });
    expect(await trips().countDocuments()).toBe(7);
  });

  test('the new trip can then be read through GET /api/trips/:id', async () => {
    const admin = await signIn('admin');
    await admin.post('/api/trips').send(newTrip());

    const response = await request(app).get('/api/trips/lantern-coast-express');
    expect(response.status).toBe(200);
    expect(response.body.name).toBe('Lantern Coast Express');
  });

  test('returns 409 for an id that already exists and does not change the existing trip', async () => {
    const admin = await signIn('admin');

    const response = await admin.post('/api/trips').send({ ...newTrip(), id: 'alpine-panorama' });

    expect(response.status).toBe(409);
    expect(response.body.error).toContain('already exists');
    const existing = await trips().findOne({ id: 'alpine-panorama' });
    expect(existing.name).toBe('Alpine Panorama Express');
    expect(await trips().countDocuments({ id: 'alpine-panorama' })).toBe(1);
  });

  test('returns 400 with every problem listed and saves nothing for invalid data', async () => {
    const admin = await signIn('admin');

    const response = await admin.post('/api/trips').send({
      ...newTrip(), id: 'Bad Id!', name: '', distance: -5, bestSeason: 'monsoon', endStation: 'osaka'
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid trip data');
    expect(response.body.errors).toEqual(expect.arrayContaining([
      expect.stringContaining('id is required'),
      expect.stringContaining('name'),
      expect.stringContaining('distance'),
      expect.stringContaining('bestSeason'),
      expect.stringContaining('different stations')
    ]));
    expect(await trips().countDocuments()).toBe(6);
  });

  test('returns 400 for a station that does not exist and saves nothing', async () => {
    const admin = await signIn('admin');

    const response = await admin.post('/api/trips').send({ ...newTrip(), endStation: 'atlantis' });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(['endStation "atlantis" does not match an existing station']);
    expect(await trips().findOne({ id: 'lantern-coast-express' })).toBeNull();
  });

  test('requires sign-in (401) and the admin role (403); nothing is saved', async () => {
    const signedOut = await request(app).post('/api/trips').send(newTrip());
    const user = await signIn('user');
    const asUser = await user.post('/api/trips').send(newTrip());

    expect(signedOut.status).toBe(401);
    expect(signedOut.body).toEqual({ error: 'Authentication required' });
    expect(asUser.status).toBe(403);
    expect(asUser.body).toEqual({ error: 'Admin access required' });
    expect(await trips().countDocuments()).toBe(6);
  });
});

describe('PUT /api/trips/:id (update)', () => {
  test('an admin updates a trip: 200, the new values in the body, and in the database', async () => {
    const admin = await signIn('admin');
    const changes = { ...(await editableFields('coastal-breeze')), name: 'Coastal Breeze Deluxe', distance: 150 };

    const response = await admin.put('/api/trips/coastal-breeze').send(changes);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: 'coastal-breeze', name: 'Coastal Breeze Deluxe', distance: 150 });
    const saved = await trips().findOne({ id: 'coastal-breeze' });
    expect(saved).toMatchObject({ name: 'Coastal Breeze Deluxe', distance: 150 });
  });

  test('moves an existing schedule onto the trip in the database', async () => {
    const admin = await signIn('admin');
    const schedule = await schedules().findOne({ tripId: { $ne: 'coastal-breeze' } });

    const response = await admin.put('/api/trips/coastal-breeze')
      .send({ ...(await editableFields('coastal-breeze')), scheduleIds: [schedule.id] });

    expect(response.status).toBe(200);
    expect((await schedules().findOne({ id: schedule.id })).tripId).toBe('coastal-breeze');
  });

  test('ignores an id in the body, so a trip cannot be renamed through the URL body', async () => {
    const admin = await signIn('admin');

    await admin.put('/api/trips/coastal-breeze').send({ ...(await editableFields('coastal-breeze')), id: 'hijacked' });

    expect(await trips().findOne({ id: 'hijacked' })).toBeNull();
    expect(await trips().findOne({ id: 'coastal-breeze' })).not.toBeNull();
  });

  test('returns 400 for invalid data and leaves the stored trip unchanged', async () => {
    const admin = await signIn('admin');

    const response = await admin.put('/api/trips/coastal-breeze')
      .send({ ...(await editableFields('coastal-breeze')), name: '', distance: -1 });

    expect(response.status).toBe(400);
    expect((await trips().findOne({ id: 'coastal-breeze' })).name).toBe('Coastal Breeze Line');
  });

  test('returns 404 for a trip that does not exist and creates nothing', async () => {
    const admin = await signIn('admin');

    const response = await admin.put('/api/trips/no-such-trip').send(await editableFields('coastal-breeze'));

    expect(response.status).toBe(404);
    expect(await trips().findOne({ id: 'no-such-trip' })).toBeNull();
  });

  test('requires sign-in (401) and the admin role (403); the trip is unchanged', async () => {
    const changes = { ...(await editableFields('coastal-breeze')), name: 'Should Not Save' };
    const signedOut = await request(app).put('/api/trips/coastal-breeze').send(changes);
    const user = await signIn('user');
    const asUser = await user.put('/api/trips/coastal-breeze').send(changes);

    expect(signedOut.status).toBe(401);
    expect(asUser.status).toBe(403);
    expect((await trips().findOne({ id: 'coastal-breeze' })).name).toBe('Coastal Breeze Line');
  });
});

describe('DELETE /api/trips/:id (delete)', () => {
  test('an admin deletes a trip with no schedules or bookings: 204 and the record is gone', async () => {
    const admin = await signIn('admin');
    await admin.post('/api/trips').send(newTrip());

    const response = await admin.delete('/api/trips/lantern-coast-express');

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await trips().findOne({ id: 'lantern-coast-express' })).toBeNull();
    expect(await trips().countDocuments()).toBe(6);
  });

  test('refuses with 409 while the trip still has schedules, and keeps the trip and schedules', async () => {
    const admin = await signIn('admin');
    const scheduleCount = await schedules().countDocuments({ tripId: 'alpine-panorama' });
    expect(scheduleCount).toBeGreaterThan(0);

    const response = await admin.delete('/api/trips/alpine-panorama');

    expect(response.status).toBe(409);
    expect(response.body.error).toContain('schedule');
    expect(await trips().findOne({ id: 'alpine-panorama' })).not.toBeNull();
    expect(await schedules().countDocuments({ tripId: 'alpine-panorama' })).toBe(scheduleCount);
  });

  test('refuses with 409 while the trip has bookings, and keeps the trip', async () => {
    const admin = await signIn('admin');
    await admin.post('/api/trips').send(newTrip());
    await getDb().collection('bookings').insertOne({ id: 'test-booking', tripId: 'lantern-coast-express' });

    const response = await admin.delete('/api/trips/lantern-coast-express');

    expect(response.status).toBe(409);
    expect(response.body.error).toContain('booking');
    expect(await trips().findOne({ id: 'lantern-coast-express' })).not.toBeNull();
  });

  test('returns 404 for a trip that does not exist', async () => {
    const admin = await signIn('admin');

    const response = await admin.delete('/api/trips/no-such-trip');

    expect(response.status).toBe(404);
    expect(await trips().countDocuments()).toBe(6);
  });

  test('requires sign-in (401) and the admin role (403); the trip stays', async () => {
    const signedOut = await request(app).delete('/api/trips/coastal-breeze');
    const user = await signIn('user');
    const asUser = await user.delete('/api/trips/coastal-breeze');

    expect(signedOut.status).toBe(401);
    expect(asUser.status).toBe(403);
    expect(await trips().findOne({ id: 'coastal-breeze' })).not.toBeNull();
  });
});
