"use client";

import Link from "next/link";
import { RefreshDouble, Home } from "iconoir-react";
import { buttonClasses } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[var(--surface-canvas)] px-4 py-12 text-[var(--ink-primary)] sm:px-6">
      <div
        role="alert"
        className="w-full max-w-md rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 text-center shadow-[var(--shadow-card)] sm:p-10"
      >
        <h1 className="text-xl font-semibold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-2xl">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          An unexpected error occurred. You can try again or head back.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-[11px] text-[var(--ink-muted)]">Ref: {error.digest}</p>
        ) : null}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className={buttonClasses("primary", "md", "rounded-full px-5")}
          >
            <RefreshDouble className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
          <Link href="/orgs" className={buttonClasses("outline", "md", "rounded-full px-5")}>
            <Home className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Organizations</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
