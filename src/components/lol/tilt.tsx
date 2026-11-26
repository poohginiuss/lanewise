import { Clock3, Hourglass, TrendingDown, TrendingUp } from "lucide-react";
import type { TiltReport } from "@/lib/analysis/sessions";
import type { LengthReport } from "@/lib/analysis/timing";
import { percent } from "@/lib/lol/format";
import { cn } from "@/lib/utils";
import { WinRateColumns, type ColumnDatum } from "./charts";
import { Panel } from "./states";

function Verdict({
  tone,
  headline,
  detail,
  rule,
}: {
  tone: "good" | "bad" | "neutral";
  headline: string;
  detail: string;
  rule?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-xl p-4 ring-1 ring-inset",
        tone === "good" && "bg-primary-light ring-primary-ring",
        tone === "bad" && "bg-danger-light ring-danger-ring",
        tone === "neutral" && "bg-secondary-light ring-secondary-ring",
      )}
    >
      <p className="flex items-center gap-2 font-semibold text-foreground">
        {tone === "bad" ? (
          <TrendingDown className="size-4 shrink-0 text-danger-light-foreground" aria-hidden />
        ) : (
          <TrendingUp className="size-4 shrink-0 text-primary-light-foreground" aria-hidden />
        )}
        {headline}
      </p>
      <p className="text-sm text-muted-foreground">{detail}</p>
      {rule && <p className="mt-1 text-sm font-semibold text-foreground">Your rule: {rule}</p>}
    </div>
  );
}

export function TiltGuard({ tilt }: { tilt: TiltReport }) {
  const { verdict, current } = tilt;
  const flagged = "bucket" in verdict ? verdict.bucket : undefined;

  const afterData: ColumnDatum[] = tilt.afterResult.map((b) => ({
    ...b,
    emphasis: verdict.kind === "tilt" && b.key === flagged ? "bad" : undefined,
  }));
  const numberData: ColumnDatum[] = tilt.byGameNumber.map((b) => ({
    ...b,
    emphasis: verdict.kind !== "tilt" && b.key === flagged ? "bad" : undefined,
  }));

  return (
    <Panel
      id="tilt"
      title="Tilt guard"
      description={`${tilt.games} games in ${tilt.sessions.length} sessions (a new session starts after an hour's break).`}
    >
      <div className="flex flex-col gap-5">
        <Verdict
          tone={verdict.kind === "steady" ? "good" : verdict.kind === "insufficient" ? "neutral" : "bad"}
          headline={verdict.headline}
          detail={verdict.detail}
          rule={"rule" in verdict ? verdict.rule : undefined}
        />

        {current && (
          <div className="flex items-start gap-3 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
            <Hourglass className="mt-0.5 size-4 shrink-0 text-warning-light-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">You&apos;re mid-session:</span>{" "}
              {current.wins}W {current.losses}L so far, on {current.streak.count}{" "}
              {current.streak.win ? "win" : "loss"}
              {current.streak.count === 1 ? "" : current.streak.win ? "s" : "es"} in a row.
              {current.nextGame?.winRate != null &&
                current.nextGame.games >= 4 &&
                ` Historically you win ${percent(current.nextGame.winRate)} of games played ${current.nextGame.label.toLowerCase()} (${current.nextGame.games} games).`}
            </p>
          </div>
        )}

        {tilt.games >= 10 && (
          <div className="grid gap-6 sm:grid-cols-2">
            <WinRateColumns data={afterData} overall={tilt.winRate} caption="Win rate by what happened in your previous game" />
            <WinRateColumns data={numberData} overall={tilt.winRate} caption="Win rate by game number in the session" />
          </div>
        )}
      </div>
    </Panel>
  );
}

export function GameLengthPanel({ length, overall }: { length: LengthReport; overall: number }) {
  const { verdict } = length;
  const flagged = verdict.kind === "late" ? "long" : verdict.kind === "early" ? "short" : undefined;
  return (
    <Panel
      id="length"
      title="Game length"
      description={`${length.games} Summoner's Rift games, by how long they lasted.`}
    >
      <div className="flex flex-col gap-5">
        <Verdict
          tone={verdict.kind === "late" || verdict.kind === "early" ? "bad" : verdict.kind === "steady" ? "good" : "neutral"}
          headline={verdict.headline}
          detail={verdict.detail}
        />
        {verdict.tip && (
          <p className="flex gap-2 text-sm text-foreground">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
            {verdict.tip}
          </p>
        )}
        {length.games >= 10 && (
          <WinRateColumns
            data={length.buckets.map((b) => ({ ...b, emphasis: b.key === flagged ? "bad" : undefined }))}
            overall={overall}
            caption="Win rate by game length"
          />
        )}
      </div>
    </Panel>
  );
}
