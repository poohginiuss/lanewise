import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { StaticData } from "@/lib/ddragon";
import { gameLength, kdaRatio, percent, timeAgo } from "@/lib/lol/format";
import {
  POSITION_LABEL,
  findPlayer,
  laneOpponent,
  type Match,
  type Player,
} from "@/lib/lol/model";
import { queueName } from "@/lib/lol/queues";
import type { Region } from "@/lib/riot/regions";
import { profilePath } from "@/lib/riot/riot-id";
import { cn } from "@/lib/utils";
import { ChampionIcon, ItemIcon, RuneIcon, SpellIcon } from "./icons";

const MULTI_KILL = ["", "", "Double kill", "Triple kill", "Quadra kill", "Penta kill"];

type Result = "win" | "loss" | "remake";

const RESULT_STYLE: Record<Result, { label: string; stripe: string; tint: string; text: string }> = {
  win: { label: "Victory", stripe: "bg-primary", tint: "bg-primary/[0.07]", text: "text-primary-light-foreground" },
  loss: { label: "Defeat", stripe: "bg-danger", tint: "bg-danger/[0.07]", text: "text-danger-light-foreground" },
  remake: { label: "Remake", stripe: "bg-muted-foreground", tint: "bg-secondary/40", text: "text-muted-foreground" },
};

function Items({ dd, player, size }: { dd: StaticData; player: Player; size: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {player.items.map((id, i) => (
        <ItemIcon key={i} dd={dd} id={id} size={size} />
      ))}
      <ItemIcon dd={dd} id={player.trinket} size={size} className="ml-1 rounded-full" />
    </div>
  );
}

function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "bad" | "warn" }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-semibold whitespace-nowrap",
        tone === "neutral" && "bg-secondary text-secondary-foreground",
        tone === "good" && "bg-primary-light text-primary-light-foreground",
        tone === "bad" && "bg-danger-light text-danger-light-foreground",
        tone === "warn" && "bg-warning-light text-warning-light-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function MatchRow({
  match,
  puuid,
  dd,
  region,
  now,
}: {
  match: Match;
  puuid: string;
  dd: StaticData;
  region: Region;
  now: number;
}) {
  const me = findPlayer(match, puuid);
  if (!me) return null;

  const result: Result = match.remake ? "remake" : me.win ? "win" : "loss";
  const style = RESULT_STYLE[result];
  const opponent = laneOpponent(match, me);
  const minutes = match.duration / 60;
  const cs10Diff =
    me.csAt10 !== null && opponent?.csAt10 != null && me.position !== "UTILITY"
      ? me.csAt10 - opponent.csAt10
      : null;
  const champion = dd.champions.get(me.championId)?.name ?? "Unknown";
  const autofilled = me.role?.reason === "AUTOFILL";
  const teams = [100, 200].map((teamId) => match.players.filter((p) => p.teamId === teamId));

  const versus = opponent ? ` vs ${dd.champions.get(opponent.championId)?.name ?? "unknown"}` : "";
  const summary = `${style.label}, ${champion}${versus}, ${me.kills}/${me.deaths}/${me.assists}, ${queueName(match.queueId)}, ${timeAgo(match.endedAt, now)}`;

  return (
    <li>
      <details className={cn("group overflow-hidden rounded-xl ring-1 ring-inset ring-border", style.tint)}>
        <summary className="relative flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-3 py-3 pr-10 pl-5 marker:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          <span className="sr-only">{summary}</span>
          <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", style.stripe)} />

          <div aria-hidden className="flex w-28 flex-col gap-0.5 text-xs">
            <span className={cn("font-semibold", style.text)}>{queueName(match.queueId)}</span>
            <span className="text-muted-foreground">{timeAgo(match.endedAt, now)}</span>
            <span className="mt-1 font-semibold text-foreground">{style.label}</span>
            <span className="text-muted-foreground">{gameLength(match.duration)}</span>
          </div>

          <div aria-hidden className="flex items-center gap-1.5">
            <div className="relative">
              <ChampionIcon dd={dd} id={me.championId} size={48} />
              <span className="absolute -right-1 -bottom-1 rounded bg-background px-1 text-[10px] font-semibold text-foreground ring-1 ring-border">
                {me.level}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <SpellIcon dd={dd} id={me.spells[0]} size={22} />
              <SpellIcon dd={dd} id={me.spells[1]} size={22} />
            </div>
            <div className="flex flex-col gap-0.5">
              <RuneIcon dd={dd} id={me.keystone} size={22} />
              <RuneIcon dd={dd} id={me.secondaryStyle} size={22} />
            </div>
          </div>

          <div aria-hidden className="flex w-28 flex-col">
            <span className="font-display text-base font-bold whitespace-nowrap text-foreground">
              {me.kills} <span className="text-muted-foreground">/</span>{" "}
              <span className="text-danger-light-foreground">{me.deaths}</span>{" "}
              <span className="text-muted-foreground">/</span> {me.assists}
            </span>
            <span className="text-xs text-muted-foreground">
              {kdaRatio(me.kills, me.deaths, me.assists)} KDA
            </span>
            {me.killParticipation !== null && (
              <span className="text-xs text-muted-foreground">KP {percent(me.killParticipation)}</span>
            )}
          </div>

          <div aria-hidden className="flex w-32 flex-col gap-0.5 text-xs text-muted-foreground">
            <span>
              <span className="font-semibold text-foreground">{me.cs}</span> CS (
              {(me.cs / minutes).toFixed(1)}/min)
            </span>
            <span>Vision {me.vision}</span>
            {cs10Diff !== null && (
              <span className={cn("font-semibold", cs10Diff >= 0 ? "text-primary-light-foreground" : "text-danger-light-foreground")}>
                {cs10Diff >= 0 ? "+" : "−"}
                {Math.abs(cs10Diff)} CS@10 vs lane
              </span>
            )}
          </div>

          <div aria-hidden className="flex flex-col gap-1.5">
            <Items dd={dd} player={me} size={24} />
            <div className="flex flex-wrap gap-1">
              {me.position && <Chip>{POSITION_LABEL[me.position]}</Chip>}
              {autofilled && <Chip tone="warn">Autofilled</Chip>}
              {me.multiKill >= 2 && <Chip tone="bad">{MULTI_KILL[Math.min(me.multiKill, 5)]}</Chip>}
              {me.firstBlood && <Chip tone="good">First blood</Chip>}
            </div>
          </div>

          {opponent && (
            <div aria-hidden className="ml-auto hidden flex-col items-center gap-1 text-[11px] text-muted-foreground sm:flex">
              <span>vs</span>
              <ChampionIcon dd={dd} id={opponent.championId} size={32} />
            </div>
          )}

          <ChevronDown
            aria-hidden
            className="absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>

        <div className="grid gap-3 border-t border-border bg-card p-3 lg:grid-cols-2">
          {teams.map((team, i) => (
            <Scoreboard
              key={i}
              team={team}
              teamId={i === 0 ? 100 : 200}
              match={match}
              dd={dd}
              region={region}
              puuid={puuid}
            />
          ))}
        </div>
      </details>
    </li>
  );
}

function Scoreboard({
  team,
  teamId,
  match,
  dd,
  region,
  puuid,
}: {
  team: Player[];
  teamId: 100 | 200;
  match: Match;
  dd: StaticData;
  region: Region;
  puuid: string;
}) {
  const summary = match.teams.find((t) => t.teamId === teamId);
  const won = summary?.win ?? false;
  const maxDamage = Math.max(1, ...match.players.map((p) => p.damage));

  return (
    <table className="w-full text-xs">
      <caption className="mb-2 text-left text-sm font-semibold">
        <span className={match.remake ? "text-muted-foreground" : won ? "text-primary-light-foreground" : "text-danger-light-foreground"}>
          {match.remake ? "Remake" : won ? "Victory" : "Defeat"}
        </span>{" "}
        <span className="text-muted-foreground">
          · {teamId === 100 ? "Blue" : "Red"} side · {summary?.kills ?? 0} kills · {summary?.objectives.dragon ?? 0} dragons ·{" "}
          {summary?.objectives.tower ?? 0} towers
        </span>
      </caption>
      <thead className="text-muted-foreground">
        <tr className="text-left">
          <th scope="col" className="pb-1 font-medium">Player</th>
          <th scope="col" className="pb-1 font-medium">KDA</th>
          <th scope="col" className="hidden pb-1 font-medium sm:table-cell">Damage</th>
          <th scope="col" className="pb-1 font-medium">CS</th>
          <th scope="col" className="hidden pb-1 font-medium md:table-cell">Items</th>
        </tr>
      </thead>
      <tbody>
        {team.map((p) => (
          <tr key={p.participantId} className={cn("border-t border-border/60", p.puuid === puuid && "bg-primary/10")}>
            <th scope="row" className="py-1.5 pr-2 text-left font-normal">
              <span className="flex items-center gap-2">
                <ChampionIcon dd={dd} id={p.championId} size={28} />
                <span className="flex min-w-0 flex-col">
                  <Link
                    href={profilePath(region.slug, { gameName: p.gameName, tagLine: p.tagLine })}
                    className="max-w-32 truncate font-medium text-foreground hover:text-primary-light-foreground hover:underline"
                  >
                    {p.gameName}
                  </Link>
                  <span className="text-[10px] text-muted-foreground">
                    {p.position ? POSITION_LABEL[p.position] : "—"}
                    {p.role?.reason === "AUTOFILL" && " · autofilled"}
                  </span>
                </span>
              </span>
            </th>
            <td className="py-1.5 pr-2 whitespace-nowrap tabular-nums">
              {p.kills}/{p.deaths}/{p.assists}
              <span className="block text-[10px] text-muted-foreground">
                {kdaRatio(p.kills, p.deaths, p.assists)}
              </span>
            </td>
            <td className="hidden py-1.5 pr-2 sm:table-cell">
              <span className="tabular-nums">{p.damage.toLocaleString("en-US")}</span>
              <span className="mt-0.5 block h-1 w-16 overflow-hidden rounded-full bg-secondary" aria-hidden>
                <span
                  className={cn("block h-full rounded-full", teamId === 100 ? "bg-primary" : "bg-danger")}
                  style={{ width: `${(p.damage / maxDamage) * 100}%` }}
                />
              </span>
            </td>
            <td className="py-1.5 pr-2 tabular-nums">{p.cs}</td>
            <td className="hidden py-1.5 md:table-cell">
              <Items dd={dd} player={p} size={20} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
