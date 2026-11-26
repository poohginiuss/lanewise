import Link from "next/link";
import { Shuffle, Swords, UserRound } from "lucide-react";
import type { StaticData } from "@/lib/ddragon";
import type { AutofillReport } from "@/lib/analysis/champions";
import type { DuoReport, MatchupRow } from "@/lib/analysis/matchups";
import { percent } from "@/lib/lol/format";
import { POSITION_LABEL } from "@/lib/lol/model";
import type { Region } from "@/lib/riot/regions";
import { profilePath } from "@/lib/riot/riot-id";
import { cn } from "@/lib/utils";
import { WinRateColumns, type ColumnDatum } from "./charts";
import { ChampionIcon } from "./icons";
import { EmptyNote, Panel } from "./states";

const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : "±"}${Math.abs(Math.round(value))}`;

/** Where a matchup row links to: the coach, with this lane already filled in. */
function planHref(plan: PlanLink, championName: string) {
  const params = new URLSearchParams({ region: plan.region, me: plan.riotId, vschamp: championName });
  if (plan.role) params.set("role", plan.role);
  return `/matchup?${params}`;
}

/** Identifies the player whose matchups these are, so rows can deep-link. */
export interface PlanLink {
  region: string;
  riotId: string;
  role: string | null;
}

export function MatchupsPanel({ rows, dd, plan }: { rows: MatchupRow[]; dd: StaticData; plan?: PlanLink }) {
  if (!rows.length) {
    return (
      <Panel id="matchups" title="Lane matchups">
        <EmptyNote title="No lane games yet">Matchups need recent games with an assigned role.</EmptyNote>
      </Panel>
    );
  }
  const repeated = rows.filter((r) => r.games >= 2);
  const toughest = [...repeated].sort((a, b) => a.winRate - b.winRate || (a.csAt10 ?? 0) - (b.csAt10 ?? 0))[0];

  return (
    <Panel
      id="matchups"
      title="Lane matchups"
      description="Every champion you faced in your role, most frequent first."
    >
      <div className="flex flex-col gap-4">
        {toughest && toughest.winRate < 0.5 && (
          <p className="text-sm text-muted-foreground">
            Toughest repeat matchup:{" "}
            <span className="font-semibold text-foreground">
              {dd.champions.get(toughest.championId)?.name ?? "Unknown"}
            </span>{" "}
            — {toughest.wins}W {toughest.games - toughest.wins}L
            {toughest.csAt10 !== null && `, ${signed(toughest.csAt10)} CS at 10:00`}. Worth a look at how
            the first three levels go.
          </p>
        )}
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[30rem] text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="text-left">
                <th scope="col" className="pb-2 font-medium">Opponent</th>
                <th scope="col" className="pb-2 text-right font-medium">Games</th>
                <th scope="col" className="pb-2 text-right font-medium">Win rate</th>
                <th scope="col" className="pb-2 text-right font-medium">CS@10</th>
                <th scope="col" className="pb-2 text-right font-medium">Lanes won / lost</th>
                {plan && <th scope="col" className="pb-2 pl-3 font-medium"><span className="sr-only">Matchup plan</span></th>}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((row) => (
                <tr key={row.championId} className="border-t border-border/60">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <ChampionIcon dd={dd} id={row.championId} size={28} />
                      <span className="text-foreground">{dd.champions.get(row.championId)?.name ?? "Unknown"}</span>
                    </span>
                  </th>
                  <td className="py-2 text-right text-muted-foreground tabular-nums">{row.games}</td>
                  <td
                    className={cn(
                      "py-2 text-right font-semibold tabular-nums",
                      row.winRate >= 0.5 ? "text-foreground" : "text-danger-light-foreground",
                    )}
                  >
                    {percent(row.winRate)}
                  </td>
                  <td
                    className={cn(
                      "py-2 text-right tabular-nums",
                      row.csAt10 === null
                        ? "text-muted-foreground"
                        : row.csAt10 >= 0
                          ? "text-primary-light-foreground"
                          : "text-danger-light-foreground",
                    )}
                  >
                    {row.csAt10 === null ? "—" : signed(row.csAt10)}
                  </td>
                  <td className="py-2 text-right text-muted-foreground tabular-nums">
                    {row.laneWins} / {row.laneLosses}
                  </td>
                  {plan && (
                    <td className="py-2 pl-3 text-right">
                      <Link
                        href={planHref(plan, dd.champions.get(row.championId)?.name ?? "")}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-primary-light-foreground transition-colors hover:bg-primary-light"
                      >
                        <Swords className="size-3.5" aria-hidden />
                        Plan
                        <span className="sr-only">this lane against {dd.champions.get(row.championId)?.name ?? "them"}</span>
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          A lane counts as won or lost when one side ended laning with a 20%+ gold and XP lead.
        </p>
      </div>
    </Panel>
  );
}

export function DuosPanel({ duos, region }: { duos: DuoReport; region: Region }) {
  const { partners, together, apart } = duos;
  return (
    <Panel id="duos" title="Who you win with" description="Teammates who showed up in 2+ of your recent games.">
      {partners.length ? (
        <div className="flex flex-col gap-4">
          {together.games >= 3 && apart.games >= 3 && (
            <p className="text-sm text-muted-foreground">
              With a repeat teammate you win{" "}
              <span className="font-semibold text-foreground">{percent(together.wins / together.games)}</span> (
              {together.games} games); without one,{" "}
              <span className="font-semibold text-foreground">{percent(apart.wins / apart.games)}</span> (
              {apart.games} games).
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {partners.slice(0, 8).map((p) => (
              <li key={p.puuid} className="flex items-center gap-3 text-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                  <UserRound className="size-4" aria-hidden />
                </span>
                <Link
                  href={profilePath(region.slug, p)}
                  className="min-w-0 flex-1 truncate font-medium text-foreground hover:text-primary-light-foreground hover:underline"
                >
                  {p.gameName}
                  <span className="text-muted-foreground">#{p.tagLine}</span>
                </Link>
                <span className="text-muted-foreground tabular-nums">
                  {p.wins}W {p.games - p.wins}L
                </span>
                <span
                  className={cn(
                    "w-10 text-right font-semibold tabular-nums",
                    p.wins / p.games >= 0.5 ? "text-foreground" : "text-danger-light-foreground",
                  )}
                >
                  {percent(p.wins / p.games)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyNote title="No repeat teammates">Nobody appeared on your team more than once recently.</EmptyNote>
      )}
    </Panel>
  );
}

export function AutofillPanel({ autofill }: { autofill: AutofillReport }) {
  if (!autofill.games) return null;
  const [primary, secondary, filled] = autofill.buckets;
  const data: ColumnDatum[] = autofill.buckets.map((b) => ({
    key: b.reason,
    label: b.label,
    games: b.games,
    winRate: b.winRate,
    emphasis: b.reason === "AUTOFILL" && autofill.gap !== null && autofill.gap >= 0.1 ? "bad" : undefined,
  }));
  const overall = (primary.wins + secondary.wins + filled.wins) / Math.max(1, autofill.games);

  return (
    <Panel
      id="autofill"
      title="Autofill check"
      description={`How matchmaking assigned your role in ${autofill.games} role-queue games.`}
    >
      <div className="flex flex-col gap-4">
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Shuffle className="mt-0.5 size-4 shrink-0 text-warning-light-foreground" aria-hidden />
          <span>
            {filled.games === 0
              ? "You weren't autofilled in these games."
              : autofill.gap !== null && autofill.gap >= 0.1
                ? `You win ${percent(filled.winRate!)} when autofilled vs ${percent(primary.winRate!)} on your primary role. On autofill, pick safe, simple champions you already know.`
                : `Autofilled in ${filled.games} game${filled.games === 1 ? "" : "s"}${autofill.autofilledInto[0] ? `, mostly ${POSITION_LABEL[autofill.autofilledInto[0].position]}` : ""}.`}
          </span>
        </p>
        <WinRateColumns data={data} overall={overall} caption="Win rate by how your role was assigned" />
      </div>
    </Panel>
  );
}
