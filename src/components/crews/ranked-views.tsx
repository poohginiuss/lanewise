import Link from "next/link";
import { Crown, Flame, Scale, Swords, Trophy, type LucideIcon } from "lucide-react";
import { RankCrest } from "@/components/lol/icons";
import { WinLossBar } from "@/components/lol/rank";
import { rankAt, rankPoints, type LadderRow } from "@/lib/crews/ranked";
import { percent, tierLabel } from "@/lib/lol/format";
import { profilePath } from "@/lib/riot/riot-id";
import type { LeagueEntryDto } from "@/lib/riot/types";
import { MemberName, Place } from "./crew-views";

/** Win rates need a real sample before they're worth an award. */
const MIN_GAMES_FOR_WIN_RATE = 20;

const games = (e: LeagueEntryDto) => e.wins + e.losses;
const rankText = (e: Pick<LeagueEntryDto, "tier" | "rank" | "leaguePoints">) =>
  `${tierLabel(e.tier, e.rank)} · ${e.leaguePoints} LP`;

/** "Bronze II 17 LP", breaking before the LP rather than inside it. */
function RankLine({ entry }: { entry: Pick<LeagueEntryDto, "tier" | "rank" | "leaguePoints"> }) {
  return (
    <span className="font-display text-base font-bold text-foreground">
      {tierLabel(entry.tier, entry.rank)}{" "}
      <span className="font-sans text-sm font-medium whitespace-nowrap text-muted-foreground">
        {entry.leaguePoints} LP
      </span>
    </span>
  );
}

function Tile({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-inset ring-border">
      <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-4 text-primary-light-foreground" aria-hidden />
        {label}
      </span>
      {children}
    </li>
  );
}

/** Headline numbers for the crew's Solo/Duo ranks. */
export function LadderSummary({ rows, icons }: { rows: LadderRow[]; icons: Map<string, string> }) {
  const ranked = rows.filter((r): r is LadderRow & { solo: LeagueEntryDto } => r.solo !== null);
  if (!ranked.length) return null;

  const top = ranked[0];
  const average = rankAt(ranked.reduce((sum, r) => sum + rankPoints(r.solo), 0) / ranked.length);
  const grinder = [...ranked].sort((a, b) => games(b.solo) - games(a.solo))[0];
  const sampled = ranked.filter((r) => games(r.solo) >= MIN_GAMES_FOR_WIN_RATE);
  const rate = (r: (typeof ranked)[number]) => r.solo.wins / games(r.solo);
  const best = [...sampled].sort((a, b) => rate(b) - rate(a) || games(b.solo) - games(a.solo))[0];

  return (
    <section aria-label="Crew ranks at a glance">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={Crown} label="Highest rank">
          <span className="flex items-center gap-3">
            <RankCrest tier={top.solo.tier} size={40} />
            <RankLine entry={top.solo} />
          </span>
          <MemberName member={top.member} iconUrl={icons.get(top.member.puuid)} size={24} />
        </Tile>
        <Tile icon={Scale} label="Crew average">
          <span className="flex items-center gap-3">
            <RankCrest tier={average.tier} size={40} />
            <RankLine entry={average} />
          </span>
          <span className="text-sm text-muted-foreground">
            Across {ranked.length} ranked member{ranked.length === 1 ? "" : "s"}
          </span>
        </Tile>
        <Tile icon={Trophy} label="Best win rate">
          {best ? (
            <>
              <span className="font-display text-2xl font-bold text-foreground tabular-nums">
                {percent(rate(best))}
                <span className="ml-2 text-sm font-medium text-muted-foreground">
                  {best.solo.wins}W {best.solo.losses}L
                </span>
              </span>
              <MemberName member={best.member} iconUrl={icons.get(best.member.puuid)} size={24} />
            </>
          ) : (
            <span className="text-sm text-muted-foreground">
              Needs a member with {MIN_GAMES_FOR_WIN_RATE}+ ranked games.
            </span>
          )}
        </Tile>
        <Tile icon={Swords} label="Most games">
          <span className="font-display text-2xl font-bold text-foreground tabular-nums">
            {games(grinder.solo)}
            <span className="ml-2 text-sm font-medium text-muted-foreground">this season</span>
          </span>
          <MemberName member={grinder.member} iconUrl={icons.get(grinder.member.puuid)} size={24} />
        </Tile>
      </ul>
    </section>
  );
}

function SoloRank({ solo, failed, compact = false }: { solo: LeagueEntryDto | null; failed: boolean; compact?: boolean }) {
  if (!solo) return <span className="text-muted-foreground">{failed ? "Couldn't load" : "Unranked"}</span>;
  return (
    <span className="flex items-center gap-2">
      <RankCrest tier={solo.tier} size={compact ? 20 : 28} />
      <span className="flex flex-col">
        <span className="font-semibold whitespace-nowrap text-foreground">
          {tierLabel(solo.tier, solo.rank)}
          <span className="ml-1.5 font-normal text-muted-foreground">{solo.leaguePoints} LP</span>
        </span>
        {!compact && (solo.hotStreak || solo.inactive) && (
          <span className="flex gap-1">
            {solo.hotStreak && (
              <span className="inline-flex items-center gap-0.5 rounded bg-danger-light px-1.5 text-[10px] font-semibold text-danger-light-foreground">
                <Flame className="size-3" aria-hidden />
                Hot streak
              </span>
            )}
            {solo.inactive && (
              <span className="rounded bg-secondary px-1.5 text-[10px] font-semibold text-secondary-foreground">
                Inactive
              </span>
            )}
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * Every member by Solo/Duo rank; unranked members follow, ordered by Flex.
 * On phones the rank moves under the name and the extra columns drop out,
 * so rank and record fit without scrolling.
 */
export function LadderTable({
  rows,
  regionSlug,
  icons,
}: {
  rows: LadderRow[];
  regionSlug: string;
  icons: Map<string, string>;
}) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm lg:min-w-[44rem]">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-left">
            <th scope="col" className="w-10 pb-2 font-medium">#</th>
            <th scope="col" className="pb-2 font-medium">Player</th>
            <th scope="col" className="hidden pb-2 pl-3 font-medium sm:table-cell">Solo/Duo</th>
            <th scope="col" className="w-28 pb-2 pl-3 font-medium sm:w-44">Record</th>
            <th scope="col" className="hidden pb-2 pl-3 text-right font-medium lg:table-cell">Games</th>
            <th scope="col" className="hidden pb-2 pl-6 font-medium lg:table-cell">Flex</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ member, solo, flex, failed }, i) => (
            <tr key={member.puuid} className="border-t border-border/60">
              <td className="py-2.5">
                {/* Ranked rows come first, so their position is the row number. */}
                <Place rank={solo ? i + 1 : null} />
              </td>
              <th scope="row" className="max-w-0 py-2.5 pr-3 text-left font-normal sm:max-w-none">
                <span className="flex flex-col gap-1">
                  <Link
                    href={profilePath(regionSlug, member)}
                    className="inline-flex max-w-full rounded-md hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <MemberName member={member} iconUrl={icons.get(member.puuid)} />
                  </Link>
                  <span className="pl-9 text-xs sm:hidden">
                    <SoloRank solo={solo} failed={failed} compact />
                  </span>
                </span>
              </th>
              <td className="hidden py-2.5 pl-3 sm:table-cell">
                <SoloRank solo={solo} failed={failed} />
              </td>
              <td className="py-2.5 pl-3">
                {solo ? (
                  <span className="flex flex-col gap-1.5">
                    <span className="whitespace-nowrap tabular-nums">
                      <span className="text-foreground">
                        {solo.wins}W {solo.losses}L
                      </span>
                      <span className="ml-2 font-semibold text-foreground">{percent(solo.wins / games(solo))}</span>
                    </span>
                    <WinLossBar wins={solo.wins} losses={solo.losses} className="w-24 sm:w-32" />
                  </span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="hidden py-2.5 pl-3 text-right text-muted-foreground tabular-nums lg:table-cell">
                {solo ? games(solo) : "—"}
              </td>
              <td className="hidden py-2.5 pl-6 whitespace-nowrap text-muted-foreground lg:table-cell">
                {flex ? rankText(flex) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
