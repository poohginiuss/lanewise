import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameImage } from "@/components/lol/game-image";
import { ProfileTabs } from "@/components/lol/profile-tabs";
import { RankCard } from "@/components/lol/rank";
import { RememberPlayer } from "@/components/lol/recent-players";
import { RiotErrorNotice } from "@/components/lol/states";
import { getStaticData, profileIconUrl } from "@/lib/ddragon";
import { getProfile, type Profile } from "@/lib/lol/data";
import { isRiotError } from "@/lib/riot/errors";
import { getRegion } from "@/lib/riot/regions";
import { profilePath, slugToRiotId } from "@/lib/riot/riot-id";

export async function generateMetadata({
  params,
}: LayoutProps<"/lol/[region]/[riotId]">): Promise<Metadata> {
  const { region, riotId } = await params;
  const id = slugToRiotId(riotId);
  const r = getRegion(region);
  return { title: id && r ? `${id.gameName}#${id.tagLine} (${r.short})` : "Player" };
}

export default async function ProfileLayout({
  params,
  children,
}: LayoutProps<"/lol/[region]/[riotId]">) {
  const { region, riotId } = await params;

  let profile: Profile | null;
  try {
    profile = await getProfile(region, riotId);
  } catch (error) {
    if (!isRiotError(error)) throw error;
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <RiotErrorNotice error={error} context="this player's profile" />
      </div>
    );
  }
  if (!profile) notFound();

  const dd = await getStaticData();
  const { account, summoner, leagues } = profile;
  const basePath = profilePath(profile.region.slug, account);
  const icon = profileIconUrl(dd.version, summoner.profileIconId);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="flex flex-col gap-6 py-8 lg:flex-row lg:items-center">
        <div className="flex items-center gap-5">
          <div className="relative shrink-0">
            <GameImage src={icon} alt="" size={88} eager className="rounded-2xl ring-2 ring-border" />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-background px-2 py-0.5 text-xs font-semibold text-foreground ring-1 ring-border">
              {summoner.summonerLevel}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-display text-2xl font-extrabold tracking-tight break-all text-foreground sm:text-3xl">
              {account.gameName}
              <span className="font-bold text-muted-foreground">#{account.tagLine}</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              {profile.region.label} · Level {summoner.summonerLevel}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:ml-auto lg:w-[34rem]">
          <RankCard
            queueType="RANKED_SOLO_5x5"
            entry={leagues.find((l) => l.queueType === "RANKED_SOLO_5x5")}
          />
          <RankCard
            queueType="RANKED_FLEX_SR"
            entry={leagues.find((l) => l.queueType === "RANKED_FLEX_SR")}
          />
        </div>
      </section>

      <ProfileTabs basePath={basePath} />
      <div className="py-6">{children}</div>

      <RememberPlayer
        player={{
          path: basePath,
          name: account.gameName,
          tag: account.tagLine,
          region: profile.region.short,
          icon,
        }}
      />
    </div>
  );
}
