import { Lightbulb, TrendingDown, TrendingUp } from "lucide-react";
import type { StaticData } from "@/lib/ddragon";
import type { LeadGame, LeadReport, WinRecord } from "@/lib/analysis/leads";
import { cn } from "@/lib/utils";
import { GoldSwingChart, LegendDot, type SwingLine } from "./charts";
import { ChampionIcon } from "./icons";
import { EmptyNote, Panel } from "./states";

const gold = (value: number) => `${(Math.abs(value) / 1000).toFixed(1)}k`;

function Tile({ label, record, note }: { label: string; record: WinRecord; note: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-display text-2xl font-bold text-foreground">
        {record.games ? `${Math.round((record.wins / record.games) * 100)}%` : "—"}
      </p>
      <p className="text-xs text-muted-foreground">
        {record.games ? `${record.wins} of ${record.games} games` : note}
      </p>
    </div>
  );
}

function SwingList({ title, games, dd, tone }: { title: string; games: LeadGame[]; dd: StaticData; tone: "bad" | "good" }) {
  if (!games.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <ul className="flex flex-col gap-1.5">
        {games.map((g) => (
          <li key={g.matchId} className="flex items-center gap-3 text-sm">
            <ChampionIcon dd={dd} id={g.championId} size={28} />
            <span className="text-muted-foreground">
              {tone === "bad"
                ? `Led by ${gold(g.maxLead)}, lost`
                : `Down ${gold(g.maxDeficit)}, won`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LeadsPanel({ report, dd }: { report: LeadReport; dd: StaticData }) {
  if (!report.games.length) {
    return (
      <EmptyNote title="No timelines loaded">
        Gold swings come from match timelines of your recent Summoner&apos;s Rift games.
      </EmptyNote>
    );
  }

  const { verdict } = report;
  const throws = report.games.filter((g) => g.kind === "throw");
  const comebacks = report.games.filter((g) => g.kind === "comeback");
  const lines: SwingLine[] = report.games.map((g, i) => ({
    id: g.matchId,
    tone: g.kind === "throw" ? "bad" : g.kind === "comeback" ? "good" : "neutral",
    label: `Game ${i + 1}: ${g.win ? "won" : "lost"}, peak lead ${gold(g.maxLead)}, worst deficit ${gold(g.maxDeficit)}`,
    points: g.points,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div
        className={cn(
          "flex flex-col gap-1 rounded-xl p-4 ring-1 ring-inset",
          verdict.tone === "bad" && "bg-danger-light ring-danger-ring",
          verdict.tone === "good" && "bg-primary-light ring-primary-ring",
          verdict.tone === "neutral" && "bg-secondary-light ring-secondary-ring",
        )}
      >
        <p className="flex items-center gap-2 font-semibold text-foreground">
          {verdict.tone === "bad" ? (
            <TrendingDown className="size-4 shrink-0 text-danger-light-foreground" aria-hidden />
          ) : (
            <TrendingUp className="size-4 shrink-0 text-primary-light-foreground" aria-hidden />
          )}
          {verdict.headline}
        </p>
        <p className="text-sm text-muted-foreground">{verdict.detail}</p>
        {verdict.tip && (
          <p className="mt-1 flex gap-2 text-sm text-foreground">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning-light-foreground" aria-hidden />
            {verdict.tip}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="3k+ leads that became wins" record={report.leads} note="No big leads yet" />
        <Tile label="3k+ deficits you came back from" record={report.deficits} note="Never 3k behind" />
        <Tile label="Win rate when ahead at 15:00" record={report.ahead15} note="Never ahead at 15" />
        <Tile label="Win rate when behind at 15:00" record={report.behind15} note="Never behind at 15" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Panel id="swings" title="Gold swings" description={`Team gold lead in your last ${report.games.length} games with a timeline.`}>
          <GoldSwingChart lines={lines} caption="Your team's gold minus theirs, by minute" />
          <div className="mt-3 flex flex-wrap gap-4">
            <LegendDot className="bg-danger" label={`Throw (${throws.length})`} />
            <LegendDot className="bg-primary" label={`Comeback (${comebacks.length})`} />
            <LegendDot className="bg-muted-foreground/40" label="Other games" />
          </div>
        </Panel>
        <Panel id="swing-games" title="The big swings">
          {throws.length || comebacks.length ? (
            <div className="flex flex-col gap-5">
              <SwingList title="Throws" games={throws} dd={dd} tone="bad" />
              <SwingList title="Comebacks" games={comebacks} dd={dd} tone="good" />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No game swung by 3,000 gold against the final result.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
