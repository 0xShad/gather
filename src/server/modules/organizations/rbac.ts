import type {
  InvitationRole,
  OrganizationMemberStatus,
  OrganizationRole,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { BadRequestError, ForbiddenError, NotFoundError } from "./errors";

type OrgDbClient =
  Pick<typeof prisma, "organizationMember"> | Pick<Prisma.TransactionClient, "organizationMember">;

export interface OrgMembershipContext {
  organizationId: string;
  userId: string;
  role: OrganizationRole;
}

/**
 * Verifies that `userId` holds an `ACTIVE` membership in `organizationId`.
 * Returns `404 NOT_FOUND` when not a member (or suspended) so private org
 * existence is never leaked to non-members.
 */
export async function requireOrgMembership(
  userId: string,
  organizationId: string,
  allowedRoles?: readonly OrganizationRole[],
  db: OrgDbClient = prisma
): Promise<OrgMembershipContext> {
  const membership = await db.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId,
      },
    },
    select: {
      organizationId: true,
      userId: true,
      role: true,
      status: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new NotFoundError("Organization not found.");
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new ForbiddenError("You do not have permission to perform this action.");
  }

  return {
    organizationId: membership.organizationId,
    userId: membership.userId,
    role: membership.role,
  };
}

export function canManageOrg(role: OrganizationRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canManageEvents(role: OrganizationRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "ORGANIZER";
}

export function canManageMembers(role: OrganizationRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canCheckInAnyOrgEvent(role: OrganizationRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "ORGANIZER";
}

/**
 * Validates that the actor is permitted to invite the requested role.
 * `OWNER` can never be invited. Only `OWNER` can invite `ADMIN`.
 */
export function assertCanInviteRole(
  actorRole: OrganizationRole,
  targetRole: string
): asserts targetRole is InvitationRole {
  if (!canManageMembers(actorRole)) {
    throw new ForbiddenError("You do not have permission to invite members.");
  }
  if (targetRole === "OWNER") {
    throw new BadRequestError("Cannot invite a member as OWNER.");
  }
  if (targetRole !== "ADMIN" && targetRole !== "ORGANIZER" && targetRole !== "CHECKIN_STAFF") {
    throw new BadRequestError("Invalid invitation role.");
  }
  if (targetRole === "ADMIN" && actorRole !== "OWNER") {
    throw new ForbiddenError("Only an organization OWNER can invite an ADMIN.");
  }
}

export interface MemberMutationPolicyInput {
  actorRole: OrganizationRole;
  targetCurrentRole: OrganizationRole;
  nextRole?: OrganizationRole;
  nextStatus?: OrganizationMemberStatus;
  ownerCount: number;
}

/**
 * Enforces OWNER and ADMIN role-mutation invariants:
 * - Only OWNER or ADMIN can manage members.
 * - Only OWNER can modify an OWNER or ADMIN, or promote anyone to OWNER/ADMIN.
 * - The last OWNER cannot be demoted or suspended.
 */
export function assertCanUpdateMember(input: MemberMutationPolicyInput): void {
  const { actorRole, targetCurrentRole, nextRole, nextStatus, ownerCount } = input;

  if (!canManageMembers(actorRole)) {
    throw new ForbiddenError("You do not have permission to update members.");
  }

  if (actorRole !== "OWNER") {
    if (targetCurrentRole === "OWNER" || targetCurrentRole === "ADMIN") {
      throw new ForbiddenError("Only an organization OWNER can modify an OWNER or ADMIN.");
    }
    if (nextRole === "OWNER" || nextRole === "ADMIN") {
      throw new ForbiddenError(
        "Only an organization OWNER can promote a member to OWNER or ADMIN."
      );
    }
  }

  if (targetCurrentRole === "OWNER") {
    const isDemoting = nextRole !== undefined && nextRole !== "OWNER";
    const isSuspending = nextStatus !== undefined && nextStatus !== "ACTIVE";
    if ((isDemoting || isSuspending) && ownerCount <= 1) {
      throw new BadRequestError("Cannot demote or suspend the last organization OWNER.");
    }
  }
}

/**
 * Enforces member removal invariants:
 * - Only OWNER or ADMIN can remove members.
 * - OWNER cannot be removed.
 * - Only OWNER can remove an ADMIN.
 */
export function assertCanRemoveMember(
  actorRole: OrganizationRole,
  targetCurrentRole: OrganizationRole
): void {
  if (!canManageMembers(actorRole)) {
    throw new ForbiddenError("You do not have permission to remove members.");
  }
  if (targetCurrentRole === "OWNER") {
    throw new ForbiddenError("Organization OWNER cannot be removed.");
  }
  if (targetCurrentRole === "ADMIN" && actorRole !== "OWNER") {
    throw new ForbiddenError("Only an organization OWNER can remove an ADMIN.");
  }
}
