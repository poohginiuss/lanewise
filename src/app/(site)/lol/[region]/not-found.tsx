import { SearchForm } from "@/components/lol/search-form";

export default function PlayerNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-bold text-foreground">Player not found</h1>
      <p className="text-muted-foreground">
        No account matches that Riot ID in this region. Check the spelling and the tag after the{" "}
        <span className="font-mono">#</span> — and that you picked the region they play on.
      </p>
      <SearchForm size="lg" />
    </div>
  );
}
