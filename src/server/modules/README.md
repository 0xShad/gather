# Server Domain Modules (`src/server/modules/*`)

All business logic, authorization/RBAC checks, Prisma queries, and transactions live here.
App Router pages and React components MUST NEVER import Prisma or `src/server/db/*` directly.

Planned modules per `docs/02_SYSTEM_ARCHITECTURE.md`:

- `auth/` — Identity & session helpers (Phase 1)
- `organizations/` — Org CRUD, memberships, invitations, RBAC guards (Phase 1)
- `events/` — Event lifecycle, publish/cancel, public queries (Phase 2)
- `registrations/` — Capacity-safe transactional registration (Phase 3)
- `tickets/` — Opaque token generation, SHA-256 hash, AES-256-GCM encryption (Phase 3)
- `check-in/` — Staff authorization (`event_staff`), atomic check-in (Phase 4)
- `attendance/` — Dashboard analytics, paginated attendees, CSV export (Phase 5)
- `notifications/` — `EmailProvider` adapter (Resend + dev logger) (Phase 3/7)
- `audit/` — Allowlisted security audit trail (Phase 4/6)
