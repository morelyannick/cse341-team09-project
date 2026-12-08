import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

// The starter data the test setup loads before every test. Reading the seed file
// keeps the expectations in step with the data instead of copying values by hand.
const seedTrips = JSON.parse(readFileSync(new URL('../src/db/seeds/trips.json', import.meta.url), 'utf8'));
const seedIdsByName = [...seedTrips].sort((a, b) => a.name.localeCompare(b.name)).map((trip) => trip.id);

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

// The fields every trip in a response must have, with their types.
function expectTripShape(trip) {
  expect(trip).toEqual(expect.objectContaining({
    id: expect.any(String),
    name: expect.any(String),
    description: expect.any(String),
    region: expect.any(String),
    startStation: expect.any(String),
    endStation: expect.any(String),
    duration: expect.any(String),
    distance: expect.any(Number),
    highlights: expect.any(Array),
    operatingMonths: expect.any(Array)
  }));
  expect(SEASONS).toContain(trip.bestSeason);
  expect(trip.distance).toBeGreaterThanOrEqual(0);
  trip.operatingMonths.forEach((month) => {
    expect(Number.isInteger(month) && month >= 1 && month <= 12).toBe(true);
  });
}

describe('GET /api/trips (all trips)', () => {
  test('returns 200 JSON with every seeded trip, sorted by name', async () => {
    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.trips.map((trip) => trip.id)).toEqual(seedIdsByName);
    expect(response.body.pagination.totalItems).toBe(seedTrips.length);
  });

  test('gives every trip the required fields with the right types', async () => {
    const response = await request(app).get('/api/trips');

    expect(response.body.trips).toHaveLength(seedTrips.length);
    response.body.trips.forEach(expectTripShape);
  });

  test('returns the known seeded data for the Alpine Panorama Express', async () => {
    const response = await request(app).get('/api/trips');
    const alpine = response.body.trips.find((trip) => trip.id === 'alpine-panorama');

    expect(alpine).toMatchObject({
      name: 'Alpine Panorama Express',
      region: 'central',
      startStation: 'nagoya',
      endStation: 'toyama',
      bestSeason: 'autumn'
    });
  });

  test('matches what is stored in the database', async () => {
    const response = await request(app).get('/api/trips');
    const stored = await getDb().collection('trips').find({}, { projection: { _id: 0, id: 1, name: 1 } }).toArray();

    expect(response.body.trips.map((trip) => trip.id).sort()).toEqual(stored.map((trip) => trip.id).sort());
  });

  test('is public: no sign-in is needed', async () => {
    const response = await request(app).get('/api/trips');
    expect(response.status).toBe(200);
  });
});

describe('GET /api/trips/:id (one trip)', () => {
  test.each(seedTrips.map((trip) => [trip.id, trip]))('returns 200 and the seeded fields for %s', async (id, seed) => {
    const response = await request(app).get(`/api/trips/${id}`);

    expect(response.status).toBe(200);
    expectTripShape(response.body);
    expect(response.body).toMatchObject({
      id: seed.id,
      name: seed.name,
      region: seed.region,
      startStation: seed.startStation,
      endStation: seed.endStation,
      distance: seed.distance,
      bestSeason: seed.bestSeason
    });
  });

  test('returns 404 with a JSON error for a trip id that does not exist', async () => {
    const response = await request(app).get('/api/trips/no-such-trip');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toEqual({ error: 'Trip not found' });
  });

  test('returns 404, not a server error, for an id made of special characters', async () => {
    const response = await request(app).get(`/api/trips/${encodeURIComponent('$ne')}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Trip not found' });
  });

  test('returns 404 for a trip that was removed from the database', async () => {
    await getDb().collection('trips').deleteOne({ id: 'alpine-panorama' });

    const response = await request(app).get('/api/trips/alpine-panorama');
    expect(response.status).toBe(404);
  });
});
