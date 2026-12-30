import { createHash, randomBytes } from "crypto";
import { Prisma, type OrganizationMemberStatus, type OrganizationRole } from "@prisma/client";
import { getEmailProvider } from "@/server/adapters/email";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  InvitationExpiredError,
  InvitationInvalidError,
  NotFoundError,
} from "./errors";
import {
  assertCanInviteRole,
  assertCanRemoveMember,
  assertCanUpdateMember,
  requireOrgMembership,
} from "./rbac";

const INVITATION_TTL_MS = 72 * 60 * 60 * 1000;
const DEFAULT_PAGE_LIMIT = 25;
const MAX_PAGE_LIMIT = 100;

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  role: OrganizationRole;
  createdAt: Date;
}

export interface OrganizationMemberDto {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: OrganizationRole;
  status: OrganizationMemberStatus;
  createdAt: Date;
}

export interface InvitationResult {
  invitationId: string;
  email: string;
  role: OrganizationRole;
  expiresAt: Date;
}

export function generateInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function isRecordNotFoundError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function createOrganization(
  userId: string,
  input: { name: string; slug: string; description?: string | null }
): Promise<OrganizationSummary> {
  try {
    return await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId,
          role: "OWNER",
          status: "ACTIVE",
        },
      });

      return {
        id: org.id,
        name: org.name,
        slug: org.slug,
        description: org.description,
        role: "OWNER" as const,
        createdAt: org.createdAt,
      };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError("An organization with this slug already exists.");
    }
    throw error;
  }
}

export async function listUserOrganizations(
  userId: string,
  params: { cursor?: string; limit?: number } = {}
): Promise<{ items: OrganizationSummary[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(params.limit ?? DEFAULT_PAGE_LIMIT, 1), MAX_PAGE_LIMIT);

  let rows;
  try {
    rows = await prisma.organizationMember.findMany({
      where: {
        userId,
        status: "ACTIVE",
      },
      take: limit + 1,
      ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      throw new BadRequestError("Invalid pagination cursor.");
    }
    throw error;
  }

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? pageRows[pageRows.length - 1]!.id : null;

  return {
    items: pageRows.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      description: m.organization.description,
      role: m.role,
      createdAt: m.organization.createdAt,
    })),
    nextCursor,
  };
}

export async function getOrganization(
  userId: string,
  organizationId: string
): Promise<OrganizationSummary> {
  const membership = await requireOrgMembership(userId, organizationId);

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      createdAt: true,
    },
  });

  if (!org) {
    throw new NotFoundError("Organization not found.");
  }

  return {
    ...org,
    role: membership.role,
  };
}

export async function updateOrganization(
  userId: string,
  organizationId: string,
  input: { name?: string; description?: string | null }
): Promise<OrganizationSummary> {
  const membership = await requireOrgMembership(userId, organizationId, ["OWNER", "ADMIN"]);

  const org = await prisma.organization.update({
    where: { id: organizationId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      createdAt: true,
    },
  });

  return {
    ...org,
    role: membership.role,
  };
}

export async function listMembers(
  userId: string,
  organizationId: string,
  params: { cursor?: string; limit?: number } = {}
): Promise<{ items: OrganizationMemberDto[]; nextCursor: string | null }> {
  await requireOrgMembership(userId, organizationId);

  const limit = Math.min(Math.max(params.limit ?? DEFAULT_PAGE_LIMIT, 1), MAX_PAGE_LIMIT);

  let rows;
  try {
    rows = await prisma.organizationMember.findMany({
      where: { organizationId },
      take: limit + 1,
      ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: {
        user: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    });
  } catch (error) {
    if (isRecordNotFoundError(error)) {
      throw new BadRequestError("Invalid pagination cursor.");
    }
    throw error;
  }

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? pageRows[pageRows.length - 1]!.id : null;

  return {
    items: pageRows.map((m) => ({
      id: m.id,
      userId: m.userId,
      email: m.user.email,
      name: m.user.name,
      role: m.role,
      status: m.status,
      createdAt: m.createdAt,
    })),
    nextCursor,
  };
}

export async function inviteMember(
  userId: string,
  organizationId: string,
  input: { email: string; role: string }
): Promise<InvitationResult> {
  const actor = await requireOrgMembership(userId, organizationId, ["OWNER", "ADMIN"]);
  assertCanInviteRole(actor.role, input.role);
  const targetRole = input.role;

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  if (!org) {
    throw new NotFoundError("Organization not found.");
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const token = generateInvitationToken();
  const tokenHash = hashInvitationToken(token);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

  const invitation = await prisma.$transaction(async (tx) => {
    await tx.organizationInvitation.deleteMany({
      where: {
        organizationId,
        email: normalizedEmail,
        acceptedAt: null,
      },
    });

    return tx.organizationInvitation.create({
      data: {
        organizationId,
        email: normalizedEmail,
        role: targetRole,
        tokenHash,
        invitedById: userId,
        expiresAt,
      },
    });
  });

  const appUrl = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const acceptUrl = `${appUrl}/invitations/accept?token=${encodeURIComponent(token)}`;

  const emailProvider = getEmailProvider();
  await emailProvider.send({
    to: normalizedEmail,
    subject: `You're invited to join ${org.name} on Gather`,
    text: [
      `You have been invited to join ${org.name} as ${input.role}.`,
      `Accept your invitation: ${acceptUrl}`,
      `This invitation expires on ${expiresAt.toISOString()}.`,
    ].join("\n\n"),
    html: [
      `<p>You have been invited to join <strong>${escapeHtml(org.name)}</strong> as <strong>${escapeHtml(input.role)}</strong>.</p>`,
      `<p><a href="${escapeHtml(acceptUrl)}">Accept invitation</a></p>`,
      `<p>This invitation expires on ${escapeHtml(expiresAt.toISOString())}.</p>`,
    ].join(""),
  });

  return {
    invitationId: invitation.id,
    email: invitation.email,
    role: invitation.role,
    expiresAt: invitation.expiresAt,
  };
}

export async function acceptInvitation(
  userId: string,
  userEmail: string,
  token: string
): Promise<{ organizationId: string; role: OrganizationRole }> {
  const tokenHash = hashInvitationToken(token);
  const invitation = await prisma.organizationInvitation.findUnique({
    where: { tokenHash },
  });

  if (!invitation || invitation.acceptedAt !== null) {
    throw new InvitationInvalidError();
  }

  if (invitation.expiresAt.getTime() <= Date.now()) {
    throw new InvitationExpiredError();
  }

  if (invitation.email.toLowerCase() !== userEmail.trim().toLowerCase()) {
    throw new ForbiddenError("You are not authorized to accept this invitation.");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: invitation.organizationId,
          userId,
        },
      },
    });

    if (existing) {
      throw new ConflictError("User is already a member of this organization");
    }

    const claimed = await tx.organizationInvitation.updateMany({
      where: {
        id: invitation.id,
        acceptedAt: null,
      },
      data: {
        acceptedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      throw new InvitationInvalidError();
    }

    const created = await tx.organizationMember.create({
      data: {
        organizationId: invitation.organizationId,
        userId,
        role: invitation.role,
        status: "ACTIVE",
      },
    });

    return {
      organizationId: created.organizationId,
      role: created.role,
    };
  });
}

export async function updateMember(
  userId: string,
  organizationId: string,
  memberId: string,
  input: { role?: OrganizationRole; status?: OrganizationMemberStatus }
): Promise<OrganizationMemberDto> {
  return prisma.$transaction(
    async (tx) => {
      const actor = await requireOrgMembership(userId, organizationId, ["OWNER", "ADMIN"], tx);

      const target = await tx.organizationMember.findFirst({
        where: {
          id: memberId,
          organizationId,
        },
        include: {
          user: {
            select: {
              email: true,
              name: true,
            },
          },
        },
      });

      if (!target) {
        throw new NotFoundError("Member not found.");
      }

      const ownerCount =
        target.role === "OWNER"
          ? await tx.organizationMember.count({
              where: {
                organizationId,
                role: "OWNER",
                status: "ACTIVE",
              },
            })
          : 1;

      assertCanUpdateMember({
        actorRole: actor.role,
        targetCurrentRole: target.role,
        nextRole: input.role,
        nextStatus: input.status,
        ownerCount,
      });

      const updated = await tx.organizationMember.update({
        where: { id: target.id },
        data: {
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
        },
        include: {
          user: {
            select: {
              email: true,
              name: true,
            },
          },
        },
      });

      return {
        id: updated.id,
        userId: updated.userId,
        email: updated.user.email,
        name: updated.user.name,
        role: updated.role,
        status: updated.status,
        createdAt: updated.createdAt,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export async function removeMember(
  userId: string,
  organizationId: string,
  memberId: string
): Promise<{ deleted: true; id: string }> {
  const actor = await requireOrgMembership(userId, organizationId, ["OWNER", "ADMIN"]);

  const target = await prisma.organizationMember.findFirst({
    where: {
      id: memberId,
      organizationId,
    },
    select: {
      id: true,
      role: true,
    },
  });

  if (!target) {
    throw new NotFoundError("Member not found.");
  }

  assertCanRemoveMember(actor.role, target.role);

  await prisma.organizationMember.delete({
    where: { id: target.id },
  });

  return {
    deleted: true,
    id: target.id,
  };
}
