import { getDb } from '../db/connect.js';
import { generateBookingCode } from '../includes/helpers.js';
import { createBooking as saveBooking, getAllBookings as findAllBookings, getBookingById as findBookingById } from '../models/bookings.js';
import { getAllTicketClasses } from '../models/ticket-classes.js';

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

  const ticketClasses = await getAllTicketClasses();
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