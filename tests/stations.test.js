import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

describe('Stations API Read Endpoints (FS4 - Task 1)', () => {
  describe('GET /api/stations', () => {
    test('returns a successful JSON response with starter stations', async () => {
      const response = await request(app).get('/api/stations');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('application/json');
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'nagoya',
            name: 'Nagoya Station',
            region: 'central'
          })
        ])
      );
    });

    test('filters stations by region when query parameter is provided', async () => {
      const response = await request(app).get('/api/stations?region=kansai');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      for (const station of response.body) {
        expect(station.region).toBe('kansai');
      }
    });

    test('returns a station added to the test database', async () => {
      await getDb().collection('stations').insertOne({
        id: 'test-station',
        name: 'Test Station',
        prefecture: 'Test Prefecture',
        region: 'central',
        facilities: ['restroom'],
        description: 'Station added during integration test.'
      });

      const response = await request(app).get('/api/stations');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'test-station',
            name: 'Test Station'
          })
        ])
      );
    });
  });

  describe('GET /api/stations/:id', () => {
    test('returns a station by id when it exists', async () => {
      const response = await request(app).get('/api/stations/nagoya');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: 'nagoya',
        name: 'Nagoya Station',
        prefecture: 'Aichi',
        region: 'central'
      });
    });

    test('returns 404 when station id does not exist', async () => {
      const response = await request(app).get('/api/stations/non-existent-station');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
});