import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('Trip and Station Relationships (FS4 - Task 2)', () => {
  test('every trip startStation and endStation matches an existing station id', async () => {
    const [tripsRes, stationsRes] = await Promise.all([
      request(app).get('/api/trips'),
      request(app).get('/api/stations')
    ]);

    expect(tripsRes.status).toBe(200);
    expect(stationsRes.status).toBe(200);

    const stationIds = new Set(stationsRes.body.map((station) => station.id));

    for (const trip of tripsRes.body) {
      expect(stationIds.has(trip.startStation)).toBe(true);
      expect(stationIds.has(trip.endStation)).toBe(true);
    }
  });

  test('can fetch details for both startStation and endStation of a trip', async () => {
    const tripRes = await request(app).get('/api/trips/alpine-panorama');
    expect(tripRes.status).toBe(200);

    const { startStation, endStation } = tripRes.body;
    const [startRes, endRes] = await Promise.all([
      request(app).get(`/api/stations/${startStation}`),
      request(app).get(`/api/stations/${endStation}`)
    ]);

    expect(startRes.status).toBe(200);
    expect(endRes.status).toBe(200);
    expect(startRes.body.id).toBe('nagoya');
    expect(endRes.body.id).toBe('toyama');
  });
});