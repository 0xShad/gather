import { Skeleton } from "@/components/ui/skeleton";

/**
 * Matches the Workspace Overview body geometry (`OrgOverviewPage`):
 * greeting H1 + role pill, spotlight hero + 3 KPI tiles beside the 308px
 * vertical accent card, and the 2-column analytics charts below.
 */
export function OrgOverviewContentSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading workspace overview" className="space-y-6 pb-10">
      {/* Greeting H1 + subtitle */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-10 w-64 rounded-[14px] sm:h-12 sm:w-96" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <Skeleton className="h-4 w-48 rounded-[8px]" />
      </div>

      {/* Spotlight Hero + 3 KPI tiles beside 308px vertical accent card */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_308px]">
        <div className="flex flex-col gap-3">
          {/* Dark spotlight card placeholder */}
          <div className="flex min-h-[260px] flex-1 flex-col justify-between gap-6 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6">
            <div className="space-y-3">
              <Skeleton className="h-3.5 w-32 rounded-full" />
              <Skeleton className="h-8 w-4/5 rounded-[12px]" />
              <Skeleton className="h-4 w-2/3 rounded-[8px]" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Skeleton className="h-10 w-32 rounded-full" />
              <Skeleton className="h-10 w-36 rounded-full" />
            </div>
          </div>

          {/* 3 KPI tiles */}
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4"
              >
                <Skeleton className="h-3 w-16 rounded-full" />
                <Skeleton className="mt-3 h-7 w-14 rounded-[10px]" />
                <Skeleton className="mt-2 h-3 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </div>

        {/* 308px vertical accent card */}
        <div className="flex min-h-[340px] flex-col justify-between rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5">
          <div className="space-y-3">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-12 w-24 rounded-[12px]" />
            <Skeleton className="h-3.5 w-40 rounded-full" />
          </div>
          <div className="space-y-2.5">
            <Skeleton className="h-12 w-full rounded-[14px]" />
            <Skeleton className="h-10 w-full rounded-full" />
            <Skeleton className="h-10 w-full rounded-full" />
          </div>
        </div>
      </div>

      {/* 2-Column Analytics Charts */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3 w-24 rounded-full" />
                <Skeleton className="h-6 w-36 rounded-[10px]" />
              </div>
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
            <Skeleton className="mt-5 h-[180px] w-full rounded-[16px]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Full-page AppShell skeleton rendered on `/orgs` while resolving the user's
 * active organization and redirecting to `/orgs/[orgId]`. Mirrors `AppShell`
 * (`max-w-[1320px]`, `216px` left sidebar, topbar) to eliminate layout shift.
 */
export function OrgShellSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading organizations"
      className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
    >
      {/* Mobile Header Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-[10px]" />
          <Skeleton className="h-6 w-20 rounded-[8px]" />
        </div>
        <Skeleton className="h-8 w-8 rounded-full" />
      </header>

      {/* Centered Desktop Container matching AppShell */}
      <div className="mx-auto flex w-full max-w-[1320px] items-start gap-8 px-4 py-4 sm:px-6 lg:gap-14 lg:px-8 lg:py-5">
        {/* Desktop Sticky Left Sidebar (216px) */}
        <aside className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[216px] shrink-0 flex-col justify-between lg:flex">
          <div className="flex flex-col gap-5">
            {/* Brand */}
            <div className="flex items-center gap-2.5 pl-2">
              <Skeleton className="h-[26px] w-[26px] rounded-[6px]" />
              <div className="space-y-1">
                <Skeleton className="h-5 w-20 rounded-[6px]" />
                <Skeleton className="h-2.5 w-14 rounded-full" />
              </div>
            </div>

            {/* Org Switcher */}
            <Skeleton className="h-10 w-full rounded-[12px]" />

            {/* Primary Nav */}
            <div className="flex flex-col gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton
                  key={i}
                  className={i === 0 ? "h-10 w-full rounded-[12px]" : "h-9 w-5/6 rounded-[12px]"}
                />
              ))}
            </div>
          </div>

          {/* Bottom Utility & Account */}
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-full rounded-full" />
            <div className="flex flex-col gap-1.5 border-t border-[var(--border-hairline)] pt-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-8 w-4/5 rounded-[10px]" />
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Skeleton className="h-9 flex-1 rounded-full" />
              <Skeleton className="h-9 flex-1 rounded-full" />
            </div>
            <div className="flex items-center gap-2.5 rounded-[14px] border border-[var(--border-hairline)] p-2.5">
              <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3 w-20 rounded-full" />
                <Skeleton className="h-2.5 w-28 rounded-full" />
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="min-w-0 flex-1 pb-12">
          {/* Desktop Top-Right Utility Bar */}
          <div className="mb-4 hidden h-[42px] items-center justify-end gap-2.5 lg:flex">
            <Skeleton className="h-[42px] w-36 rounded-[30px]" />
          </div>

          <OrgOverviewContentSkeleton />
        </div>
      </div>
    </div>
  );
}
