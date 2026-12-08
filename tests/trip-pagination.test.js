import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const SORTED_IDS = [
  'alpine-panorama',
  'coastal-breeze',
  'gorge-explorer',
  'romantic-gorge',
  'sakura-valley',
  'winter-wetlands'
];

// Adds extra trips so there are more than 10 in total.
async function addExtraTrips(count) {
  const extras = Array.from({ length: count }, (_, index) => ({
    id: `extra-${String(index + 1).padStart(2, '0')}`,
    name: `Zz Extra Trip ${String(index + 1).padStart(2, '0')}`,
    description: 'Extra trip for paging tests.',
    region: 'central',
    startStation: 'nagoya',
    endStation: 'toyama',
    duration: '1 hour',
    distance: 10,
    highlights: [],
    bestSeason: 'spring',
    operatingMonths: [4]
  }));
  await getDb().collection('trips').insertMany(extras);
}

describe('GET /api/trips pagination', () => {
  test('returns 10 trips per page by default, with metadata', async () => {
    await addExtraTrips(6);

    const page1 = await request(app).get('/api/trips');
    expect(page1.status).toBe(200);
    expect(page1.body.trips).toHaveLength(10);
    expect(page1.body.pagination).toEqual({
      page: 1,
      limit: 10,
      totalItems: 12,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false
    });

    const page2 = await request(app).get('/api/trips?page=2');
    expect(page2.status).toBe(200);
    expect(page2.body.trips).toHaveLength(2);
    expect(page2.body.pagination).toMatchObject({ page: 2, hasNextPage: false, hasPreviousPage: true });
  });

  test('steps through every trip once, sorted by name', async () => {
    const ids = [];
    for (let page = 1; page <= 3; page += 1) {
      const response = await request(app).get(`/api/trips?page=${page}&limit=2`);
      expect(response.status).toBe(200);
      expect(response.body.trips).toHaveLength(2);
      expect(response.body.pagination.totalPages).toBe(3);
      ids.push(...response.body.trips.map((trip) => trip.id));
    }
    expect(ids).toEqual(SORTED_IDS);
  });

  test('returns 200 with an empty list for a page past the end', async () => {
    const response = await request(app).get('/api/trips?page=5&limit=2');
    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination).toMatchObject({
      page: 5,
      totalItems: 6,
      totalPages: 3,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  test('pages the filtered results, not all trips', async () => {
    const response = await request(app).get('/api/trips?season=autumn&limit=2&page=2');
    expect(response.status).toBe(200);
    expect(response.body.trips.map((trip) => trip.id)).toEqual(['romantic-gorge']);
    expect(response.body.pagination).toMatchObject({ totalItems: 3, totalPages: 2 });
    expect(response.body.filters).toEqual({ region: null, season: 'autumn', q: null });
  });

  test.each([
    ['page=0', 'page must be a whole number of 1 or more'],
    ['page=-1', 'page must be a whole number of 1 or more'],
    ['page=abc', 'page must be a whole number of 1 or more'],
    ['page=1.5', 'page must be a whole number of 1 or more'],
    ['page=1&page=2', 'page must be a whole number of 1 or more'],
    ['limit=0', 'limit must be a whole number from 1 to 50'],
    ['limit=51', 'limit must be a whole number from 1 to 50'],
    ['limit=ten', 'limit must be a whole number from 1 to 50']
  ])('rejects %s with 400', async (queryString, message) => {
    const response = await request(app).get(`/api/trips?${queryString}`);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Invalid query parameters', errors: [message] });
  });

  test('lists every problem when several parameters are invalid', async () => {
    const response = await request(app).get('/api/trips?page=0&limit=500');
    expect(response.status).toBe(400);
    expect(response.body.errors).toHaveLength(2);
  });
});
