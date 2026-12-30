import { beforeEach, describe, expect, it, vi } from "vitest";
import { UnauthorizedError } from "@/server/modules/auth/session";
import {
  ConflictError,
  ForbiddenError,
  InvitationExpiredError,
  NotFoundError,
} from "@/server/modules/organizations/errors";

const mockRequireAuth = vi.fn();
const mockService = {
  createOrganization: vi.fn(),
  listUserOrganizations: vi.fn(),
  getOrganization: vi.fn(),
  updateOrganization: vi.fn(),
  listMembers: vi.fn(),
  inviteMember: vi.fn(),
  acceptInvitation: vi.fn(),
  updateMember: vi.fn(),
  removeMember: vi.fn(),
};

vi.mock("@/server/modules/auth/session", async () => {
  const actual = await vi.importActual<typeof import("@/server/modules/auth/session")>(
    "@/server/modules/auth/session"
  );
  return {
    ...actual,
    requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
  };
});

vi.mock("@/server/modules/organizations/service", () => ({
  createOrganization: (...args: unknown[]) => mockService.createOrganization(...args),
  listUserOrganizations: (...args: unknown[]) => mockService.listUserOrganizations(...args),
  getOrganization: (...args: unknown[]) => mockService.getOrganization(...args),
  updateOrganization: (...args: unknown[]) => mockService.updateOrganization(...args),
  listMembers: (...args: unknown[]) => mockService.listMembers(...args),
  inviteMember: (...args: unknown[]) => mockService.inviteMember(...args),
  acceptInvitation: (...args: unknown[]) => mockService.acceptInvitation(...args),
  updateMember: (...args: unknown[]) => mockService.updateMember(...args),
  removeMember: (...args: unknown[]) => mockService.removeMember(...args),
}));

import { GET as getOrgs, POST as postOrg } from "@/app/api/v1/organizations/route";
import {
  GET as getOrg,
  PATCH as patchOrg,
} from "@/app/api/v1/organizations/[organizationId]/route";
import { GET as getMembers } from "@/app/api/v1/organizations/[organizationId]/members/route";
import { POST as postInvite } from "@/app/api/v1/organizations/[organizationId]/members/invitations/route";
import { POST as postAccept } from "@/app/api/v1/organizations/invitations/accept/route";
import {
  DELETE as deleteMember,
  PATCH as patchMember,
} from "@/app/api/v1/organizations/[organizationId]/members/[memberId]/route";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const MEMBER_ID = "22222222-2222-4222-8222-222222222222";

describe("organizations route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue({
      user: { id: "user-1", email: "owner@example.com", name: "Owner" },
    });
  });

  it("POST /api/v1/organizations returns 201 on success and 409 on slug conflict", async () => {
    mockService.createOrganization.mockResolvedValue({
      id: ORG_ID,
      name: "Acme",
      slug: "acme",
      description: null,
      role: "OWNER",
    });

    const req = new Request("http://localhost/api/v1/organizations", {
      method: "POST",
      body: JSON.stringify({ name: "Acme", slug: "acme" }),
    });
    const res = await postOrg(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.slug).toBe("acme");

    mockService.createOrganization.mockRejectedValue(new ConflictError("Slug exists."));
    const resConflict = await postOrg(
      new Request("http://localhost/api/v1/organizations", {
        method: "POST",
        body: JSON.stringify({ name: "Acme", slug: "acme" }),
      })
    );
    expect(resConflict.status).toBe(409);
  });

  it("GET /api/v1/organizations parses pagination params and handles auth/unexpected errors", async () => {
    mockService.listUserOrganizations.mockResolvedValue({ items: [], nextCursor: null });
    const okRes = await getOrgs(
      new Request(`http://localhost/api/v1/organizations?cursor=${ORG_ID}&limit=10`)
    );
    expect(okRes.status).toBe(200);
    expect(mockService.listUserOrganizations).toHaveBeenCalledWith("user-1", {
      cursor: ORG_ID,
      limit: 10,
    });

    mockRequireAuth.mockRejectedValue(new UnauthorizedError());
    const unauth = await getOrgs(new Request("http://localhost/api/v1/organizations"));
    expect(unauth.status).toBe(401);

    mockRequireAuth.mockResolvedValue({ user: { id: "user-1", email: "a@b.com" } });
    mockService.listUserOrganizations.mockRejectedValue(new Error("db exploded"));
    const errRes = await getOrgs(new Request("http://localhost/api/v1/organizations"));
    expect(errRes.status).toBe(500);
    const body = await errRes.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).not.toContain("db exploded");
  });

  it("GET & PATCH /api/v1/organizations/[organizationId] validate UUID and map errors", async () => {
    const badIdRes = await getOrg(new Request(`http://localhost/api/v1/organizations/bad-id`), {
      params: Promise.resolve({ organizationId: "bad-id" }),
    });
    expect(badIdRes.status).toBe(400);

    mockService.getOrganization.mockRejectedValue(new NotFoundError());
    const notFoundRes = await getOrg(
      new Request(`http://localhost/api/v1/organizations/${ORG_ID}`),
      { params: Promise.resolve({ organizationId: ORG_ID }) }
    );
    expect(notFoundRes.status).toBe(404);

    mockService.updateOrganization.mockRejectedValue(new ForbiddenError());
    const forbiddenRes = await patchOrg(
      new Request(`http://localhost/api/v1/organizations/${ORG_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ name: "New Name" }),
      }),
      { params: Promise.resolve({ organizationId: ORG_ID }) }
    );
    expect(forbiddenRes.status).toBe(403);
  });

  it("GET /api/v1/organizations/[organizationId]/members parses pagination params", async () => {
    mockService.listMembers.mockResolvedValue({ items: [], nextCursor: null });
    const res = await getMembers(
      new Request(`http://localhost/api/v1/organizations/${ORG_ID}/members?limit=50`),
      { params: Promise.resolve({ organizationId: ORG_ID }) }
    );
    expect(res.status).toBe(200);
    expect(mockService.listMembers).toHaveBeenCalledWith("user-1", ORG_ID, {
      cursor: undefined,
      limit: 50,
    });
  });

  it("POST /api/v1/organizations/[organizationId]/members/invitations rejects OWNER role", async () => {
    const res = await postInvite(
      new Request(`http://localhost/api/v1/organizations/${ORG_ID}/members/invitations`, {
        method: "POST",
        body: JSON.stringify({ email: "bob@example.com", role: "OWNER" }),
      }),
      { params: Promise.resolve({ organizationId: ORG_ID }) }
    );
    expect(res.status).toBe(400);
    expect(mockService.inviteMember).not.toHaveBeenCalled();
  });

  it("POST /api/v1/organizations/invitations/accept maps INVITATION_EXPIRED to 410", async () => {
    mockService.acceptInvitation.mockRejectedValue(new InvitationExpiredError());
    const res = await postAccept(
      new Request("http://localhost/api/v1/organizations/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: "expired-token-123456" }),
      })
    );
    expect(res.status).toBe(410);
    const body = await res.json();
    expect(body.error.code).toBe("INVITATION_EXPIRED");
  });

  it("PATCH & DELETE /api/v1/organizations/[organizationId]/members/[memberId] call service", async () => {
    mockService.updateMember.mockResolvedValue({ id: MEMBER_ID, role: "ORGANIZER" });
    const patchRes = await patchMember(
      new Request(`http://localhost/api/v1/organizations/${ORG_ID}/members/${MEMBER_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ role: "ORGANIZER" }),
      }),
      { params: Promise.resolve({ organizationId: ORG_ID, memberId: MEMBER_ID }) }
    );
    expect(patchRes.status).toBe(200);

    mockService.removeMember.mockResolvedValue({ deleted: true, id: MEMBER_ID });
    const delRes = await deleteMember(
      new Request(`http://localhost/api/v1/organizations/${ORG_ID}/members/${MEMBER_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ organizationId: ORG_ID, memberId: MEMBER_ID }) }
    );
    expect(delRes.status).toBe(200);
  });
});
