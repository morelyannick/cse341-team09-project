import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips', () => {
  test('returns the first page of trips with pagination metadata', async () => {
    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body.trips).toHaveLength(6);
    expect(response.body.trips[0]).toHaveProperty('operatingMonths');
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 10,
      totalItems: 6,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false
    });
    expect(response.body.filters).toEqual({ region: null, season: null, q: null });
  });

  test('filters trips by region, season, or both', async () => {
    const byRegion = await request(app).get('/api/trips?region=northern');
    const bySeason = await request(app).get('/api/trips?season=summer');
    const byBoth = await request(app).get('/api/trips?region=kansai&season=autumn');

    expect(byRegion.status).toBe(200);
    expect(byRegion.body.trips.map((trip) => trip.id)).toEqual(['coastal-breeze']);
    expect(byRegion.body.pagination.totalItems).toBe(1);
    expect(bySeason.status).toBe(200);
    expect(bySeason.body.trips.map((trip) => trip.id)).toEqual(['coastal-breeze']);
    expect(byBoth.status).toBe(200);
    expect(byBoth.body.trips.map((trip) => trip.id)).toEqual(['romantic-gorge']);
    expect(byBoth.body.filters).toEqual({ region: 'kansai', season: 'autumn', q: null });
  });

  test('rejects repeated region or season filters', async () => {
    const response = await request(app).get('/api/trips?region=northern&region=central');

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
  });
});

describe('GET /api/trips/:id', () => {
  test('returns a trip or 404 when it does not exist', async () => {
    const found = await request(app).get('/api/trips/alpine-panorama');
    const missing = await request(app).get('/api/trips/missing-trip');

    expect(found.status).toBe(200);
    expect(found.body.name).toBe('Alpine Panorama Express');
    expect(missing.status).toBe(404);
  });
});
