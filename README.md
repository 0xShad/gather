# Gather

Production-minded event management, digital QR ticketing, and attendance SaaS built as a **Next.js Full-Stack Modular Monolith** with **Neon PostgreSQL**, **Prisma**, and **Better Auth**.

## Architecture

- **Frontend & Routing:** Next.js App Router (`src/app`), React, TypeScript (strict), Tailwind CSS.
- **Domain Modules:** Isolated server business logic, RBAC, and DB access in `src/server/modules/*`.
- **REST API:** Versioned Route Handlers under `/api/v1/*` with Zod validation and standardized envelopes.
- **Database:** Neon PostgreSQL (`DATABASE_URL` pooled via PgBouncer, `DIRECT_URL` direct for migrations) + Prisma ORM.
- **Auth:** Better Auth (`/api/auth/*`) with Prisma adapter on Neon (Phase 1).
- **Adapters:** Resend (`EmailProvider`) and Cloudflare R2 (`StorageProvider`) with local dev fallbacks.

See [docs/README.md](docs/README.md), [AGENTS.md](AGENTS.md), and [docs/adr/0001-initial-architecture.md](docs/adr/0001-initial-architecture.md) for full specifications.

## Local Development (No Docker Required)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template:
   ```bash
   cp .env.example .env.local
   ```
3. Configure Neon PostgreSQL (Phase 1+):
   - Create a free Neon project with `main`, `dev`, and `test` branches.
   - Set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) in `.env.local`.
   - Run `npm run db:migrate:dev` once Phase 1 models are added.
4. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Production build (`standalone` output)
- `npm run lint` — ESLint (includes architectural boundary checks)
- `npm run typecheck` — Strict TypeScript check
- `npm run format:check` — Prettier formatting check
- `npm test` — Vitest unit tests

## Multi-Agent Workflow (T3 Code)

- **Orchestrator:** Plans phases, enforces API/schema contracts, integrates worktrees, reports exact verification results.
- **Specialist Agents:** Defined in [docs/agents/ROLES.md](docs/agents/ROLES.md) and governed by [AGENTS.md](AGENTS.md).
