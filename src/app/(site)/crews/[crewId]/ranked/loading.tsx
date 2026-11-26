import { Skeleton } from "@/components/ui/misc";

export default function RankedLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading ranks">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
