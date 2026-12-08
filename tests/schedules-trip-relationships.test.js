import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import Schedule from '../src/models/schemas/schedules.js';
import Trip from '../src/models/schemas/trips.js';

describe('Schedule and Trip Relationships', () => {
  test('every seeded schedule references a real seeded trip record', async () => {
    const schedules = await Schedule.find().lean();
    const trips = await Trip.find().lean();
    const tripIds = new Set(trips.map((trip) => trip.id));

    expect(schedules.length).toBeGreaterThan(0);
    for (const schedule of schedules) {
      expect(tripIds.has(schedule.tripId)).toBe(true);
    }
  });

  test('known schedule references the expected trip record', async () => {
    const schedule = await Schedule.findOne({
      tripId: 'alpine-panorama',
      departureTime: '08:30'
    }).lean();

    expect(schedule).not.toBeNull();

    const relatedTrip = await Trip.findOne({ id: schedule.tripId }).lean();
    expect(relatedTrip).not.toBeNull();
    expect(relatedTrip.name).toBe('Alpine Panorama Express');
    expect(relatedTrip.region).toBe('central');
  });

  test('GET /api/trips/:id/schedules returns only schedules connected to the selected trip', async () => {
    const trip = await Trip.findOne({ name: 'Coastal Breeze Line' }).lean();
    expect(trip).not.toBeNull();

    const response = await request(app).get(`/api/trips/${trip.id}/schedules`);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(Array.isArray(response.body.schedules)).toBe(true);
    expect(response.body.schedules).toHaveLength(2);

    for (const schedule of response.body.schedules) {
      expect(schedule.tripId).toBe(trip.id);
    }

    const departureTimes = response.body.schedules.map((item) => item.departureTime);
    expect(departureTimes).toEqual(['09:00', '14:30']);
  });

  test('GET /api/trips/:id/schedules filters by operating month correctly', async () => {
    const trip = await Trip.findOne({ name: 'Alpine Panorama Express' }).lean();
    expect(trip).not.toBeNull();

    const operatingResponse = await request(app)
      .get(`/api/trips/${trip.id}/schedules`)
      .query({ month: 5 });

    expect(operatingResponse.status).toBe(200);
    expect(operatingResponse.body.schedules).toHaveLength(2);
    expect(
      operatingResponse.body.schedules.every((schedule) => schedule.tripId === trip.id)
    ).toBe(true);

    const closedResponse = await request(app)
      .get(`/api/trips/${trip.id}/schedules`)
      .query({ month: 12 });

    expect(closedResponse.status).toBe(200);
    expect(closedResponse.body.schedules).toEqual([]);
  });

  test('GET /api/trips/:id/schedules returns 400 for an invalid month query parameter', async () => {
    const trip = await Trip.findOne({ name: 'Alpine Panorama Express' }).lean();
    expect(trip).not.toBeNull();

    const response = await request(app)
      .get(`/api/trips/${trip.id}/schedules`)
      .query({ month: 13 });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
  });

  test('GET /api/trips/:id/schedules returns 404 when the trip does not exist', async () => {
    const response = await request(app).get('/api/trips/nonexistent-trip-id/schedules');

    expect(response.status).toBe(404);
    expect(response.body).toHaveProperty('error');
    expect(response.body.error.toLowerCase()).toContain('not found');
  });
});
