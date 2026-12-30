"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Calendar, CheckCircle2, MapPin, ShieldAlert, Ticket as TicketIcon } from "lucide-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { OwnerTicket, TicketStatus } from "@/lib/tickets-client";

const statusBadgeConfig: Record<
  TicketStatus,
  { label: string; tone: "emerald" | "slate" | "red" }
> = {
  ACTIVE: { label: "ACTIVE", tone: "emerald" },
  USED: { label: "USED", tone: "slate" },
  REVOKED: { label: "REVOKED", tone: "red" },
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const cfg = statusBadgeConfig[status] ?? { label: status, tone: "slate" as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function QrCodeCard({ ticket }: { ticket: OwnerTicket }) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [qrError, setQrError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;

    if (!ticket.qrToken || ticket.status !== "ACTIVE") {
      setQrDataUrl(null);
      setQrError(null);
      return;
    }

    QRCode.toDataURL(ticket.qrToken, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (!active) return;
        setQrDataUrl(url);
        setQrError(null);
      })
      .catch(() => {
        if (!active) return;
        setQrDataUrl(null);
        setQrError("Unable to render QR code image. Please refresh the page.");
      });

    return () => {
      active = false;
    };
  }, [ticket.qrToken, ticket.status]);

  const isActive = ticket.status === "ACTIVE" && ticket.qrToken !== null;

  return (
    <Card className="overflow-hidden border-slate-200 shadow-sm">
      <CardHeader className="border-b border-slate-100 bg-slate-50/70">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-700">
              Event Ticket
            </p>
            <CardTitle className="mt-1 text-xl font-bold text-slate-900">
              {ticket.event.title}
            </CardTitle>
          </div>
          <TicketStatusBadge status={ticket.status} />
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {isActive ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6">
            {qrError ? (
              <Alert kind="error">{qrError}</Alert>
            ) : qrDataUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${ticket.event.title}`}
                  width={280}
                  height={280}
                  className="h-64 w-64 rounded-lg border border-slate-100 bg-white p-2 sm:h-72 sm:w-72"
                />
                <p className="mt-3 text-center text-xs text-slate-500">
                  Present this QR code to event staff at check-in.
                </p>
              </>
            ) : (
              <Skeleton className="h-64 w-64 rounded-lg sm:h-72 sm:w-72" />
            )}
          </div>
        ) : ticket.status === "USED" ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-800"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900">Ticket Already Used</p>
              <p className="mt-0.5 text-sm text-slate-600">
                This ticket has already been checked in. The QR code is no longer active.
              </p>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Ticket Revoked</p>
              <p className="mt-0.5 text-sm text-red-800">
                This ticket has been revoked by the organizer and cannot be used for entry.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-slate-100 pt-4 text-sm text-slate-700">
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-900">Event Time</p>
              <p className="text-slate-600">
                <TimezoneDate iso={ticket.event.startsAt} /> –{" "}
                <TimezoneDate iso={ticket.event.endsAt} />
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-900">{ticket.event.venueName}</p>
              {ticket.event.venueAddress ? (
                <p className="text-slate-600">{ticket.event.venueAddress}</p>
              ) : null}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <TicketIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-slate-900">Issued</p>
              <p className="text-slate-600">
                <TimezoneDate iso={ticket.issuedAt} />
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
