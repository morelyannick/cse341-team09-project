import Schedule from './schemas/schedules.js';

export async function getAllSchedules() {
  return Schedule.find().sort({ id: 1 }).lean();
}

export async function getScheduleById(id) {
  return Schedule.findOne({ id }).lean();
}

export async function getSchedulesByTripId(tripId) {
  return Schedule.find({ tripId }).sort({ departureTime: 1 }).lean();
}
