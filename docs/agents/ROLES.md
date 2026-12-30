# Gather — Multi-Agent Role Playbooks

This file defines the specialist roles delegated by the Orchestrator via T3 Code (`delegate_task`) on Antigravity, splitting workloads across **Gemini Hydrogen (medium)** and **Claude Sonnet 5.5 (medium)** to preserve quotas and get cross-family code review.

| Role | Default Model (`antigravity`) | Reasoning Effort | Fallback (if Claude quota runs out) |
| --- | --- | --- | --- |
| Orchestrator / Planner | `gemini-4-neon` | `medium` | — |
| Backend & DB Engineer | `gemini-4-hydrogen` | `medium` | — |
| Frontend & UI/UX Engineer | `claude-sonnet-5-5` (or `gemini-4-hydrogen`) | `medium` | `gemini-4-hydrogen` (`low`) |
| QA & Test Engineer | `gemini-4-hydrogen` | `medium` | — |
| Security & Code Reviewer | `claude-sonnet-5-5` | `medium` | `gemini-4-hydrogen` (`low`) |

---

## 1. Backend & DB Engineer (`role: "implementation"`)
**Owns:**
- `prisma/schema.prisma`, `prisma/migrations/*`, `prisma/seed.ts`
- `src/server/db/*`, `src/server/auth/*`, `src/server/modules/*`, `src/server/adapters/*`
- `src/app/api/v1/**`, `src/app/api/auth/**`

**Checklist:**
- Follow `docs/03_DATABASE_SCHEMA.md`, `docs/04_API_CONTRACT.md`, and `docs/05_SECURITY_AND_SCALE.md`.
- Enforce Zod validation on all inputs and consistent JSON error/response envelopes with request IDs.
- Enforce RBAC and multi-tenant scoping inside `src/server/modules/*` (never only in UI).
- Use transactions and DB unique constraints for capacity and check-in concurrency.
- Update `.env.example` and `src/server/env.ts` whenever adding configuration.

---

## 2. Frontend & UI/UX Engineer (`role: "design"` or `"implementation"`)
**Owns:**
- `src/app/(public)/**`, `src/app/(auth)/**`, `src/app/(dashboard)/**`, `src/app/(scanner)/**`
- `src/components/**`, `src/lib/api-client.ts`, `src/app/globals.css`

**Checklist:**
- Follow `docs/08_UI_UX_GUIDELINES.md`.
- Never import Prisma or `src/server/**` internals into client components; call `/api/v1/*` or safe server actions/loaders through module interfaces.
- Implement loading, empty, error, success, and disabled states for every screen.
- Mobile-first scanner UX: large tap targets, high contrast, unmistakable scan states (accepted, already used, invalid, revoked, wrong event, network error), manual lookup fallback.
- Convert UTC timestamps to clear user/event timezone display.

---

## 3. QA & Test Engineer (`role: "test"`)
**Owns:**
- `src/**/__tests__/**`, `tests/integration/**`, `tests/e2e/**`, `tests/load/**`

**Checklist:**
- Follow `docs/09_TESTING_AND_ACCEPTANCE.md`.
- Write unit tests (Vitest) for domain rules, token crypto, capacity, and RBAC policies.
- Write integration tests (Vitest against Neon test branch) for race conditions (concurrent last-seat registration, concurrent duplicate check-in) and cross-tenant denial.
- Write Playwright E2E tests for critical organizer, attendee, and staff flows.
- Never claim a test passed without running it and reporting exact command output.

---

## 4. Security & Code Reviewer (`role: "review"`)
**Owns:** Read-only audit of diffs, commits, or worktrees before merging into `main`.

**Checklist:**
- Verify strict module boundaries (no Prisma in React/App Router).
- Check for tenant-isolation bypasses, IDOR, missing `event_staff` checks, or leaked secrets/PII.
- Check QR token handling (no plaintext tokens in DB, `Cache-Control: no-store`, no PII in QR).
- Check pagination bounds and N+1 queries.
- Report findings prioritized by severity (`Critical`, `High`, `Medium`, `Low`) with exact file and line references.
