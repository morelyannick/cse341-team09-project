import { Router } from 'express';
import { getAllBookings } from '../controllers/bookings.js';
import {
  getAllSchedules,
  getScheduleById,
  getSchedulesForTrip,
  getSchedulesForTripAndMonth
} from '../controllers/schedules.js';
import { getAllTrips, getTripById } from '../controllers/trips.js';
import { getAllTrains } from '../controllers/trains.js';
import { getAllTicketClasses, getTicketClassesForDay } from '../controllers/ticket-classes.js';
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
- @openapi
- /api/trips/{id}:
-   get:
-     summary: Get a scenic trip by ID
-     parameters:
-       - in: path
-         name: id
-         required: true
-         schema:
-           type: string
-     responses:
-       200:
-         description: Trip returned successfully
-       404:
-         description: Trip not found
 */
router.get('/api/trips/:id', getTripById);

/**
 * @openapi
 * /api/schedules:
 *   get:
 *     summary: List all train schedules
 *     responses:
 *       200:
 *         description: Schedules returned successfully
 */
router.get('/api/schedules', getAllSchedules);

/**
 * @openapi
 * /api/schedules/{id}:
 *   get:
 *     summary: Get a schedule by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Schedule returned successfully
 *       400:
 *         description: Invalid schedule ID
 *       404:
 *         description: Schedule not found
 */
router.get('/api/schedules/:id', getScheduleById);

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
- @openapi
- /api/bookings:
-   get:
-     summary: List bookings paginated and filtered by ticket class and booking date range
-     parameters:
-       - in: query
-         name: page
-         schema:
-           type: integer
-           minimum: 1
-           default: 1
-       - in: query
-         name: limit
-         schema:
-           type: integer
-           minimum: 1
-           maximum: 50
-           default: 10
-       - in: query
-         name: ticketClass
-         schema:
-           type: string
-         description: Filter by ticket class (empty values ignored)
-       - in: query
-         name: startDate
-         schema:
-           type: string
-           format: date
-         description: Start booking date (YYYY-MM-DD or ISO date; empty values ignored)
-       - in: query
-         name: endDate
-         schema:
-           type: string
-           format: date
-         description: End booking date (YYYY-MM-DD or ISO date; empty values ignored)
-     responses:
-       200:
-         description: Paginated and filtered bookings returned successfully
-       400:
-         description: Invalid query parameters
 */
router.get('/api/bookings', getAllBookings);

/**
 * @openapi
 * /api/ticket-classes:
 *   get:
 *     summary: List ticket classes, optionally only those available on a day of the week
 *     description: >
 *       Without a day, returns every ticket class. With ?day=monday (any day of the week,
 *       case-insensitive), returns only the classes sold on that day. Sorted by price per km,
 *       cheapest first.
 *     parameters:
 *       - in: query
 *         name: day
 *         required: false
 *         description: Day of the week
 *         schema:
 *           type: string
 *           enum: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
 *     responses:
 *       200:
 *         description: Ticket classes returned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 day:
 *                   type: string
 *                   description: Only present when the day filter is used
 *                   example: monday
 *                 ticketClasses:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       class:
 *                         type: string
 *                         example: standard
 *                       name:
 *                         type: string
 *                         example: Standard Class
 *                       pricePerKm:
 *                         type: number
 *                         example: 80
 *                       amenities:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example: [Comfortable seats, Large windows, Complimentary tea]
 *                       description:
 *                         type: string
 *                       availableDays:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example: [monday, tuesday, wednesday, thursday, friday, saturday, sunday]
 *       400:
 *         description: Invalid day
 *         content:
 *           application/json:
 *             example:
 *               error: 'Day must be one of: monday, tuesday, wednesday, thursday, friday, saturday, sunday'
 *       500:
 *         description: Unexpected server or database error
 *         content:
 *           application/json:
 *             example:
 *               error: Failed to fetch ticket classes
 */
router.get('/api/ticket-classes', (req, res, next) => {
  if (req.query.day !== undefined) {
    return getTicketClassesForDay(req, res, next);
  }
  return getAllTicketClasses(req, res, next);
});

/**
 * @openapi
 * /api/trains:
 *   get:
 *     summary: List all trains with pagination, search, filtering, and sorting
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Keyword text search across train name, description, bestFor, and operator
 *       - in: query
 *         name: powerSource
 *         schema:
 *           type: string
 *           enum: [Electric, Diesel, Steam]
 *         description: Filter trains by propulsion technology
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [name, maxSpeedKmh, capacity]
 *           default: name
 *         description: Field to sort trains by
 *       - in: query
 *         name: order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: asc
 *         description: Sort direction (ascending or descending)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *           minimum: 1
 *         description: 1-based page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *           minimum: 1
 *           maximum: 50
 *         description: Number of trains to return per page
 *     responses:
 *       200:
 *         description: Filtered and paginated trains returned successfully
 *       400:
 *         description: Invalid query parameters
 */
router.get('/api/trains', getAllTrains);

router.get('/api/openapi.json', (req, res) => res.json(swaggerSpecs));

export default router;