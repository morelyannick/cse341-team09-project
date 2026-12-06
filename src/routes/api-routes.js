import { Router } from 'express';
import { getAllBookings } from '../controllers/bookings.js';
import { getSchedulesForTrip, getSchedulesForTripAndMonth } from '../controllers/schedules.js';
import { getAllTrips, getTripById } from '../controllers/trips.js';
import { getAllTrains } from '../controllers/trains.js';
import swaggerSpecs from '../swagger.js';

const router = Router();

/**
 * @openapi
 * /api/trips:
 *   get:
 *     summary: List scenic trips with optional filtering and pagination
 *     parameters:
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *         description: Filter trips by region
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *         description: Filter trips by best season
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search trip names and descriptions (case-insensitive)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number. Supplying page enables paginated response.
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of trips per page. Maximum 100.
 *     responses:
 *       200:
 *         description: Trips returned successfully. Requests without page or limit receive an array; paginated requests receive an object with trips, pagination, and filterOptions.
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - type: array
 *                   items:
 *                     type: object
 *                 - type: object
 *                   properties:
 *                     trips:
 *                       type: array
 *                       items:
 *                         type: object
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         totalPages:
 *                           type: integer
 *                     filterOptions:
 *                       type: object
 *                       properties:
 *                         regions:
 *                           type: array
 *                           items:
 *                             type: string
 *                         seasons:
 *                           type: array
 *                           items:
 *                             type: string
 *       400:
 *         description: Invalid filter or pagination parameter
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

router.get('/api/openapi.json', (req, res) => res.json(swaggerSpecs));

export default router;
