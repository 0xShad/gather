"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus, CheckCircle, Download, Printer, QrCode } from "iconoir-react";
import QRCode from "qrcode";
import { useForm, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, inputBaseClasses } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import type { EventItem } from "@/lib/events-client";
import { downloadEventIcs } from "@/lib/ics";
import { registerGuestForEvent, type GuestRegistrationResult } from "@/lib/tickets-client";
import { cn } from "@/lib/utils";

const REFERRAL_OPTIONS = [
  "Friend or colleague",
  "Social media",
  "Community or newsletter",
  "Search engine",
  "Event organizer",
  "Other",
] as const;

const noNullBytes = (value: string) => !value.includes("\0");

const guestRegisterFormSchema = z.object({
  guestName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be at most 80 characters.")
    .regex(
      /^[A-Za-z\u00C0-\u024F\s'-]+$/,
      "Full name may only contain letters, spaces, hyphens, and apostrophes."
    )
    .refine(noNullBytes, "Full name contains invalid characters."),
  guestEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Email must be at most 254 characters.")
    .email("Enter a valid email address.")
    .refine(noNullBytes, "Email contains invalid characters."),
  referralSource: z
    .string()
    .trim()
    .min(2, "Please select where you heard about this event.")
    .max(80, "Referral source must be at most 80 characters.")
    .refine(noNullBytes, "Referral source contains invalid characters."),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be at most 500 characters.")
    .refine(noNullBytes, "Notes contain invalid characters.")
    .optional(),
});

type GuestRegisterFormValues = z.infer<typeof guestRegisterFormSchema>;

export interface GuestRegisterModalProps {
  open: boolean;
  onClose: () => void;
  event: EventItem;
  initialResult?: GuestRegistrationResult | null;
  onSuccess?: (result: GuestRegistrationResult) => void;
}

export function GuestRegisterModal({
  open,
  onClose,
  event,
  initialResult = null,
  onSuccess,
}: GuestRegisterModalProps) {
  const [result, setResult] = React.useState<GuestRegistrationResult | null>(initialResult);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [qrError, setQrError] = React.useState<string | null>(null);

  const form = useForm<GuestRegisterFormValues>({
    resolver: zodResolver(guestRegisterFormSchema) as Resolver<GuestRegisterFormValues>,
    defaultValues: {
      guestName: "",
      guestEmail: "",
      referralSource: "Friend or colleague",
      notes: "",
    },
  });

  React.useEffect(() => {
    setResult(initialResult);
  }, [initialResult]);

  React.useEffect(() => {
    if (!open) {
      setSubmitError(null);
      return;
    }
  }, [open]);

  React.useEffect(() => {
    let active = true;
    const token = result?.ticket.qrToken;
    if (!token) {
      setQrDataUrl(null);
      setQrError(null);
      return;
    }

    QRCode.toDataURL(token, {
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
        setQrError("Unable to render QR code image.");
      });

    return () => {
      active = false;
    };
  }, [result?.ticket.qrToken]);

  async function onSubmit(values: GuestRegisterFormValues) {
    setSubmitError(null);
    try {
      const response = await registerGuestForEvent(event.id, {
        guestName: values.guestName,
        guestEmail: values.guestEmail,
        referralSource: values.referralSource,
        notes: values.notes?.trim() ? values.notes.trim() : undefined,
      });
      setResult(response);
      onSuccess?.(response);
      toast.success("You're registered! Your QR pass is ready.");
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
        toast.error(err.message);
      } else {
        const message = "Unable to complete registration. Please try again.";
        setSubmitError(message);
        toast.error(message);
      }
    }
  }

  function handleDownloadPng() {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    const safeSlug = (event.slug || event.id.slice(0, 8)).replace(/[^a-zA-Z0-9_-]/g, "-");
    link.href = qrDataUrl;
    link.download = `gather-pass-${safeSlug}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handlePrintPass() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  function handleAddToCalendar() {
    downloadEventIcs({
      id: event.id,
      title: event.title,
      description: event.description,
      venueName: event.venueName,
      venueAddress: event.venueAddress,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      url: typeof window !== "undefined" ? window.location.href : undefined,
    });
  }

  const isPassView = result !== null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isPassView ? "Your Event QR Pass" : `Join ${event.title}`}
      description={
        isPassView
          ? "Save or print this pass now — present it to event staff at check-in."
          : "No account required. Enter your details to get your instant QR pass."
      }
      icon={
        isPassView ? (
          <CheckCircle
            className="h-5 w-5 text-[var(--status-positive)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        ) : (
          <QrCode
            className="h-5 w-5 text-[var(--accent-ink)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        )
      }
    >
      {isPassView ? (
        <div className="space-y-4">
          <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 text-center print:border-neutral-300 print:bg-white">
            <p className="text-xs font-semibold text-[var(--ink-primary)] print:text-black">
              {result.registration.guestName ?? "Guest"}
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)] print:text-neutral-700">
              {event.title} &middot; <TimezoneDate iso={event.startsAt} />
            </p>

            <div className="mt-4 flex flex-col items-center justify-center">
              {qrError ? (
                <Alert kind="error">{qrError}</Alert>
              ) : qrDataUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt={`QR pass for ${event.title}`}
                    width={240}
                    height={240}
                    className="h-52 w-52 rounded-[16px] bg-white p-2.5 shadow-xs print:shadow-none"
                  />
                  <p className="mt-2 font-mono text-[11px] text-[var(--ink-tertiary)] tabular-nums print:text-neutral-600">
                    PASS #{result.ticket.id.slice(0, 8).toUpperCase()}
                  </p>
                </>
              ) : (
                <Skeleton className="h-52 w-52 rounded-[16px]" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 print:hidden">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={!qrDataUrl}
              onClick={handleDownloadPng}
            >
              <Download className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span>Download PNG</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handlePrintPass}>
              <Printer className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span>Print Pass</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleAddToCalendar}>
              <CalendarPlus className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span>Add .ics</span>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {submitError ? <Alert kind="error">{submitError}</Alert> : null}

          <div className="space-y-1.5">
            <Label htmlFor="guest-name">
              Full Name <span className="text-[var(--status-danger)]">*</span>
            </Label>
            <Input
              id="guest-name"
              type="text"
              placeholder="Ada Lovelace"
              autoComplete="name"
              invalid={Boolean(form.formState.errors.guestName)}
              {...form.register("guestName")}
            />
            {form.formState.errors.guestName ? (
              <p className="text-xs text-[var(--status-danger)]">
                {form.formState.errors.guestName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="guest-email">
              Email Address <span className="text-[var(--status-danger)]">*</span>
            </Label>
            <Input
              id="guest-email"
              type="email"
              placeholder="ada@example.com"
              autoComplete="email"
              invalid={Boolean(form.formState.errors.guestEmail)}
              {...form.register("guestEmail")}
            />
            {form.formState.errors.guestEmail ? (
              <p className="text-xs text-[var(--status-danger)]">
                {form.formState.errors.guestEmail.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="guest-referral">
              Where did you hear about this event?{" "}
              <span className="text-[var(--status-danger)]">*</span>
            </Label>
            <select
              id="guest-referral"
              className={cn(
                inputBaseClasses,
                form.formState.errors.referralSource
                  ? "border-[var(--status-danger)] focus:border-[var(--status-danger)] focus:ring-[var(--status-danger)]/15"
                  : ""
              )}
              {...form.register("referralSource")}
            >
              {REFERRAL_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {form.formState.errors.referralSource ? (
              <p className="text-xs text-[var(--status-danger)]">
                {form.formState.errors.referralSource.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="guest-notes">Notes or Questions (optional)</Label>
            <textarea
              id="guest-notes"
              rows={3}
              maxLength={500}
              placeholder="Dietary preferences, accessibility needs, or questions for the host..."
              className={cn(
                inputBaseClasses,
                "resize-none",
                form.formState.errors.notes
                  ? "border-[var(--status-danger)] focus:border-[var(--status-danger)] focus:ring-[var(--status-danger)]/15"
                  : ""
              )}
              {...form.register("notes")}
            />
            {form.formState.errors.notes ? (
              <p className="text-xs text-[var(--status-danger)]">
                {form.formState.errors.notes.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>Confirm &amp; get QR pass</span>
          </Button>

          <p className="text-center text-xs text-[var(--ink-muted)]">
            Have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`}
              className="font-semibold text-[var(--accent-ink)] hover:underline"
            >
              Sign in instead
            </Link>
          </p>
        </form>
      )}
    </Dialog>
  );
}
