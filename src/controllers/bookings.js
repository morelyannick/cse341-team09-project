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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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

function parseSingleStringParam(rawValue, fieldName) {
  if (rawValue === undefined) {
    return { value: null };
  }
  if (Array.isArray(rawValue)) {
    return { error: `${fieldName} must not be repeated` };
  }
  const trimmed = String(rawValue).trim();
  return { value: trimmed === '' ? null : trimmed };
}

function parseDateParam(rawValue, fieldName, isEndOfDay) {
  const stringResult = parseSingleStringParam(rawValue, fieldName);
  if (stringResult.error || stringResult.value === null) {
    return { raw: null, date: null, error: stringResult.error };
  }

  const raw = stringResult.value;
  const isoDateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);

  if (isoDateOnlyMatch) {
    const year = Number(isoDateOnlyMatch[1]);
    const month = Number(isoDateOnlyMatch[2]);
    const day = Number(isoDateOnlyMatch[3]);
    const checkDate = new Date(Date.UTC(year, month - 1, day));
    if (
      checkDate.getUTCFullYear() !== year ||
      checkDate.getUTCMonth() !== month - 1 ||
      checkDate.getUTCDate() !== day
    ) {
      return { raw, date: null, error: `${fieldName} must be a valid date` };
    }
    const suffix = isEndOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    return { raw, date: new Date(`${raw}${suffix}`) };
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { raw, date: null, error: `${fieldName} must be a valid date` };
  }

  return { raw, date: parsed };
}

function parseQueryParams(rawQuery = {}) {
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

  const ticketClassResult = parseSingleStringParam(rawQuery.ticketClass, 'ticketClass');
  if (ticketClassResult.error) {
    errors.push(ticketClassResult.error);
  }

  const startDateResult = parseDateParam(rawQuery.startDate, 'startDate', false);
  if (startDateResult.error) {
    errors.push(startDateResult.error);
  }

  const endDateResult = parseDateParam(rawQuery.endDate, 'endDate', true);
  if (endDateResult.error) {
    errors.push(endDateResult.error);
  }

  if (startDateResult.date && endDateResult.date && startDateResult.date > endDateResult.date) {
    errors.push('startDate must not be after endDate');
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    pagination: { page, limit },
    rawFilters: {
      ticketClass: ticketClassResult.value,
      startDate: startDateResult,
      endDate: endDateResult
    }
  };
}

export async function getAllBookings(req, res) {
  const { errors, pagination, rawFilters } = parseQueryParams(req.query);
  if (errors) {
    return res.status(400).json({ error: 'Invalid query parameters', errors });
  }

  const { page, limit } = pagination;
  const mongoFilter = {};
  let resolvedTicketClass = null;

  if (rawFilters.ticketClass) {
    const db = getDb();
    const escaped = escapeRegex(rawFilters.ticketClass);
    const ticketClassDoc = await db.collection('ticketClasses').findOne({
      $or: [
        { class: { $regex: `^${escaped}$`, $options: 'i' } },
        { name: { $regex: `^${escaped}$`, $options: 'i' } }
      ]
    });

    if (!ticketClassDoc) {
      return res.status(400).json({
        error: 'Invalid query parameters',
        errors: ['ticketClass must be a valid ticket class']
      });
    }

    resolvedTicketClass = ticketClassDoc.class || ticketClassDoc.name || rawFilters.ticketClass;
    mongoFilter.ticketClass = { $regex: `^${escapeRegex(resolvedTicketClass)}$`, $options: 'i' };
  }

  if (rawFilters.startDate.date || rawFilters.endDate.date) {
    mongoFilter.createdAt = {};
    if (rawFilters.startDate.date) {
      mongoFilter.createdAt.$gte = rawFilters.startDate.date;
    }
    if (rawFilters.endDate.date) {
      mongoFilter.createdAt.$lte = rawFilters.endDate.date;
    }
  }

  const { bookings, totalItems } = await findAllBookings({ filter: mongoFilter, page, limit });
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return res.status(200).json({
    bookings,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalPages > 0
    },
    filters: {
      ticketClass: resolvedTicketClass,
      startDate: rawFilters.startDate.raw,
      endDate: rawFilters.endDate.raw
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