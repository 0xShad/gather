# Gather — Agent Operating Manual (`AGENTS.md`)

All AI agents working on **Gather** (Orchestrator and delegated subagents) MUST follow this manual.

## 1. Project Context

Gather is a multi-tenant event management, QR ticketing, and attendance SaaS built as a **Next.js Full-Stack Modular Monolith** targeting 10,000 registered users (validated via k6 load testing) and starting on a $0 free-tier deployment.

Source of truth documentation lives in `docs/`:

- `docs/UIDesign.md` — **Shadrack Design System (TOP UI/UX AUTHORITY)**: governs all UI, UX, typography, color tokens, radii, iconography (`iconoir-react`), motion (`motion/react`), tactile press physics, and audio (`cuelume`), superseding any conflicting styling notes in `docs/08_UI_UX_GUIDELINES.md`
- `docs/00_MASTER_AI_PROMPT.md` — Vision, architecture, workflow rules
- `docs/01_PRODUCT_REQUIREMENTS.md` — Scope, roles, user journeys, MVP boundaries
- `docs/02_SYSTEM_ARCHITECTURE.md` — Logical architecture & module boundaries
- `docs/03_DATABASE_SCHEMA.md` — PostgreSQL entities & integrity invariants
- `docs/04_API_CONTRACT.md` — Versioned `/api/v1/*` REST contract & error codes
- `docs/05_SECURITY_AND_SCALE.md` — Auth, QR crypto, concurrency, tenant isolation
- `docs/06_FREE_DEPLOYMENT_PLAN.md` — Hosting, Neon, R2, Resend, cold-start rules
- `docs/07_IMPLEMENTATION_ROADMAP.md` — Phased delivery plan & acceptance criteria
- `docs/08_UI_UX_GUIDELINES.md` — Screens, UX states, mobile-first scanner rules
- `docs/09_TESTING_AND_ACCEPTANCE.md` — Unit, integration, E2E, load test cases

## 2. Hard Architecture Rules

1. **Strict Modular Monolith Boundaries & UI Design Authority:**
   - React components and App Router pages (`src/app/**`, `src/components/**`) MUST NEVER import Prisma or query the database directly.
   - All business logic, DB access, transactions, and RBAC enforcement live in `src/server/modules/*`.
   - `/api/v1/*` Route Handlers are thin HTTP adapters: parse/validate input with Zod, resolve auth/session context, call a module service, and return a standardized JSON envelope.
   - `docs/UIDesign.md` (Shadrack Design System) is the **top authority** for all UI, UX, typography, semantic CSS tokens, `iconoir-react` iconography, `motion/react` spring choreography, Two-Tier Precision Press physics, and `cuelume` UI audio — superseding any conflicting styling notes in `docs/08_UI_UX_GUIDELINES.md`.
2. **Database & Concurrency (Neon PostgreSQL + Prisma):**
   - PostgreSQL is the single source of truth for registrations, tickets, and check-ins.
   - Never rely on frontend checks for capacity or duplicate prevention; enforce with DB transactions, row locks/atomic counters, and unique constraints (`UNIQUE(event_id, attendee_user_id)`, `UNIQUE(ticket_id)` on `check_ins`).
   - All schema changes MUST go through committed Prisma migrations (`DIRECT_URL`).
3. **Security & Multi-Tenancy:**
   - Default deny. Every organization-owned or event-owned operation MUST authorize organization membership/role (and `event_staff` assignment for `CHECKIN_STAFF`) on the server.
   - Never trust client-supplied `organizationId`, `eventId`, role, or user identity without server verification.
   - Never expose secrets (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `TICKET_ENCRYPTION_KEY`, `RESEND_API_KEY`, `R2_*`) in `NEXT_PUBLIC_*` vars, client bundles, logs, or error responses.
   - QR tickets: opaque high-entropy token only (no PII, no predictable IDs). Store SHA-256 `token_hash` + AES-256-GCM `encrypted_token`. Ticket fetch endpoints MUST return `Cache-Control: no-store`.
4. **Performance & Scale Hygiene:**
   - Always paginate list endpoints (cursor pagination preferred, max page size 100). Never return unbounded attendee lists.
   - Keep external providers behind adapters (`EmailProvider`, `StorageProvider`) with local dev fallbacks.
   - Keep Route Handlers stateless; no critical state in process memory.

## 3. T3 Code Multi-Agent & Git PR Workflow

- **Orchestrator (Main Thread — Gemini Neon, medium):** Owns roadmap planning, contract alignment, delegating scoped tasks, coordinating PRs, and reporting phase completion to the user.
- **Specialist Subagents (Executors — Gemini Hydrogen, medium & Claude Sonnet 5.5, medium):** See `docs/agents/ROLES.md` for role briefs and model assignments (`Backend & DB`, `Frontend & UI/UX`, `QA & Test`, `Security & Code Review`) to balance quotas and add cross-family code review.
- **Model Fallback Rule:** If `claude-sonnet-5-5` hits quota/rate limits, automatically fall back to `gemini-4-hydrogen` with `thought_level: "low"` (small effort) for that role.
- **Branch, Commit & PR Rule (`docs/agents/GIT_WORKFLOW.md`):**
  - Never commit feature work directly to `main` after Phase 0.
  - Commit every small, logical completed chunk using **Conventional Commits with specific domain scopes** (`feat(orgs): ...`, `feat(events): ...`, `feat(tickets): ...`, `fix(check-in): ...`, `test(rbac): ...`) — NEVER use generic `phaseN` scopes. Aim for granular, atomic commits (schema/types, domain service, route handlers, UI components, tests) rather than one giant commit.
  - Each completed vertical slice / task runs in an isolated Git worktree (`isolation: "worktree"`) on a named branch (`feat/<domain>-<slug>`, `fix/<slug>`, `test/<slug>`, `chore/<slug>`), passes all local checks + Reviewer audit, and opens a GitHub PR using `.github/PULL_REQUEST_TEMPLATE.md` merged with **merge/rebase** (NOT squash) so every granular commit is preserved on `main`.
- **Phase Checkpoints:** Never start the next roadmap phase without user approval.

## 4. Verification Standard (Required Before Reporting Done)

Every implementation agent MUST run and report exact output (never fabricate results) for:

- `npm run format:check`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`
