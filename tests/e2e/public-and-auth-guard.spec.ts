import { expect, test } from "@playwright/test";

test.describe("Public Pages, Legal Routes, 404 & Auth Middleware", () => {
  test("landing page renders brand mark, public navigation, and legal footer links", async ({
    page,
  }) => {
    await page.goto("/");

    const header = page.locator("header");
    await expect(header.getByAltText("Gather")).toBeVisible();
    await expect(header.getByText("Gather")).toBeVisible();

    const nav = header.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Events" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Get started" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveCount(0);

    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy"
    );
    await expect(footer.getByRole("link", { name: "EULA" })).toHaveAttribute("href", "/eula");
  });

  test("legal pages and custom 404 page render cleanly", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: /Privacy Policy/i })).toBeVisible();

    await page.goto("/eula");
    await expect(page.getByRole("heading", { name: /End User License Agreement/i })).toBeVisible();

    const response = await page.goto("/this-page-does-not-exist-404");
    expect(response?.status()).toBe(404);
    await expect(page.getByText("404")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Back to home/i })).toHaveAttribute("href", "/");
  });

  test("unauthenticated navigation to protected routes redirects to /login?next=...", async ({
    page,
  }) => {
    for (const protectedPath of ["/orgs", "/onboarding", "/me/registrations"]) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?next=${encodeURIComponent(protectedPath).replace("/", "\\/")}`)
      );
    }
  });

  test("login form shows inline client-side validation errors when submitted empty", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.locator("#email-error")).not.toBeEmpty();
    await expect(page.locator("#password-error")).not.toBeEmpty();
    await expect(page).toHaveURL(/\/login/);
  });
});
