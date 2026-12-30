import { Skeleton } from "@/components/ui/skeleton";

export default function EventsLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading events"
      className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6"
    >
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-11 w-full max-w-md" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-[24px]" />
        ))}
      </div>
    </main>
  );
}
