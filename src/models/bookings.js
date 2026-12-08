import Booking from './schemas/bookings.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

export async function createBooking(booking) {
  return Booking.create(booking);
}

export async function getAllBookings({ filter = {}, page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = {}) {
  const skip = (page - 1) * limit;
  const [bookings, totalItems] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Booking.countDocuments(filter)
  ]);

  return { bookings, totalItems };
}

export async function getBookingById(id) {
  return Booking.findOne({ id }).lean();
}

export async function countBookingsForTrip(tripId) {
  return Booking.countDocuments({ tripId });
}
