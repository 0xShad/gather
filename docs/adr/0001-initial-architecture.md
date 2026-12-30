# ADR 0001: Initial Architecture & Platform Decisions

- **Status:** Accepted
- **Date:** 2026-12-30
- **Context:** Phase 0 foundation for Gather (event management, QR ticketing, attendance SaaS targeting 10,000 registered users on an initial $0 free-tier deployment).

## Decisions

### 1. Next.js Full-Stack Modular Monolith
- **Decision:** Use Next.js (App Router, TypeScript strict) with isolated server domain modules under `src/server/modules/*` and versioned `/api/v1/*` REST Route Handlers (no separate NestJS backend).
- **Rationale:** Enforces strict domain boundaries while avoiding the cold-start, deployment, and CORS overhead of a second free-tier API service.

### 2. Database: Neon PostgreSQL + Prisma
- **Decision:** Use Neon PostgreSQL with PgBouncer pooled `DATABASE_URL` at runtime, direct `DIRECT_URL` for Prisma migrations, and Neon branches (`main`, `dev`, `test`) for local dev and automated integration tests.
- **Rationale:** Eliminates local Docker requirement, provides repeatable migrations, and isolates integration tests on a disposable test branch.

### 3. Authentication: Better Auth
- **Decision:** Mount Better Auth inside Next.js at `/api/auth/*` using the Prisma adapter on Neon with same-origin `HttpOnly`, `Secure`, `SameSite=Lax` database-backed sessions.
- **Rationale:** $0 vendor cost, single `user.id` source of truth in PostgreSQL, stateless horizontal scaling across Next.js instances.

### 4. QR Ticket Token Security
- **Decision:** Issue high-entropy opaque tokens (zero PII). Store SHA-256 `token_hash` for indexed scan verification and AES-256-GCM `encrypted_token` (key-versioned) so authenticated ticket owners can re-view their QR code (`Cache-Control: no-store`).
- **Rationale:** Prevents plaintext token exposure in DB dumps while preserving owner ticket re-display without reissuing tokens.

### 5. External Services Behind Adapters
- **Decision:** Wrap Cloudflare R2 behind `StorageProvider` (local filesystem fallback in dev) and Resend behind `EmailProvider` (console/dev-log fallback when credentials are absent).
- **Rationale:** Keeps local development frictionless and prevents vendor lock-in.

### 6. Realtime & Background Jobs
- **Decision:** Use polling/refetch in MVP; introduce Server-Sent Events (SSE) and a serverless queue (Inngest / Upstash QStash) or Redis + BullMQ worker in Phase 7.
- **Rationale:** Avoids fragile in-process queues or paid always-on worker infrastructure during MVP.

### 7. Portability & Free-Tier Transparency
- **Decision:** Ship a production `Dockerfile` (Next.js `output: "standalone"`), `/api/health` and `/api/ready` endpoints, and explicit documentation of Neon scale-to-zero cold starts and serverless execution timeouts.
