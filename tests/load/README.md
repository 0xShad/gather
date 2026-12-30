# Gather — k6 Load Testing Suite

> **Important:** No production capacity claim is made from these scripts alone. Capacity and latency targets must be validated against a realistic staging environment (Neon + target host) and recorded in the reporting template below.

## Prerequisites

- [k6](https://k6.io/docs/get-started/installation/) installed locally or in CI.
- A running **staging** (or local) Gather instance with seeded test data (10,000 accounts, published events, and valid session cookies / ticket tokens).

## Scripts

### 1. Public Browsing (`browsing.k6.js`)

Simulates up to 1,000 virtual users browsing `GET /api/v1/public/events` with realistic think time and `GET /api/health` probes.

```bash
k6 run \
  -e BASE_URL=https://staging.example.com \
  -e VUS=1000 \
  -e RAMP_UP=1m \
  -e HOLD_DURATION=3m \
  -e RAMP_DOWN=30s \
  tests/load/browsing.k6.js
```

### 2. Registration Burst (`registration-burst.k6.js`)

Drives a configurable arrival rate (default `300` req/s) against `POST /api/v1/events/:eventId/registrations` for final seats, verifying `201`, `409 EVENT_FULL`, `409 ALREADY_REGISTERED`, and zero `5xx` errors.

```bash
k6 run \
  -e BASE_URL=https://staging.example.com \
  -e EVENT_ID=<event-id> \
  -e RATE=300 \
  -e DURATION=30s \
  -e SESSION_COOKIES="better-auth.session_token=...,better-auth.session_token=..." \
  tests/load/registration-burst.k6.js
```

### 3. Check-in Concurrency (`checkin-concurrency.k6.js`)

Simulates multiple `CHECKIN_STAFF` scanners concurrently posting to `POST /api/v1/events/:eventId/check-ins` with intentional same-ticket collisions, verifying exactly-once acceptance (`201` once, `409` on duplicates, zero `5xx`).

```bash
k6 run \
  -e BASE_URL=https://staging.example.com \
  -e EVENT_ID=<event-id> \
  -e VUS=20 \
  -e DURATION=30s \
  -e STAFF_COOKIES="better-auth.session_token=..." \
  -e TICKET_TOKENS="token1,token2,token3" \
  tests/load/checkin-concurrency.k6.js
```

## Environment Variables Reference

| Variable                                  | Script(s)                       | Default                 | Description                              |
| ----------------------------------------- | ------------------------------- | ----------------------- | ---------------------------------------- |
| `BASE_URL`                                | All                             | `http://localhost:3000` | Target Gather origin                     |
| `VUS`                                     | `browsing`, `checkin`           | `1000` / `20`           | Virtual user count                       |
| `RAMP_UP` / `HOLD_DURATION` / `RAMP_DOWN` | `browsing`                      | `1m` / `3m` / `30s`     | Stage durations                          |
| `EVENT_ID`                                | `registration-burst`, `checkin` | —                       | Target published event ID                |
| `RATE`                                    | `registration-burst`            | `300`                   | Requests per second                      |
| `DURATION`                                | `registration-burst`, `checkin` | `30s`                   | Test duration                            |
| `PRE_ALLOCATED_VUS` / `MAX_VUS`           | `registration-burst`            | `100` / `400`           | Arrival-rate VU pool                     |
| `SESSION_COOKIES`                         | `registration-burst`            | —                       | Comma-separated attendee session cookies |
| `STAFF_COOKIES`                           | `checkin`                       | —                       | Comma-separated staff session cookies    |
| `TICKET_TOKENS`                           | `checkin`                       | —                       | Comma-separated opaque QR tokens         |

## Load Test Report Template

Copy this section when publishing staging results:

```markdown
### Load Test Run — <Date>

- **Environment:** <e.g., Vercel Hobby + Neon Free / Docker 2vCPU + Neon Launch>
- **Dataset:** <e.g., 10,000 users, N events, M registrations>
- **Script & Ramp:** <e.g., browsing.k6.js, 0 -> 1000 VUs over 1m, hold 3m>
- **Throughput:** <req/s>
- **Latency:** p50 = <ms>, p95 = <ms>, p99 = <ms>
- **Error Rate:** 5xx = <0%>, 4xx = <%>
- **Observed Bottlenecks:** <e.g., Neon cold start, PgBouncer pool saturation, serverless timeout>
- **Limitations:** <e.g., free-tier compute limits; does not represent paid production capacity>
```
