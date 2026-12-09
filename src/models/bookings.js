import Booking from './schemas/bookings.js';

export async function createBooking(booking) {
  return Booking.create(booking);
}

export async function getAllBookings(filter = {}) {
  return Booking.find(filter).sort({ createdAt: -1 }).lean();
}

export async function getBookingById(id) {
  return Booking.findOne({ id }).lean();
}

export async function updateBooking(id, booking) {
  return Booking.findOneAndUpdate(
    { id },
    { $set: booking },
    { returnDocument: 'after', runValidators: true }
  ).lean();
}

export async function deleteBooking(id) {
  return Booking.findOneAndDelete({ id }).lean();
}
