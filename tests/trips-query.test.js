import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

const trips = () => getDb().collection('trips');

// Reads the matching trip ids straight from the temporary database, sorted the
// same way as the API (by name, then _id). The API's answer is compared to this.
async function idsFromDb(filter = {}) {
  const docs = await trips().find(filter, { projection: { id: 1 } }).sort({ name: 1, _id: 1 }).toArray();
  return docs.map((doc) => doc.id);
}

// Calls GET /api/trips with the given query and returns the response.
const listTrips = (query = {}) => request(app).get('/api/trips').query(query);

// Adds `count` extra trips with predictable names and the given region and season.
async function addTrips(count, { region = 'central', season = 'spring', prefix = 'Extra' } = {}) {
  const docs = Array.from({ length: count }, (_, index) => {
    const n = String(index + 1).padStart(2, '0');
    return {
      id: `${prefix.toLowerCase()}-${n}`,
      name: `${prefix} Trip ${n}`,
      description: `Added for the ${prefix.toLowerCase()} query tests.`,
      region,
      startStation: 'nagoya',
      endStation: 'toyama',
      duration: '1 hour',
      distance: 10,
      highlights: [],
      bestSeason: season,
      operatingMonths: [4]
    };
  });
  await trips().insertMany(docs);
}

// Follows hasNextPage from page 1 to the end and returns every page's response body.
async function readAllPages(query) {
  const pages = [];
  let page = 1;
  for (;;) {
    const response = await listTrips({ ...query, page });
    expect(response.status).toBe(200);
    pages.push(response.body);
    if (!response.body.pagination.hasNextPage) {
      return pages;
    }
    page += 1;
  }
}

describe('Trips pagination', () => {
  test('steps through 25 trips as pages of 10, 10 and 5, with correct metadata on each page', async () => {
    await addTrips(19); // 6 seeded + 19 = 25

    const pages = await readAllPages({ limit: 10 });

    expect(pages.map((page) => page.trips.length)).toEqual([10, 10, 5]);
    pages.forEach((body, index) => {
      expect(body.pagination).toEqual({
        page: index + 1,
        limit: 10,
        totalItems: 25,
        totalPages: 3,
        hasNextPage: index < 2,
        hasPreviousPage: index > 0
      });
    });
  });

  test('returns every trip exactly once across the pages, in the same order as the database', async () => {
    await addTrips(19);

    const pages = await readAllPages({ limit: 10 });
    const ids = pages.flatMap((page) => page.trips.map((trip) => trip.id));

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(await idsFromDb());
  });

  test('a last page with fewer than the maximum results still reports the full totals', async () => {
    await addTrips(5); // 11 trips: page 2 holds just 1

    const response = await listTrips({ page: 2 });

    expect(response.status).toBe(200);
    expect(response.body.trips).toHaveLength(1);
    expect(response.body.pagination).toMatchObject({ page: 2, limit: 10, totalItems: 11, totalPages: 2, hasNextPage: false });
  });

  test('exactly 10 trips fit on one page with no next page', async () => {
    await addTrips(4);

    const response = await listTrips();

    expect(response.body.trips).toHaveLength(10);
    expect(response.body.pagination).toMatchObject({ totalItems: 10, totalPages: 1, hasNextPage: false });
  });

  test('the largest allowed limit (50) returns everything in one page', async () => {
    await addTrips(30);

    const response = await listTrips({ limit: 50 });

    expect(response.body.trips).toHaveLength(36);
    expect(response.body.pagination).toMatchObject({ limit: 50, totalPages: 1 });
  });
});

describe('Trips region and season filters', () => {
  test('each seeded region returns exactly the trips the database holds for it', async () => {
    const regions = await trips().distinct('region');
    expect(regions.length).toBeGreaterThan(1);

    for (const region of regions) {
      const response = await listTrips({ region, limit: 50 });
      expect(response.status).toBe(200);
      expect(response.body.trips.map((trip) => trip.id)).toEqual(await idsFromDb({ region }));
      expect(response.body.filters.region).toBe(region);
    }
  });

  test('each season returns exactly the trips the database holds for it', async () => {
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      const response = await listTrips({ season, limit: 50 });
      expect(response.status).toBe(200);
      expect(response.body.trips.map((trip) => trip.id)).toEqual(await idsFromDb({ bestSeason: season }));
      expect(response.body.pagination.totalItems).toBe(await trips().countDocuments({ bestSeason: season }));
    }
  });

  test('region and season together return only trips that match both', async () => {
    const response = await listTrips({ region: 'kansai', season: 'autumn' });

    expect(response.body.trips.map((trip) => trip.id)).toEqual(await idsFromDb({ region: 'kansai', bestSeason: 'autumn' }));
    response.body.trips.forEach((trip) => {
      expect(trip.region).toBe('kansai');
      expect(trip.bestSeason).toBe('autumn');
    });
  });

  test('filtered results are paged: 12 winter trips in Hokkaido give pages of 5, 5 and the rest', async () => {
    await addTrips(12, { region: 'hokkaido', season: 'winter', prefix: 'Snow' });
    const expectedIds = await idsFromDb({ region: 'hokkaido', bestSeason: 'winter' });

    const pages = await readAllPages({ region: 'hokkaido', season: 'winter', limit: 5 });

    expect(pages.flatMap((page) => page.trips.map((trip) => trip.id))).toEqual(expectedIds);
    expect(pages.at(-1).trips.length).toBe(expectedIds.length - 10);
    expect(pages[0].pagination.totalItems).toBe(expectedIds.length);
  });
});

describe('Trips keyword search', () => {
  test.each(['gorge', 'train', 'express', 'valley'])('q=%s matches the same trips as a name-or-description search in the database', async (word) => {
    const pattern = new RegExp(word, 'i');
    const expected = await idsFromDb({ $or: [{ name: pattern }, { description: pattern }] });
    expect(expected.length).toBeGreaterThan(0);

    const response = await listTrips({ q: word, limit: 50 });

    expect(response.status).toBe(200);
    expect(response.body.trips.map((trip) => trip.id)).toEqual(expected);
    expect(response.body.filters.q).toBe(word);
  });

  test('search ignores letter case', async () => {
    const lower = await listTrips({ q: 'gorge' });
    const upper = await listTrips({ q: 'GORGE' });

    expect(upper.body.trips.map((trip) => trip.id)).toEqual(lower.body.trips.map((trip) => trip.id));
    expect(upper.body.trips.length).toBeGreaterThan(0);
  });

  test('search combines with a filter and with paging', async () => {
    await addTrips(8, { region: 'kansai', season: 'summer', prefix: 'Harbor' });

    const pages = await readAllPages({ q: 'harbor', region: 'kansai', limit: 3 });

    expect(pages.map((page) => page.trips.length)).toEqual([3, 3, 2]);
    expect(pages[0].filters).toEqual({ region: 'kansai', season: null, q: 'harbor' });
  });
});

describe('Requests with no matches', () => {
  test('a keyword that matches nothing returns 200 with an empty list and zero totals', async () => {
    const response = await listTrips({ q: 'submarine' });

    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination).toEqual({
      page: 1, limit: 10, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false
    });
  });

  test('a region with no trips returns 200 with an empty list', async () => {
    const response = await listTrips({ region: 'okinawa' });

    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.filters.region).toBe('okinawa');
  });

  test('a valid filter combination with no overlap returns an empty list', async () => {
    const expected = await idsFromDb({ region: 'hokkaido', bestSeason: 'summer' });
    expect(expected).toEqual([]);

    const response = await listTrips({ region: 'hokkaido', season: 'summer' });
    expect(response.body.trips).toEqual([]);
  });

  test('a page past the end returns 200 with an empty list, not an error', async () => {
    const response = await listTrips({ page: 3, limit: 5 });

    expect(response.status).toBe(200);
    expect(response.body.trips).toEqual([]);
    expect(response.body.pagination).toMatchObject({ page: 3, totalPages: 2, hasNextPage: false, hasPreviousPage: true });
  });
});
