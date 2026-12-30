# Gather — Product Requirements Document (PRD)

## 1. Summary
Gather is a multi-organization event management and attendance platform with registration, digital QR tickets, secure check-in, and event analytics.

## 2. Users and roles
- **Attendee:** discovers/views public events, registers, views ticket, receives event updates.
- **Organization Owner/Admin:** manages organization, members, roles, and all organization events.
- **Organizer:** creates and manages assigned events, registrations, attendee lists, reports.
- **Check-in Staff:** scans and validates tickets for assigned events (`event_staff`); cannot manage organization billing/settings or export sensitive data unless granted. (`OWNER`, `ADMIN`, and `ORGANIZER` roles can check in for any event in their organization.)
- **Platform Admin:** optional future role for support and abuse management; not required for MVP.

## 3. MVP user journeys
### Organizer
1. Sign up and create an organization.
2. Invite/add members via expiring email invite links and assign roles.
3. Create an event as draft.
4. Set title, description, venue, start/end, capacity, registration dates, and visibility.
5. Preview and publish event.
6. View registrations and attendee list.
7. Assign check-in staff.
8. Open live attendance dashboard.
9. Export attendee/check-in CSV.

### Attendee
1. Open public event page.
2. Register using an authenticated account (guest registration is deferred from MVP).
3. Receive confirmation and ticket.
4. Open ticket page on mobile and show QR code.
5. View event details and ticket status.

### Staff
1. Sign in and select assigned event.
2. Open mobile scanner and grant camera permission.
3. Scan ticket QR.
4. Receive clear validation result.
5. Backend records successful check-in exactly once.
6. View recent scans and retry safely after network errors.

## 4. Functional requirements
- Authentication and session management.
- Organization CRUD and membership.
- Role-based access control.
- Event lifecycle: draft, published, canceled, completed.
- Public event listing/detail.
- Registration window and capacity enforcement.
- Prevent duplicate registrations per attendee/event.
- Ticket issuance, cancellation, and status.
- QR code rendering and scanner interface.
- Check-in validation and audit trail.
- Attendance dashboard and paginated attendee table.
- CSV export.
- Basic email confirmation with provider adapter and development fallback.
- Responsive mobile-first UI, accessible controls, loading/empty/error states.

## 5. Non-functional requirements
- Target 10,000 registered users as a design objective; validate actual capacity by load test.
- Support multiple API instances without relying on in-memory session/state.
- Protect tenant data and enforce authorization on every protected API.
- Registration and check-in operations must remain correct under concurrent requests.
- API should have documented response/error formats and request validation.
- Critical routes must have integration tests.
- Database migrations must be repeatable and version-controlled.
- App should provide useful logs and health/readiness endpoints.
- Do not promise uptime or capacity beyond selected provider plans.

## 6. MVP exclusions
- Guest registration without an account.
- Paid ticket checkout/payment processing.
- Complex seating maps.
- Native iOS/Android applications.
- Advanced AI features.
- Multiple ticket tiers and promo codes (future).
- Full offline check-in with distributed conflict reconciliation (future; design scanner as PWA-friendly).
- Microservices/Kubernetes.
- Enterprise SSO and billing/subscription management.

## 7. Future enhancements
- Guest registration flow (email-only / magic-link ticket lookup).
- Waitlist and automatic slot promotion.
- Ticket types and attendee custom fields.
- QR ticket transfer and revocation.
- Offline scanner with local queue and reconciliation.
- Email reminders and bulk notifications.
- Certificate templates and automatic issuance.
- PDF reports and scheduled exports.
- Event check-in trends and capacity alerts.
- Organization branding/custom domains.
- SaaS plans, quotas, billing, and platform admin.
- Webhooks and external integrations.

## 8. Success criteria
- Organizer can create and publish an event.
- Attendee can register and receive a unique ticket.
- Valid ticket checks in once; duplicate attempts are rejected clearly.
- Concurrent duplicate scan tests produce one successful check-in.
- Organization members cannot access another organization's private data.
- Attendee list is paginated.
- Critical flows pass automated tests.
- Staging deployment is documented and reproducible.
- Load-test report states tested workload, environment, throughput, p95/p99 latency, errors, and limitations.
