import { getDb } from '../db/connect.js';
import { generateBookingCode } from '../includes/helpers.js';
import {
  createBooking as saveBooking,
  getAllBookings as findAllBookings,
  getBookingById as findBookingById,
  getBookingsByPassengerEmail as findBookingsByPassengerEmail,
  updateBookingById,
  deleteBookingById
} from '../models/bookings.js';

function getAuthenticatedUser(req) {
  return req.user || req.session?.user || null;
}

function isAuthorizedForBooking(user, booking) {
  if (!user || !booking) {
    return false;
  }
  
  if (user.role === 'admin') {
    return true;
  }

  const normalizedUserEmail = (user.email || '').trim().toLowerCase();
  if (!normalizedUserEmail || !Array.isArray(booking.passengers)) {
    return false;
  }

  return booking.passengers.some(
    (passenger) => (passenger.email || '').trim().toLowerCase() === normalizedUserEmail
  );
}

export async function getAllBookings(req, res) {
  const user = req.user || req.session?.user;

  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (user.role === 'admin') {
    const bookings = await findAllBookings();
    return res.status(200).json({ bookings });
  }

  const bookings = await findBookingsByPassengerEmail(user.email);
  return res.status(200).json({ bookings });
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

export async function updateBooking(req, res) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const existingBooking = await findBookingById(req.params.id);
  if (!existingBooking) {
    return res.status(404).json({ error: 'Booking not found' });
  }

  if (!isAuthorizedForBooking(user, existingBooking)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const updatedBooking = await updateBookingById(req.params.id, req.body);
  return res.status(200).json({ booking: updatedBooking });
}

export async function deleteBooking(req, res) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const existingBooking = await findBookingById(req.params.id);
  if (!existingBooking) {
    return res.status(404).json({ error: 'Booking not found' });
  }

  if (!isAuthorizedForBooking(user, existingBooking)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  await deleteBookingById(req.params.id);
  return res.status(200).json({ message: 'Booking deleted successfully', id: req.params.id });
}