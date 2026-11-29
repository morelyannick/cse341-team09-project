import Booking from './schemas/bookings.js';

export async function createBooking(booking) {
  return Booking.create(booking);
}

export async function getAllBookings() {
  return Booking.find({}).sort({ createdAt: -1 }).lean();
}

export async function getBookingById(id) {
  return Booking.findOne({ id }).lean();
}


function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getBookingsByPassengerEmail(email) {
  if (!email) {
    return [];
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i');

  return Booking.find({ 'passengers.email': emailRegex })
    .sort({ createdAt: -1 })
    .lean();
}

export async function updateBookingById(id, updates) {
  const allowedUpdates = {};

  if (updates.selectedDay !== undefined) {
    allowedUpdates.selectedDay = updates.selectedDay;
  }
  if (updates.ticketClass !== undefined) {
    allowedUpdates.ticketClass = updates.ticketClass;
  }
  if (updates.passengers !== undefined) {
    allowedUpdates.passengers = updates.passengers;
  }

  return Booking.findOneAndUpdate(
    { id },
    { $set: allowedUpdates },
    { new: true, runValidators: true }
  ).lean();
}

export async function deleteBookingById(id) {
  return Booking.findOneAndDelete({ id }).lean();
}