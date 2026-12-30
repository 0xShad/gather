# Gather — Production Deployment & Free-Tier Runbook

> **Note:** Free-tier infrastructure ($0/month MVP) is suitable for demos, early adopters, and small events, **not** guaranteed 10,000 concurrent users or always-on SLA. Verify current provider terms and quotas before launch.

## 1. Environment Variables & Secrets

Copy `.env.example` and configure all required variables in your host (Vercel Environment Variables or container secrets). **Never** expose server secrets in `NEXT_PUBLIC_*` variables or client bundles.

- **Database (Neon):**
  - `DATABASE_URL`: Pooled PgBouncer connection string (`?pgbouncer=true&sslmode=require`) used by Next.js runtime.
  - `DIRECT_URL`: Direct non-pooled connection string used **only** for `prisma migrate deploy`.
- **Auth & Crypto:**
  - `BETTER_AUTH_SECRET`: High-entropy 32+ byte secret.
  - `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL`: Exact canonical origin (e.g., `https://gather.example.com`).
  - `TICKET_ENCRYPTION_KEY`: Server-only 32-byte key for AES-256-GCM QR ticket encryption.
- **Storage (Cloudflare R2 — optional in dev):**
  - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` (falls back to local filesystem in dev when absent).
- **Email (Resend — optional in dev):**
  - `RESEND_API_KEY`, `EMAIL_FROM` (falls back to console/dev-log when absent).

---

## 2. Neon PostgreSQL Branching & Migrations

### Branching Strategy
- `main`: Production database branch.
- `dev`: Shared development / preview branch.
- `test`: Ephemeral or dedicated branch for CI integration tests.

### Safe Migration Release Step
Run migrations as a controlled release step against `DIRECT_URL` **before** shifting traffic — never on every serverless invocation:

```bash
DIRECT_URL="<neon-direct-url>" npx prisma migrate deploy
```

### Scale-to-Zero Cold Starts
- Neon Free suspends compute after idle inactivity, causing a cold-start latency spike (typically 0.5s–2s) on the first query.
- `/api/health` is lightweight; `/api/ready` verifies database connectivity.
- Client UI and scanner retries should handle transient cold-start timeouts gracefully.

### Backup & Restore Procedures
1. **Preventive Branch Snapshot:** Before any destructive migration on `main`, create a Neon branch from `main` (e.g., `pre-release-YYYYMMDD`).
2. **Point-in-Time / Branch Restore:** In the Neon Console, create a new branch from `main` at the target timestamp (within your plan's history retention window), verify data integrity, and either promote/swap `DATABASE_URL` & `DIRECT_URL` or `pg_dump` / `pg_restore` affected tables.
3. **Logical Backup:** For portable off-provider backups:
   ```bash
   pg_dump "$DIRECT_URL" --format=custom --no-owner --file=gather-backup.dump
   ```

---

## 3. Deployment Options

### Option A: Vercel Hobby ($0 Free Tier, Non-Commercial)
1. Connect the GitHub repository to Vercel.
2. Set all environment variables (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `TICKET_ENCRYPTION_KEY`, optional `R2_*` and `RESEND_API_KEY`) for **Production** and **Preview** (pointing Preview to Neon `dev` branch).
3. Run `prisma migrate deploy` against `DIRECT_URL` in CI or manually before promoting.
4. Deploy and verify `GET /api/health` and `GET /api/ready` return `200`.

### Option B: Docker Standalone (`Dockerfile`)
Gather builds with Next.js `output: "standalone"` for portable container hosting:

```bash
docker build -t gather:latest .
docker run --rm -p 3000:3000 --env-file .env.production gather:latest
```

---

## 4. Cloudflare R2 & Resend Setup

- **Cloudflare R2:** Create a bucket, generate an S3-compatible API token scoped to that bucket, and configure CORS for your exact `NEXT_PUBLIC_APP_URL` origin.
- **Resend:** Verify your sending domain (SPF/DKIM/DMARC DNS records) and set `EMAIL_FROM` to an address on that verified domain.

---

## 5. Free-Tier Quotas & Limitations

| Service | Free-Tier Constraints to Monitor |
| --- | --- |
| **Vercel Hobby** | Non-commercial use only; serverless function execution timeout limits (relevant for large CSV exports); no guaranteed always-on workers. |
| **Neon Free** | Scale-to-zero cold starts; monthly compute-hour, storage, and connection limits; limited point-in-time history window. |
| **Cloudflare R2** | Free monthly storage and Class A/B operation quotas. |
| **Resend** | Daily/monthly email send limits and domain verification requirement. |

---

## 6. Scale-Up Path ($0 MVP → 10,000-User Production)

1. **Database:** Upgrade Neon from Free to **Launch / Scale** to disable scale-to-zero on `main`, increase compute/RAM, extend point-in-time recovery, and raise connection/PgBouncer limits.
2. **Compute & Workers:** Move from Vercel Hobby to **Vercel Pro** or dedicated **containerized Node/Docker** instances behind a load balancer, with a standalone Redis + BullMQ worker for durable email/export queues.
3. **Validation:** Run the full `tests/load/` k6 suite against staging before major event days and publish results using `tests/load/README.md`.
