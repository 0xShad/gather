# Gather — UI/UX Guidelines

## Product feel
Modern, trustworthy, clean event SaaS. Avoid a generic tutorial/demo appearance. Prioritize clarity for organizers and speed for check-in staff.

## Main areas
- Public landing page and event discovery.
- Authentication.
- Organization switcher and organization dashboard.
- Event creation/edit wizard.
- Event overview and analytics.
- Registrations/attendees table.
- Ticket details and QR display.
- Mobile scanner/check-in mode.
- Organization members and roles.
- Settings and audit history.

## Design principles
- Mobile-first scanner; large tap targets and high contrast.
- Desktop organizer dashboard with clear information hierarchy.
- Consistent loading, empty, error, success, and disabled states.
- QR scan results should be unmistakable: accepted, already used, invalid, revoked, wrong event, or network failure.
- Do not communicate success until backend confirms it.
- Provide manual ticket lookup as an accessible scanner fallback.
- Use confirmation dialogs for destructive event/ticket actions.
- Show event timezone clearly; store timestamps in UTC.
- Tables must paginate and adapt on mobile.
- Include keyboard navigation and accessible labels.
- Keep visual system consistent: spacing, typography, color tokens, component states.
- Use realistic sample data in demo mode, clearly labeled as demo.
- Avoid placing private attendee information on public event pages.

## Required screens for MVP
1. Landing/public events.
2. Login/signup.
3. Organization onboarding.
4. Organizer dashboard.
5. Event create/edit.
6. Event public detail and registration.
7. Attendee ticket/QR page.
8. Staff scanner.
9. Attendee management table.
10. Attendance analytics.
11. Organization members/roles.
12. Settings and audit log.

## UX acceptance
- A staff member can open the scanner on a phone and check in an attendee with minimal taps.
- A duplicate scan produces a clear non-success message.
- An attendee can find their ticket easily on mobile.
- Organizer can find attendee/check-in data with pagination and filters.
- All critical screens have responsive, loading, error, and empty states.
