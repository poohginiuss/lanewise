import {
  ArrowDownRight,
  Clover,
  CloudRain,
  Crown,
  Eye,
  HeartHandshake,
  Shield,
  Skull,
  Star,
  Swords,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ChampionInfo, StaticData } from "@/lib/ddragon";
import { chronological } from "@/lib/crews/history";
import {
  SCORE_PARTS,
  SORTS,
  type Award,
  type CrewReport,
  type GameView,
  type Pair,
  type SortKey,
  type Standing,
} from "@/lib/crews/ranking";
import type { CrewMember } from "@/lib/crews/types";
import { cn } from "@/lib/utils";
import { GameImage } from "@/components/lol/game-image";
import { Panel } from "@/components/lol/states";
import { GameCard } from "./game-card";

type Champions = Map<string, ChampionInfo>;

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function MemberName({
  member,
  iconUrl,
  size = 28,
  href,
}: {
  member: CrewMember;
  iconUrl?: string;
  size?: number;
  /** Given, the whole name becomes one link — usually to this member's history. */
  href?: string;
}) {
  const inner = (
    <>
      <GameImage src={iconUrl} alt="" size={size} className="rounded-full" />
      <span className="min-w-0 truncate font-medium text-foreground">
        {member.gameName}
        <span className="font-normal text-muted-foreground">#{member.tagLine}</span>
      </span>
    </>
  );
  const shell = "flex min-w-0 items-center gap-2";
  if (!href) return <span className={shell}>{inner}</span>;
  return (
    <Link
      href={href}
      className={cn(
        shell,
        "rounded-md hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      )}
    >
      {inner}
    </Link>
  );
}

function Champ({ champions, id, size = 20 }: { champions: Champions; id: string; size?: number }) {
  const info = champions.get(id);
  return <GameImage src={info?.image} alt={info?.name ?? id} title={info?.name ?? id} size={size} />;
}

/* -------------------------------------------------------------------------- */
/* Leaderboard                                                                 */
/* -------------------------------------------------------------------------- */

const MEDAL = ["bg-[#f5c542] text-black", "bg-zinc-300 text-black", "bg-[#cd7f32] text-black"];

/** A table position: gold, silver and bronze for the top three. */
export function Place({ rank }: { rank: number | null }) {
  if (rank === null) return <span className="text-muted-foreground">—</span>;
  if (rank <= 3) {
    return (
      <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-xs font-bold", MEDAL[rank - 1])}>
        {rank}
      </span>
    );
  }
  return <span className="pl-1.5 font-semibold text-muted-foreground tabular-nums">{rank}</span>;
}

const COLUMNS: { label: string; sort?: SortKey; className: string }[] = [
  { label: "#", className: "w-10" },
  { label: "Player", className: "" },
  { label: "Crew score", sort: "score", className: "w-40" },
  { label: "W–L", sort: "winrate", className: "pl-3 text-right" },
  { label: "KDA", sort: "kda", className: "pl-3 text-right" },
  { label: "KP", className: "pl-3 text-right" },
  { label: "Dmg/min", sort: "damage", className: "pl-3 text-right" },
  { label: "Vision/min", sort: "vision", className: "pl-3 text-right" },
  { label: "MVP", className: "pl-3 text-right" },
  { label: "Form", className: "pl-4" },
];

export function Leaderboard({
  standings,
  champions,
  icons,
  sort,
  lastPlace,
  hrefFor,
}: {
  /** Already in display order (see `sortStandings`). */
  standings: Standing[];
  champions: Champions;
  icons: Map<string, string>;
  sort: SortKey;
  /** PUUID of the "Bottom of the table" award, so the chip and award agree. */
  lastPlace?: string;
  /** Builds each sort link, so sorting keeps whatever else the tab has open. */
  hrefFor?: (sort: SortKey) => string;
}) {
  const rows = standings.map((s, i) => ({ ...s, rank: s.games > 0 ? i + 1 : null }));

  return (
    <Panel
      id="leaderboard"
      title="Leaderboard"
      description="Crew score blends winning with stats ranked against the rest of each lobby (see below)."
      action={
        <nav aria-label="Sort leaderboard" className="flex flex-wrap gap-1">
          {(Object.keys(SORTS) as SortKey[]).map((key) => (
            <Link
              key={key}
              href={hrefFor ? hrefFor(key) : key === "score" ? "?" : `?sort=${key}`}
              scroll={false}
              aria-current={key === sort ? "true" : undefined}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                key === sort
                  ? "bg-primary-light text-primary-light-foreground"
                  : "text-muted-foreground hover:bg-secondary-light hover:text-foreground",
              )}
            >
              {SORTS[key].label}
            </Link>
          ))}
        </nav>
      }
    >
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[50rem] text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-left">
              {COLUMNS.map((col) => (
                <th
                  key={col.label}
                  scope="col"
                  aria-sort={col.sort === sort ? "descending" : undefined}
                  className={cn("pb-2 font-medium", col.className, col.sort === sort && "text-foreground")}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.member.puuid} className={cn("border-t border-border/60", s.rank === 1 && "bg-primary/[0.06]")}>
                <td className="py-2.5">
                  <Place rank={s.rank} />
                </td>
                <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                  <div className="flex flex-col gap-1">
                    <MemberName member={s.member} iconUrl={icons.get(s.member.puuid)} />
                    <span className="flex items-center gap-1 pl-9">
                      {s.champions.map((c) => (
                        <Champ key={c.champion} champions={champions} id={c.champion} size={18} />
                      ))}
                      {/* About the standings, not whoever has the least vision. */}
                      {sort === "score" && s.member.puuid === lastPlace && (
                        <span className="ml-1 rounded bg-danger-light px-1.5 text-[10px] font-semibold whitespace-nowrap text-danger-light-foreground">
                          Last place
                        </span>
                      )}
                    </span>
                  </div>
                </th>
                <td className="py-2.5 pr-3">
                  {s.score === null ? (
                    <span className="text-xs text-muted-foreground">No games yet</span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="h-2 flex-1 rounded-full bg-secondary" aria-hidden>
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${s.score}%` }} />
                      </span>
                      <span className="w-7 text-right font-display text-base font-bold text-foreground tabular-nums">
                        {Math.round(s.score)}
                      </span>
                    </span>
                  )}
                </td>
                <td className="py-2.5 pl-3 text-right whitespace-nowrap tabular-nums">
                  {s.games ? (
                    <>
                      <span className="text-foreground">{s.wins}–{s.games - s.wins}</span>{" "}
                      <span className="text-xs text-muted-foreground">{pct(s.winRate!)}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2.5 pl-3 text-right tabular-nums">{s.games ? s.kda.toFixed(2) : "—"}</td>
                <td className="py-2.5 pl-3 text-right text-muted-foreground tabular-nums">{s.games ? pct(s.killParticipation) : "—"}</td>
                <td className="py-2.5 pl-3 text-right text-muted-foreground tabular-nums">{s.games ? Math.round(s.damagePerMinute) : "—"}</td>
                <td className="py-2.5 pl-3 text-right text-muted-foreground tabular-nums">{s.games ? s.visionPerMinute.toFixed(2) : "—"}</td>
                <td className="py-2.5 pl-3 text-right tabular-nums">{s.mvps || "—"}</td>
                <td className="py-2.5 pl-4">
                  <span className="flex gap-1" aria-label={`Last ${s.form.length}: ${s.form.map((w) => (w ? "W" : "L")).join(" ")}`}>
                    {s.form.map((win, i) => (
                      <span
                        key={i}
                        aria-hidden
                        className={cn(
                          "flex size-5 items-center justify-center rounded text-[10px] font-bold",
                          win ? "bg-primary-light text-primary-light-foreground" : "bg-danger-light text-danger-light-foreground",
                        )}
                      >
                        {win ? "W" : "L"}
                      </span>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Awards                                                                      */
/* -------------------------------------------------------------------------- */

const AWARD_ICON: Record<string, LucideIcon> = {
  top: Crown,
  mvps: Star,
  damage: Swords,
  vision: Eye,
  safe: Shield,
  unlucky: CloudRain,
  generous: Skull,
  bottom: ArrowDownRight,
  lucky: Clover,
};

export function Awards({ awards, icons }: { awards: Award[]; icons: Map<string, string> }) {
  if (!awards.length) return null;
  return (
    <section aria-labelledby="awards-title" className="flex flex-col gap-3">
      <h2 id="awards-title" className="font-display text-lg font-bold text-foreground">
        Awards
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {awards.map((award) => {
          const Icon = AWARD_ICON[award.key] ?? Trophy;
          return (
            <li
              key={award.key}
              className={cn(
                "flex flex-col gap-3 rounded-2xl p-4 ring-1 ring-inset",
                award.tone === "good" ? "bg-card ring-border" : "bg-danger-light ring-danger-ring",
              )}
            >
              <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <Icon
                  className={cn("size-4", award.tone === "good" ? "text-primary-light-foreground" : "text-danger-light-foreground")}
                  aria-hidden
                />
                {award.title}
              </span>
              <MemberName member={award.member} iconUrl={icons.get(award.member.puuid)} size={32} />
              <span className="text-sm font-semibold text-foreground tabular-nums">{award.value}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Duos and rivalries                                                          */
/* -------------------------------------------------------------------------- */

function PairLine({ pair, icons, mode }: { pair: Pair; icons: Map<string, string>; mode: "together" | "against" }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <MemberName member={pair.a} iconUrl={icons.get(pair.a.puuid)} size={24} />
      <span className="text-xs text-muted-foreground">{mode === "together" ? "+" : "vs"}</span>
      <MemberName member={pair.b} iconUrl={icons.get(pair.b.puuid)} size={24} />
      <span className="ml-auto font-semibold text-foreground tabular-nums">
        {pair.wins}–{pair.games - pair.wins}
      </span>
    </li>
  );
}

export function Pairs({ report, icons }: { report: CrewReport; icons: Map<string, string> }) {
  const { bestDuo, worstDuo, rivalries } = report;
  if (!bestDuo && !rivalries.length) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel id="duos" title="Duos" description="Pairs on the same team in 3+ games.">
        <div className="flex flex-col gap-4">
          {bestDuo && (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-xs font-semibold text-primary-light-foreground uppercase">
                <HeartHandshake className="size-4" aria-hidden /> Best duo · {pct(bestDuo.wins / bestDuo.games)}
              </p>
              <ul><PairLine pair={bestDuo} icons={icons} mode="together" /></ul>
            </div>
          )}
          {worstDuo && (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-xs font-semibold text-danger-light-foreground uppercase">
                <Skull className="size-4" aria-hidden /> Cursed duo · {pct(worstDuo.wins / worstDuo.games)}
              </p>
              <ul><PairLine pair={worstDuo} icons={icons} mode="together" /></ul>
            </div>
          )}
          {!bestDuo && <p className="text-sm text-muted-foreground">No pair has played 3 games together yet.</p>}
        </div>
      </Panel>
      <Panel id="rivalries" title="Rivalries" description="Head-to-head records between members on opposite teams.">
        {rivalries.length ? (
          <ul className="flex flex-col gap-3">
            {rivalries.map((pair) => (
              <PairLine key={`${pair.a.puuid}|${pair.b.puuid}`} pair={pair} icons={icons} mode="against" />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Rivalries show up after members face each other twice.</p>
        )}
      </Panel>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Games                                                                       */
/* -------------------------------------------------------------------------- */

/** Games listed before the "Show all" link takes over. */
const GAMES_SHOWN = 30;

export function GamesList({
  games,
  champions,
  dd,
  crewId,
  openId,
  showAll,
}: {
  /** Newest first, as `crewReport` returns them. */
  games: GameView[];
  champions: Champions;
  dd: StaticData;
  crewId: string;
  /** The game the URL has expanded; it is always rendered, wherever it falls. */
  openId?: string;
  showAll?: boolean;
}) {
  if (!games.length) return null;
  // Numbered oldest first, so "#3 of 7" is the third game the crew played —
  // Riot's game id decides that order, never the replay file's save time.
  const numbers = new Map(chronological(games).map((o) => [o.view.game.id, o.index]));
  const shown = showAll ? games : games.filter((view, i) => i < GAMES_SHOWN || view.game.id === openId);
  const hidden = games.length - shown.length;

  return (
    <Panel
      id="games"
      title="Games"
      description={`${games.length} custom game${games.length === 1 ? "" : "s"}, newest first. Open one for both scoreboards and the score behind every player.`}
    >
      <ol className="flex flex-col gap-3">
        {shown.map((view) => (
          <GameCard
            key={view.game.id}
            view={view}
            index={numbers.get(view.game.id) ?? 0}
            total={games.length}
            champions={champions}
            dd={dd}
            crewId={crewId}
            open={openId === view.game.id}
          />
        ))}
      </ol>
      {hidden > 0 && (
        <p className="mt-3 text-sm">
          <Link href="?games=all#games" className="font-medium text-primary-light-foreground hover:underline">
            Show all {games.length} games
          </Link>
          <span className="text-muted-foreground"> · {hidden} more below the newest {GAMES_SHOWN}</span>
        </p>
      )}
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* How the score works                                                         */
/* -------------------------------------------------------------------------- */

export function ScoreExplainer() {
  return (
    <details className="rounded-2xl bg-card p-5 text-sm ring-1 ring-inset ring-border">
      <summary className="cursor-pointer font-semibold text-foreground">How the crew score works</summary>
      <div className="mt-3 flex flex-col gap-3 text-muted-foreground">
        <p>
          Every game scores each player from 0 to 100, in 5v5s, 4v4s or any other lobby. Winning counts
          for a fifth; each stat is ranked against everyone else in that lobby, so short and long games
          even out. Damage, gold,
          vision and damage taken are first compared with the player in the same role on the other team,
          so a support isn&apos;t judged on damage like a carry:
        </p>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {SCORE_PARTS.map((part) => (
            <li key={part.key} className="flex justify-between gap-3 rounded-lg bg-card-alt px-3 py-1.5">
              <span>{part.label}</span>
              <span className="font-semibold text-foreground tabular-nums">{Math.round(part.weight * 100)}%</span>
            </li>
          ))}
        </ul>
        <p>
          Your crew score is the average of your game scores, blended with two games at 50 — so a single
          lucky game can&apos;t top the table. MVP is the best score on the winning team; ACE the best on
          the losing team. It&apos;s a performance score for your group, not a skill rating.
        </p>
        <p>
          Replays carry only the end-of-game scoreboard, so there is no timeline, gold graph or objective
          data behind any of this.
        </p>
      </div>
    </details>
  );
}
