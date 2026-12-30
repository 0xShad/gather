"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Calendar, CheckCircle, MapPin, QrCode, ShieldAlert } from "iconoir-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Badge, type SemanticStatus } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { OwnerTicket, TicketStatus } from "@/lib/tickets-client";

const statusBadgeConfig: Record<TicketStatus, { label: string; tone: SemanticStatus }> = {
  ACTIVE: { label: "ACTIVE", tone: "positive" },
  USED: { label: "USED", tone: "neutral" },
  REVOKED: { label: "REVOKED", tone: "danger" },
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const cfg = statusBadgeConfig[status] ?? { label: status, tone: "neutral" as const };
  return (
    <Badge tone={cfg.tone} dot>
      {cfg.label}
    </Badge>
  );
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
        dark: "#111214",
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
    <div className="overflow-hidden rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-[var(--shadow-card)] print:rounded-none print:border-neutral-300 print:bg-white print:text-black print:shadow-none">
      <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-6 py-5 print:border-neutral-300 print:bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--accent-ink)] uppercase print:text-neutral-700">
              Editorial Event Pass
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[var(--ink-primary)] print:text-black">
              {ticket.event.title}
            </h2>
          </div>
          <TicketStatusBadge status={ticket.status} />
        </div>
      </div>

      <div className="space-y-6 p-6">
        {isActive ? (
          <div className="flex flex-col items-center justify-center rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-6 print:border-neutral-300 print:bg-white">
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
                  className="h-64 w-64 rounded-[18px] bg-white p-3 shadow-xs sm:h-72 sm:w-72 print:shadow-none"
                />
                <p className="mt-3 text-center text-xs font-medium text-[var(--ink-muted)] print:text-neutral-700">
                  Present this QR code to event staff at check-in.
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--ink-tertiary)] tabular-nums print:text-neutral-600">
                  PASS #{ticket.id.slice(0, 8).toUpperCase()}
                </p>
              </>
            ) : (
              <Skeleton className="h-64 w-64 rounded-[18px] sm:h-72 sm:w-72" />
            )}
          </div>
        ) : ticket.status === "USED" ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4"
          >
            <CheckCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-positive)]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-[var(--ink-primary)]">Ticket Already Used</p>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                This ticket has already been checked in. The QR code is no longer active.
              </p>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[18px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-4 text-[var(--status-danger)]"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Ticket Revoked</p>
              <p className="mt-0.5 text-xs opacity-90">
                This ticket has been revoked by the organizer and cannot be used for entry.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--ink-secondary)] print:border-neutral-300 print:text-black">
          <div className="flex items-start gap-2.5">
            <Calendar
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] print:text-neutral-700"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)] print:text-black">
                Event Time
              </p>
              <p className="text-xs text-[var(--ink-muted)] print:text-neutral-700">
                <TimezoneDate iso={ticket.event.startsAt} /> –{" "}
                <TimezoneDate iso={ticket.event.endsAt} />
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] print:text-neutral-700"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)] print:text-black">
                {ticket.event.venueName}
              </p>
              {ticket.event.venueAddress ? (
                <p className="text-xs text-[var(--ink-muted)] print:text-neutral-700">
                  {ticket.event.venueAddress}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <QrCode
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)] print:text-neutral-700"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)] print:text-black">
                Issued
              </p>
              <p className="font-mono text-xs text-[var(--ink-muted)] tabular-nums print:text-neutral-700">
                <TimezoneDate iso={ticket.issuedAt} />
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
