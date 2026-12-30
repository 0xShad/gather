import { Skeleton } from "@/components/ui/skeleton";

export default function EventDetailLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading event"
      className="mx-auto w-full max-w-4xl space-y-6 px-4 py-10 sm:px-6"
    >
      <Skeleton className="h-64 w-full rounded-[24px]" />
      <Skeleton className="h-9 w-2/3" />
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-32" />
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-11 w-40 rounded-full" />
    </main>
  );
}
