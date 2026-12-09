import { Router } from 'express';
import {
  createBookingApi,
  deleteBookingApi,
  getAllBookings,
  getBookingById,
  updateBookingApi
} from '../controllers/bookings.js';
import { userBookingsApi } from '../controllers/dashboard.js';
import { requireApiAuth, requireAuth } from '../includes/auth.js';
import { getSchedulesForTrip, getSchedulesForTripAndMonth } from '../controllers/schedules.js';
import { getAllTrips, getTripById } from '../controllers/trips.js';
import { getAllTrains } from '../controllers/trains.js';
import swaggerSpecs from '../swagger.js';

const router = Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     BookingInput:
 *       type: object
 *       required: [scheduleId, tripId, ticketClass, selectedDay, passengers]
 *       properties:
 *         scheduleId:
 *           type: integer
 *         tripId:
 *           type: string
 *         ticketClass:
 *           type: string
 *         selectedDay:
 *           type: string
 *         passengers:
 *           type: array
 *           minItems: 1
 *           maxItems: 8
 *           items:
 *             type: object
 *             required: [firstName, lastName, email, phone]
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               phone:
 *                 type: string
 */

/**
 * @openapi
 * /api/trips:
 *   get:
 *     summary: List all scenic trips
 *     parameters:
 *       - in: query
 *         name: region
 *         schema:
 *           type: string
 *       - in: query
 *         name: season
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Array of trips returned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *       400:
 *         description: Invalid filter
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
 *     summary: List bookings available to the signed-in user
 *     description: Administrators receive all bookings; standard users receive their own bookings.
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: ticketClass
 *         schema:
 *           type: string
 *       - in: query
 *         name: date
 *         description: Booking creation date in UTC.
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Paginated bookings returned successfully.
 *       401:
 *         description: Authentication is required.
 *   post:
 *     summary: Create a booking
 *     security:
 *       - sessionCookie: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BookingInput'
 *     responses:
 *       201:
 *         description: Booking created successfully.
 *       400:
 *         description: Booking data is invalid.
 *       401:
 *         description: Authentication is required.
 *       403:
 *         description: The booking does not include the signed-in user.
 */
router.get('/api/bookings/me', requireAuth, userBookingsApi);
router.get('/api/bookings', requireApiAuth, getAllBookings);
router.post('/api/bookings', requireApiAuth, createBookingApi);

/**
 * @openapi
 * /api/bookings/{id}:
 *   get:
 *     summary: Retrieve a booking by ID
 *     description: Administrators may retrieve any booking; standard users may retrieve only their own.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Booking returned successfully.
 *       401:
 *         description: Authentication is required.
 *       403:
 *         description: The booking belongs to another user.
 *       404:
 *         description: Booking not found.
 *   put:
 *     summary: Update a booking
 *     security:
 *       - sessionCookie: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BookingInput'
 *     responses:
 *       200:
 *         description: Booking updated successfully.
 *       400:
 *         description: Booking data is invalid.
 *       401:
 *         description: Authentication is required.
 *       403:
 *         description: The booking belongs to another user.
 *       404:
 *         description: Booking not found.
 *   delete:
 *     summary: Delete a booking
 *     security:
 *       - sessionCookie: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Booking deleted successfully.
 *       401:
 *         description: Authentication is required.
 *       403:
 *         description: The booking belongs to another user.
 *       404:
 *         description: Booking not found.
 */
router.get('/api/bookings/:id', requireApiAuth, getBookingById);
router.put('/api/bookings/:id', requireApiAuth, updateBookingApi);
router.delete('/api/bookings/:id', requireApiAuth, deleteBookingApi);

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
