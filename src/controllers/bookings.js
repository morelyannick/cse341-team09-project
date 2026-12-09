import { getDb } from '../db/connect.js';
import { generateBookingCode } from '../includes/helpers.js';
import {
  createBooking as saveBooking,
  countBookings,
  deleteBooking as removeBooking,
  getAllBookings as findAllBookings,
  getBookingById as findBookingById,
  updateBooking as saveBookingChanges
} from '../models/bookings.js';

const validateBookingInput = async (input, user) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Booking data must be an object.' };
  }

  const { scheduleId, tripId, ticketClass, selectedDay, passengers } = input;
  if (!Number.isInteger(scheduleId) || typeof tripId !== 'string'
    || typeof ticketClass !== 'string' || typeof selectedDay !== 'string'
    || !Array.isArray(passengers) || passengers.length < 1 || passengers.length > 8) {
    return { error: 'Booking data is invalid.' };
  }

  const normalizedPassengers = [];
  for (const passenger of passengers) {
    if (!passenger || typeof passenger !== 'object'
      || ['firstName', 'lastName', 'email', 'phone'].some((field) =>
        typeof passenger[field] !== 'string' || !passenger[field].trim())
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(passenger.email.trim())) {
      return { error: 'Passenger data is invalid.' };
    }

    normalizedPassengers.push({
      firstName: passenger.firstName.trim(),
      lastName: passenger.lastName.trim(),
      email: passenger.email.trim(),
      phone: passenger.phone.trim()
    });
  }

  if (user.role !== 'admin' && !normalizedPassengers.some(
    (passenger) => passenger.email.toLowerCase() === user.email.toLowerCase()
  )) {
    return { error: 'A booking must include a passenger with your account email.', status: 403 };
  }

  const db = getDb();
  const [schedule, ticketClassRecord] = await Promise.all([
    db.collection('schedules').findOne({ id: scheduleId }),
    db.collection('ticketClasses').findOne({ class: ticketClass })
  ]);
  if (!schedule || schedule.tripId !== tripId || !schedule.daysOfWeek.includes(selectedDay)
    || !ticketClassRecord) {
    return { error: 'Schedule, trip, day, or ticket class is invalid.' };
  }

  return {
    booking: {
      scheduleId,
      tripId,
      ticketClass,
      selectedDay,
      passengers: normalizedPassengers
    }
  };
};

const isOwnedBy = (booking, user) => user.role === 'admin' || booking.passengers.some(
  (passenger) => passenger.email.toLowerCase() === user.email.toLowerCase()
);

export async function getAllBookings(req, res) {
  const pageParam = req.query.page ?? '1';
  if (typeof pageParam !== 'string' || !/^[1-9]\d*$/.test(pageParam)
    || !Number.isSafeInteger(Number(pageParam))) {
    return res.status(400).json({ error: 'Page must be a positive integer.' });
  }

  const ticketClass = req.query.ticketClass ?? '';
  if (typeof ticketClass !== 'string') {
    return res.status(400).json({ error: 'Ticket class must be a string.' });
  }

  const date = req.query.date ?? '';
  if (typeof date !== 'string') {
    return res.status(400).json({ error: 'Date must be a YYYY-MM-DD string.' });
  }
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date)
    || Number.isNaN(Date.parse(`${date}T00:00:00.000Z`))
    || new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date)) {
    return res.status(400).json({ error: 'Date must be a valid YYYY-MM-DD date.' });
  }

  const page = Number(pageParam);
  const limit = 10;
  const filter = {};
  if (req.user.role !== 'admin') {
    filter['passengers.email'] = {
      $regex: `^${req.user.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      $options: 'i'
    };
  }
  if (ticketClass) {
    filter.ticketClass = ticketClass;
  }
  if (date) {
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    filter.createdAt = { $gte: start, $lt: end };
  }

  const [totalItems, bookings] = await Promise.all([
    countBookings(filter),
    findAllBookings(filter, { skip: (page - 1) * limit, limit })
  ]);
  return res.status(200).json({
    metadata: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
      ticketClass,
      date
    },
    data: bookings,
    bookings
  });
}

export async function getBookingById(req, res) {
  const booking = await findBookingById(req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }

  if (req.user.role !== 'admin' && !booking.passengers.some(
    (passenger) => passenger.email.toLowerCase() === req.user.email.toLowerCase()
  )) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  return res.status(200).json({ booking });
}

export async function createBookingApi(req, res) {
  const result = await validateBookingInput(req.body, req.user);
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }

  try {
    const booking = await saveBooking({
      ...result.booking,
      id: generateBookingCode(),
      createdAt: new Date()
    });
    return res.status(201).json({ booking: booking.toObject() });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'Booking data is invalid.' });
    }
    throw error;
  }
}

export async function updateBookingApi(req, res) {
  const existingBooking = await findBookingById(req.params.id);
  if (!existingBooking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  if (!isOwnedBy(existingBooking, req.user)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const result = await validateBookingInput(req.body, req.user);
  if (result.error) {
    return res.status(result.status || 400).json({ error: result.error });
  }

  try {
    const booking = await saveBookingChanges(req.params.id, result.booking);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    return res.status(200).json({ booking });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'Booking data is invalid.' });
    }
    throw error;
  }
}

export async function deleteBookingApi(req, res) {
  const booking = await findBookingById(req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  if (!isOwnedBy(booking, req.user)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const deletedBooking = await removeBooking(req.params.id);
  if (!deletedBooking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  return res.status(204).end();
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
