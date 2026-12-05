# W05 Feature Set 5, PR 2: Trips Admin Filters and Keyword Search — Spec

## Problem
With paging in place, an admin still has to step through every page to find one trip. There's no way to narrow the list to a region or season, or to find a trip by a word in its name or description.

## Solution
`GET /api/trips` gets validated `region` and `season` filters and a `q` keyword search. Filters combine, and the results stay paged. The trip admin page (`/admin/trips`) gets a search box and Region and Season dropdowns that update the list without a reload.

**Builds on PR 1** (pagination). **Shared API:** `/trips` (Feature Set 1) uses the same parameters, so its existing region and season dropdowns can send `?region=` and `?season=` directly. The parameter names follow David's trains API pattern (`page`, `limit`, filters, `q`).

## API: GET /api/trips (public)

| Parameter | Rules | Matches |
| --- | --- | --- |
| `page`, `limit` | from PR 1 | |
| `region` | letters, spaces or hyphens, at most 50 characters, any letter case | `region`, exact |
| `season` | `spring`, `summer`, `autumn` or `winter`, any letter case | `bestSeason`, exact |
| `q` | at most 100 characters, trimmed | anywhere in `name` **or** `description`, ignoring letter case |

- An empty value (`?region=`) means no filter, the same as leaving it out.
- Filters combine with AND: `?q=train&season=autumn` returns autumn trips whose name or description contains "train".
- Special characters in `q` are escaped, so `q=.*` searches for the text `.*` and doesn't act as a pattern that matches everything.
- A repeated parameter (`?q=a&q=b`) returns 400. `region[$ne]=central` isn't turned into a MongoDB operator; Express 5 leaves it as an unknown parameter, so no filter is applied.

**200 response** (the applied filters are echoed back):
```json
{
  "trips": [ { "id": "romantic-gorge", "name": "Sagano Romantic Train", "...": "..." } ],
  "pagination": { "page": 1, "limit": 10, "totalItems": 2, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false },
  "filters": { "region": "kansai", "season": "autumn", "q": null }
}
```
No matches returns `200` with `"trips": []` and `totalItems: 0`.

**400 response:**
```json
{ "error": "Invalid query parameters", "errors": ["season must be one of: spring, summer, autumn, winter"] }
```

Swagger documents `region`, `season` (as an enum), `q`, and `filters.q` in the response.

## Page behavior (`/admin/trips`)
1. A filter bar holds a search box, a Region dropdown (built from the regions the trips use), a Season dropdown, and Search and Clear buttons.
2. Changing a dropdown reloads the list. Typing in the search box waits 300 ms after the last key, so one request runs, not one per letter. Enter or Search runs it right away.
3. Any filter change goes back to page 1.
4. The status line describes the result from the API's `filters` metadata: "Showing 1–2 of 2 trips · Kansai · Autumn". With no matches it says "No trips match these filters." and hides the pager.
5. Clear resets every filter and shows all trips again.
6. Edit and delete still work on filtered results, and the list keeps its filters after a save or delete.

## Files
- `src/controllers/trips.js`: `parseTripListQuery` validates `region`, `season` and `q`; `buildTripFilter`; `escapeRegex`
- `src/routes/api-routes.js`: Swagger for `region`, `season`, `q`
- `public/js/trip-admin.js`, `src/views/admin/trips.ejs`, `public/css/utilities/trip-admin.css`: filter bar
- `tests/trip-search.test.js` (new), `tests/trips.test.js`, `tests/trip-pagination.test.js`, `tests/trip-admin.test.js`

## Test Plan
- [ ] `?region=Kansai` returns the 2 Kansai trips, and `filters.region` is `kansai`
- [ ] `?season=AUTUMN` returns the 3 autumn trips
- [ ] `?region=&season=&q=` returns all trips with every filter `null`
- [ ] `?region=okinawa` returns 200 with no trips
- [ ] `?q=GORGE` matches names, ignoring letter case
- [ ] `?q=cranes` matches a description
- [ ] `?q=train&season=autumn&limit=1` combines search, filter and paging
- [ ] `?q=.*` returns no trips (special characters are escaped)
- [ ] `?q=submarine` returns 200 with an empty list
- [ ] `season=monsoon`, `region=k$ansai`, a 51-character region, a 101-character `q`, `q=a&q=b` and `season=spring&season=winter` each return 400 with the reason
- [ ] `region[$ne]=central` applies no filter
- [ ] On `/admin/trips`: Region, Season and search filter the list without a reload, typing waits for a pause, changing a filter returns to page 1, "No trips match" shows for no results, and Clear resets everything
- [ ] Swagger lists `region`, `season` and `q`
- [ ] `npm test` (65 tests) and `npm run lint` pass
