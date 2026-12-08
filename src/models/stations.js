import Station from './schemas/stations.js';

export async function getStationById(id) {
  return Station.findOne({ id }).lean();
}

export async function getAllStations({ region } = {}) {
  const filters = {};

  if (region) {
    filters.region = region;
  }

  return Station.find(filters).lean();
}