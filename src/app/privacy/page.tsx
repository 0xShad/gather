import type { Metadata } from "next";
import { PublicHeader } from "@/components/layout/public-header";
import { SiteFooter } from "@/components/layout/site-footer";

export const metadata: Metadata = {
  title: "Privacy Policy — Gather",
  description:
    "How Gather collects, encrypts, isolates, and protects your account, event, and QR ticket data.",
};

const SECTIONS = [
  {
    title: "1. Information We Collect",
    body: [
      "We collect only the information required to operate multi-organization event workspaces, issue verifiable QR tickets, and record attendance.",
      "Account information includes your name, email address, and hashed authentication credentials. Organization membership records store your assigned role within each workspace (such as Owner, Admin, or Check-in Staff).",
      "When you register for an event, we store your registration record, ticket status, and check-in timestamps when your pass is scanned at the venue.",
    ],
  },
  {
    title: "2. How We Use Information",
    body: [
      "We use your information to authenticate your session, enforce workspace and event-level permissions, issue event registrations and QR passes, prevent duplicate check-ins, and provide organizers with accurate attendance metrics.",
      "We do not sell personal data or use attendee registration lists for third-party advertising.",
    ],
  },
  {
    title: "3. QR Ticket Security & Encryption",
    body: [
      "Gather QR passes contain an opaque, high-entropy token only — no personally identifiable information or predictable database identifiers are encoded in the QR payload.",
      "Ticket tokens are encrypted at rest using AES-256-GCM and indexed using one-way SHA-256 hashes for fast, duplicate-proof verification. Ticket fetch responses are served with Cache-Control: no-store headers to prevent unintended caching on shared devices.",
    ],
  },
  {
    title: "4. Multi-Tenant Organization Isolation",
    body: [
      "Every organization workspace in Gather is strictly isolated on the server. Memberships, events, registrations, and attendance exports are scoped to the specific organization and verified against server-side role assignments before any data is returned.",
      "Check-in staff can only verify tickets for events to which they have been explicitly assigned.",
    ],
  },
  {
    title: "5. Data Retention & Deletion",
    body: [
      "We retain account, organization, and event attendance records for as long as your account or organization workspace remains active, or as needed to provide the service and comply with legal obligations.",
      "Event organizers may cancel events or manage attendee registrations within their workspace. You may request account deletion or export of your personal information by contacting us.",
    ],
  },
  {
    title: "6. Contact",
    body: [
      "If you have questions about this Privacy Policy, data isolation, or your personal information, please contact the Gather team at privacy@gather.events.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicHeader showScrollProgress />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        <header className="border-b border-[var(--border-hairline)] pb-8">
          <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            Legal · Last updated December 30, 2026
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[var(--ink-primary)] sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Gather is designed around minimal data collection, strict multi-tenant isolation, and
            cryptographic ticket privacy.
          </p>
        </header>

        <div className="mt-10 space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title} className="space-y-3">
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                {section.title}
              </h2>
              <div className="space-y-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {section.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
