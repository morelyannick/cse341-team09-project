import Booking from './schemas/bookings.js';

export async function createBooking(booking) {
  return Booking.create(booking);
}

export async function getAllBookings(filter = {}, { skip = 0, limit = 0 } = {}) {
  let query = Booking.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip);
  if (limit > 0) {
    query = query.limit(limit);
  }
  return query.lean();
}

export async function countBookings(filter = {}) {
  return Booking.countDocuments(filter);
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
