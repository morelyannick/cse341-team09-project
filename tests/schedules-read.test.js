import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Schedule from '../src/models/schemas/schedules.js';

describe('GET /api/schedules', () => {
  test('returns all seeded schedules with expected fields', async () => {
    const response = await request(app).get('/api/schedules');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveProperty('schedules');
    expect(Array.isArray(response.body.schedules)).toBe(true);
    expect(response.body.schedules).toHaveLength(14);

    const firstSchedule = response.body.schedules[0];
    expect(firstSchedule).toHaveProperty('id');
    expect(firstSchedule).toHaveProperty('tripId');
    expect(firstSchedule).toHaveProperty('departureTime');
    expect(firstSchedule).toHaveProperty('arrivalTime');
    expect(firstSchedule).toHaveProperty('daysOfWeek');
    expect(firstSchedule).toHaveProperty('status');
    expect(Array.isArray(firstSchedule.daysOfWeek)).toBe(true);
  });

  test('includes known seeded schedule records', async () => {
    const response = await request(app).get('/api/schedules');

    expect(response.status).toBe(200);
    expect(response.body.schedules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tripId: 'alpine-panorama',
          departureTime: '08:30',
          arrivalTime: '13:00',
          status: true
        }),
        expect.objectContaining({
          tripId: 'coastal-breeze',
          departureTime: '09:00',
          arrivalTime: '14:00',
          status: true
        })
      ])
    );
  });
});

describe('GET /api/schedules/:id', () => {
  test('returns a single seeded schedule found by stable criteria', async () => {
    const seededSchedule = await Schedule.findOne({
      tripId: 'alpine-panorama',
      departureTime: '08:30'
    }).lean();

    expect(seededSchedule).not.toBeNull();

    const response = await request(app).get(`/api/schedules/${seededSchedule.id}`);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toMatchObject({
      id: seededSchedule.id,
      tripId: 'alpine-panorama',
      departureTime: '08:30',
      arrivalTime: '13:00',
      status: true
    });
    expect(response.body.daysOfWeek).toEqual([
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday'
    ]);
  });

  test('returns 404 when the requested schedule id does not exist', async () => {
    const response = await request(app).get('/api/schedules/999999');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveProperty('error');
    expect(response.body.error.toLowerCase()).toContain('not found');
  });

  test('returns 400 when the schedule id is not a valid positive integer', async () => {
    const response = await request(app).get('/api/schedules/invalid-id');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveProperty('error');
  });
});
