# Gather AI Project Documentation

This package contains the initial product and engineering documents for Gather, an event management, QR ticketing, and attendance SaaS designed with a 10,000 registered-user target in mind.

These documents reflect Gather's finalized architecture: a **Next.js Full-Stack Modular Monolith** with **Neon PostgreSQL**, **Prisma**, and **Better Auth**.

## Files
- `00_MASTER_AI_PROMPT.md` — Paste this first into your coding AI to establish role, project context, architecture, rules, and workflow.
- `01_PRODUCT_REQUIREMENTS.md` — Product scope, users, user journeys, MVP, and acceptance criteria.
- `02_SYSTEM_ARCHITECTURE.md` — Architecture and scaling principles.
- `03_DATABASE_SCHEMA.md` — Initial PostgreSQL schema and integrity rules.
- `04_API_CONTRACT.md` — Proposed REST endpoints and API conventions.
- `05_SECURITY_AND_SCALE.md` — Security, concurrency, integrity, and load-testing requirements.
- `06_FREE_DEPLOYMENT_PLAN.md` — Free-tier deployment approach and honest limitations.
- `07_IMPLEMENTATION_ROADMAP.md` — Phased build plan for AI-assisted implementation.
- `08_UI_UX_GUIDELINES.md` — Screens, UX rules, and design direction.
- `09_TESTING_AND_ACCEPTANCE.md` — Test cases and release criteria.

## How to use with your AI coding tool
1. Start from the actual repository (or ask the AI to create a repository skeleton).
2. Paste `00_MASTER_AI_PROMPT.md`.
3. Attach or paste the remaining files as project context. If your tool supports a docs folder, place these files in `docs/product/`.
4. Ask the AI to **inspect the repo and execute Phase 0 only** from `07_IMPLEMENTATION_ROADMAP.md`.
5. Review its report and changes before moving to Phase 1.
6. Continue one phase at a time; require real test/build output and updated documentation.

## Important
These are planning documents, not proof of implementation or hosting capacity. Provider pricing, quotas, and free-tier rules change. Verify them before deployment. Load-test results must be measured and reported honestly.
