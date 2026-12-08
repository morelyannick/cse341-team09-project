import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips', () => {
  test('returns all trips as a JSON array when pagination is not requested', async () => {
    const response = await request(app).get('/api/trips');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveLength(6);
    expect(response.body[0]).toHaveProperty('operatingMonths');
  });

  test('filters trips by region, season, or both', async () => {
    const byRegion = await request(app).get('/api/trips?region=northern');
    const bySeason = await request(app).get('/api/trips?season=summer');
    const byBoth = await request(app).get('/api/trips?region=kansai&season=autumn');

    expect(byRegion.status).toBe(200);
    expect(byRegion.body.map((trip) => trip.id)).toEqual(['coastal-breeze']);
    expect(bySeason.status).toBe(200);
    expect(bySeason.body.map((trip) => trip.id)).toEqual(['coastal-breeze']);
    expect(byBoth.status).toBe(200);
    expect(byBoth.body.map((trip) => trip.id)).toEqual(['romantic-gorge']);
  });

  test('rejects repeated region or season filters', async () => {
    const response = await request(app).get('/api/trips?region=northern&region=central');

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
  });

  test('returns the first page with pagination metadata', async () => {
    const response = await request(app).get('/api/trips?page=1&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.trips.map((trip) => trip.id)).toEqual([
      'alpine-panorama',
      'coastal-breeze'
    ]);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 6,
      totalPages: 3
    });
  });

  test('returns the correct trips on subsequent pages', async () => {
    const secondPage = await request(app).get('/api/trips?page=2&limit=2');
    const thirdPage = await request(app).get('/api/trips?page=3&limit=2');

    expect(secondPage.body.trips.map((trip) => trip.id)).toEqual([
      'gorge-explorer',
      'romantic-gorge'
    ]);
    expect(thirdPage.body.trips.map((trip) => trip.id)).toEqual([
      'sakura-valley',
      'winter-wetlands'
    ]);
  });

  test('returns an empty list when the requested page is beyond the results', async () => {
    const response = await request(app).get('/api/trips?page=4&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination.total).toBe(6);
    expect(response.body.pagination.totalPages).toBe(3);
  });

  test('applies filters before pagination', async () => {
    const response = await request(app).get(
      '/api/trips?region=central&page=2&limit=1'
    );

    expect(response.status).toBe(200);
    expect(response.body.trips.map((trip) => trip.id)).toEqual([
      'gorge-explorer'
    ]);
    expect(response.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2
    });
  });

  test('defaults missing pagination values', async () => {
    const response = await request(app).get('/api/trips?page=2');

    expect(response.status).toBe(200);
    expect(response.body.pagination.page).toBe(2);
    expect(response.body.pagination.limit).toBe(10);
    expect(response.body.pagination.total).toBe(6);
  });

  test.each([
    ['page=0'],
    ['page=-1'],
    ['page=1.5'],
    ['page=abc'],
    ['limit=0'],
    ['limit=-1'],
    ['limit=1.5'],
    ['limit=abc'],
    ['limit=101'],
    ['page=1&page=2'],
    ['limit=2&limit=3']
  ])('rejects invalid pagination parameters: %s', async (query) => {
    const response = await request(app).get(`/api/trips?${query}`);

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