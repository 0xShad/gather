# Gather — Testing and Acceptance Strategy

## Test layers
- Unit: domain logic, capacity rules, ticket token utilities, role policies (Vitest).
- Integration: API + database transaction behavior, auth guards, tenant isolation (Vitest against a Neon test branch).
- E2E: organizer creates event, attendee registers, ticket appears, staff scans, dashboard updates (Playwright).
- Load: k6 or equivalent against staging.
- Security: negative authorization tests, invalid input, rate-limit behavior, secret/PII leakage checks.

## Critical test cases
### Registration
- Valid registration succeeds.
- Duplicate attendee/event registration is rejected or returns existing registration idempotently.
- Registration outside window is rejected.
- Full event rejects additional registrations.
- Concurrent requests for final seats never exceed capacity.
- Canceled event cannot accept new registration.

### Ticket
- Token is random and unguessable.
- Token hash lookup works.
- No plaintext token stored in database (`token_hash` + AES-256-GCM `encrypted_token` verified).
- Only authenticated ticket owner can fetch ticket QR payload, with `Cache-Control: no-store`.
- Invalid token rejected.
- Revoked ticket rejected.
- Ticket for a different event rejected.
- QR payload contains no PII or predictable IDs.

### Check-in
- Valid ticket checks in.
- Repeated scan returns already checked in.
- Concurrent scans of one ticket result in exactly one successful check-in.
- Unauthorized staff cannot check in.
- Ticket cancellation/revocation prevents check-in.
- Network timeout retry does not create duplicate attendance.
- DB failure does not produce false success.

### Tenant and roles
- Organization A cannot read or update Organization B records.
- `CHECKIN_STAFF` can check in attendees only for events assigned in `event_staff`.
- Check-in staff cannot change event settings.
- Organizer cannot change owner role unless explicitly authorized.
- Public API exposes only public event fields.
- Export endpoints enforce role and event scope.

### Performance
- 10,000 seeded accounts and realistic event/registration data.
- 1,000 virtual users browsing as a test scenario.
- Registration burst test (e.g. 300 requests/sec as a proposed benchmark).
- Concurrent check-in test with unique and duplicate ticket mix.
- Paginated attendee query and dashboard summary.
- Report p50/p95/p99 latency, throughput, error rate, and resource use.
- Test against realistic deployment limits; never infer production capacity from local tests.

## Release acceptance
- Critical automated tests pass.
- Lint/typecheck/build pass.
- No known critical tenant-isolation or check-in integrity bug.
- Migrations and rollback/restore notes documented.
- Staging deployment verified.
- Test report and limitations published.
