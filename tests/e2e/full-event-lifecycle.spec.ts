import { expect, test } from "@playwright/test";

function formatLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

test.describe("Full Event & Check-In Lifecycle", () => {
  test.skip(!process.env.E2E_LIVE_DB, "Set E2E_LIVE_DB=true to run full DB-backed E2E lifecycle");

  test("signup -> onboarding -> org settings -> create & publish event -> register -> QR ticket -> dashboard -> scanner", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const attendeeName = `E2E Organizer ${uniqueSuffix}`;
    const email = `e2e-${uniqueSuffix}@gather.demo`;
    const password = "GatherE2ePassword!2026";
    const orgName = `Gather E2E Org ${uniqueSuffix}`;
    const eventTitle = `Gather E2E Summit ${uniqueSuffix}`;

    // 1. Sign up on /signup -> redirected to /onboarding
    await page.goto("/signup");
    await page.getByLabel("Name").fill(attendeeName);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 15_000 });

    // 2. Create organization on /onboarding -> /orgs/[orgId], then visit settings tabs
    await page.getByLabel("Organization name").fill(orgName);
    await page.getByRole("button", { name: "Create organization" }).click();

    await expect(page).toHaveURL(/\/orgs\/[^/]+$/, { timeout: 15_000 });
    const orgMatch = page.url().match(/\/orgs\/([^/]+)$/);
    expect(orgMatch).not.toBeNull();
    const orgId = orgMatch![1]!;

    await page.goto(`/orgs/${orgId}/settings`);
    await expect(page.getByRole("tab", { name: "General" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Audit Log" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Preferences" })).toBeVisible();

    await page.getByRole("tab", { name: "Audit Log" }).click();
    await page.getByRole("tab", { name: "Preferences" }).click();

    // 3. Create a draft event on /orgs/[orgId]/events/new -> publish it
    await page.goto(`/orgs/${orgId}/events/new`);
    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);

    await page.getByLabel("Event title").fill(eventTitle);
    await page.locator("#event-starts-at").fill(formatLocalDateTimeInput(startsAt));
    await page.locator("#event-ends-at").fill(formatLocalDateTimeInput(endsAt));
    await page.getByRole("button", { name: "Create Draft Event" }).click();

    await expect(page).toHaveURL(new RegExp(`/orgs/${orgId}/events/[^/]+/edit$`), {
      timeout: 15_000,
    });
    const eventMatch = page.url().match(/\/events\/([^/]+)\/edit$/);
    expect(eventMatch).not.toBeNull();
    const eventId = eventMatch![1]!;

    await page.getByRole("button", { name: "Publish Event" }).click();
    await expect(page.getByText("Event published and now live.")).toBeVisible({ timeout: 15_000 });

    // 4. Open /events/[eventId] -> register -> open /me/registrations/[registrationId]/ticket
    await page.goto(`/events/${eventId}`);
    await expect(page.getByRole("heading", { name: eventTitle })).toBeVisible();
    await page.getByRole("button", { name: "Register for Event" }).click();

    const viewTicketLink = page.getByRole("link", { name: "View QR Ticket" });
    await expect(viewTicketLink).toBeVisible({ timeout: 15_000 });
    await viewTicketLink.click();

    await expect(page).toHaveURL(/\/me\/registrations\/[^/]+\/ticket$/, { timeout: 15_000 });
    await expect(page.getByText("ACTIVE")).toBeVisible();
    await expect(page.getByAltText(`QR code for ${eventTitle}`)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Add to Calendar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Print pass" })).toBeVisible();

    // 5. Open Organizer Dashboard -> verify attendee appears in table
    await page.goto(`/orgs/${orgId}/events/${eventId}`);
    await expect(page.getByRole("heading", { name: eventTitle })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible({ timeout: 15_000 });

    // 6. Open Mobile Scanner -> verify camera/manual fallback UI renders cleanly
    await page.goto(`/orgs/${orgId}/events/${eventId}/scanner`);
    await expect(page.getByRole("heading", { name: "Camera QR Scanner" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start Camera Scanner" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Manual Token Check-In" })).toBeVisible();
    await expect(page.getByLabel("Ticket Token")).toBeVisible();
  });
});
