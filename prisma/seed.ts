import fs from "node:fs";
import path from "node:path";
import {
  EventStatus,
  EventVisibility,
  OrganizationMemberStatus,
  OrganizationRole,
  PrismaClient,
  RegistrationStatus,
  TicketStatus,
} from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import {
  encryptTicketToken,
  generateOpaqueTicketToken,
  hashTicketToken,
} from "../src/server/modules/tickets/crypto";

const DEMO_PASSWORD = "GatherDemo!2026";
const DEMO_ORG_SLUG = "gather-demo-org";
const EXTRA_OWNER_EMAIL = "supershad77@gmail.com";
const FALLBACK_DEV_TICKET_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function loadEnvFileIfPresent(filename: string): void {
  const filePath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(filePath)) {
    return;
  }

  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

// `tsx prisma/seed.ts` does not auto-load `.env` files, so load `.env.local` and `.env` safely.
loadEnvFileIfPresent(".env.local");
loadEnvFileIfPresent(".env");

const prisma = new PrismaClient();

interface SeedUserDef {
  id: string;
  email: string;
  name: string;
  role: OrganizationRole | null;
  hasCredentialAccount: boolean;
}

const CORE_DEMO_USERS: readonly SeedUserDef[] = [
  {
    id: "demo-user-owner",
    email: "owner@gather.demo",
    name: "Maya Lin",
    role: OrganizationRole.OWNER,
    hasCredentialAccount: true,
  },
  {
    id: "demo-user-organizer",
    email: "organizer@gather.demo",
    name: "Liam Torres",
    role: OrganizationRole.ORGANIZER,
    hasCredentialAccount: true,
  },
  {
    id: "demo-user-staff",
    email: "staff@gather.demo",
    name: "Chloe Park",
    role: OrganizationRole.CHECKIN_STAFF,
    hasCredentialAccount: true,
  },
  {
    id: "demo-user-attendee",
    email: "attendee@gather.demo",
    name: "Noah Patel",
    role: null,
    hasCredentialAccount: true,
  },
];

const EXTRA_ATTENDEE_USERS: readonly SeedUserDef[] = [
  {
    id: "demo-user-ava-chen",
    email: "ava.chen@gather.demo",
    name: "Ava Chen",
    role: null,
    hasCredentialAccount: false,
  },
  {
    id: "demo-user-lucas-wright",
    email: "lucas.wright@gather.demo",
    name: "Lucas Wright",
    role: null,
    hasCredentialAccount: false,
  },
  {
    id: "demo-user-sofia-kim",
    email: "sofia.kim@gather.demo",
    name: "Sofia Kim",
    role: null,
    hasCredentialAccount: false,
  },
  {
    id: "demo-user-ethan-brooks",
    email: "ethan.brooks@gather.demo",
    name: "Ethan Brooks",
    role: null,
    hasCredentialAccount: false,
  },
  {
    id: "demo-user-zara-ali",
    email: "zara.ali@gather.demo",
    name: "Zara Ali",
    role: null,
    hasCredentialAccount: false,
  },
  {
    id: "demo-user-oliver-grant",
    email: "oliver.grant@gather.demo",
    name: "Oliver Grant",
    role: null,
    hasCredentialAccount: false,
  },
];

const ALL_DEMO_USERS: readonly SeedUserDef[] = [...CORE_DEMO_USERS, ...EXTRA_ATTENDEE_USERS];

const REFERRAL_SOURCES = [
  "Friend or colleague",
  "Social media",
  "Community or newsletter",
  "Search engine",
  "Event organizer",
] as const;

const GUEST_PROFILES = [
  { name: "Elena Rostova", email: "elena.rostova@example.com" },
  { name: "Marcus Vance", email: "marcus.vance@example.com" },
  { name: "Priya Nair", email: "priya.nair@example.com" },
  { name: "Julian Mercer", email: "julian.mercer@example.com" },
  { name: "Hannah Sato", email: "hannah.sato@example.com" },
  { name: "Devon Gallagher", email: "devon.gallagher@example.com" },
  { name: "Camila Ortega", email: "camila.ortega@example.com" },
  { name: "Theo Lindqvist", email: "theo.lindqvist@example.com" },
  { name: "Nadia Kowalski", email: "nadia.kowalski@example.com" },
  { name: "Victor Okafor", email: "victor.okafor@example.com" },
  { name: "Claire Beaumont", email: "claire.beaumont@example.com" },
  { name: "Samir Haddad", email: "samir.haddad@example.com" },
  { name: "Grace Holloway", email: "grace.holloway@example.com" },
  { name: "Owen Takahashi", email: "owen.takahashi@example.com" },
  { name: "Mila Petrov", email: "mila.petrov@example.com" },
  { name: "Rafael Costa", email: "rafael.costa@example.com" },
  { name: "Tessa McAllister", email: "tessa.mcallister@example.com" },
  { name: "Kieran Walsh", email: "kieran.walsh@example.com" },
] as const;

function pick<T>(items: readonly T[], index: number, fallback: T): T {
  return items[index % items.length] ?? fallback;
}

function daysOffset(now: Date, days: number, hour = 10, minute = 0): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, hour, minute, 0, 0)
  );
}

function hoursOffset(now: Date, hours: number): Date {
  return new Date(now.getTime() + hours * 60 * 60 * 1000);
}

interface SeedEventDef {
  id: string;
  slug: string;
  title: string;
  description: string;
  venueName: string;
  venueAddress: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  status: EventStatus;
  visibility: EventVisibility;
  assignStaff: boolean;
  totalRegistrations: number;
  accountCount: number;
  checkInCount: number;
  revokedCount: number;
  canceledCount: number;
}

function buildEventDefinitions(now: Date): SeedEventDef[] {
  return [
    {
      id: "11111111-1111-4111-8111-111111111101",
      slug: "design-systems-summit",
      title: "Design Systems Summit",
      description:
        "A full-day gathering for design engineers, product designers, and platform teams building multi-brand component libraries and accessible UI primitives.",
      venueName: "SOMA Design Pavilion, San Francisco",
      venueAddress: "540 Howard St, San Francisco, CA 94105",
      startsAt: daysOffset(now, 2, 16, 0),
      endsAt: daysOffset(now, 2, 23, 0),
      capacity: 80,
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      assignStaff: true,
      totalRegistrations: 18,
      accountCount: 8,
      checkInCount: 12,
      revokedCount: 1,
      canceledCount: 1,
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      slug: "nextjs-perf-workshop",
      title: "Next.js Performance Workshop",
      description:
        "Hands-on clinic covering App Router streaming, React Server Components caching, bundle profiling, and edge-to-database latency budgets.",
      venueName: "Pier 27 Studio B",
      venueAddress: "Pier 27 The Embarcadero, San Francisco, CA 94111",
      startsAt: hoursOffset(now, -2),
      endsAt: hoursOffset(now, 4),
      capacity: 50,
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      assignStaff: true,
      totalRegistrations: 16,
      accountCount: 7,
      checkInCount: 13,
      revokedCount: 1,
      canceledCount: 0,
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      slug: "founders-fireside-night",
      title: "Founders Fireside Night",
      description:
        "An invite-only evening conversation with technical founders on early distribution, developer tooling economics, and resilient product teams.",
      venueName: "The Foundry Loft",
      venueAddress: "1425 Folsom St, San Francisco, CA 94103",
      startsAt: daysOffset(now, 6, 18, 30),
      endsAt: daysOffset(now, 6, 21, 30),
      capacity: 40,
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.UNLISTED,
      assignStaff: true,
      totalRegistrations: 10,
      accountCount: 5,
      checkInCount: 4,
      revokedCount: 0,
      canceledCount: 1,
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      slug: "ai-builders-meetup",
      title: "AI Builders Meetup",
      description:
        "Lightning talks and live demos on evaluation harnesses, structured tool calling, and production inference architectures.",
      venueName: "Mission Hall",
      venueAddress: "2180 Mission St, San Francisco, CA 94110",
      startsAt: daysOffset(now, -5, 18, 0),
      endsAt: daysOffset(now, -5, 21, 0),
      capacity: 60,
      status: EventStatus.COMPLETED,
      visibility: EventVisibility.PUBLIC,
      assignStaff: false,
      totalRegistrations: 12,
      accountCount: 6,
      checkInCount: 10,
      revokedCount: 0,
      canceledCount: 0,
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      slug: "spring-hackathon-kickoff",
      title: "Spring Hackathon Kickoff",
      description:
        "Weekend build sprint kickoff with team matching, API partner briefings, and mentor office hours.",
      venueName: "Civic Tech Center",
      venueAddress: "1155 Market St, San Francisco, CA 94103",
      startsAt: daysOffset(now, 14, 17, 0),
      endsAt: daysOffset(now, 14, 21, 0),
      capacity: 120,
      status: EventStatus.PUBLISHED,
      visibility: EventVisibility.PUBLIC,
      assignStaff: true,
      totalRegistrations: 6,
      accountCount: 4,
      checkInCount: 0,
      revokedCount: 0,
      canceledCount: 0,
    },
    {
      id: "11111111-1111-4111-8111-111111111106",
      slug: "q3-product-keynote-draft",
      title: "Q3 Product Keynote",
      description:
        "Flagship quarterly roadmap reveal, live customer showcase, and interactive product stations.",
      venueName: "Main Auditorium",
      venueAddress: "747 Howard St, San Francisco, CA 94103",
      startsAt: daysOffset(now, 25, 17, 0),
      endsAt: daysOffset(now, 25, 20, 0),
      capacity: 200,
      status: EventStatus.DRAFT,
      visibility: EventVisibility.PUBLIC,
      assignStaff: false,
      totalRegistrations: 0,
      accountCount: 0,
      checkInCount: 0,
      revokedCount: 0,
      canceledCount: 0,
    },
  ];
}

function buildEncryptedTicket(ticketKeyHex: string): {
  tokenHash: string;
  encryptedToken: string;
} {
  const rawToken = generateOpaqueTicketToken();
  return {
    tokenHash: hashTicketToken(rawToken),
    encryptedToken: encryptTicketToken(rawToken, ticketKeyHex),
  };
}

async function main() {
  const now = new Date();
  const ticketKeyHex = process.env.TICKET_ENCRYPTION_KEY?.trim() || FALLBACK_DEV_TICKET_KEY;
  if (!process.env.TICKET_ENCRYPTION_KEY?.trim()) {
    console.warn(
      "[seed] TICKET_ENCRYPTION_KEY not found in environment; using fallback dev key for demo tickets."
    );
  }

  // 1. Upsert Demo Organization
  const organization = await prisma.organization.upsert({
    where: { slug: DEMO_ORG_SLUG },
    update: {
      name: "Gather Live Studio",
      description:
        "Product launches, developer summits, and community workshops powered by Gather.",
    },
    create: {
      name: "Gather Live Studio",
      slug: DEMO_ORG_SLUG,
      description:
        "Product launches, developer summits, and community workshops powered by Gather.",
    },
  });

  // 2. Hash demo password once using Better Auth's hashPassword
  const hashedPassword = await hashPassword(DEMO_PASSWORD);

  // 3. Upsert all 10 demo users, memberships, and Better Auth credential accounts
  const userMap = new Map<string, { id: string; email: string; name: string }>();

  for (const demoUser of ALL_DEMO_USERS) {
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
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    userMap.set(demoUser.email, user);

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

    if (demoUser.hasCredentialAccount) {
      const existingAccount = await prisma.account.findFirst({
        where: {
          userId: user.id,
          providerId: "credential",
        },
        select: { id: true },
      });

      if (existingAccount) {
        await prisma.account.update({
          where: { id: existingAccount.id },
          data: {
            accountId: user.id,
            password: hashedPassword,
          },
        });
      } else {
        await prisma.account.create({
          data: {
            id: `demo-account-${user.id}`,
            accountId: user.id,
            providerId: "credential",
            userId: user.id,
            password: hashedPassword,
          },
        });
      }
    }
  }

  // Ensure existing personal owner account (if present) is an ACTIVE OWNER of the demo org
  const existingExtraOwner = await prisma.user.findUnique({
    where: { email: EXTRA_OWNER_EMAIL },
    select: { id: true },
  });
  if (existingExtraOwner) {
    await prisma.organizationMember.upsert({
      where: {
        organizationId_userId: {
          organizationId: organization.id,
          userId: existingExtraOwner.id,
        },
      },
      update: {
        role: OrganizationRole.OWNER,
        status: OrganizationMemberStatus.ACTIVE,
      },
      create: {
        organizationId: organization.id,
        userId: existingExtraOwner.id,
        role: OrganizationRole.OWNER,
        status: OrganizationMemberStatus.ACTIVE,
      },
    });
  }

  const ownerUser = userMap.get("owner@gather.demo");
  const organizerUser = userMap.get("organizer@gather.demo");
  const staffUser = userMap.get("staff@gather.demo");
  if (!ownerUser || !organizerUser || !staffUser) {
    throw new Error("Core demo users failed to upsert.");
  }

  const attendeePool = [
    userMap.get("attendee@gather.demo"),
    ...EXTRA_ATTENDEE_USERS.map((u) => userMap.get(u.email)),
    organizerUser,
    staffUser,
    ownerUser,
  ].filter((u): u is { id: string; email: string; name: string } => Boolean(u));

  // 4. Upsert 6 Rich Events + EventStaff assignments
  const eventDefs = buildEventDefinitions(now);
  const seededEvents: Array<{ def: SeedEventDef; id: string }> = [];

  for (const def of eventDefs) {
    const event = await prisma.event.upsert({
      where: {
        organizationId_slug: {
          organizationId: organization.id,
          slug: def.slug,
        },
      },
      update: {
        title: def.title,
        description: def.description,
        venueName: def.venueName,
        venueAddress: def.venueAddress,
        startsAt: def.startsAt,
        endsAt: def.endsAt,
        capacity: def.capacity,
        status: def.status,
        visibility: def.visibility,
      },
      create: {
        id: def.id,
        organizationId: organization.id,
        createdById: ownerUser.id,
        title: def.title,
        slug: def.slug,
        description: def.description,
        venueName: def.venueName,
        venueAddress: def.venueAddress,
        startsAt: def.startsAt,
        endsAt: def.endsAt,
        capacity: def.capacity,
        status: def.status,
        visibility: def.visibility,
      },
      select: { id: true },
    });

    seededEvents.push({ def, id: event.id });

    if (def.assignStaff) {
      await prisma.eventStaff.upsert({
        where: {
          eventId_userId: {
            eventId: event.id,
            userId: staffUser.id,
          },
        },
        update: {
          assignedById: ownerUser.id,
        },
        create: {
          eventId: event.id,
          userId: staffUser.id,
          assignedById: ownerUser.id,
        },
      });
    }
  }

  // 5. Idempotently seed ~62 Registrations, Encrypted QR Tickets, and ~39 Check-Ins
  let createdRegistrations = 0;
  let createdCheckIns = 0;

  for (let eventIdx = 0; eventIdx < seededEvents.length; eventIdx += 1) {
    const entry = seededEvents[eventIdx];
    if (!entry) {
      continue;
    }

    const { def, id: eventId } = entry;
    const checkInThreshold = def.checkInCount;
    const revokedThreshold = def.checkInCount + def.revokedCount;
    const canceledThreshold = revokedThreshold + def.canceledCount;

    for (let idx = 0; idx < def.totalRegistrations; idx += 1) {
      const isAccount = idx < def.accountCount;
      const isCheckedIn = idx < checkInThreshold;
      const isRevoked = !isCheckedIn && idx < revokedThreshold;
      const isCanceled = !isCheckedIn && !isRevoked && idx < canceledThreshold;

      const registrationStatus = isCanceled
        ? RegistrationStatus.CANCELED
        : RegistrationStatus.REGISTERED;
      const ticketStatus = isCheckedIn
        ? TicketStatus.USED
        : isRevoked || isCanceled
          ? TicketStatus.REVOKED
          : TicketStatus.ACTIVE;

      // Spread registeredAt across the last 14 days (0..13 days ago)
      const regDaysAgo = (idx * 3 + eventIdx * 2) % 14;
      const registeredAt = daysOffset(now, -regDaysAgo, 9 + (idx % 9), (idx * 17) % 60);

      // Spread checkedInAt across the last 14 days, always >= registeredAt
      const checkInDaysAgo = Math.max(0, Math.min(regDaysAgo, (idx + eventIdx) % 14));
      let checkedInAt = daysOffset(now, -checkInDaysAgo, 11 + (idx % 8), (idx * 13) % 60);
      if (checkedInAt < registeredAt) {
        checkedInAt = new Date(registeredAt.getTime() + 45 * 60 * 1000);
      }

      const referralSource = pick(REFERRAL_SOURCES, idx + eventIdx, REFERRAL_SOURCES[0]);

      let attendeeUserId: string | null = null;
      let guestName: string | null = null;
      let guestEmail: string | null = null;

      if (isAccount) {
        const accountUser = attendeePool[idx % attendeePool.length];
        if (!accountUser) {
          continue;
        }
        attendeeUserId = accountUser.id;
      } else {
        const guestOffset = idx - def.accountCount;
        const guest = pick(GUEST_PROFILES, guestOffset + eventIdx * 3, GUEST_PROFILES[0]);
        guestName = guest.name;
        const [localPart, domainPart] = guest.email.split("@");
        guestEmail = `${localPart}+${def.slug.slice(0, 6)}-${guestOffset + 1}@${domainPart ?? "example.com"}`;
      }

      const existingRegistration = attendeeUserId
        ? await prisma.registration.findUnique({
            where: {
              eventId_attendeeUserId: {
                eventId,
                attendeeUserId,
              },
            },
            select: { id: true },
          })
        : guestEmail
          ? await prisma.registration.findUnique({
              where: {
                eventId_guestEmail: {
                  eventId,
                  guestEmail,
                },
              },
              select: { id: true },
            })
          : null;

      if (existingRegistration) {
        continue;
      }

      const { tokenHash, encryptedToken } = buildEncryptedTicket(ticketKeyHex);

      const created = await prisma.registration.create({
        data: {
          eventId,
          attendeeUserId,
          guestName,
          guestEmail,
          referralSource,
          status: registrationStatus,
          registeredAt,
          ticket: {
            create: {
              tokenHash,
              encryptedToken,
              status: ticketStatus,
              issuedAt: registeredAt,
            },
          },
        },
        select: {
          id: true,
          ticket: {
            select: { id: true },
          },
        },
      });

      createdRegistrations += 1;

      if (isCheckedIn && created.ticket) {
        const scanner = idx % 3 === 0 ? ownerUser : staffUser;
        await prisma.checkIn.create({
          data: {
            ticketId: created.ticket.id,
            eventId,
            checkedInById: scanner.id,
            checkedInAt,
            scannerDeviceId: idx % 2 === 0 ? "gate-ios-01" : "gate-web-02",
          },
        });
        createdCheckIns += 1;
      }
    }
  }

  // 6. Idempotently seed ~15 Audit Log entries across the last 7 days
  const existingAuditCount = await prisma.auditLog.count({
    where: { organizationId: organization.id },
  });

  let createdAuditLogs = 0;
  if (existingAuditCount < 10) {
    const firstEventId = seededEvents[0]?.id ?? null;
    const secondEventId = seededEvents[1]?.id ?? null;
    const thirdEventId = seededEvents[2]?.id ?? null;

    const auditEntries = [
      {
        action: "event.created",
        actorUserId: ownerUser.id,
        eventId: firstEventId,
        targetType: "Event",
        targetId: firstEventId,
        daysAgo: 7,
        metadata: { slug: "design-systems-summit" },
      },
      {
        action: "event.published",
        actorUserId: ownerUser.id,
        eventId: firstEventId,
        targetType: "Event",
        targetId: firstEventId,
        daysAgo: 6,
        metadata: { visibility: "PUBLIC" },
      },
      {
        action: "staff.assigned",
        actorUserId: ownerUser.id,
        eventId: firstEventId,
        targetType: "EventStaff",
        targetId: staffUser.id,
        daysAgo: 6,
        metadata: { role: "CHECKIN_STAFF" },
      },
      {
        action: "member.invited",
        actorUserId: ownerUser.id,
        eventId: null,
        targetType: "OrganizationMember",
        targetId: organizerUser.id,
        daysAgo: 5,
        metadata: { role: "ORGANIZER" },
      },
      {
        action: "event.created",
        actorUserId: organizerUser.id,
        eventId: secondEventId,
        targetType: "Event",
        targetId: secondEventId,
        daysAgo: 5,
        metadata: { slug: "nextjs-perf-workshop" },
      },
      {
        action: "event.published",
        actorUserId: organizerUser.id,
        eventId: secondEventId,
        targetType: "Event",
        targetId: secondEventId,
        daysAgo: 4,
        metadata: { visibility: "PUBLIC" },
      },
      {
        action: "staff.assigned",
        actorUserId: ownerUser.id,
        eventId: secondEventId,
        targetType: "EventStaff",
        targetId: staffUser.id,
        daysAgo: 4,
        metadata: { role: "CHECKIN_STAFF" },
      },
      {
        action: "registration.guest_created",
        actorUserId: null,
        eventId: firstEventId,
        targetType: "Registration",
        targetId: null,
        daysAgo: 3,
        metadata: { referralSource: "Friend or colleague" },
      },
      {
        action: "event.published",
        actorUserId: ownerUser.id,
        eventId: thirdEventId,
        targetType: "Event",
        targetId: thirdEventId,
        daysAgo: 3,
        metadata: { visibility: "UNLISTED" },
      },
      {
        action: "ticket.checked_in",
        actorUserId: staffUser.id,
        eventId: secondEventId,
        targetType: "Ticket",
        targetId: null,
        daysAgo: 2,
        metadata: { scannerDeviceId: "gate-ios-01" },
      },
      {
        action: "ticket.revoked",
        actorUserId: organizerUser.id,
        eventId: firstEventId,
        targetType: "Ticket",
        targetId: null,
        daysAgo: 2,
        metadata: { reason: "Duplicate guest request" },
      },
      {
        action: "registration.guest_created",
        actorUserId: null,
        eventId: secondEventId,
        targetType: "Registration",
        targetId: null,
        daysAgo: 1,
        metadata: { referralSource: "Community or newsletter" },
      },
      {
        action: "ticket.checked_in",
        actorUserId: staffUser.id,
        eventId: secondEventId,
        targetType: "Ticket",
        targetId: null,
        daysAgo: 1,
        metadata: { scannerDeviceId: "gate-web-02" },
      },
      {
        action: "ticket.revoked",
        actorUserId: ownerUser.id,
        eventId: secondEventId,
        targetType: "Ticket",
        targetId: null,
        daysAgo: 0,
        metadata: { reason: "Attendee requested cancellation" },
      },
      {
        action: "ticket.checked_in",
        actorUserId: staffUser.id,
        eventId: secondEventId,
        targetType: "Ticket",
        targetId: null,
        daysAgo: 0,
        metadata: { scannerDeviceId: "gate-ios-01" },
      },
    ];

    for (let i = 0; i < auditEntries.length; i += 1) {
      const item = auditEntries[i];
      if (!item) {
        continue;
      }
      await prisma.auditLog.create({
        data: {
          organizationId: organization.id,
          eventId: item.eventId,
          actorUserId: item.actorUserId,
          action: item.action,
          targetType: item.targetType,
          targetId: item.targetId,
          metadata: item.metadata,
          createdAt: daysOffset(now, -item.daysAgo, 10 + (i % 8), (i * 11) % 60),
        },
      });
      createdAuditLogs += 1;
    }
  }

  // 7. Print clean summary
  const [totalEvents, totalRegistrations, totalCheckIns] = await Promise.all([
    prisma.event.count({ where: { organizationId: organization.id } }),
    prisma.registration.count({ where: { event: { organizationId: organization.id } } }),
    prisma.checkIn.count({ where: { event: { organizationId: organization.id } } }),
  ]);

  console.log("=== Gather Demo Seed Complete ===");
  console.log(`Organization : ${organization.name} (${organization.slug})`);
  console.log(`Demo Login   : owner@gather.demo`);
  console.log(`Demo Password: ${DEMO_PASSWORD}`);
  console.log(`Other Logins : organizer@gather.demo, staff@gather.demo, attendee@gather.demo`);
  console.log(`Events       : ${totalEvents} total (${seededEvents.length} upserted)`);
  console.log(`Registrations: ${totalRegistrations} total (${createdRegistrations} newly created)`);
  console.log(`Check-Ins    : ${totalCheckIns} total (${createdCheckIns} newly created)`);
  console.log(`Audit Logs   : ${createdAuditLogs} newly created`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
