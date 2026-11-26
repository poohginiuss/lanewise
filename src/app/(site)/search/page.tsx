import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { GameImage } from "@/components/lol/game-image";
import { SearchForm } from "@/components/lol/search-form";
import { FEATURE_TABS } from "@/lib/features";
import { findPlayersByName, type PlayerSuggestion } from "@/lib/lol/search";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";
import { parseRiotIdInput, profilePath } from "@/lib/riot/riot-id";

export const metadata: Metadata = { title: "Search" };

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

/**
 * Target of the search form. `Name#TAG` goes straight to the profile; a bare
 * name lists every account we can find with it, so the tag isn't required.
 */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const query = first(params.q).trim();
  const region = getRegion(first(params.region)) ?? DEFAULT_REGION;
  const tab = FEATURE_TABS.has(first(params.tab)) ? first(params.tab) : undefined;
  const suffix = tab ? `/${tab}` : "";

  let matches: PlayerSuggestion[] = [];
  let invalid = false;
  if (query.includes("#")) {
    const riotId = parseRiotIdInput(query, region.defaultTag);
    if (riotId) redirect(profilePath(region.slug, riotId) + suffix);
    invalid = true;
  } else if (query) {
    matches = await findPlayersByName(region, query).catch(() => []);
    // redirect() throws, so it stays outside the catch above.
    if (matches.length === 1) redirect(matches[0].path + suffix);
  }

  const heading = !query
    ? "Search for a player"
    : invalid
      ? "That doesn't look like a Riot ID"
      : matches.length
        ? `Which ${query}?`
        : `No player named “${query}” found`;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-14 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold break-words text-foreground">{heading}</h1>
        {matches.length > 1 && (
          <p className="text-muted-foreground">
            {matches.length} accounts in {region.label} use this name. Pick the right tag.
          </p>
        )}
        {query && !invalid && !matches.length && (
          <p className="text-muted-foreground">
            We checked the default tags for {region.label} (
            {region.commonTags.map((t) => `#${t}`).join(", ")}) and everyone seen in games loaded
            here. If they use a custom tag, search as{" "}
            <span className="font-mono text-foreground">Name#TAG</span> — the tag is the part after
            the <span className="font-mono">#</span> in the League client.
          </p>
        )}
        {invalid && (
          <p className="text-muted-foreground">
            A Riot ID looks like <span className="font-mono text-foreground">GameName#TAG</span>,
            with a tag of 2–8 letters or numbers.
          </p>
        )}
      </div>

      {matches.length > 1 && (
        <ul className="flex flex-col gap-2">
          {matches.map((player) => (
            <li key={player.path}>
              <Link
                href={player.path + suffix}
                className="flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-inset ring-border transition-colors hover:bg-accent/60 hover:ring-field-ring-hover"
              >
                <GameImage src={player.icon ?? undefined} alt="" size={40} className="rounded-full" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-foreground">
                    {player.gameName}
                    <span className="font-normal text-muted-foreground">#{player.tagLine}</span>
                  </span>
                  {player.level !== null && (
                    <span className="text-xs text-muted-foreground">Level {player.level}</span>
                  )}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SearchForm size="lg" tab={tab} />
    </div>
  );
}
