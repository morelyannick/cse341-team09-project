# W06 Feature Set 1, Task 1: Trips API Read Tests — Test Plan

## Goal
Prove that the public trip read endpoints return the right data, in the right shape, from the temporary test database, and that a missing trip gives a clean 404.

## Endpoints tested
| Method | URL | Auth | Expected |
| --- | --- | --- | --- |
| GET | `/api/trips` | none (public) | `200` JSON `{ trips, pagination, filters }` |
| GET | `/api/trips/:id` | none (public) | `200` JSON trip, or `404 { "error": "Trip not found" }` |

## Data used
The shared test setup (`tests/setup.js`) drops the temporary MongoDB Memory Server database and reloads the starter data before **every** test, so each test starts from the same 6 seeded trips. The tests read `src/db/seeds/trips.json` to get the expected values, and find trips by their stable `id` (for example `alpine-panorama`), never by a generated MongoDB `_id`. Nothing uses the `.env` database.

## Tests (`tests/trips-read.test.js`)
**GET /api/trips**
- [ ] Returns `200` JSON with all 6 seeded trips, sorted by name, and `pagination.totalItems` is 6
- [ ] Every trip has `id`, `name`, `description`, `region`, `startStation`, `endStation`, `duration` (strings), `distance` (number ≥ 0), `highlights` and `operatingMonths` (arrays, months 1–12), and `bestSeason` from the four seasons
- [ ] The known Alpine Panorama Express record has the seeded name, region, stations and season
- [ ] The trip ids returned match the ids stored in the database
- [ ] Works without signing in (public route)

**GET /api/trips/:id**
- [ ] For each of the 6 seeded trips: `200`, the full shape, and the seeded name, region, stations, distance and season
- [ ] Unknown id (`no-such-trip`) returns `404` JSON `{ "error": "Trip not found" }`
- [ ] An id of special characters (`$ne`) returns `404`, not a `500`
- [ ] A trip deleted from the database returns `404`

## Done when
- [ ] `npx vitest run tests/trips-read.test.js` passes on its own (14 tests)
- [ ] `npm test` (full suite) and `npm run lint` pass
