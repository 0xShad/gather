import { OrganizationMemberStatus, OrganizationRole, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_USERS = [
  {
    id: "demo-user-owner",
    email: "owner@gather.demo",
    name: "Demo Owner",
    role: OrganizationRole.OWNER,
  },
  {
    id: "demo-user-organizer",
    email: "organizer@gather.demo",
    name: "Demo Organizer",
    role: OrganizationRole.ORGANIZER,
  },
  {
    id: "demo-user-staff",
    email: "staff@gather.demo",
    name: "Demo Check-in Staff",
    role: OrganizationRole.CHECKIN_STAFF,
  },
  {
    id: "demo-user-attendee",
    email: "attendee@gather.demo",
    name: "Demo Attendee",
    role: null,
  },
] as const;

async function main() {
  const organization = await prisma.organization.upsert({
    where: { slug: "gather-demo-org" },
    update: {
      name: "Gather Demo Organization",
      description: "Non-PII demo organization for local development and testing.",
    },
    create: {
      name: "Gather Demo Organization",
      slug: "gather-demo-org",
      description: "Non-PII demo organization for local development and testing.",
    },
  });

  for (const demoUser of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: demoUser.email },
      update: {
        name: demoUser.name,
        emailVerified: true,
      },
      create: {
        id: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
        emailVerified: true,
      },
    });

    if (demoUser.role) {
      await prisma.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: organization.id,
            userId: user.id,
          },
        },
        update: {
          role: demoUser.role,
          status: OrganizationMemberStatus.ACTIVE,
        },
        create: {
          organizationId: organization.id,
          userId: user.id,
          role: demoUser.role,
          status: OrganizationMemberStatus.ACTIVE,
        },
      });
    }
  }

  console.log("Seed completed: demo organization and demo users are up to date.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
