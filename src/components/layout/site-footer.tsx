import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/gather_icon.png"
                alt="Gather"
                width={22}
                height={22}
                className="h-[22px] w-[22px] rounded-[6px] object-cover"
              />
              <span className="text-[15px] font-semibold tracking-[-0.03em] text-[var(--ink-primary)]">
                Gather
              </span>
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-[var(--ink-muted)]">
              Multi-organization event management, encrypted QR ticketing, and live attendance
              check-in built for calm operations.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Product
            </p>
            <ul className="space-y-2 text-xs font-medium text-[var(--ink-secondary)]">
              <li>
                <Link href="/events" className="transition-colors hover:text-[var(--ink-primary)]">
                  Browse events
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-[var(--ink-primary)]">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/signup" className="transition-colors hover:text-[var(--ink-primary)]">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Legal
            </p>
            <ul className="space-y-2 text-xs font-medium text-[var(--ink-secondary)]">
              <li>
                <Link href="/privacy" className="transition-colors hover:text-[var(--ink-primary)]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/eula" className="transition-colors hover:text-[var(--ink-primary)]">
                  EULA
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-[var(--border-hairline)] pt-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center">
          <p>&copy; 2026 Gather. All rights reserved.</p>
          <p className="font-mono text-[11px] tabular-nums">Event Operations &amp; QR Ticketing</p>
        </div>
      </div>
    </footer>
  );
}
