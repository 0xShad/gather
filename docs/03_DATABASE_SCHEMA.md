# Gather — Database Schema Plan

Use Neon PostgreSQL and Prisma migrations. Treat this as an initial schema proposal; refine naming/types as phases are implemented.

## Entities
### Auth tables (Better Auth via Prisma adapter)
- `user`, `session`, `account`, `verification` managed by Better Auth in the `public` schema.
- `user.id` is the single source of truth for user identities across all domain tables.
### organizations
- id UUID primary key
- name, slug (unique)
- description nullable
- logo_url nullable
- created_at, updated_at

### organization_members
- id UUID primary key
- organization_id FK
- user_id FK to auth-owned user identity
- role enum: OWNER, ADMIN, ORGANIZER, CHECKIN_STAFF
- status enum: ACTIVE, INVITED, SUSPENDED
- created_at
- unique(organization_id, user_id)

### organization_invitations
- id UUID primary key
- organization_id FK
- email
- role enum: ADMIN, ORGANIZER, CHECKIN_STAFF
- token_hash unique (SHA-256 hash of invite token)
- invited_by FK to `user.id`
- expires_at timestamptz
- accepted_at timestamptz nullable
- created_at timestamptz
- index(organization_id, email)

### events
- id UUID primary key
- organization_id FK
- created_by user ID
- title, slug, description
- venue_name, venue_address nullable
- starts_at, ends_at timestamptz
- registration_opens_at, registration_closes_at timestamptz nullable
- capacity integer nullable, must be > 0 when set
- status enum: DRAFT, PUBLISHED, CANCELED, COMPLETED
- visibility enum: PUBLIC, UNLISTED, PRIVATE
- created_at, updated_at
- index(organization_id, status)
- index(status, starts_at)

### registrations
- id UUID primary key
- event_id FK
- attendee_user_id FK
- status enum: REGISTERED, WAITLISTED, CANCELED
- registered_at timestamptz
- unique(event_id, attendee_user_id) for duplicate prevention
- index(event_id, status, registered_at)

### tickets
- id UUID primary key
- registration_id FK unique
- token_hash unique (SHA-256 hash for fast indexed scan lookup)
- encrypted_token text (AES-256-GCM ciphertext using server-side encryption key so owners can re-view QR without storing plaintext tokens)
- status enum: ACTIVE, REVOKED, USED
- issued_at, expires_at nullable
- index(token_hash)
- optional ticket metadata, but avoid unnecessary PII

### check_ins
- id UUID primary key
- ticket_id FK unique (enforces one successful check-in)
- event_id FK
- checked_in_by user ID
- checked_in_at timestamptz
- scanner_device_id nullable
- result/source metadata as appropriate
- index(event_id, checked_in_at)

### event_staff (required in MVP for CHECKIN_STAFF)
- id UUID primary key
- event_id FK
- user_id FK
- assigned_by FK to `user.id`
- created_at timestamptz
- unique(event_id, user_id)
- Note: `CHECKIN_STAFF` members can only scan events they are assigned to in `event_staff`. `OWNER`, `ADMIN`, and `ORGANIZER` can check in for any event in their organization.

### audit_logs
- id UUID primary key
- organization_id nullable
- event_id nullable
- actor_user_id nullable
- action
- target_type, target_id nullable
- request_id nullable
- metadata JSONB with allowlisted, non-sensitive fields
- created_at
- index(organization_id, created_at)
- index(event_id, created_at)

## Integrity rules
- Foreign keys and unique constraints are required for critical invariants.
- Registration capacity must be enforced safely under concurrent requests, using a transaction/locking or another proven atomic approach.
- Check-in must be atomic and idempotent. A unique constraint on ticket_id prevents double success.
- Check-in must validate that ticket belongs to the event being scanned.
- Canceled/revoked tickets cannot check in.
- Never store attendee PII in QR payload.
- Never store plaintext ticket tokens in PostgreSQL; store SHA-256 `token_hash` for scan lookup and AES-256-GCM `encrypted_token` (decrypted only on-demand for the authenticated ticket owner).
- Use UTC timestamptz and convert to user locale in UI.
- Add indexes only for real access patterns; validate with EXPLAIN ANALYZE.
- Enforce strict tenant isolation in server domain modules (`src/server/modules/*`) and RBAC guards, verified by automated cross-tenant integration tests.

## Prisma guidance
- Use migrations committed to Git.
- Keep auth provider's user table ownership clear; avoid duplicate user identity sources.
- Prefer explicit relations and enum types.
- Add seed scripts for local development and staging.
- Include safe demo data that contains no real personal information.
