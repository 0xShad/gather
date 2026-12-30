# Gather — Implementation Roadmap for AI-Assisted Development

Implement in small, reviewable vertical slices. Do not generate the entire system in one giant code dump.

## Phase 0 — Repository inspection and foundation
- Inspect repository; summarize current code and constraints.
- Scaffold Next.js Full-Stack Modular Monolith (`src/app`, `src/server/modules/*`, `prisma/`) with `npm`.
- Configure TypeScript strictness, ESLint, Prettier, Zod env validation.
- Set up GitHub Actions for lint/typecheck/test/build.
- Add architecture decision records and README.
- Create local development instructions (Neon branching, no Docker required) and `.env.example`.
**Acceptance:** clean install, checks pass, build succeeds.

## Phase 1 — Database, auth, organization tenancy
- Configure Better Auth mounted at `/api/auth/*` with Prisma adapter on Neon (`user` as identity source of truth).
- Create Prisma schema (including `organization_invitations`, `event_staff`, and `tickets` hash + encrypted token fields) and initial migration.
- Implement organization creation, membership, and expiring email invite links.
- Implement roles and backend guards in `src/server/modules/*`.
- Add seed data.
- Test tenant isolation and role permissions.
**Acceptance:** user can create organization; unauthorized cross-tenant requests are denied.

## Phase 2 — Event lifecycle
- Create/edit draft event.
- Publish/cancel event.
- Public event list/detail.
- Validate dates, capacity, registration window.
- Add event organizer pages and responsive UI.
**Acceptance:** organizer can publish an event and public visitor can view it.

## Phase 3 — Registration and ticket issuance
- Registration endpoint and UI.
- Prevent duplicate registration.
- Enforce capacity under concurrency.
- Generate secure random ticket token; store SHA-256 `token_hash` and AES-256-GCM `encrypted_token`.
- Ticket page and QR display (`Cache-Control: no-store`).
- Confirmation notification adapter (Resend + dev log fallback).
**Acceptance:** attendee gets one ticket; duplicate and full-event registration handled correctly.

## Phase 4 — Secure scanner and attendance
- Mobile scanner page and camera permission flow.
- Ticket validation and check-in transaction.
- Unique check-in constraint and idempotent responses.
- Staff assignment (`event_staff`) and authorization (`CHECKIN_STAFF` scoped to assigned events).
- Scan result UX: accepted, duplicate, invalid, canceled, wrong event, network error.
- Audit log.
**Acceptance:** simultaneous same-ticket requests result in exactly one accepted check-in.

## Phase 5 — Organizer dashboard
- Registration/check-in metrics.
- Paginated attendee table, search, filters.
- Recent check-in feed.
- CSV export with authorization and bounded data.
**Acceptance:** dashboard handles realistic event datasets without unbounded queries.

## Phase 6 — Security and quality
- Rate limiting and input validation.
- CORS, security headers, safe error handling.
- Tenant isolation tests.
- API/DB integration tests (Vitest against Neon test branch) and Playwright critical-flow tests.
- Accessibility and responsive checks.
**Acceptance:** documented security checks and all automated tests pass.

## Phase 7 — Real-time and background jobs
- Implement Server-Sent Events (SSE) for live dashboard updates.
- Add serverless queue (Inngest / Upstash QStash) or Redis/BullMQ worker container only when deployable reliably.
- Queue email, export, and certificate tasks.
- Retry and failure handling.
**Acceptance:** realtime updates work across instances if multi-instance deployment is claimed; jobs survive/retry according to queue guarantees.

## Phase 8 — Deployment and performance
- Deploy staging Next.js app + Neon + Cloudflare R2 + Resend.
- Document free-tier limits, Neon scale-to-zero, and serverless timeout behavior.
- Add logs, error tracking, health checks.
- k6 load tests: browsing, registration burst, check-in concurrency.
- Optimize based on evidence.
- Publish honest performance report and scale-up plan.
**Acceptance:** deployment reproducible; test report includes actual measurements and limitations.

## AI agent completion report per phase
At the end of each phase, provide:
1. What changed.
2. Files added/modified.
3. Commands run.
4. Test/lint/typecheck/build results (actual output, not assumed).
5. Known limitations and risks.
6. Manual verification steps.
7. Next phase recommendation.
