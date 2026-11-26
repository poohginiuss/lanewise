import { Skeleton } from "@/components/ui/misc";

/* Placeholders shaped like the real sections, shown while Riot data streams in. */

export function OverviewSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr]" aria-busy="true" aria-label="Loading games">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="mb-1 h-6 w-40" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-[98px] rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function SectionSkeleton({ height = "h-64" }: { height?: string }) {
  return <Skeleton className={`${height} rounded-2xl`} aria-busy="true" aria-label="Loading" />;
}

/** The matchup header and threat card: Riot data, so this resolves quickly. */
export function BriefSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]" aria-busy="true" aria-label="Loading the matchup">
      <Skeleton className="h-40 rounded-md" />
      <Skeleton className="h-40 rounded-md" />
    </div>
  );
}

/**
 * The generated plan. Shaped like the real thing — rune circles, item squares,
 * a skill grid — so the page doesn't jump when the plan lands.
 */
export function PlanSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Writing the plan">
      <div className="flex flex-wrap items-center gap-2">
        {Array.from({ length: 2 }, (_, i) => (
          <Skeleton key={i} className="size-8 rounded-md" />
        ))}
        <span className="w-4" />
        {Array.from({ length: 9 }, (_, i) => (
          <Skeleton key={i} className="size-7 rounded-full" />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="size-10 rounded-md" />
        ))}
      </div>
      <div className="flex gap-1">
        {Array.from({ length: 18 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-5 rounded-sm" />
        ))}
      </div>
      <Skeleton className="h-28 rounded-md" />
    </div>
  );
}

/** Fallback for a profile tab while its matches (and timelines) load. */
export function TabSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading analysis">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
