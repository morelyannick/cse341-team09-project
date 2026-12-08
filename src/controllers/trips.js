import {
  getTripById as findTripById,
  getAllTrips as findAllTrips
} from '../models/trips.js';

export async function getTripById(req, res) {
  const trip = await findTripById(req.params.id);

  if (!trip) {
    return res.status(404).json({ error: 'Trip not found' });
  }

  return res.status(200).json(trip);
}

export async function getAllTrips(req, res) {
  const { region, season, search, page, limit } = req.query;

  if (
    (region !== undefined && typeof region !== 'string')
    || (season !== undefined && typeof season !== 'string')
    || (search !== undefined && typeof search !== 'string')
  ) {
    return res.status(400).json({
      error: 'Region, season, and search filters must be single strings'
    });
  }

  const paginationRequested = page !== undefined || limit !== undefined;

  if (paginationRequested) {
    if (
      (page !== undefined && typeof page !== 'string')
      || (limit !== undefined && typeof limit !== 'string')
    ) {
      return res.status(400).json({
        error: 'Page and limit must be single values'
      });
    }

    const parsedPage = page === undefined ? 1 : Number(page);
    const parsedLimit = limit === undefined ? 10 : Number(limit);

    if (
      !Number.isInteger(parsedPage)
      || parsedPage < 1
      || !Number.isInteger(parsedLimit)
      || parsedLimit < 1
      || parsedLimit > 100
    ) {
      return res.status(400).json({
        error: 'Page must be a positive integer and limit must be an integer between 1 and 100'
      });
    }

    const result = await findAllTrips({
      region,
      season,
      search: search?.trim(),
      page: parsedPage,
      limit: parsedLimit
    });

    return res.status(200).json(result);
  }

  const trips = await findAllTrips({
    region,
    season,
    search: search?.trim()
  });

  return res.status(200).json(trips);
}
