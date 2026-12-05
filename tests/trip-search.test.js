import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

const idsOf = (response) => response.body.trips.map((trip) => trip.id);

describe('GET /api/trips filters', () => {
  test('filters by region, ignoring letter case', async () => {
    const response = await request(app).get('/api/trips?region=Kansai');
    expect(response.status).toBe(200);
    expect(idsOf(response)).toEqual(['romantic-gorge', 'sakura-valley']);
    expect(response.body.filters).toEqual({ region: 'kansai', season: null, q: null });
    expect(response.body.pagination.totalItems).toBe(2);
  });

  test('filters by season, ignoring letter case', async () => {
    const response = await request(app).get('/api/trips?season=AUTUMN');
    expect(response.status).toBe(200);
    expect(idsOf(response)).toEqual(['alpine-panorama', 'gorge-explorer', 'romantic-gorge']);
  });

  test('treats an empty filter as no filter', async () => {
    const response = await request(app).get('/api/trips?region=&season=&q=');
    expect(response.status).toBe(200);
    expect(response.body.pagination.totalItems).toBe(6);
    expect(response.body.filters).toEqual({ region: null, season: null, q: null });
  });

  test('returns 200 with no trips for a region that has none', async () => {
    const response = await request(app).get('/api/trips?region=okinawa');
    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination).toMatchObject({ totalItems: 0, totalPages: 0, hasNextPage: false });
  });
});

describe('GET /api/trips keyword search', () => {
  test('matches the name, ignoring letter case', async () => {
    const response = await request(app).get('/api/trips?q=GORGE');
    expect(response.status).toBe(200);
    expect(idsOf(response)).toContain('gorge-explorer');
    expect(response.body.filters.q).toBe('GORGE');
  });

  test('matches the description as well as the name', async () => {
    // "cranes" only appears in the Winter Wetlands description, not in any name.
    const response = await request(app).get('/api/trips?q=cranes');
    expect(response.status).toBe(200);
    expect(idsOf(response)).toEqual(['winter-wetlands']);
  });

  test('combines search with filters and paging', async () => {
    const response = await request(app).get('/api/trips?q=train&season=autumn&limit=1&page=1');
    expect(response.status).toBe(200);
    expect(response.body.trips).toHaveLength(1);
    expect(response.body.filters).toEqual({ region: null, season: 'autumn', q: 'train' });
    expect(response.body.pagination.limit).toBe(1);
  });

  test('treats regex characters as plain text', async () => {
    const response = await request(app).get(`/api/trips?q=${encodeURIComponent('.*')}`);
    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
  });

  test('returns 200 with an empty list when nothing matches', async () => {
    const response = await request(app).get('/api/trips?q=submarine');
    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination.totalItems).toBe(0);
  });
});

describe('GET /api/trips filter validation', () => {
  test.each([
    ['season=monsoon', 'season must be one of: spring, summer, autumn, winter'],
    ['region=k%24ansai', 'region must be a region name of letters, spaces or hyphens (at most 50 characters)'],
    [`region=${'a'.repeat(51)}`, 'region must be a region name of letters, spaces or hyphens (at most 50 characters)'],
    [`q=${'x'.repeat(101)}`, 'q must be at most 100 characters'],
    ['q=a&q=b', 'q must be a single value'],
    ['season=spring&season=winter', 'season must be a single value']
  ])('rejects %s with 400', async (queryString, message) => {
    const response = await request(app).get(`/api/trips?${queryString}`);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Invalid query parameters', errors: [message] });
  });

  test('does not pass a MongoDB operator through as a filter', async () => {
    // Express 5 does not turn region[$ne]=central into an object, so no filter is applied.
    const response = await request(app).get('/api/trips?region[$ne]=central');
    expect(response.status).toBe(200);
    expect(response.body.filters.region).toBeNull();
    expect(response.body.pagination.totalItems).toBe(6);
  });
});
