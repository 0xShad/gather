# Gather — System Architecture

## 1. Architecture decision
Use a **Next.js Full-Stack Modular Monolith** (App Router + `/api/v1/*` REST Route Handlers + `/api/auth/*` Better Auth + isolated server domain modules in `src/server/modules/*` backed by Prisma and Neon PostgreSQL), with an optional serverless queue or standalone background worker in Phase 7 when needed. This provides strict module boundaries and production-grade layering without the operational overhead or free-tier cold-start penalty of a separate API service.

## 2. Logical architecture
```text
Browser / Mobile PWA
        |
        v
CDN / Edge / WAF (provider-dependent)
        |
        v
Next.js Full-Stack Modular Monolith
  |-- App Router UI (Pages / Server Components)
  |-- Better Auth (/api/auth/*)
  |-- Versioned REST API (/api/v1/* + Zod validation)
  |
  v
Domain Layer (src/server/modules/*)
  | Auth / Organizations / Events
  | Registrations / Tickets / Check-in
  | Attendance / Notifications / Audit
        |
        +------ Neon PostgreSQL (source of truth; PgBouncer + branching)
        |
        +------ Cloudflare R2 (Object Storage via adapter)
        |
        +------ Resend (Email via adapter)
        |
        +------ [Phase 7] Queue / Worker -> Email / CSV / Certificates
        |
        +------ [Phase 7] SSE Realtime -> Organizer dashboard
```

## 3. Module responsibilities
- Auth: identity integration, session/user context, account lifecycle.
- Organizations: organization CRUD, memberships, invitations, role assignment.
- Events: event CRUD, publish/cancel, public event queries, capacity configuration.
- Registrations: registration workflow, duplicate prevention, capacity enforcement.
- Tickets: opaque token generation, hashing, status, reissue/revoke.
- Check-in: ticket validation, event/staff authorization, atomic check-in.
- Attendance: attendance history, dashboard queries, exports.
- Notifications: provider adapter, queued email, retry and delivery status.
- Audit: security-sensitive actions and actor/event metadata.
- Common: validation, guards, error handling, request IDs, logging, rate limits.

## 4. Scalability principles
- Stateless route handlers: no critical state stored only in process memory.
- Horizontal scaling: multiple Next.js instances can serve requests.
- Database remains authoritative for ticket and check-in correctness.
- Pool database connections via Neon PgBouncer (`DATABASE_URL`), and use `DIRECT_URL` for Prisma migrations.
- Cache only appropriate read-heavy data; define TTL and invalidation.
- Use queues for slow or retryable work.
- Use bounded pagination and query limits.
- Add indexes based on real query plans and load-test evidence.
- Realtime updates (Phase 7) use Server-Sent Events (SSE) and may use a shared Redis pub/sub adapter if multiple instances are deployed.
- Keep large exports and certificate jobs out of HTTP request handlers.
- Add read replicas or dedicated analytics storage only when measurements show need.

## 5. Capacity and traffic assumptions
Document and test separate scenarios:
- 10,000 total accounts, low/moderate concurrent usage.
- 1,000 concurrent browsing users.
- Registration burst, such as 300 requests/sec in a controlled test.
- Check-in burst from multiple scanners.
- 10,000 concurrent users only as a separate high-load test; do not assume it is met by the registered-user target.

These are test scenarios, not guaranteed production capacity. Adjust them based on product usage and hosting limits.

## 6. Architecture evolution
MVP: single Next.js full-stack modular monolith deployment, Neon PostgreSQL, Better Auth, Cloudflare R2 and Resend behind adapters.
Growth: horizontal Next.js scaling, serverless queue (Inngest / Upstash QStash) or dedicated worker container, managed Redis cache/pub-sub, CDN/edge protection, improved pooling and caching.
Later: isolate high-load modules/services only when telemetry demonstrates a bottleneck; consider analytics replicas/warehouse only when needed.

## 7. Decision records to create
- Next.js Full-Stack Modular Monolith (strict `src/server/modules/*` boundary, `/api/v1/*` REST Route Handlers, no NestJS).
- Better Auth mounted in Next.js (`/api/auth/*`) with Prisma adapter on Neon.
- QR ticket token storage: SHA-256 `token_hash` + AES-256-GCM `encrypted_token`.
- Neon PostgreSQL strategy: PgBouncer pooled `DATABASE_URL`, direct `DIRECT_URL`, and Neon branching (`main` / `dev` / `test`).
- Cloudflare R2 (`StorageProvider` adapter) and Resend (`EmailProvider` adapter) with local dev fallbacks.
- Realtime provider: polling in MVP, SSE in Phase 7 (with pub/sub strategy for multi-instance).
- Hosting compatibility, cold starts (Neon scale-to-zero / serverless timeouts), scaling, and quotas.
