import Link from "next/link";
import { ArrowLeft } from "iconoir-react";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface-canvas)] px-4 py-12 text-[var(--ink-primary)] sm:px-6">
      <div className="w-full max-w-md rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 text-center shadow-[var(--shadow-card)] sm:p-10">
        <Link href="/" className="inline-flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/gather_icon.png"
            alt="Gather"
            width={36}
            height={36}
            className="h-9 w-9 rounded-[9px] object-cover"
          />
        </Link>

        <p className="mt-6 font-mono text-5xl font-semibold tracking-[-0.04em] text-[var(--ink-primary)] tabular-nums sm:text-6xl">
          404
        </p>

        <h1 className="mt-3 text-xl font-semibold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-2xl">
          Page not found
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          The page you are looking for does not exist or may have been moved.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className={buttonClasses("primary", "md", "rounded-full px-5")}>
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Back to home</span>
          </Link>
          <Link href="/events" className={buttonClasses("outline", "md", "rounded-full px-5")}>
            Browse events
          </Link>
        </div>
      </div>
    </main>
  );
}
