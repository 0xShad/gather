"use client";

import * as React from "react";
import {
  Camera,
  CheckCircle,
  EditPencil,
  Prohibition,
  Refresh,
  ShieldAlert,
  Undo,
  WarningTriangle,
  WifiOff,
  XmarkCircle,
} from "iconoir-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { useSound } from "@/components/sound/sound-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, Label } from "@/components/ui/label";
import { INPUT_LIMITS, validateTicketToken } from "@/lib/validation";
import {
  checkInTicket,
  classifyCheckInError,
  listRecentCheckIns,
  type CheckInScanOutcome,
  type RecentCheckInItem,
} from "@/lib/tickets-client";
import { cn } from "@/lib/utils";

type ScanBannerState =
  | {
      outcome: "ACCEPTED";
      attendeeName: string;
      checkedInAt: string;
      message: string;
    }
  | {
      outcome: Exclude<CheckInScanOutcome, "ACCEPTED">;
      message: string;
      checkedInAt: string | null;
    };

interface QrScannerProps {
  eventId: string;
}

const SCANNER_REGION_ID = "gather-qr-reader";

function getOutcomeBannerStyle(outcome: CheckInScanOutcome): {
  container: string;
  title: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
} {
  switch (outcome) {
    case "ACCEPTED":
      return {
        container: "border-[var(--status-positive)] bg-[var(--status-positive)] text-white",
        title: "Check-In Accepted",
        Icon: CheckCircle,
      };
    case "ALREADY_CHECKED_IN":
      return {
        container: "border-[var(--status-warning)] bg-[var(--status-warning)] text-slate-950",
        title: "Already Checked In",
        Icon: WarningTriangle,
      };
    case "REVOKED":
      return {
        container: "border-[var(--status-danger)] bg-[var(--status-danger)] text-white",
        title: "Ticket Revoked",
        Icon: ShieldAlert,
      };
    case "WRONG_EVENT":
      return {
        container: "border-[var(--status-danger)] bg-[var(--status-danger)] text-white",
        title: "Wrong Event",
        Icon: XmarkCircle,
      };
    case "CANCELED":
      return {
        container: "border-[var(--status-danger)] bg-[var(--status-danger)] text-white",
        title: "Registration / Event Canceled",
        Icon: XmarkCircle,
      };
    case "NETWORK_ERROR":
      return {
        container: "border-[var(--status-warning)] bg-[var(--status-warning)] text-slate-950",
        title: "Network Error",
        Icon: WifiOff,
      };
    case "NOT_AUTHORIZED":
      return {
        container: "border-[var(--status-danger)] bg-[var(--status-danger)] text-white",
        title: "Not Authorized",
        Icon: ShieldAlert,
      };
    case "NOT_ELIGIBLE":
      return {
        container: "border-[var(--status-danger)] bg-[var(--status-danger)] text-white",
        title: "Ticket Not Eligible",
        Icon: XmarkCircle,
      };
    case "INVALID":
    default:
      return {
        container: "border-[var(--status-danger)] bg-[var(--status-danger)] text-white",
        title: "Invalid Ticket",
        Icon: XmarkCircle,
      };
  }
}

export function QrScanner({ eventId }: QrScannerProps) {
  const { playCue } = useSound();

  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraStarting, setCameraStarting] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);

  const [inFlight, setInFlight] = React.useState(false);
  const [lockedForNext, setLockedForNext] = React.useState(false);
  const [banner, setBanner] = React.useState<ScanBannerState | null>(null);
  const [lastTokenForRetry, setLastTokenForRetry] = React.useState<string | null>(null);

  const [manualToken, setManualToken] = React.useState("");
  const [manualError, setManualError] = React.useState<string | null>(null);
  const [recentScans, setRecentScans] = React.useState<RecentCheckInItem[]>([]);
  const [recentLoading, setRecentLoading] = React.useState(true);
  const [recentError, setRecentError] = React.useState<string | null>(null);

  const inFlightRef = React.useRef(false);
  const lockedRef = React.useRef(false);
  const scannerRef = React.useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const isRunningRef = React.useRef(false);

  const loadRecent = React.useCallback(
    (signal?: AbortSignal) => {
      setRecentLoading(true);
      setRecentError(null);
      listRecentCheckIns(eventId, { limit: 15 }, signal)
        .then((page) => {
          setRecentScans(page.items);
        })
        .catch((err: unknown) => {
          if (!signal?.aborted) {
            setRecentError((err as Error).message || "Unable to load recent scans.");
          }
        })
        .finally(() => {
          if (!signal?.aborted) setRecentLoading(false);
        });
    },
    [eventId]
  );

  React.useEffect(() => {
    const ctrl = new AbortController();
    loadRecent(ctrl.signal);
    return () => ctrl.abort();
  }, [loadRecent]);

  const stopCamera = React.useCallback(async () => {
    const instance = scannerRef.current;
    if (instance && isRunningRef.current) {
      isRunningRef.current = false;
      try {
        await instance.stop();
      } catch {
        // Ignore stop errors if camera was already halted by browser.
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors.
      }
    }
    scannerRef.current = null;
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const submitToken = React.useCallback(
    async (rawToken: string, source: "camera" | "manual") => {
      const token = rawToken.trim();
      if (!token) return;
      if (inFlightRef.current) return;
      if (source === "camera" && lockedRef.current) return;

      inFlightRef.current = true;
      lockedRef.current = true;
      setInFlight(true);
      setLockedForNext(true);
      setLastTokenForRetry(token);

      try {
        const result = await checkInTicket(eventId, {
          token,
          scannerDeviceId: source === "camera" ? "web-camera" : "web-manual",
        });

        playCue("success");
        setBanner({
          outcome: "ACCEPTED",
          attendeeName: result.attendee.name,
          checkedInAt: result.checkIn.checkedInAt,
          message: `${result.attendee.name} is checked in.`,
        });
        setLastTokenForRetry(null);
        if (source === "manual") {
          setManualToken("");
        }

        const newRecent: RecentCheckInItem = {
          id: result.checkIn.id,
          ticketId: result.checkIn.ticketId,
          eventId: result.checkIn.eventId,
          checkedInAt: result.checkIn.checkedInAt,
          scannerDeviceId: result.checkIn.scannerDeviceId,
          checkedInBy: { id: "self", name: "You" },
          attendee: { id: result.checkIn.ticketId, name: result.attendee.name },
        };
        setRecentScans((prev) => [
          newRecent,
          ...prev.filter((item) => item.id !== newRecent.id).slice(0, 14),
        ]);
      } catch (err: unknown) {
        playCue("error");
        const classified = classifyCheckInError(err);
        setBanner({
          outcome: classified.outcome,
          message: classified.message,
          checkedInAt: classified.checkedInAt,
        });
        if (classified.outcome !== "NETWORK_ERROR") {
          setLastTokenForRetry(null);
        }
      } finally {
        inFlightRef.current = false;
        setInFlight(false);
      }
    },
    [eventId, playCue]
  );

  async function startCamera() {
    if (cameraStarting || isRunningRef.current) return;
    setCameraStarting(true);
    setCameraError(null);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5QrCode = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
        },
        (decodedText) => {
          void submitToken(decodedText, "camera");
        },
        () => {
          // Per-frame decode misses are expected when no QR is in view.
        }
      );

      isRunningRef.current = true;
      setCameraActive(true);
    } catch (err: unknown) {
      isRunningRef.current = false;
      scannerRef.current = null;
      setCameraActive(false);
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Camera permission denied or no camera available on this device.";
      setCameraError(`${message} You can still check in attendees below using manual token entry.`);
    } finally {
      setCameraStarting(false);
    }
  }

  function handleScanNext() {
    lockedRef.current = false;
    setLockedForNext(false);
    setBanner(null);
    setLastTokenForRetry(null);
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlightRef.current) return;
    const tokenErr = validateTicketToken(manualToken);
    if (tokenErr) {
      setManualError(tokenErr);
      return;
    }
    setManualError(null);
    void submitToken(manualToken.trim(), "manual");
  }

  function handleRetryLastScan() {
    if (!lastTokenForRetry || inFlightRef.current) return;
    void submitToken(lastTokenForRetry, "manual");
  }

  const bannerStyle = banner ? getOutcomeBannerStyle(banner.outcome) : null;

  return (
    <div className="space-y-5">
      {banner && bannerStyle ? (
        <div
          role={banner.outcome === "ACCEPTED" ? "status" : "alert"}
          aria-live="assertive"
          className={cn(
            "rounded-[22px] border-2 p-5 shadow-[var(--shadow-card)]",
            bannerStyle.container
          )}
        >
          <div className="flex items-start gap-3">
            <bannerStyle.Icon
              className="mt-0.5 h-7 w-7 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-lg font-bold tracking-tight">{bannerStyle.title}</p>
              {banner.outcome === "ACCEPTED" ? (
                <>
                  <p className="text-base font-semibold">{banner.attendeeName}</p>
                  <p className="text-sm opacity-90">
                    Checked in at <TimezoneDate iso={banner.checkedInAt} />
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium opacity-95">{banner.message}</p>
                  {banner.checkedInAt ? (
                    <p className="text-sm font-semibold">
                      Prior check-in: <TimezoneDate iso={banner.checkedInAt} />
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              size="lg"
              variant="secondary"
              onClick={handleScanNext}
              className="min-h-12 flex-1 bg-white font-semibold text-slate-900 hover:bg-slate-100"
            >
              <Undo className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Scan Next Ticket</span>
            </Button>

            {banner.outcome === "NETWORK_ERROR" && lastTokenForRetry ? (
              <Button
                size="lg"
                variant="outline"
                loading={inFlight}
                onClick={handleRetryLastScan}
                className="min-h-12 border-white/60 bg-white/10 text-white hover:bg-white/20"
              >
                <Refresh className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Retry Last Scan</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <section className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            <Camera
              className="h-5 w-5 shrink-0 text-[var(--accent-ink)]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>Camera QR Scanner</span>
          </h2>
          {cameraActive ? (
            <Button variant="outline" size="md" onClick={() => void stopCamera()}>
              <Prohibition className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span>Stop Camera</span>
            </Button>
          ) : (
            <Button size="md" loading={cameraStarting} onClick={() => void startCamera()}>
              <Camera className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span>Start Camera Scanner</span>
            </Button>
          )}
        </div>

        {cameraError ? <Alert kind="error">{cameraError}</Alert> : null}

        <div className="relative overflow-hidden rounded-[18px] border border-[var(--border-hairline)] bg-[#0b0c0e]">
          <div
            id={SCANNER_REGION_ID}
            className={cn("min-h-64 w-full", !cameraActive && "flex items-center justify-center")}
          >
            {!cameraActive ? (
              <div className="p-8 text-center text-sm text-slate-300">
                <Camera
                  className="mx-auto mb-2 h-8 w-8 text-slate-400"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <p className="font-semibold text-white">Camera is paused</p>
                <p className="mt-1 text-xs text-slate-400">
                  Tap &ldquo;Start Camera Scanner&rdquo; and allow camera access to scan attendee QR
                  codes.
                </p>
              </div>
            ) : null}
          </div>

          {lockedForNext && cameraActive ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-4 text-center text-white backdrop-blur-xs">
              <p className="text-sm font-semibold">
                {inFlight ? "Verifying ticket..." : "Scanner paused after scan"}
              </p>
              {!inFlight ? (
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={handleScanNext}
                  className="mt-3 min-h-12 bg-white text-slate-900 hover:bg-slate-100"
                >
                  Scan Next Ticket
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          <EditPencil
            className="h-5 w-5 shrink-0 text-[var(--accent-ink)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          <span>Manual Token Check-In</span>
        </h2>

        <form onSubmit={handleManualSubmit} className="space-y-3">
          <div>
            <Label htmlFor="manual-ticket-token">Ticket Token</Label>
            <Input
              id="manual-ticket-token"
              name="token"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Paste or type ticket token..."
              value={manualToken}
              maxLength={INPUT_LIMITS.scanner.tokenMax}
              invalid={!!manualError}
              aria-describedby="manual-token-error"
              onChange={(e) => {
                setManualToken(e.target.value);
                if (manualError) setManualError(null);
              }}
              disabled={inFlight}
              className="h-12 bg-[var(--surface-elevated)] font-mono text-sm"
            />
            <FieldError id="manual-token-error">{manualError}</FieldError>
          </div>
          <Button
            type="submit"
            size="lg"
            loading={inFlight}
            disabled={!manualToken.trim() || inFlight}
            className="min-h-12 w-full text-sm font-semibold"
          >
            Check In
          </Button>
        </form>
      </section>

      <section className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            Recent Scans
          </h2>
          <Button variant="outline" size="sm" onClick={() => loadRecent()} disabled={recentLoading}>
            <Refresh
              className={cn("h-4 w-4 shrink-0", recentLoading && "animate-spin")}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </Button>
        </div>

        {recentError ? <Alert kind="error">{recentError}</Alert> : null}

        {!recentLoading && recentScans.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">
            No check-ins recorded yet for this event.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)] rounded-[18px] bg-[var(--surface-elevated)] px-4">
            {recentScans.map((scan) => (
              <li
                key={scan.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    {scan.attendee.name}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Checked in by {scan.checkedInBy.name}
                    {scan.scannerDeviceId ? ` · ${scan.scannerDeviceId}` : ""}
                  </p>
                </div>
                <TimezoneDate
                  iso={scan.checkedInAt}
                  className="text-[11px] text-[var(--ink-muted)]"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
