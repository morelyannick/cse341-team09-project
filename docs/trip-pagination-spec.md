# W05 Feature Set 5, PR 1: Paginated Trips Admin List — Spec

## Problem
`GET /api/trips` returns every trip in one response, and the trip admin page draws them all at once. As the trip list grows, that response keeps getting bigger and the admin page gets harder to use.

## Solution
Add `page` and `limit` query parameters to `GET /api/trips`, return one page of trips with metadata about the page, and give the trip admin page (`/admin/trips`) Previous and Next controls that step through the trips 10 at a time. `/trips-admin` redirects to `/admin/trips`.

**Shared API:** the trip list page (`/trips`, Feature Set 1) also calls `GET /api/trips`. The new parameters are optional, and every response uses the same shape. The `/trips` page reads `trips` from the new shape and asks for `limit=50`, so it still shows every trip until Feature Set 1 adds its own paging.

## API: GET /api/trips (public)

| Parameter | Type | Default | Rules |
| --- | --- | --- | --- |
| `page` | whole number | `1` | 1 or more |
| `limit` | whole number | `10` | 1 to 50 |
| `region` | string | none | exact match (already existed) |
| `season` | string | none | exact match on `bestSeason` (already existed) |

Trips are sorted by `name`, then `_id`, so every trip has one fixed position and never appears on two pages.

**200 response:**
```json
{
  "trips": [ { "id": "alpine-panorama", "name": "Alpine Panorama Express", "...": "..." } ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 20,
    "totalPages": 2,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "filters": { "region": null, "season": null }
}
```
A page past the last one returns `200` with `"trips": []`. It's a valid question with no results, not an error.

**400 response** (each problem listed):
```json
{ "error": "Invalid query parameters", "errors": ["limit must be a whole number from 1 to 50"] }
```
Returned for `page` below 1, `limit` below 1 or above 50, non-numbers (`abc`), decimals (`1.5`), and repeated parameters (`?page=1&page=2`).

**500 response:** `{ "error": "Failed to load trips" }`

`GET /api/admin/trip-options` (admin only) now also returns `trips: [{ id, name, region }]`, so the editor can name the trip each schedule belongs to even when that trip is on another page.

Swagger (`/api-docs`) documents the parameters, the response shape, and the 400 and 500 responses.

## Page behavior (`/admin/trips`)
1. The page loads page 1 with `?page=1&limit=10` and shows "Showing 1–10 of 20 trips" and "Page 1 of 2".
2. Previous and Next are turned on or off from `hasPreviousPage` and `hasNextPage`. Both are turned off while a page loads.
3. Each request gets a number, and only the newest one is drawn, so clicking quickly can't show an older page.
4. After a save, the current page reloads, since a new name can change the order. After a delete, the page reloads, and if that page is now empty, it steps back one page.

## Demo data
There are only 6 trips, which fit on one page. To see paging, run `npm run db:demo-trips` to add 14 demo trips (ids start with `demo-`), and `npm run db:demo-trips -- --remove` to remove them.

## Files
- `src/models/trips.js`: `findTrips` (one page plus `countDocuments`), `getTripSummaries`
- `src/controllers/trips.js`: `parseTripListQuery`, `getAllTrips` with metadata, `getTripAdminOptions` adds trips
- `src/routes/api-routes.js`: Swagger for `GET /api/trips`
- `public/js/trip-admin.js`, `src/views/admin/trips.ejs`, `public/css/utilities/trip-admin.css`: paging controls
- `public/js/trips.js`: reads the new response shape
- `src/db/demo-trips.js`, `package.json`: `db:demo-trips` script
- `tests/trip-pagination.test.js` (new), `tests/trips.test.js`, `tests/trips-schedules-bookings.test.js`, `tests/trip-admin.test.js`

## Test Plan
- [ ] `GET /api/trips` returns 10 trips and `pagination` with `page: 1, limit: 10`
- [ ] With 12 trips, page 2 returns 2 trips with `hasNextPage: false` and `hasPreviousPage: true`
- [ ] Stepping through `limit=2` pages returns every trip exactly once, sorted by name
- [ ] A page past the end returns 200 with an empty `trips` array
- [ ] `region`/`season` filters are paged too, and appear in `filters`
- [ ] `page=0`, `page=-1`, `page=abc`, `page=1.5`, `page=1&page=2`, `limit=0`, `limit=51`, `limit=ten` each return 400 with the reason
- [ ] Two bad parameters return both reasons
- [ ] `/admin/trips` shows 10 trips, "Page 1 of 2", and Next steps to page 2 without a reload
- [ ] Previous is off on page 1 and Next is off on the last page
- [ ] Editing a trip on page 2 saves and keeps you on page 2
- [ ] Deleting the only trip on the last page steps back a page
- [ ] `/trips` still lists every trip
- [ ] `/trips-admin` redirects to `/admin/trips`
- [ ] Swagger shows `page` and `limit`
- [ ] `npm test` (49 tests) and `npm run lint` pass
