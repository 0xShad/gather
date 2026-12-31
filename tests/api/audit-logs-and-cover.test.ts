import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as auditLogsGet } from "@/app/api/v1/organizations/[organizationId]/audit-logs/route";
import { POST as eventCoverPost } from "@/app/api/v1/events/[eventId]/cover/route";
import * as storageAdapter from "@/server/adapters/storage";
import { prisma } from "@/server/db/prisma";
import * as sessionModule from "@/server/modules/auth/session";

vi.mock("@/server/modules/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/modules/auth/session")>();
  return {
    ...actual,
    requireAuth: vi.fn(),
  };
});

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    organizationMember: {
      findUnique: vi.fn(),
    },
    auditLog: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    event: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/server/adapters/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/adapters/storage")>();
  return {
    ...actual,
    getStorageProvider: vi.fn(),
  };
});

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const LOG_ID_1 = "33333333-3333-4333-8333-333333333331";
const LOG_ID_2 = "33333333-3333-4333-8333-333333333332";

const mockAuthSession = {
  user: {
    id: "user-123",
    email: "actor@gather.demo",
    name: "Actor User",
    image: null,
    emailVerified: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  },
  session: {
    id: "session-123",
    userId: "user-123",
    expiresAt: new Date("2026-02-01T00:00:00.000Z"),
  },
};

describe("Audit Logs & Event Cover API", () => {
  const putObjectMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionModule.requireAuth).mockResolvedValue(mockAuthSession);
    vi.mocked(storageAdapter.getStorageProvider).mockReturnValue({
      putObject: putObjectMock,
      deleteObject: vi.fn(),
      getPublicUrl: vi.fn((key: string) => `/api/v1/storage/${key}`),
    });
    vi.mocked(prisma.auditLog.create).mockResolvedValue({
      id: LOG_ID_1,
      organizationId: ORG_ID,
      eventId: EVENT_ID,
      actorUserId: "user-123",
      action: "event.cover_updated",
      targetType: "event",
      targetId: EVENT_ID,
      requestId: "req-1",
      metadata: {},
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    } as never);
  });

  describe("GET /api/v1/organizations/[organizationId]/audit-logs", () => {
    it("returns 401 UNAUTHORIZED when unauthenticated", async () => {
      vi.mocked(sessionModule.requireAuth).mockRejectedValueOnce(
        new sessionModule.UnauthorizedError()
      );

      const res = await auditLogsGet(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs`),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it.each(["OWNER", "ADMIN"] as const)(
      "returns 200 with paginated, sanitized audit logs for %s",
      async (role) => {
        vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
          organizationId: ORG_ID,
          userId: "user-123",
          role,
          status: "ACTIVE",
        } as never);

        vi.mocked(prisma.auditLog.findMany).mockResolvedValueOnce([
          {
            id: LOG_ID_1,
            organizationId: ORG_ID,
            eventId: EVENT_ID,
            action: "event.published",
            targetType: "event",
            targetId: EVENT_ID,
            requestId: "req-1",
            metadata: { status: "PUBLISHED", secretToken: "leaked" },
            createdAt: new Date("2026-01-02T00:00:00.000Z"),
            actorUser: {
              id: "user-123",
              name: "Actor User",
              email: "actor@gather.demo",
            },
          },
          {
            id: LOG_ID_2,
            organizationId: ORG_ID,
            eventId: null,
            action: "member.invited",
            targetType: "organization_invitation",
            targetId: "inv-1",
            requestId: "req-2",
            metadata: { role: "ORGANIZER" },
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
            actorUser: null,
          },
        ] as never);

        const res = await auditLogsGet(
          new Request(
            `http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs?limit=1&action=event.`
          ),
          { params: Promise.resolve({ organizationId: ORG_ID }) }
        );

        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("no-store");
        const body = await res.json();
        expect(body.ok).toBe(true);
        expect(body.data.items).toHaveLength(1);
        expect(body.data.nextCursor).toBe(LOG_ID_1);
        expect(body.data.items[0]).toMatchObject({
          id: LOG_ID_1,
          action: "event.published",
          metadata: { status: "PUBLISHED" },
          actor: {
            id: "user-123",
            name: "Actor User",
            email: "actor@gather.demo",
          },
        });

        expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              organizationId: ORG_ID,
              action: { startsWith: "event." },
            },
            take: 2,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          })
        );
      }
    );

    it.each(["ORGANIZER", "CHECKIN_STAFF"] as const)(
      "returns 403 NOT_AUTHORIZED for %s",
      async (role) => {
        vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
          organizationId: ORG_ID,
          userId: "user-123",
          role,
          status: "ACTIVE",
        } as never);

        const res = await auditLogsGet(
          new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs`),
          { params: Promise.resolve({ organizationId: ORG_ID }) }
        );

        expect(res.status).toBe(403);
        const body = await res.json();
        expect(body.error.code).toBe("NOT_AUTHORIZED");
      }
    );

    it("returns 404 NOT_FOUND for non-members or suspended members", async () => {
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce(null);

      const nonMemberRes = await auditLogsGet(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs`),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );
      expect(nonMemberRes.status).toBe(404);

      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        organizationId: ORG_ID,
        userId: "user-123",
        role: "OWNER",
        status: "SUSPENDED",
      } as never);

      const suspendedRes = await auditLogsGet(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs`),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );
      expect(suspendedRes.status).toBe(404);
    });

    it("enforces cursor and limit bounds", async () => {
      const tooLow = await auditLogsGet(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs?limit=0`),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );
      expect(tooLow.status).toBe(400);

      const tooHigh = await auditLogsGet(
        new Request(`http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs?limit=101`),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );
      expect(tooHigh.status).toBe(400);

      const badCursor = await auditLogsGet(
        new Request(
          `http://localhost:3000/api/v1/organizations/${ORG_ID}/audit-logs?cursor=not-a-uuid`
        ),
        { params: Promise.resolve({ organizationId: ORG_ID }) }
      );
      expect(badCursor.status).toBe(400);
    });
  });

  describe("POST /api/v1/events/[eventId]/cover", () => {
    function buildUploadRequest(file: File): Request {
      const formData = new FormData();
      formData.append("file", file);
      return new Request(`http://localhost:3000/api/v1/events/${EVENT_ID}/cover`, {
        method: "POST",
        body: formData,
      });
    }

    it.each([
      {
        mime: "image/png",
        name: "cover.png",
        ext: "png",
        bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      },
      {
        mime: "image/jpeg",
        name: "cover.jpg",
        ext: "jpg",
        bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      },
      {
        mime: "image/webp",
        name: "cover.webp",
        ext: "webp",
        bytes: Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1"),
      },
    ])(
      "returns 201 for valid $mime upload and records audit log",
      async ({ mime, name, ext, bytes }) => {
        vi.mocked(prisma.event.findUnique).mockResolvedValueOnce({
          id: EVENT_ID,
          organizationId: ORG_ID,
        } as never);
        vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
          role: "ORGANIZER",
          status: "ACTIVE",
        } as never);
        vi.mocked(prisma.event.update).mockResolvedValueOnce({
          id: EVENT_ID,
          coverImageUrl: `/api/v1/storage/events/${EVENT_ID}/cover-1.${ext}`,
        } as never);

        putObjectMock.mockImplementationOnce(
          async (input: { key: string; contentType: string }) => ({
            key: input.key,
            url: `/api/v1/storage/${input.key}`,
            size: bytes.length,
            contentType: input.contentType,
          })
        );

        const file = new File([bytes], name, { type: mime });
        const res = await eventCoverPost(buildUploadRequest(file), {
          params: Promise.resolve({ eventId: EVENT_ID }),
        });

        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.ok).toBe(true);
        expect(body.data.key).toMatch(new RegExp(`^events/${EVENT_ID}/cover-\\d+\\.${ext}$`));
        expect(body.data.url).toBe(`/api/v1/storage/${body.data.key}`);
        expect(putObjectMock).toHaveBeenCalledTimes(1);
        expect(prisma.event.update).toHaveBeenCalledWith({
          where: { id: EVENT_ID },
          data: { coverImageUrl: body.data.url },
        });
        expect(prisma.auditLog.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              organizationId: ORG_ID,
              eventId: EVENT_ID,
              actorUserId: "user-123",
              action: "event.cover_updated",
            }),
          })
        );
      }
    );

    it.each(["text/html", "image/svg+xml", "application/pdf"])(
      "rejects invalid MIME type %s with 400 VALIDATION_ERROR",
      async (mime) => {
        vi.mocked(prisma.event.findUnique).mockResolvedValueOnce({
          id: EVENT_ID,
          organizationId: ORG_ID,
        } as never);
        vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
          role: "OWNER",
          status: "ACTIVE",
        } as never);

        const file = new File([Buffer.from("<svg/>")], "bad.svg", { type: mime });
        const res = await eventCoverPost(buildUploadRequest(file), {
          params: Promise.resolve({ eventId: EVENT_ID }),
        });

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe("VALIDATION_ERROR");
        expect(putObjectMock).not.toHaveBeenCalled();
      }
    );

    it("rejects files larger than 5 MB with 400 VALIDATION_ERROR", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "ADMIN",
        status: "ACTIVE",
      } as never);

      const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
      const file = new File([oversized], "huge.png", { type: "image/png" });
      const res = await eventCoverPost(buildUploadRequest(file), {
        params: Promise.resolve({ eventId: EVENT_ID }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(putObjectMock).not.toHaveBeenCalled();
    });

    it("rejects CHECKIN_STAFF with 403 NOT_AUTHORIZED", async () => {
      vi.mocked(prisma.event.findUnique).mockResolvedValueOnce({
        id: EVENT_ID,
        organizationId: ORG_ID,
      } as never);
      vi.mocked(prisma.organizationMember.findUnique).mockResolvedValueOnce({
        role: "CHECKIN_STAFF",
        status: "ACTIVE",
      } as never);

      const file = new File([Buffer.from("png")], "cover.png", { type: "image/png" });
      const res = await eventCoverPost(buildUploadRequest(file), {
        params: Promise.resolve({ eventId: EVENT_ID }),
      });

      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error.code).toBe("NOT_AUTHORIZED");
      expect(putObjectMock).not.toHaveBeenCalled();
    });
  });
});
