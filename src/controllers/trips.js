import {
  getTripById as findTripById,
  findTrips,
  getTripSummaries,
  createTrip as saveNewTrip,
  updateTrip as saveTripChanges,
  deleteTrip as removeTrip,
  getStationOptions
} from '../models/trips.js';
import {
  getScheduleOptions,
  countSchedulesForTrip,
  findMissingScheduleIds,
  assignSchedulesToTrip
} from '../models/schedules.js';
import { countBookingsForTrip } from '../models/bookings.js';

export async function getTripById(req, res) {
  const trip = await findTripById(req.params.id);
  if (!trip) {
    return res.status(404).json({ error: 'Trip not found' });
  }
  return res.status(200).json(trip);
}

// ---------- Trip list: pagination, filters and search (W05) ----------

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 100;
const LIST_SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const REGION_PATTERN = /^[a-z][a-z -]{0,49}$/;

// Escapes characters that mean something in a regular expression, so a search
// for "a.b" or "(" matches that text literally instead of acting as a pattern.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Query values arrive as strings, or as arrays when a name is repeated
// (?page=1&page=2). Returns the whole number, or null when the value is invalid.
function parseWholeNumber(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }
  return Number(value);
}

// Reads page, limit, region, season and q from the query string.
// Returns { errors } when something is invalid, otherwise { query }.
function parseTripListQuery(rawQuery) {
  const errors = [];
  const query = { page: 1, limit: DEFAULT_LIMIT, region: null, season: null, q: null };

  if (rawQuery.page !== undefined) {
    const page = parseWholeNumber(rawQuery.page);
    if (page === null || page < 1) {
      errors.push('page must be a whole number of 1 or more');
    } else {
      query.page = page;
    }
  }

  if (rawQuery.limit !== undefined) {
    const limit = parseWholeNumber(rawQuery.limit);
    if (limit === null || limit < 1 || limit > MAX_LIMIT) {
      errors.push(`limit must be a whole number from 1 to ${MAX_LIMIT}`);
    } else {
      query.limit = limit;
    }
  }

  // Filters are optional. An empty value (?region=) means "no filter", the same
  // as leaving it out, which is what the "All regions" option sends.
  for (const field of ['region', 'season', 'q']) {
    const value = rawQuery[field];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== 'string') {
      errors.push(`${field} must be a single value`);
      continue;
    }
    const text = field === 'q' ? value.trim() : value.trim().toLowerCase();
    if (text === '') {
      continue;
    }

    if (field === 'region' && !REGION_PATTERN.test(text)) {
      errors.push('region must be a region name of letters, spaces or hyphens (at most 50 characters)');
    } else if (field === 'season' && !LIST_SEASONS.includes(text)) {
      errors.push(`season must be one of: ${LIST_SEASONS.join(', ')}`);
    } else if (field === 'q' && text.length > MAX_SEARCH_LENGTH) {
      errors.push(`q must be at most ${MAX_SEARCH_LENGTH} characters`);
    } else {
      query[field] = text;
    }
  }

  return errors.length > 0 ? { errors } : { query };
}

// Builds the MongoDB filter. Region and season are exact matches; q looks for
// the text anywhere in the name or the description, ignoring letter case.
function buildTripFilter({ region, season, q }) {
  const filter = {};
  if (region) {
    filter.region = region;
  }
  if (season) {
    filter.bestSeason = season;
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }
  return filter;
}

export async function getAllTrips(req, res) {
  const { errors, query } = parseTripListQuery(req.query);
  if (errors) {
    return res.status(400).json({ error: 'Invalid query parameters', errors });
  }

  try {
    const filter = buildTripFilter(query);
    const { trips, totalItems } = await findTrips({ filter, page: query.page, limit: query.limit });
    const totalPages = Math.ceil(totalItems / query.limit);

    return res.status(200).json({
      trips,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1
      },
      filters: { region: query.region, season: query.season, q: query.q }
    });
  } catch (error) {
    console.error('Error listing trips:', error);
    return res.status(500).json({ error: 'Failed to load trips' });
  }
}

// ---------- Trip admin (Feature Set 5): admin-only update and delete ----------

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const REQUIRED_TEXT_FIELDS = ['name', 'description', 'region', 'startStation', 'endStation', 'duration'];

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

// Checks the request body and builds the changes to save. Station and schedule
// existence are checked later, against the database.
function validateTripUpdate(body) {
  const errors = [];
  const changes = {};

  for (const field of REQUIRED_TEXT_FIELDS) {
    if (isNonEmptyString(body[field])) {
      changes[field] = body[field].trim();
    } else {
      errors.push(`${field} is required and must be a non-empty string`);
    }
  }

  if (typeof body.distance === 'number' && Number.isFinite(body.distance) && body.distance >= 0) {
    changes.distance = body.distance;
  } else {
    errors.push('distance is required and must be a number of 0 or more');
  }

  const season = typeof body.bestSeason === 'string' ? body.bestSeason.trim().toLowerCase() : '';
  if (SEASONS.includes(season)) {
    changes.bestSeason = season;
  } else {
    errors.push(`bestSeason must be one of: ${SEASONS.join(', ')}`);
  }

  if (body.highlights !== undefined) {
    if (Array.isArray(body.highlights) && body.highlights.every(isNonEmptyString)) {
      changes.highlights = body.highlights.map((highlight) => highlight.trim());
    } else {
      errors.push('highlights must be an array of non-empty strings');
    }
  }

  if (body.operatingMonths !== undefined) {
    const validMonths = Array.isArray(body.operatingMonths)
      && body.operatingMonths.every((month) => Number.isInteger(month) && month >= 1 && month <= 12);
    if (validMonths) {
      changes.operatingMonths = [...new Set(body.operatingMonths)].sort((a, b) => a - b);
    } else {
      errors.push('operatingMonths must be an array of whole numbers from 1 to 12');
    }
  }

  let scheduleIds = [];
  if (body.scheduleIds !== undefined) {
    if (Array.isArray(body.scheduleIds) && body.scheduleIds.every((id) => Number.isInteger(id) && id > 0)) {
      scheduleIds = [...new Set(body.scheduleIds)];
    } else {
      errors.push('scheduleIds must be an array of schedule ids (positive whole numbers)');
    }
  }

  if (changes.startStation && changes.startStation === changes.endStation) {
    errors.push('startStation and endStation must be different stations');
  }

  return { errors, changes, scheduleIds };
}

export async function updateTrip(req, res) {
  const { errors, changes, scheduleIds } = validateTripUpdate(req.body ?? {});
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Invalid trip data', errors });
  }

  try {
    const existing = await findTripById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    const stationIds = new Set((await getStationOptions()).map((station) => station.id));
    for (const field of ['startStation', 'endStation']) {
      if (!stationIds.has(changes[field])) {
        errors.push(`${field} "${changes[field]}" does not match an existing station`);
      }
    }
    const missingSchedules = await findMissingScheduleIds(scheduleIds);
    if (missingSchedules.length > 0) {
      errors.push(`No schedule exists with id: ${missingSchedules.join(', ')}`);
    }
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Invalid trip data', errors });
    }

    const updated = await saveTripChanges(req.params.id, changes);
    await assignSchedulesToTrip(req.params.id, scheduleIds);
    return res.status(200).json(updated);
  } catch (error) {
    console.error(`Error updating trip ${req.params.id}:`, error);
    return res.status(500).json({ error: 'Failed to update trip' });
  }
}

export async function deleteTrip(req, res) {
  try {
    const existing = await findTripById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    // Schedules and bookings point to a trip by its id. Deleting a trip they
    // still point to would break the booking and confirmation pages.
    const [scheduleCount, bookingCount] = await Promise.all([
      countSchedulesForTrip(req.params.id),
      countBookingsForTrip(req.params.id)
    ]);
    if (scheduleCount > 0) {
      return res.status(409).json({
        error: `This trip still has ${scheduleCount} schedule(s). Move them to another trip before deleting it.`
      });
    }
    if (bookingCount > 0) {
      return res.status(409).json({
        error: `This trip has ${bookingCount} booking(s) and cannot be deleted.`
      });
    }

    await removeTrip(req.params.id);
    return res.status(204).send();
  } catch (error) {
    console.error(`Error deleting trip ${req.params.id}:`, error);
    return res.status(500).json({ error: 'Failed to delete trip' });
  }
}

// Station and schedule choices for the trip editor.
export async function getTripAdminOptions(req, res) {
  try {
    const [stations, schedules, trips] = await Promise.all([
      getStationOptions(),
      getScheduleOptions(),
      getTripSummaries()
    ]);
    return res.status(200).json({ stations, schedules, trips });
  } catch (error) {
    console.error('Error loading trip admin options:', error);
    return res.status(500).json({ error: 'Failed to load trip options' });
  }
}

// EJS page. The trip list is loaded by public/js/trip-admin.js from the API.
export function tripAdminPage(req, res) {
  return res.render('admin/trips', { title: 'Trip Administration' });
}

// ---------- Create a trip (W06) ----------

// Trip ids appear in URLs, so they are limited to lowercase letters, numbers and hyphens.
const TRIP_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Creates a trip (admin only). Uses the same rules as editing a trip, plus a
// required, unique id. New trips start with no schedules.
export async function createTrip(req, res) {
  const body = req.body ?? {};
  const { errors, changes } = validateTripUpdate(body);

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!TRIP_ID_PATTERN.test(id) || id.length > 60) {
    errors.unshift('id is required: lowercase letters, numbers and hyphens, at most 60 characters');
  }
  if (body.scheduleIds !== undefined) {
    errors.push('scheduleIds cannot be set when creating a trip; add schedules by editing the trip');
  }
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Invalid trip data', errors });
  }

  try {
    if (await findTripById(id)) {
      return res.status(409).json({ error: `A trip with id "${id}" already exists` });
    }

    const stationIds = new Set((await getStationOptions()).map((station) => station.id));
    for (const field of ['startStation', 'endStation']) {
      if (!stationIds.has(changes[field])) {
        errors.push(`${field} "${changes[field]}" does not match an existing station`);
      }
    }
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Invalid trip data', errors });
    }

    const created = await saveNewTrip({ id, ...changes });
    return res.status(201).json(created);
  } catch (error) {
    // Two requests creating the same id at once: the unique index rejects the second.
    if (error.code === 11000) {
      return res.status(409).json({ error: `A trip with id "${id}" already exists` });
    }
    console.error('Error creating trip:', error);
    return res.status(500).json({ error: 'Failed to create trip' });
  }
}
