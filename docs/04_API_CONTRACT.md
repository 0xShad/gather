# Gather — API Contract (MVP)

Base path: `/api/v1` (Next.js REST Route Handlers)

Use REST, Zod DTO validation, consistent JSON response/error envelopes, request IDs, and documented OpenAPI output. Exact endpoint details can evolve after implementation planning.

## Auth / identity
- Better Auth endpoints mounted at `/api/auth/*` (signup, login, logout, session management via same-origin `HttpOnly` cookies).
- `GET /me` — current authenticated profile.

## Organizations
- `POST /organizations` — create organization.
- `GET /organizations` — organizations current user belongs to.
- `GET /organizations/:organizationId` — authorized details.
- `PATCH /organizations/:organizationId` — admin/owner.
- `GET /organizations/:organizationId/members` — paginated member list.
- `POST /organizations/:organizationId/members/invitations` — invite member via expiring email link.
- `POST /organizations/invitations/accept` — accept an organization invitation token.
- `PATCH /organizations/:organizationId/members/:memberId` — change role/status.
- `DELETE /organizations/:organizationId/members/:memberId` — remove member.

## Events
- `POST /organizations/:organizationId/events` — create draft.
- `GET /organizations/:organizationId/events` — paginated organization events.
- `GET /events/:eventId` — event detail, visibility-aware.
- `PATCH /events/:eventId` — authorized update.
- `POST /events/:eventId/publish` — publish after validation.
- `POST /events/:eventId/cancel` — cancel and apply ticket policy.
- `GET /public/events` — public event listing with filters and pagination.

## Registration and tickets
- `POST /events/:eventId/registrations` — register current attendee; idempotency key recommended.
- `GET /me/registrations` — current user's registrations.
- `GET /registrations/:registrationId` — authorized details.
- `GET /registrations/:registrationId/ticket` — ticket display data; requires authenticated ticket owner, decrypts `encrypted_token` on demand, and returns `Cache-Control: no-store`.
- `POST /tickets/:ticketId/revoke` — authorized ticket revocation.

## Check-in
- `GET /events/:eventId/staff` — list assigned check-in staff for event.
- `POST /events/:eventId/staff` — assign `CHECKIN_STAFF` user to event.
- `DELETE /events/:eventId/staff/:userId` — remove staff assignment from event.
- `POST /events/:eventId/check-ins/verify` — validate ticket without consuming it, if a preview flow is needed.
- `POST /events/:eventId/check-ins` — atomic check-in.
- `GET /events/:eventId/check-ins/recent` — paginated recent scans.
- `GET /events/:eventId/attendees` — paginated/searchable attendee list.

## Analytics and export
- `GET /events/:eventId/analytics/summary` — counts and attendance rate.
- `POST /events/:eventId/exports/attendees` — create export job for large files; MVP may return direct CSV for small bounded results.
- `GET /exports/:jobId` — job status/download when asynchronous export is implemented.

## API standards
- Use cursor pagination for large or rapidly changing lists.
- Apply maximum page size (e.g. 100).
- Validate query/body/path inputs.
- Return safe error codes such as `EVENT_FULL`, `ALREADY_REGISTERED`, `TICKET_INVALID`, `TICKET_ALREADY_USED`, `TICKET_REVOKED`, `NOT_AUTHORIZED`.
- Use HTTP status codes consistently.
- Don't leak whether private records exist to unauthorized callers.
- Protect write endpoints with auth, authorization, and rate limits.
- Add OpenAPI examples and tests for each critical route.
