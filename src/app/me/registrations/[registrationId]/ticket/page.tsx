"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, OpenNewWindow } from "iconoir-react";
import { QrCodeCard } from "@/components/tickets/qr-code-card";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";
import { getRegistrationTicket, type OwnerTicket } from "@/lib/tickets-client";
import { AuthGate } from "@/lib/use-auth";

function TicketPageContent() {
  const { registrationId } = useParams<{ registrationId: string }>();
  const [ticket, setTicket] = React.useState<OwnerTicket | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    getRegistrationTicket(registrationId, ctrl.signal)
      .then(setTicket)
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setError((err as Error).message || "Failed to load ticket.");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [registrationId]);

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <header className="glass-surface sticky top-0 z-30 border-b border-[var(--border-hairline)]">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/me/registrations"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>My registrations</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <SoundToggle />
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/gather_icon.png"
                alt="Gather"
                width={20}
                height={20}
                className="h-5 w-5 rounded-[5px] object-cover"
              />
              <span className="hidden sm:inline">Gather</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        ) : error || !ticket ? (
          <div className="space-y-4">
            <Alert kind="error">{error ?? "Ticket not found."}</Alert>
            <Link href="/me/registrations" className={buttonClasses("outline", "sm")}>
              Back to My Registrations
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <QrCodeCard ticket={ticket} />
            <div className="flex justify-center">
              <Link
                href={`/events/${ticket.event.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
              >
                <span>View event details</span>
                <OpenNewWindow
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function RegistrationTicketPage() {
  return (
    <AuthGate>
      <TicketPageContent />
    </AuthGate>
  );
}
