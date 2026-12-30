# Gather Playwright E2E Test Suite

End-to-end browser verification using Playwright (`tests/e2e/`).

## Prerequisites

Install the Chromium browser binary once per machine:

```bash
npx playwright install chromium
```

## Running Public & Auth Guard Tests (No DB Required)

Run the non-mutating public, legal, 404, and auth-middleware E2E tests:

```bash
npm run test:e2e
```

By default, Playwright starts the local Next.js dev server (`npm run dev`) if `PLAYWRIGHT_BASE_URL` is not set. To target an already-running server:

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e
```

## Running Full Live DB-Backed Lifecycle Tests

The full lifecycle spec (`tests/e2e/full-event-lifecycle.spec.ts`) creates a user, organization, event, registration, and QR ticket against a live PostgreSQL database. It is skipped unless `E2E_LIVE_DB=true` is set.

Ensure `.env` points to a migrated database and run with rate limiting disabled:

```bash
E2E_LIVE_DB=true DISABLE_RATE_LIMIT=true npm run test:e2e
```
