"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  WifiOff,
  XCircle,
} from "lucide-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (outcome) {
    case "ACCEPTED":
      return {
        container: "border-emerald-700 bg-emerald-600 text-white",
        title: "Check-In Accepted",
        Icon: CheckCircle2,
      };
    case "ALREADY_CHECKED_IN":
      return {
        container: "border-amber-600 bg-amber-400 text-slate-950",
        title: "Already Checked In",
        Icon: AlertTriangle,
      };
    case "REVOKED":
      return {
        container: "border-red-700 bg-red-600 text-white",
        title: "Ticket Revoked",
        Icon: ShieldAlert,
      };
    case "WRONG_EVENT":
      return {
        container: "border-red-700 bg-red-600 text-white",
        title: "Wrong Event",
        Icon: XCircle,
      };
    case "CANCELED":
      return {
        container: "border-red-700 bg-red-600 text-white",
        title: "Registration / Event Canceled",
        Icon: XCircle,
      };
    case "NETWORK_ERROR":
      return {
        container: "border-orange-700 bg-orange-600 text-white",
        title: "Network Error",
        Icon: WifiOff,
      };
    case "NOT_AUTHORIZED":
      return {
        container: "border-red-700 bg-red-600 text-white",
        title: "Not Authorized",
        Icon: ShieldAlert,
      };
    case "NOT_ELIGIBLE":
      return {
        container: "border-red-700 bg-red-600 text-white",
        title: "Ticket Not Eligible",
        Icon: XCircle,
      };
    case "INVALID":
    default:
      return {
        container: "border-red-700 bg-red-600 text-white",
        title: "Invalid Ticket",
        Icon: XCircle,
      };
  }
}

export function QrScanner({ eventId }: QrScannerProps) {
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraStarting, setCameraStarting] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);

  const [inFlight, setInFlight] = React.useState(false);
  const [lockedForNext, setLockedForNext] = React.useState(false);
  const [banner, setBanner] = React.useState<ScanBannerState | null>(null);
  const [lastTokenForRetry, setLastTokenForRetry] = React.useState<string | null>(null);

  const [manualToken, setManualToken] = React.useState("");
  const [recentScans, setRecentScans] = React.useState<RecentCheckInItem[]>([]);
  const [recentLoading, setRecentLoading] = React.useState(true);
  const [recentError, setRecentError] = React.useState<string | null>(null);

  // Refs prevent duplicate rapid-fire check-in requests from the camera loop.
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
    [eventId]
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
      setCameraError(
        `${message} You can still check in attendees below using manual token entry.`
      );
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
    if (!manualToken.trim() || inFlightRef.current) return;
    void submitToken(manualToken, "manual");
  }

  function handleRetryLastScan() {
    if (!lastTokenForRetry || inFlightRef.current) return;
    void submitToken(lastTokenForRetry, "manual");
  }

  const bannerStyle = banner ? getOutcomeBannerStyle(banner.outcome) : null;

  return (
    <div className="space-y-6">
      {banner && bannerStyle ? (
        <div
          role={banner.outcome === "ACCEPTED" ? "status" : "alert"}
          aria-live="assertive"
          className={cn("rounded-2xl border-2 p-5 shadow-md", bannerStyle.container)}
        >
          <div className="flex items-start gap-3">
            <bannerStyle.Icon className="mt-0.5 h-7 w-7 shrink-0" aria-hidden="true" />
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
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              Scan Next Ticket
            </Button>

            {banner.outcome === "NETWORK_ERROR" && lastTokenForRetry ? (
              <Button
                size="lg"
                variant="outline"
                loading={inFlight}
                onClick={handleRetryLastScan}
                className="min-h-12 border-white/60 bg-white/10 text-white hover:bg-white/20"
              >
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
                Retry Last Scan
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Camera className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            Camera QR Scanner
          </CardTitle>
          {cameraActive ? (
            <Button variant="outline" size="md" onClick={() => void stopCamera()}>
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              Stop Camera
            </Button>
          ) : (
            <Button size="md" loading={cameraStarting} onClick={() => void startCamera()}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              Start Camera Scanner
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {cameraError ? <Alert kind="error">{cameraError}</Alert> : null}

          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
            <div
              id={SCANNER_REGION_ID}
              className={cn("min-h-64 w-full", !cameraActive && "flex items-center justify-center")}
            >
              {!cameraActive ? (
                <div className="p-8 text-center text-sm text-slate-300">
                  <Camera className="mx-auto mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
                  <p className="font-medium text-white">Camera is paused</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Tap &ldquo;Start Camera Scanner&rdquo; and allow camera access to scan attendee
                    QR codes.
                  </p>
                </div>
              ) : null}
            </div>

            {lockedForNext && cameraActive ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-4 text-center text-white backdrop-blur-[1px]">
                <p className="text-sm font-medium">
                  {inFlight ? "Verifying ticket…" : "Scanner paused after scan"}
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Keyboard className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            Manual Token Check-In
          </CardTitle>
        </CardHeader>
        <CardContent>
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
                placeholder="Paste or type ticket token…"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                disabled={inFlight}
                className="mt-1.5 h-12 text-base"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              loading={inFlight}
              disabled={!manualToken.trim() || inFlight}
              className="min-h-12 w-full text-base font-semibold"
            >
              Check In
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-lg">Recent Scans</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => loadRecent()}
            disabled={recentLoading}
          >
            <RefreshCw
              className={cn("h-4 w-4", recentLoading && "animate-spin")}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {recentError ? <Alert kind="error">{recentError}</Alert> : null}

          {!recentLoading && recentScans.length === 0 ? (
            <p className="text-sm text-slate-500">No check-ins recorded yet for this event.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentScans.map((scan) => (
                <li
                  key={scan.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{scan.attendee.name}</p>
                    <p className="text-xs text-slate-500">
                      Checked in by {scan.checkedInBy.name}
                      {scan.scannerDeviceId ? ` · ${scan.scannerDeviceId}` : ""}
                    </p>
                  </div>
                  <TimezoneDate iso={scan.checkedInAt} className="text-xs text-slate-600" />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
