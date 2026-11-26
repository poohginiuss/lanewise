import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccountByPuuid, getChallengerLadder } from "@/lib/riot/api";
import { isRiotError, type RiotApiError } from "@/lib/riot/errors";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";
import { profilePath } from "@/lib/riot/riot-id";
import { RiotErrorNotice } from "@/components/lol/states";

export const metadata: Metadata = { title: "Try a Challenger player" };

/** Opens the profile of the region's top Challenger player, as a live demo. */
export default async function TryPage({ searchParams }: PageProps<"/try">) {
  const { region: slug } = await searchParams;
  const region = getRegion(typeof slug === "string" ? slug : "") ?? DEFAULT_REGION;

  let path: string | null = null;
  let failure: RiotApiError | null = null;
  try {
    const ladder = await getChallengerLadder(region);
    const top = [...ladder.entries].sort((a, b) => b.leaguePoints - a.leaguePoints)[0];
    if (top) {
      const account = await getAccountByPuuid(region, top.puuid);
      path = profilePath(region.slug, account);
    }
  } catch (error) {
    if (!isRiotError(error)) throw error;
    failure = error;
  }

  // redirect() throws, so it stays outside the try/catch above.
  if (path) redirect(path);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-bold text-foreground">
        Couldn&apos;t load the {region.short} Challenger ladder
      </h1>
      {failure ? (
        <RiotErrorNotice error={failure} context="the Challenger ladder" />
      ) : (
        <p className="text-muted-foreground">The ladder is empty right now.</p>
      )}
      <Link href="/" className="text-sm font-medium text-primary-light-foreground hover:underline">
        ← Back to search
      </Link>
    </div>
  );
}
