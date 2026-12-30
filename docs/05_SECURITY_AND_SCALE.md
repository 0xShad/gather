# Gather — Security, Integrity, and Scalability Requirements

## Authentication and authorization
- Use Better Auth mounted in Next.js (`/api/auth/*`) with database-backed sessions on Neon and same-origin `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- Enforce authorization in server domain modules and API guards (`src/server/modules/*`), not only UI route visibility.
- Validate organization membership and per-event `event_staff` assignment on every relevant operation.
- Default deny; least privilege.
- Protect organization/tenant boundaries with automated cross-tenant tests.
- Enforce CSRF origin/header checks on mutating endpoints.
- Never expose `DATABASE_URL`, `DIRECT_URL`, Better Auth secrets, ticket encryption keys, R2, or Resend secrets in `NEXT_PUBLIC_*` variables or client bundles.

## QR ticket security
- QR contains only a high-entropy opaque token or a URL carrying that token.
- Never put email, name, phone, or predictable attendee/event IDs in QR.
- Generate tokens using cryptographically secure randomness.
- Store SHA-256 `token_hash` for indexed scan verification AND AES-256-GCM `encrypted_token` using a server-only encryption key (key-versioned for rotation) so authenticated ticket owners can re-view their QR code (`Cache-Control: no-store`). Never store plaintext tokens in PostgreSQL.
- Revoke/reissue tickets if compromised.
- Check ticket status, event association, registration status, and time/eligibility rules server-side.
- Avoid placing raw tokens in analytics, logs, or URLs that may be shared; use appropriate token handling and no-referrer policy.
- QR screenshots can be shared; consider dynamic ticket refresh or identity verification as a future higher-security feature, not a guarantee in MVP.

## Check-in integrity
- Use a DB transaction and unique check-in constraint.
- Handle duplicate/conflicting writes with a clear response.
- Make retry behavior idempotent.
- Validate staff authorization for the event.
- Use database result as truth; frontend scanner state is not authoritative.
- Record actor and timestamp for accepted check-ins.
- Avoid long-running transactions.

## Registration capacity
- Prevent race conditions when event has limited slots.
- Use a transaction, row lock, atomic capacity counter, or other verified approach.
- Test many concurrent requests for final available seats.
- Ensure cancellations correctly release capacity.

## API and web security
- DTO validation and output shaping.
- SQL injection protection through ORM/parameterized queries.
- XSS-safe rendering; sanitize user-authored rich text if supported.
- CSRF protection where cookie-based auth requires it.
- CORS allowlist.
- Rate limits for auth, registration, ticket verification, check-in, and exports.
- Upload validation: type, size, and safe storage policy.
- Security headers and HTTPS in deployment.
- Avoid verbose production errors.
- Audit sensitive changes without logging secrets or unnecessary PII.

## Scalability
- Stateless Next.js Route Handlers.
- Neon PgBouncer connection pooling (`DATABASE_URL`) and conservative pool limits.
- Indexed lookup paths.
- Pagination and bounded response sizes.
- CDN caching for public/static assets.
- Cache read-heavy event details carefully; invalidate on event updates.
- Queue emails, reports, certificates, and bulk operations.
- Keep realtime payloads small.
- Redis is not authoritative for registrations/check-ins.
- Use metrics before adding complex infrastructure.

## Reliability
- Health and readiness endpoints.
- Structured logs with request/correlation IDs.
- Retry background jobs with exponential backoff and dead-letter handling where supported.
- Idempotency for externally triggered or retried operations.
- Backups and documented restore procedure.
- Staging environment and safe migration process.
- Provider quotas and free-tier sleeping/pausing must be documented.

## Load testing
Use k6 or equivalent. Test:
- 10,000 account dataset and normal browsing.
- 1,000 virtual users browsing, with realistic think time.
- Registration burst (proposed test: 300 requests/sec; adjust to actual capacity/hosting).
- Concurrent check-in requests, including same-ticket collisions.
- Dashboard and attendee pagination.
- Database pool saturation and queue backlog.
Report environment, duration, ramp pattern, throughput, p50/p95/p99, error rate, resource usage, bottlenecks, and test limitations. Never claim a target passed unless a real test was run.
