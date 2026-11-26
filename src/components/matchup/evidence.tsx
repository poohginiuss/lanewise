import { Target } from "lucide-react";
import Link from "next/link";
import { ChampionIcon, ItemIcon, RuneIcon, SpellIcon } from "@/components/lol/icons";
import { EmptyNote, Panel } from "@/components/lol/states";
import type {
  MatchupEvidence,
  PersonalNotes,
  PlayedBuild,
  Role,
  SideEvidence,
} from "@/lib/coach/types";
import { ROLE_LABELS } from "@/lib/coach/types";
import type { StaticData } from "@/lib/ddragon";
import { percent } from "@/lib/lol/format";
import { cn } from "@/lib/utils";

/*
  Layer 2 of a matchup page, and the cheap layer 3 that reads it back.

  Everything in `EvidencePanel` was counted from games that were really played,
  so it carries a "Your games" chip and never an AI one. `NotesPanel` is the
  reverse: the figures behind it are measured, but the sentences are generated,
  so that panel is labelled AI.
*/

/**
 * One game is an anecdote, so a head-to-head record under this many games is
 * hidden rather than rounded into a "100% win rate". The evidence builder
 * applies the same rule; the number is repeated here so a component never
 * drags the match-analysis modules into its import graph.
 */
const MIN_VERSUS_GAMES = 2;

/** Layer 2 marker: counted from games that were played. */
function MeasuredChip() {
  return (
    <span
      data-evidence-label
      className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground"
    >
      Your games
    </span>
  );
}

/** Layer 3 marker: the ids were validated, the reasoning was not. */
function AiChip() {
  return (
    <span
      data-ai-label
      className="rounded bg-primary-light px-1.5 py-0.5 text-[10px] font-semibold text-primary-light-foreground"
    >
      AI
    </span>
  );
}

const games = (n: number) => `${n} game${n === 1 ? "" : "s"}`;

/** A CS lead is a gap, not a total, so it always keeps its sign. */
const signed = (value: number) =>
  `${value > 0 ? "+" : value < 0 ? "−" : "±"}${Math.abs(value).toFixed(1)}`;

/** A figure with its sample size beneath it: the rate alone would overstate itself. */
function Figure({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "good" | "bad";
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="flex flex-col">
        <span
          className={cn(
            "font-display text-lg font-bold tabular-nums",
            tone === "good"
              ? "text-primary-light-foreground"
              : tone === "bad"
                ? "text-danger-light-foreground"
                : "text-foreground",
          )}
        >
          {value}
        </span>
        {hint && <span className="text-xs text-muted-foreground tabular-nums">{hint}</span>}
      </dd>
    </div>
  );
}

/** The build they really ran, so the recommendation beside it has something to differ from. */
function BuildBlock({
  dd,
  build,
  champion,
}: {
  dd: StaticData;
  build: PlayedBuild;
  champion: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <h3 className="text-sm font-semibold text-foreground">
        What you actually run on {champion}{" "}
        <span className="font-normal text-muted-foreground">in {games(build.games)}</span>
      </h3>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {build.spells.length > 0 && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">Summoner spells</p>
            <ul className="flex flex-wrap items-center gap-3">
              {build.spells.map((id) => (
                <li key={id} className="flex min-w-0 items-center gap-1.5 text-xs text-foreground">
                  <SpellIcon dd={dd} id={id} size={20} />
                  <span className="min-w-0 truncate">
                    {dd.spells.get(id)?.name ?? `Spell ${id}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {build.keystone !== null && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">Keystone</p>
            <p className="flex min-w-0 items-center gap-1.5 text-xs text-foreground">
              <RuneIcon dd={dd} id={build.keystone} size={20} />
              <span className="min-w-0 truncate">
                {dd.runes.get(build.keystone)?.name ?? "Keystone"}
              </span>
            </p>
          </div>
        )}
      </div>
      {build.items.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">Finished items, most often bought first</p>
          <ul className="flex flex-wrap gap-2">
            {build.items.map((id) => (
              <li
                key={id}
                className="flex min-w-0 items-center gap-1.5 rounded-md bg-card px-2 py-1 text-xs text-foreground ring-1 ring-inset ring-border"
              >
                <ItemIcon dd={dd} id={id} size={20} />
                <span className="min-w-0 truncate">{dd.items.get(id)?.name ?? `Item ${id}`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

interface StatRow {
  key: string;
  label: string;
  value: (side: SideEvidence) => string;
}

/*
  The builder writes zeros, not nulls, when a side has no games on the champion,
  so every row falls back to an em dash rather than printing a confident 0.00.
*/
const STAT_ROWS: StatRow[] = [
  { key: "games", label: "Games", value: (s) => String(s.games) },
  {
    key: "win-rate",
    label: "Win rate",
    value: (s) => (s.winRate === null ? "—" : percent(s.winRate)),
  },
  { key: "kda", label: "KDA", value: (s) => (s.games ? s.kda.toFixed(2) : "—") },
  { key: "deaths", label: "Deaths per game", value: (s) => (s.games ? s.deaths.toFixed(1) : "—") },
  { key: "cs", label: "CS per minute", value: (s) => (s.games ? s.csPerMinute.toFixed(1) : "—") },
];

/** One side of the stat table; a side that never resolved has no column at all. */
interface Column {
  key: string;
  label: string;
  championKey: number | null;
  side: SideEvidence;
}

export function EvidencePanel({
  dd,
  evidence,
  me,
  them,
  role,
}: {
  dd: StaticData;
  evidence: MatchupEvidence;
  me: { name: string; key: number } | null;
  them: { name: string; key: number } | null;
  role: Role;
}) {
  // Nothing resolved at all: let the page skip the section rather than frame a blank.
  if (!evidence.versus && !evidence.me && !evidence.them) return null;

  const { versus } = evidence;
  const record = versus && versus.games >= MIN_VERSUS_GAMES ? versus : null;
  const columns: Column[] = [
    ...(evidence.me
      ? [
          {
            key: "me",
            // Colour marks nothing here, so the column says outright which side is yours.
            label: me ? `${me.name} (you)` : "You",
            championKey: me?.key ?? null,
            side: evidence.me,
          },
        ]
      : []),
    ...(evidence.them
      ? [
          {
            key: "them",
            label: them?.name ?? "Opponent",
            championKey: them?.key ?? null,
            side: evidence.them,
          },
        ]
      : []),
  ];

  return (
    <Panel
      id="evidence"
      title="Your games"
      description={`Counted from recent ${ROLE_LABELS[role]} games. Every rate here is printed with the number of games behind it.`}
      action={<MeasuredChip />}
    >
      <div className="flex flex-col gap-4">
        {/* Without a named enemy champion there is no matchup to hold a record in. */}
        {(them || versus) && (
          <div className="flex flex-col gap-3 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
            <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
              {me && <ChampionIcon dd={dd} id={me.key} size={24} />}
              <span className="min-w-0">{me?.name ?? "You"}</span>
              <span className="text-xs font-normal text-muted-foreground">into</span>
              {them && <ChampionIcon dd={dd} id={them.key} size={24} />}
              <span className="min-w-0">{them?.name ?? "this matchup"}</span>
            </h3>
            {record ? (
              <dl className="flex flex-wrap gap-x-8 gap-y-3">
                <Figure
                  label="Record"
                  value={`${record.wins}–${record.games - record.wins}`}
                  hint={games(record.games)}
                />
                <Figure
                  label="Win rate"
                  value={percent(record.wins / record.games)}
                  hint={`over ${games(record.games)}`}
                />
                {record.csDiffAt10 !== null && (
                  <Figure
                    label="CS at 10:00"
                    value={signed(record.csDiffAt10)}
                    // The hint carries the direction; the colour only repeats it.
                    hint={record.csDiffAt10 >= 0 ? "ahead of them" : "behind them"}
                    tone={record.csDiffAt10 >= 0 ? "good" : "bad"}
                  />
                )}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                {versus?.games === 1
                  ? "One game in this matchup so far — too few to read as a record."
                  : "No games in this matchup yet."}
              </p>
            )}
          </div>
        )}

        {evidence.me?.build && me && (
          <BuildBlock dd={dd} build={evidence.me.build} champion={me.name} />
        )}

        {columns.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Recent form on {columns.length === 1 ? "this champion" : "these champions"}
            </h3>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[20rem] text-sm">
                <caption className="sr-only">
                  {`Recent ${ROLE_LABELS[role]} games for ${columns
                    .map((column) => column.label)
                    .join(" and ")}: games played, win rate, KDA, deaths per game and CS per minute.`}
                </caption>
                <thead className="text-xs text-muted-foreground">
                  <tr className="text-left">
                    <th scope="col" className="pb-2 font-medium">
                      Stat
                    </th>
                    {columns.map((column) => (
                      <th key={column.key} scope="col" className="pb-2 pl-3 text-right font-medium">
                        <span className="flex min-w-0 items-center justify-end gap-1.5">
                          {column.championKey !== null && (
                            <ChampionIcon dd={dd} id={column.championKey} size={20} />
                          )}
                          <span className="min-w-0 truncate text-foreground">{column.label}</span>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {STAT_ROWS.map((row) => (
                    <tr key={row.key} className="border-t border-border/60">
                      <th
                        scope="row"
                        className="py-2 pr-3 text-left font-normal text-muted-foreground"
                      >
                        {row.label}
                      </th>
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className="py-2 pl-3 text-right font-semibold text-foreground tabular-nums"
                        >
                          {row.value(column.side)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              A win rate stays blank under three games — at that size it is noise, not form.
            </p>
          </div>
        )}
      </div>
    </Panel>
  );
}

/**
 * Champ select, where one side gave a Riot ID and no champion: the champions
 * they actually play in this role, each a link that pins the page to that pick.
 */
export function PickStrip({
  dd,
  picks,
  title,
  hrefFor,
}: {
  dd: StaticData;
  picks: { champion: { key: number; name: string }; games: number; wins: number }[];
  title: string;
  hrefFor: (championKey: number) => string;
}) {
  if (!picks.length) return null;

  return (
    <section data-pick-strip className="flex min-w-0 flex-col gap-2">
      <h3 className="font-display text-sm font-bold text-foreground">{title}</h3>
      <ul aria-label={title} className="flex flex-wrap gap-2">
        {picks.map((pick) => (
          <li key={pick.champion.key} className="min-w-0">
            <Link
              href={hrefFor(pick.champion.key)}
              className="flex min-w-0 items-center gap-2 rounded-md bg-card-alt px-2.5 py-2 ring-1 ring-inset ring-border transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ChampionIcon dd={dd} id={pick.champion.key} size={28} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-xs font-semibold text-foreground">
                  {pick.champion.name}
                </span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {games(pick.games)} · {pick.wins}–{pick.games - pick.wins}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where each note came from, so a reader can weigh it instead of taking it on trust. */
const NOTE_SOURCES: Record<PersonalNotes["notes"][number]["source"], string> = {
  "your-record": "Your record",
  "your-habits": "Your habits",
  "their-habits": "Their habits",
  "their-pool": "Their champion pool",
};

export function NotesPanel({ notes }: { notes: PersonalNotes }) {
  const lines = notes.notes.filter((note) => note.line.trim().length > 0);
  const hasContent = Boolean(notes.headline || lines.length || notes.drill);

  return (
    <Panel
      id="notes"
      title="Reading your games"
      description="Written from the games above. The figures were measured; this reading of them was not."
      action={<AiChip />}
    >
      {hasContent ? (
        <div className="flex flex-col gap-4">
          {notes.headline && (
            <p className="font-display text-base font-semibold text-foreground">{notes.headline}</p>
          )}
          {lines.length > 0 && (
            <ul className="flex flex-col divide-y divide-border/60">
              {lines.map((note, i) => (
                <li key={i} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-3">
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground sm:w-36">
                    {NOTE_SOURCES[note.source]}
                  </span>
                  <span className="min-w-0 text-sm text-foreground">{note.line}</span>
                </li>
              ))}
            </ul>
          )}
          {notes.drill && (
            <p className="flex gap-2 rounded-xl bg-primary-light p-3 text-sm text-foreground">
              <Target className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
              <span className="min-w-0">
                <span className="font-semibold text-primary-light-foreground">Practise this: </span>
                {notes.drill}
              </span>
            </p>
          )}
        </div>
      ) : (
        <EmptyNote title="Nothing to read yet">
          A few more games in this role and this fills in.
        </EmptyNote>
      )}
    </Panel>
  );
}
