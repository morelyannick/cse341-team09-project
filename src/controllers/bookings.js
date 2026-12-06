import { getDb } from '../db/connect.js';
import { generateBookingCode } from '../includes/helpers.js';
import {
  createBooking as saveBooking,
  getAllBookings as findAllBookings,
  getBookingById as findBookingById
} from '../models/bookings.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function parsePositiveInt(rawValue, fieldName, { min = 1, max = Infinity } = {}) {
  if (Array.isArray(rawValue)) {
    return { error: `${fieldName} must not be repeated` };
  }
  const trimmed = String(rawValue).trim();
  if (!/^\d+$/.test(trimmed)) {
    return {
      error: `${fieldName} must be a whole number from ${min} to ${max === Infinity ? 'infinity' : max}`
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return {
      error: `${fieldName} must be a whole number from ${min} to ${max === Infinity ? 'infinity' : max}`
    };
  }

  return { value: parsed };
}

function parsePaginationQuery(rawQuery = {}) {
  const errors = [];
  let page = DEFAULT_PAGE;
  let limit = DEFAULT_LIMIT;

  if (rawQuery.page !== undefined && rawQuery.page !== '') {
    const pageResult = parsePositiveInt(rawQuery.page, 'page', { min: 1 });
    if (pageResult.error) {
      errors.push(pageResult.error);
    } else {
      page = pageResult.value;
    }
  }

  if (rawQuery.limit !== undefined && rawQuery.limit !== '') {
    const limitResult = parsePositiveInt(rawQuery.limit, 'limit', { min: 1, max: MAX_LIMIT });
    if (limitResult.error) {
      errors.push(limitResult.error);
    } else {
      limit = limitResult.value;
    }
  }

  return errors.length > 0 ? { errors } : { pagination: { page, limit } };
}


export async function getAllBookings(req, res) {
  const { errors, pagination } = parsePaginationQuery(req.query);
  if (errors) {
    return res.status(400).json({ error: 'Invalid query parameters', errors });
  }

  const { page, limit } = pagination;
  const { bookings, totalItems } = await findAllBookings({ page, limit });
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return res.status(200).json({
    bookings,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1
    }
  });
}

export async function bookingPage(req, res) {
  const scheduleId = Number(req.params.scheduleId);
  const db = getDb();
  const schedule = await db.collection('schedules').findOne({ id: scheduleId });
  if (!schedule) {
    const error = new Error('Schedule not found');
    error.status = 404;
    throw error;
  }

  const trip = await db.collection('trips').findOne({ id: schedule.tripId });
  if (!trip) {
    const error = new Error('Trip not found');
    error.status = 404;
    throw error;
  }

  const ticketClasses = await db.collection('ticketClasses').find({}).toArray();
  const ticketOptions = ticketClasses.map((ticketClass) => ({
    class: ticketClass.class,
    name: ticketClass.name,
    price: trip.distance * ticketClass.pricePerKm,
    amenities: ticketClass.amenities,
    description: ticketClass.description
  }));

  return res.render('trips/book', { title: 'Book Trip', schedule, ticketOptions });
}

export async function processBookingRequest(req, res) {
  const booking = await saveBooking({
    ...req.body,
    id: generateBookingCode(),
    createdAt: new Date()
  });
  return res.redirect(`/trips/confirmation/${booking.id}`);
}

export async function bookingConfirmationPage(req, res) {
  const confirmation = await findBookingById(req.params.bookingId);
  if (!confirmation) {
    const error = new Error('Booking not found');
    error.status = 404;
    throw error;
  }
  return res.render('trips/confirm', { title: 'Trip Confirmation', confirmation });
}
