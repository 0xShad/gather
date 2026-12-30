"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { QrCodeCard } from "@/components/tickets/qr-code-card";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/me/registrations"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            My registrations
          </Link>
          <Link href="/" className="text-sm font-semibold text-indigo-700">
            Gather
          </Link>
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
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                View event details
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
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
