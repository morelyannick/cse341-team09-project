import { Router } from 'express';
import { getAllBookings } from '../controllers/bookings.js';
import { getSchedulesForTrip, getSchedulesForTripAndMonth } from '../controllers/schedules.js';
import { getAllTrips, getTripById } from '../controllers/trips.js';
import { getAllTrains } from '../controllers/trains.js';
import swaggerSpecs from '../swagger.js';
// Trip admin (Feature Set 5)
import { createTrip, updateTrip, deleteTrip, getTripAdminOptions } from '../controllers/trips.js';
import { requireApiAdmin } from '../includes/auth.js';

const router = Router();

/**
 * @openapi
 * /api/trips:
 *   get:
 *     summary: List, filter and search scenic trips, one page at a time
 *     description: Returns trips sorted by name, with metadata about the page and the filters that were applied. Filters combine (AND), and the results are paged. A page past the last one, or a search with no matches, returns 200 with an empty trips array.
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number, starting at 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Trips per page (at most 50)
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *           maxLength: 50
 *           example: kansai
 *         description: Only trips in this region (exact match, any letter case). Letters, spaces or hyphens.
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *           enum: [spring, summer, autumn, winter]
 *         description: Only trips whose best season is this value (any letter case)
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *           maxLength: 100
 *           example: gorge
 *         description: Keyword search. Matches the text anywhere in the trip name or description, ignoring letter case.
 *     responses:
 *       200:
 *         description: One page of trips with pagination metadata
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 trips:
 *                   type: array
 *                   items:
 *                     type: object
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page: { type: integer, example: 1 }
 *                     limit: { type: integer, example: 10 }
 *                     totalItems: { type: integer, example: 6 }
 *                     totalPages: { type: integer, example: 1 }
 *                     hasNextPage: { type: boolean, example: false }
 *                     hasPreviousPage: { type: boolean, example: false }
 *                 filters:
 *                   type: object
 *                   properties:
 *                     region: { type: string, nullable: true, example: null }
 *                     season: { type: string, nullable: true, example: null }
 *                     q: { type: string, nullable: true, example: null }
 *       400:
 *         description: Invalid page, limit, region, season or q
 *         content:
 *           application/json:
 *             example:
 *               error: Invalid query parameters
 *               errors: ["limit must be a whole number from 1 to 50"]
 *       500:
 *         description: Failed to load trips
 */
router.get('/api/trips', getAllTrips);

/**
 * @openapi
 * /api/trips/{id}:
 *   get:
 *     summary: Get a scenic trip by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trip returned successfully
 *       404:
 *         description: Trip not found
 */
router.get('/api/trips/:id', getTripById);

/**
 * @openapi
 * /api/trips/{id}/schedules:
 *   get:
 *     summary: Get schedules for a trip, optionally filtered by operating month
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: month
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *     responses:
 *       200:
 *         description: Schedules returned successfully
 *       400:
 *         description: Invalid month
 *       404:
 *         description: Trip not found
 */
router.get('/api/trips/:id/schedules', (req, res, next) => {
  if (req.query.month !== undefined) {
    return getSchedulesForTripAndMonth(req, res, next);
  }
  return getSchedulesForTrip(req, res, next);
});

/**
 * @openapi
 * /api/bookings:
 *   get:
 *     summary: List all bookings
 *     responses:
 *       200:
 *         description: Bookings returned successfully
 */
router.get('/api/bookings', getAllBookings);

/**
 * @openapi
 * /api/trains:
 *   get:
 *     summary: List all trains
 *     responses:
 *       200:
 *         description: Trains returned successfully
 */
router.get('/api/trains', getAllTrains);

// ---------- Trip admin (Feature Set 5) ----------
/**
 * @openapi
 * /api/trips:
 *   post:
 *     summary: Create a trip (admin only)
 *     description: >
 *       Requires a signed-in admin session (sign in at /login first; the browser sends the session cookie).
 *       The id must be unique and use lowercase letters, numbers and hyphens. startStation and endStation
 *       must be existing station ids. New trips start with no schedules.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             id: lantern-coast-express
 *             name: Lantern Coast Express
 *             description: Evening run along the Kansai coast.
 *             region: kansai
 *             startStation: osaka
 *             endStation: wakayama
 *             duration: 2 hours
 *             distance: 95
 *             bestSeason: summer
 *             highlights: [Sunset over the bay]
 *             operatingMonths: [6, 7, 8]
 *     responses:
 *       201:
 *         description: The created trip
 *       400:
 *         description: Invalid trip data (each problem listed in errors)
 *       401:
 *         description: Not signed in
 *       403:
 *         description: Signed in, but not an admin
 *       409:
 *         description: A trip with this id already exists
 *       500:
 *         description: Failed to create trip
 */
router.post('/api/trips', requireApiAdmin, createTrip);

/**
 * @openapi
 * /api/trips/{id}:
 *   put:
 *     summary: Update a trip (admin only)
 *     description: >
 *       Requires a signed-in admin session (sign in at /login first; the browser sends the session cookie).
 *       Replaces the trip's editable fields. The id cannot change. startStation and endStation must be
 *       existing station ids. scheduleIds moves those existing schedules onto this trip.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           example: alpine-panorama
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             name: Alpine Panorama Express
 *             description: Journey through the Japanese Alps with stunning mountain views and traditional villages.
 *             region: central
 *             startStation: nagoya
 *             endStation: toyama
 *             duration: 4.5 hours
 *             distance: 180
 *             bestSeason: autumn
 *             highlights: [Mount Tateyama views, Hida River gorge, Traditional alpine villages]
 *             operatingMonths: [4, 5, 6, 7, 8, 9, 10, 11]
 *             scheduleIds: [1, 2]
 *     responses:
 *       200:
 *         description: The updated trip
 *       400:
 *         description: Invalid data, unknown station, or unknown schedule id
 *         content:
 *           application/json:
 *             example:
 *               error: Invalid trip data
 *               errors: ['startStation "atlantis" does not match an existing station']
 *       401:
 *         description: Not signed in
 *         content:
 *           application/json:
 *             example:
 *               message: Authentication required
 *       403:
 *         description: Signed in, but not an admin
 *         content:
 *           application/json:
 *             example:
 *               message: Forbidden
 *       404:
 *         description: Trip not found
 *       500:
 *         description: Unexpected server or database error
 *   delete:
 *     summary: Delete a trip (admin only)
 *     description: >
 *       Requires a signed-in admin session. A trip that still has schedules or bookings cannot be
 *       deleted, because they point to the trip by its id; move its schedules to another trip first.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           example: romantic-gorge
 *     responses:
 *       204:
 *         description: Trip deleted (no response body)
 *       401:
 *         description: Not signed in
 *       403:
 *         description: Signed in, but not an admin
 *       404:
 *         description: Trip not found
 *       409:
 *         description: The trip still has schedules or bookings
 *         content:
 *           application/json:
 *             example:
 *               error: This trip still has 2 schedule(s). Move them to another trip before deleting it.
 *       500:
 *         description: Unexpected server or database error
 */
router.put('/api/trips/:id', requireApiAdmin, updateTrip);
router.delete('/api/trips/:id', requireApiAdmin, deleteTrip);

/**
 * @openapi
 * /api/admin/trip-options:
 *   get:
 *     summary: Station and schedule choices for the trip editor (admin only)
 *     description: Requires a signed-in admin session.
 *     responses:
 *       200:
 *         description: All stations (id, name, region), all schedules with the trip each belongs to, and every trip id, name and region
 *       401:
 *         description: Not signed in
 *       403:
 *         description: Signed in, but not an admin
 *       500:
 *         description: Unexpected server or database error
 */
router.get('/api/admin/trip-options', requireApiAdmin, getTripAdminOptions);

router.get('/api/openapi.json', (req, res) => res.json(swaggerSpecs));

export default router;
