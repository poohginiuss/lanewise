import Link from "next/link";

export default function CrewNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-bold text-foreground">Crew not found</h1>
      <p className="text-muted-foreground">
        This invite link doesn&apos;t match a crew. Check that the whole link was copied, or create a new
        crew.
      </p>
      <Link href="/crews" className="text-sm font-medium text-primary-light-foreground hover:underline">
        Go to Crews →
      </Link>
    </div>
  );
}
