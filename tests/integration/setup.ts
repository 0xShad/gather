import { randomUUID } from "crypto";
import type { OrganizationRole, PrismaClient, User } from "@prisma/client";
import { resetEnvCacheForTests } from "@/server/env";

const isIntegrationRun = process.env.GATHER_INTEGRATION_TESTS === "true";
const rawTestDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
const rawDatabaseUrl = process.env.DATABASE_URL?.trim();
const rawTestDirectUrl = process.env.TEST_DIRECT_URL?.trim();

if (isIntegrationRun && rawTestDatabaseUrl) {
  if (
    rawDatabaseUrl &&
    rawDatabaseUrl === rawTestDatabaseUrl &&
    process.env.ALLOW_SAME_DB !== "true"
  ) {
    throw new Error(
      "Refusing to run integration tests: TEST_DATABASE_URL equals DATABASE_URL. Set ALLOW_SAME_DB=true to override."
    );
  }

  // Point Prisma and server modules at the Neon test branch before any dynamic imports.
  process.env.DATABASE_URL = rawTestDatabaseUrl;
  if (rawTestDirectUrl) {
    process.env.DIRECT_URL = rawTestDirectUrl;
  }
  resetEnvCacheForTests();
}

export const hasTestDatabase = isIntegrationRun && Boolean(rawTestDatabaseUrl);

export function assertTestDatabaseConfigured(): void {
  if (!process.env.TEST_DATABASE_URL?.trim()) {
    throw new Error("TEST_DATABASE_URL is required to run integration tests.");
  }
  if (!process.env.TICKET_ENCRYPTION_KEY?.trim()) {
    throw new Error("TICKET_ENCRYPTION_KEY is required to run integration tests.");
  }
}

export async function getTestPrisma(): Promise<PrismaClient> {
  const { prisma } = await import("@/server/db/prisma");
  return prisma;
}

export async function disconnectTestPrisma(): Promise<void> {
  if (!hasTestDatabase) {
    return;
  }
  const prisma = await getTestPrisma();
  await prisma.$disconnect();
}

export interface IntegrationRunContext {
  prefix: string;
  createUser: (label: string, name?: string) => Promise<User>;
  createOrg: (
    ownerUserId: string,
    label: string
  ) => Promise<{ id: string; name: string; slug: string }>;
  addOrgMember: (organizationId: string, userId: string, role: OrganizationRole) => Promise<void>;
  cleanup: () => Promise<void>;
}

export function createIntegrationRunContext(): IntegrationRunContext {
  const prefix = `it-${randomUUID().slice(0, 8)}`;
  const userIds: string[] = [];
  const orgIds: string[] = [];

  return {
    prefix,

    async createUser(label: string, name?: string): Promise<User> {
      const prisma = await getTestPrisma();
      const id = randomUUID();
      const suffix = randomUUID().slice(0, 6);
      const user = await prisma.user.create({
        data: {
          id,
          name: name ?? `${label} ${suffix}`,
          email: `${prefix}-${label}-${suffix}@gather.test`,
          emailVerified: true,
        },
      });
      userIds.push(user.id);
      return user;
    },

    async createOrg(ownerUserId: string, label: string) {
      const { createOrganization } = await import("@/server/modules/organizations/service");
      const suffix = randomUUID().slice(0, 6);
      const org = await createOrganization(ownerUserId, {
        name: `${prefix} ${label}`,
        slug: `${prefix}-${label}-${suffix}`.toLowerCase(),
      });
      orgIds.push(org.id);
      return org;
    },

    async addOrgMember(organizationId: string, userId: string, role: OrganizationRole) {
      const prisma = await getTestPrisma();
      await prisma.organizationMember.create({
        data: {
          organizationId,
          userId,
          role,
          status: "ACTIVE",
        },
      });
    },

    async cleanup(): Promise<void> {
      if (!hasTestDatabase) {
        return;
      }
      const prisma = await getTestPrisma();

      if (orgIds.length > 0 || userIds.length > 0) {
        await prisma.auditLog.deleteMany({
          where: {
            OR: [
              ...(orgIds.length > 0 ? [{ organizationId: { in: orgIds } }] : []),
              ...(userIds.length > 0 ? [{ actorUserId: { in: userIds } }] : []),
            ],
          },
        });
      }

      if (orgIds.length > 0) {
        await prisma.organization.deleteMany({
          where: { id: { in: orgIds } },
        });
      }

      if (userIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: userIds } },
        });
      }
    },
  };
}
