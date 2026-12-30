import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  listOrganizationAuditLogs,
  updateOrganization,
  uploadEventCover,
} from "@/lib/settings-client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      })
    )
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("settings-client", () => {
  it("updates an organization via PATCH and unwraps the organization", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "req-1",
      data: {
        id: "org-1",
        name: "Gather Labs",
        slug: "gather-labs",
        description: "Updated description",
        role: "OWNER",
      },
    });

    const org = await updateOrganization("org 1", {
      name: "Gather Labs",
      description: "Updated description",
    });

    expect(org.name).toBe("Gather Labs");
    expect(org.description).toBe("Updated description");
    expect(fn.mock.calls[0]![0]).toBe("/api/v1/organizations/org%201");
    expect(fn.mock.calls[0]![1].method).toBe("PATCH");
    expect(fn.mock.calls[0]![1].credentials).toBe("include");
  });

  it("lists organization audit logs with query parameters", async () => {
    const fn = mockFetch(200, {
      ok: true,
      requestId: "req-2",
      data: {
        items: [
          {
            id: "log-1",
            organizationId: "org-1",
            eventId: null,
            action: "event.published",
            targetType: "event",
            targetId: "ev-1",
            requestId: "req-0",
            metadata: { title: "Launch" },
            createdAt: "2026-05-01T10:00:00.000Z",
            actor: { id: "u-1", name: "Alice", email: "alice@example.com" },
          },
        ],
        nextCursor: "log-1",
      },
    });

    const page = await listOrganizationAuditLogs("org 1", {
      cursor: "c1",
      limit: 10,
      action: "  event.  ",
    });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]!.action).toBe("event.published");
    expect(page.nextCursor).toBe("log-1");
    expect(fn.mock.calls[0]![0]).toBe(
      "/api/v1/organizations/org%201/audit-logs?cursor=c1&limit=10&action=event."
    );
  });

  it("uploads an event cover image using FormData and returns url and key", async () => {
    const fn = mockFetch(201, {
      ok: true,
      requestId: "req-3",
      data: {
        url: "https://cdn.example.com/events/ev-1/cover.png",
        key: "events/ev-1/cover.png",
      },
    });

    const file = new File(["png-bytes"], "cover.png", { type: "image/png" });
    const result = await uploadEventCover("ev 1", file);

    expect(result).toEqual({
      url: "https://cdn.example.com/events/ev-1/cover.png",
      key: "events/ev-1/cover.png",
    });

    const [url, init] = fn.mock.calls[0]!;
    expect(url).toBe("/api/v1/events/ev%201/cover");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("file")).toBe(file);
  });

  it("throws ApiError when cover upload fails", async () => {
    mockFetch(400, {
      ok: false,
      requestId: "req-4",
      error: {
        code: "VALIDATION_ERROR",
        message: "Unsupported image MIME type.",
      },
    });

    const file = new File(["gif-bytes"], "cover.gif", { type: "image/gif" });
    await expect(uploadEventCover("ev-1", file)).rejects.toMatchObject({
      name: "ApiError",
      code: "VALIDATION_ERROR",
      message: "Unsupported image MIME type.",
      status: 400,
    });
  });

  it("throws NETWORK_ERROR ApiError when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const file = new File(["png-bytes"], "cover.png", { type: "image/png" });

    await expect(uploadEventCover("ev-1", file)).rejects.toBeInstanceOf(ApiError);
  });
});
