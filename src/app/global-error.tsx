"use client";

import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface-canvas)] px-4 py-12 text-[var(--ink-primary)]">
        <main
          role="alert"
          className="w-full max-w-md rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 text-center shadow-[var(--shadow-card)] sm:p-10"
        >
          <h1 className="text-xl font-semibold tracking-[-0.025em] sm:text-2xl">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            A critical error occurred. Please try again.
          </p>
          {error.digest ? (
            <p className="mt-2 font-mono text-[11px] text-[var(--ink-muted)]">
              Ref: {error.digest}
            </p>
          ) : null}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--ink-primary)] px-5 text-sm font-semibold text-[var(--surface-canvas)]"
            >
              Retry
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-full border border-[var(--border-hairline)] px-5 text-sm font-semibold"
            >
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
