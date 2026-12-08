import Trip from './schemas/trips.js';

export async function getTripById(id) {
  return Trip.findOne({ id }).lean();
}

export async function getAllTrips({
  region,
  season,
  page,
  limit
} = {}) {
  const filters = {};

  if (region) {
    filters.region = region;
  }
  if (season) {
    filters.bestSeason = season;
  }

  // Preserve the existing array response for callers
  // that do not request pagination.
  if (page === undefined && limit === undefined) {
    return Trip.find(filters).lean();
  }

  const currentPage = page ?? 1;
  const pageSize = limit ?? 10;
  const skip = (currentPage - 1) * pageSize;

  const [trips, total, regions, seasons] = await Promise.all([
    Trip.find(filters)
      .sort({ id: 1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),
    Trip.countDocuments(filters),
    Trip.distinct('region'),
    Trip.distinct('bestSeason')
  ]);

  return {
    trips,
    pagination: {
      page: currentPage,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    },
    filterOptions: {
      regions: regions.sort(),
      seasons: seasons.sort()
    }
  };
}
