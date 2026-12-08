# W06 Feature Set 1, Task 2: Trips API Write Tests — Test Plan

## Goal
Prove that creating, updating and deleting trips works only for admins, returns the right status and body, and really changes (or doesn't change) the temporary database.

**The API had no create route.** `PUT` and `DELETE /api/trips/:id` exist (trip admin, #29), but nothing created trips. This task adds `POST /api/trips` (admin only) using the same validation as `PUT`, plus a required, unique `id` (lowercase letters, numbers and hyphens). New trips start with no schedules. It's documented in Swagger.

## Endpoints tested
| Method | URL | Auth | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/trips` | admin (`requireApiAdmin`) | `201` + created trip | `400` invalid, `409` duplicate id, `401`, `403` |
| PUT | `/api/trips/:id` | admin | `200` + updated trip | `400`, `404`, `401`, `403` |
| DELETE | `/api/trips/:id` | admin | `204`, empty body | `409` schedules or bookings, `404`, `401`, `403` |

## Accounts and data
- Each test registers its own account through `/register` and keeps the session cookie with `request.agent`. For an admin, the test sets `role: 'admin'` on that account in the temporary database. No test shares an account or a session with another test.
- Seeded trips are found by stable ids: `coastal-breeze` (no bookings, used for updates), `alpine-panorama` (has schedules, used for the delete-refused case).
- New trips use the id `lantern-coast-express`, created inside the test that needs it.
- Setup reloads the starter data before every test, so the 6 seeded trips are always there.

## Database checks (after the request)
- **Create:** the record exists with the sent values, the season is lowercased, the months are de-duplicated and sorted, and there are now 7 trips. A duplicate or invalid create leaves 6 trips and doesn't change the existing one.
- **Update:** the stored name and distance changed, a moved schedule's `tripId` points at the trip, an `id` in the body doesn't create or rename anything, and invalid data or no permission leaves the stored name unchanged.
- **Delete:** the record is gone and the count is back to 6. A refused delete keeps the trip and all its schedules.

## Tests (`tests/trips-write.test.js`, 17)
- [ ] Admin create → 201, body, and saved record
- [ ] Created trip readable via `GET /api/trips/:id`
- [ ] Duplicate id → 409, existing trip unchanged
- [ ] Invalid fields → 400 listing every problem, nothing saved
- [ ] Unknown station → 400, nothing saved
- [ ] Create signed out → 401, as a user → 403, nothing saved
- [ ] Admin update → 200 and the database changed
- [ ] Update moves a schedule onto the trip
- [ ] `id` in the update body is ignored
- [ ] Invalid update → 400, record unchanged
- [ ] Update of a missing trip → 404, nothing created
- [ ] Update signed out → 401, as a user → 403, record unchanged
- [ ] Admin delete → 204, empty body, record gone
- [ ] Delete with schedules → 409, trip and schedules kept
- [ ] Delete with bookings → 409, trip kept
- [ ] Delete of a missing trip → 404
- [ ] Delete signed out → 401, as a user → 403, trip kept

## Done when
- [ ] `npx vitest run tests/trips-write.test.js` passes on its own
- [ ] `npm test` and `npm run lint` pass
