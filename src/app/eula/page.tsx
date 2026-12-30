import type { Metadata } from "next";
import { PublicHeader } from "@/components/layout/public-header";
import { SiteFooter } from "@/components/layout/site-footer";

export const metadata: Metadata = {
  title: "End User License Agreement (EULA) — Gather",
  description:
    "Terms governing your access to and use of Gather event operations, ticketing, and attendance software.",
};

const SECTIONS = [
  {
    title: "1. License Grant",
    body: [
      "Subject to your compliance with this End User License Agreement (EULA), Gather grants you a limited, non-exclusive, non-transferable, revocable license to access and use the Gather web application and related services for legitimate event management, ticket registration, and attendance verification.",
    ],
  },
  {
    title: "2. Permitted Use & Account Responsibility",
    body: [
      "You are responsible for maintaining the confidentiality of your account credentials and for all activity that occurs under your account. You agree to provide accurate registration details and to notify us promptly of any unauthorized access.",
    ],
  },
  {
    title: "3. Organization & Event Organizer Responsibilities",
    body: [
      "Workspace owners and administrators are solely responsible for the accuracy of their published event details, venue capacity settings, staff role assignments, and compliance with applicable local laws and event safety regulations.",
      "Organizers must handle exported attendee lists and check-in records responsibly and in accordance with applicable privacy obligations.",
    ],
  },
  {
    title: "4. Prohibited Conduct",
    body: [
      "You agree not to: (a) forge, duplicate, tamper with, or reverse-engineer QR ticket tokens or cryptographic signatures; (b) perform automated scraping, credential stuffing, or load generation against production endpoints without written authorization; (c) attempt to bypass organization isolation, role-based access controls, or server-side capacity limits; or (d) use Gather to host unlawful or fraudulent events.",
    ],
  },
  {
    title: "5. Intellectual Property",
    body: [
      "Gather, including its software architecture, user interface design, brand marks, and documentation, remains the exclusive property of Gather and its licensors. Event content and organization data created by you remain yours.",
    ],
  },
  {
    title: "6. Disclaimers & Limitation of Liability",
    body: [
      "Gather is provided on an “as is” and “as available” basis without warranties of any kind, whether express or implied. To the maximum extent permitted by law, Gather shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of data, revenue, or event attendance arising from your use of the service.",
    ],
  },
  {
    title: "7. Termination",
    body: [
      "We may suspend or terminate your access to Gather immediately if you breach this EULA or compromise the security or integrity of the platform. Upon termination, your right to use the service ceases immediately.",
    ],
  },
  {
    title: "8. Governing Law",
    body: [
      "This EULA is governed by and construed in accordance with applicable laws, without regard to conflict-of-law principles. Any disputes arising under this agreement shall be resolved in the competent courts of the governing jurisdiction.",
    ],
  },
];

export default function EulaPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicHeader showScrollProgress />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        <header className="border-b border-[var(--border-hairline)] pb-8">
          <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            Legal · Last updated December 30, 2026
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-[var(--ink-primary)] sm:text-4xl">
            End User License Agreement
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Please read this End User License Agreement carefully before using Gather workspaces,
            event pages, or QR check-in tools.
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
