import { Skeleton } from "@/components/ui/misc";

/** Covers the Riot lookups; the plan has its own boundary inside the page. */
export default function MatchupLoading() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading the matchup">
      <Skeleton className="h-10 w-80" />
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
