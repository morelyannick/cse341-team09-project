# W06 Feature Set 1, Task 3: Trips Pagination and Search Tests — Test Plan

## Goal
Prove that the Week 05 pagination, region filter, season filter and keyword search on `GET /api/trips` return exactly the right trips, in the right order, with correct metadata, by checking every answer against the temporary database itself.

The Week 05 PRs (#40, #41) tested these features with fixed expected values. These tests compare the API to a direct database query for **every** region, **every** season and several keywords, walk all the pages, and cover the edge cases the assignment lists.

## Endpoint tested
`GET /api/trips` (public, no sign-in) with `page`, `limit`, `region`, `season`, `q`.
Response: `200 { trips, pagination: { page, limit, totalItems, totalPages, hasNextPage, hasPreviousPage }, filters: { region, season, q } }`.

## Data used
- The 6 seeded trips, reloaded before every test by `tests/setup.js` (MongoDB Memory Server; never the `.env` database).
- Tests that need more pages insert extra trips **inside that test** (for example 19 more for 25 total), with predictable names and ids. No test relies on trips another test created.
- Expected results come from `idsFromDb(filter)`: a direct query on the temporary database, sorted the same way as the API (name, then `_id`).

## Tests (`tests/trips-query.test.js`, 19)
**Pagination**
- [ ] 25 trips → pages of 10, 10, 5, with exact metadata on every page
- [ ] Walking every page returns each trip once, in database order
- [ ] 11 trips → page 2 has fewer than the maximum (1) and still reports the full totals
- [ ] Exactly 10 trips → one page, no next page
- [ ] `limit=50` (the maximum) returns all 36 trips in one page

**Filters**
- [ ] Every seeded region returns exactly the database's trips for it, and echoes the filter
- [ ] Every season (spring, summer, autumn, winter) matches the database, including `totalItems`
- [ ] Region and season together return only trips matching both
- [ ] 12 added Hokkaido winter trips with `limit=5` are paged correctly across 3 pages

**Keyword search**
- [ ] `q` = gorge, train, express, valley each match the same trips as a name-or-description database search (each has at least one match)
- [ ] Search ignores letter case
- [ ] Search plus a region filter plus paging: 8 matches with `limit=3` → pages of 3, 3, 2, and `filters` echoes all three values

**No matches**
- [ ] `q=submarine` → 200, empty list, zero totals
- [ ] `region=okinawa` → 200, empty list
- [ ] `region=hokkaido&season=summer` (both valid, no overlap) → empty list
- [ ] A page past the end → 200, empty list, `hasPreviousPage: true`

## Done when
- [ ] `npx vitest run tests/trips-query.test.js` passes on its own
- [ ] `npm test` and `npm run lint` pass
