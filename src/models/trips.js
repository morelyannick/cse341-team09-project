import Trip from './schemas/trips.js';
import { getDb } from '../db/connect.js';

export async function getTripById(id) {
  return Trip.findOne({ id }).lean();
}

// Returns one page of trips plus the total number of trips that match the filter.
// Sorting by name, then _id, gives every trip a fixed position, so a trip never
// shows up on two pages or gets skipped when two trips share a name.
export async function findTrips({ filter = {}, page = 1, limit = 10 } = {}) {
  const [trips, totalItems] = await Promise.all([
    Trip.find(filter)
      .sort({ name: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Trip.countDocuments(filter)
  ]);

  return { trips, totalItems };
}

// Id, name and region of every trip, for the admin editor's schedule list.
export async function getTripSummaries() {
  return Trip.find({}, { _id: 0, id: 1, name: 1, region: 1 }).sort({ name: 1 }).lean();
}

// Updates the editable fields of a trip. The id is never changed.
// Returns the updated trip, or null when no trip has that id.
export async function updateTrip(id, changes) {
  return Trip.findOneAndUpdate(
    { id },
    { $set: changes },
    { returnDocument: 'after', runValidators: true }
  ).lean();
}

// Returns true when a trip was deleted, false when no trip had that id.
export async function deleteTrip(id) {
  const result = await Trip.deleteOne({ id });
  return result.deletedCount === 1;
}

// Station choices for the trip editor. Read-only, so it uses the stations
// collection directly until the stations Mongoose model is merged.
export async function getStationOptions() {
  return getDb()
    .collection('stations')
    .find({}, { projection: { _id: 0, id: 1, name: 1, region: 1 } })
    .sort({ name: 1 })
    .toArray();
}

// Saves a new trip. The schema's rules (required fields, distance >= 0, unique id)
// run on save, so the database never holds a half-filled trip.
export async function createTrip(trip) {
  const created = await Trip.create(trip);
  return created.toObject();
}
