<div align="center">
  <img src="public/gather_icon.png" alt="Gather Logo" width="64" height="64" />
  <h1>Gather</h1>
  <p><strong>Multi-tenant event management, cryptographic QR ticketing, and real-time door check-in SaaS.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="Neon PostgreSQL" />
    <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  </p>
</div>

---

## Overview

**Gather** is a production-minded event operations platform built as a **Next.js Full-Stack Modular Monolith** engineered for high-concurrency registrations and sub-second gate check-ins. It gives organizations a calm workspace to publish events, enforce exact capacity limits with PostgreSQL transactions, issue encrypted QR passes, and monitor live room attendance over Server-Sent Events (SSE).

---

## Product Showcase

### Desktop Workspace & Live Event Attendance

<table>
  <tr>
    <td align="center" width="50%">
      <img src="public/mockups/macbook-dashboard.webp" alt="Gather Organization Workspace Overview on MacBook" width="100%" />
      <br />
      <sub><strong>Organization Workspace</strong> — 14-day velocity trends, check-in conversion, and top event performance.</sub>
    </td>
    <td align="center" width="50%">
      <img src="public/mockups/macbook-overview.webp" alt="Gather Live Event Attendance Dashboard on MacBook" width="100%" />
      <br />
      <sub><strong>Live Event Attendance</strong> — Real-time SSE counters, searchable attendee roster, CSV export, and door scanner launch.</sub>
    </td>
  </tr>
</table>

### Mobile Workspace & Encrypted QR Ticket Pass

<table>
  <tr>
    <td align="center" width="50%">
      <img src="public/mockups/overview-portrait.png" alt="Gather Mobile Workspace on iPhone" width="65%" />
      <br />
      <sub><strong>Mobile Command</strong> — Monitor published events, registrations, and check-in velocity on the move.</sub>
    </td>
    <td align="center" width="50%">
      <img src="public/mockups/ticket-left.png" alt="Gather Encrypted QR Ticket Pass on iPhone" width="65%" />
      <br />
      <sub><strong>Cryptographic QR Pass</strong> — High-entropy owner-only ticket with one-tap <code>.ics</code> calendar export and print layout.</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **Multi-Tenant Organizations & RBAC:** Strict server-side authorization across `OWNER`, `ADMIN`, `ORGANIZER`, and `CHECKIN_STAFF` roles with email invitations and event-level staff assignments.
- **Zero-Oversell Capacity Locks:** Registrations run inside atomic PostgreSQL transactions with row-level locks and `UNIQUE(event_id, attendee_user_id)` constraints so concurrent bursts never oversell a room.
- **Cryptographic QR Ticketing:** Opaque, high-entropy ticket tokens (no PII, no sequential IDs) stored with SHA-256 `token_hash` for lookup and AES-256-GCM `encrypted_token` at rest, served with `Cache-Control: no-store`.
- **Sub-Second Mobile Door Scanner:** Camera-first QR check-in (`html5-qrcode`) with manual fallback, haptic/audio cues, and `UNIQUE(ticket_id)` duplicate-entry protection.
- **Real-Time Attendance & Analytics:** Live Server-Sent Events (SSE) attendance updates, 14-day registration/check-in area charts, event comparison bar charts, interactive monthly event calendar, and CSV roster export.
- **Public Event Discovery & Guest Registration:** Browseable `/events` directory, SEO-friendly event detail pages, guest or authenticated registration, and instant `.ics` calendar downloads.
- **Audit Trail & Security Hygiene:** Structured audit logging for sensitive actions, Zod input validation, rate limiting, and zero secret leakage to client bundles.

---

## Tech Stack

| Layer                  | Technology                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------ |
| **Framework**          | Next.js 15 (App Router, Turbopack), React 19, TypeScript (strict)                    |
| **Styling & UI**       | Tailwind CSS v4, `@base-ui/react`, `iconoir-react`, `sonner`                         |
| **Motion & Audio**     | `motion/react` (spring physics & scroll choreography), `cuelume` (tactile UI audio)  |
| **Charts & QR**        | `recharts`, `qrcode`, `html5-qrcode`                                                 |
| **Forms & Validation** | `react-hook-form`, `@hookform/resolvers`, `zod`                                      |
| **Database & ORM**     | Neon PostgreSQL (pooled `DATABASE_URL` + direct `DIRECT_URL`), Prisma ORM            |
| **Authentication**     | Better Auth (`/api/auth/*`) with Prisma adapter                                      |
| **External Adapters**  | Resend (`EmailProvider`), Cloudflare R2 (`StorageProvider`) with local dev fallbacks |
| **Testing & QA**       | Vitest (unit & API tests), Playwright (E2E), k6 (load & concurrency testing)         |

---

## Architecture

Gather enforces a **Strict Modular Monolith** boundary (checked by ESLint):

```text
src/
├── app/                   # Next.js App Router pages & thin /api/v1/* Route Handlers
├── components/            # Design-system UI primitives, marketing, layout, charts, scanner
├── lib/                   # Typed client fetchers, Zod schemas, motion tokens, utilities
└── server/
    ├── adapters/          # EmailProvider (Resend), StorageProvider (R2), Queue fallbacks
    ├── modules/           # Isolated domain services, Prisma transactions, & RBAC
    │   ├── audit/
    │   ├── check-in/
    │   ├── events/
    │   ├── organizations/
    │   ├── realtime/
    │   ├── registrations/
    │   └── tickets/
    └── shared/            # Standardized API envelopes, error codes, logger, rate limiter
```

- **UI never touches Prisma:** React components and App Router pages communicate exclusively through typed `/api/v1/*` handlers.
- **Thin Route Handlers:** Parse & validate input with Zod, resolve Better Auth session context, delegate to `src/server/modules/*`, and return standardized JSON envelopes.
- **PostgreSQL as Single Source of Truth:** All capacity counters, duplicate registration checks, and door check-in invariants are enforced in database transactions.

---

## Getting Started

### Prerequisites

- Node.js 20+ and `npm`
- A free [Neon PostgreSQL](https://neon.tech) project (no local Docker required)

### 1. Clone & Install

```bash
git clone https://github.com/0xShad/gather.git
cd gather
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env.local
```

Populate `.env.local` with your Neon connection strings (`DATABASE_URL` pooled, `DIRECT_URL` direct), `BETTER_AUTH_SECRET`, and a 32-byte base64 `TICKET_ENCRYPTION_KEY`. Email (`RESEND_API_KEY`) and media storage (`R2_*`) automatically fall back to local dev adapters when omitted.

### 3. Migrate & Seed Demo Data

```bash
npm run db:generate
npm run db:migrate:dev
npm run db:seed
```

The seed script creates **Gather Live Studio** with sample events, registrations, check-ins, and audit logs:

- **Owner Demo Account:** `owner@gather.demo` / `GatherDemo!2026`
- **Attendee Demo Account:** `attendee@gather.demo` / `GatherDemo!2026`

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to explore the landing page, public `/events`, or sign in to the `/orgs` workspace.

---

## Scripts

| Command                           | Description                                                  |
| --------------------------------- | ------------------------------------------------------------ |
| `npm run dev`                     | Start Next.js development server with Turbopack              |
| `npm run build`                   | Production build (`standalone` output)                       |
| `npm run start`                   | Start the production server                                  |
| `npm run lint`                    | Run ESLint (including module boundary rules)                 |
| `npm run typecheck`               | Run strict TypeScript typechecking (`tsc --noEmit`)          |
| `npm run format` / `format:check` | Format or verify formatting with Prettier                    |
| `npm test`                        | Run Vitest unit & API test suite                             |
| `npm run test:e2e`                | Run Playwright end-to-end tests                              |
| `npm run db:migrate:dev`          | Apply Prisma migrations in development                       |
| `npm run db:seed`                 | Seed demo organization, events, registrations, and check-ins |
| `npm run db:studio`               | Open Prisma Studio                                           |

---

## Documentation

Full product, architecture, design, and testing specifications live in [`docs/`](docs/):

- [`docs/UIDesign.md`](docs/UIDesign.md) — Shadrack Design System (tokens, typography, motion, audio)
- [`docs/01_PRODUCT_REQUIREMENTS.md`](docs/01_PRODUCT_REQUIREMENTS.md) — Product scope, roles, and user journeys
- [`docs/02_SYSTEM_ARCHITECTURE.md`](docs/02_SYSTEM_ARCHITECTURE.md) — Logical architecture & module boundaries
- [`docs/03_DATABASE_SCHEMA.md`](docs/03_DATABASE_SCHEMA.md) — PostgreSQL schema & integrity invariants
- [`docs/04_API_CONTRACT.md`](docs/04_API_CONTRACT.md) — Versioned `/api/v1/*` REST contract
- [`docs/05_SECURITY_AND_SCALE.md`](docs/05_SECURITY_AND_SCALE.md) — Auth, QR cryptography, concurrency, & tenancy
- [`docs/09_TESTING_AND_ACCEPTANCE.md`](docs/09_TESTING_AND_ACCEPTANCE.md) — Unit, integration, E2E, & k6 load tests
