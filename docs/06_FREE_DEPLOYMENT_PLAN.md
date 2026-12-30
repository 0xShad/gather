# Gather — Free-Tier Deployment Plan

## Objective
Deploy a useful MVP at an initial $0 monthly infrastructure cost while keeping the app portable and documenting provider limits. Free tier does not imply guaranteed 10,000 concurrent users, always-on uptime, or unlimited storage/requests.

## Candidate services (verify current terms before launch)
- Full-Stack App (Next.js App Router + `/api/v1/*` + `/api/auth/*`): Vercel Hobby (for eligible personal/non-commercial use) or Cloudflare/OpenNext or a containerized Node host. Document serverless execution timeout limits and cold starts.
- Database: **Neon Free** PostgreSQL, with scale-to-zero cold starts, compute-hour/storage quotas, PgBouncer pooling (`DATABASE_URL`), direct migrations (`DIRECT_URL`), and branching (`main` / `dev` / `test`) documented.
- Auth: **Better Auth** self-hosted inside Next.js on Neon ($0 extra vendor cost).
- File Storage: **Cloudflare R2** free tier via `StorageProvider` adapter (with local filesystem fallback in development).
- Email: **Resend** free tier via `EmailProvider` adapter (with console/dev-log fallback when credentials are absent). Verify sender/domain requirements and quotas.
- Repository and CI: GitHub; use free CI quota where available.
- Background Jobs / Realtime (Phase 7): initially optional. When needed, use a serverless-friendly queue (e.g., Inngest / Upstash QStash) or a standalone Redis + BullMQ worker container. Do not pretend an in-process queue is durable.
- Monitoring: free-tier error tracking/logging with sensitive-data scrubbing.

## Deployment principles
- Production `Dockerfile` (Next.js standalone output) for host portability, plus an optional `docker-compose.yml` (not required locally thanks to Neon branching).
- `.env.example` for all required configuration; no real secrets committed.
- Separate development, staging, and production environment variables (using Neon branches).
- Use managed database TLS and least-privilege credentials.
- Configure CORS and security headers for exact app origin.
- Add `/api/health` and `/api/ready` endpoints.
- Run `prisma migrate deploy` against `DIRECT_URL` as a controlled release step, not on every serverless invocation.
- Use GitHub Actions for lint, typecheck, tests, and build before deployment.
- Keep app URLs and provider adapters configurable so storage, email, queue, and hosting can be replaced later.
- UX must handle Neon scale-to-zero cold starts and temporary unavailability gracefully.

## Free deployment limitations to document
- Neon Free database may scale to zero (cold-start latency on first query after idle), has compute-hour, storage, and connection limits.
- Serverless function hosts have execution timeout limits (relevant for large CSV exports and Phase 7 jobs).
- Redis and always-on workers may not be available as reliable always-on free services.
- Cloudflare R2 and Resend have free-tier quotas and sender domain verification requirements.
- Load test results on free resources do not establish paid production capacity.
- Real event day with thousands of attendees should use a monitored, appropriately sized deployment.

## Release checklist
- [ ] Production build passes.
- [ ] Environment variables configured in host.
- [ ] Database migration applied.
- [ ] Auth callback/redirect URLs configured.
- [ ] CORS and security headers configured.
- [ ] Health/readiness endpoint verified.
- [ ] Signup/login and role checks verified.
- [ ] Registration and ticket issuance verified.
- [ ] Duplicate check-in test verified.
- [ ] Logs do not expose tokens/PII.
- [ ] Backups and restore instructions documented.
- [ ] Free-tier quotas and sleep behavior documented.
- [ ] Staging load test completed and report published.
