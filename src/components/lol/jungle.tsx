import { Flag, Footprints, Swords } from "lucide-react";
import type { StaticData } from "@/lib/ddragon";
import { minimapUrl } from "@/lib/ddragon";
import {
  OBJECTIVE_LABEL,
  predictPath,
  type GankSide,
  type PathingHabits,
} from "@/lib/analysis/pathing";
import type { MapPoint } from "@/lib/lol/map";
import { cn } from "@/lib/utils";
import { LegendDot, Minimap } from "./charts";
import { ChampionIcon } from "./icons";
import { Panel } from "./states";

const GANK_LABEL: Record<GankSide, string> = {
  near: "on the same side they started",
  far: "on the opposite side from their start",
  mid: "mid lane",
};

const LANE_LABEL = { top: "top lane", mid: "mid lane", bot: "bot lane" } as const;

const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const out = (count: number, total: number) => `${count} of ${total} games`;

function Stat({ icon: Icon, title, children }: { icon: typeof Flag; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <Icon className="mt-0.5 size-5 shrink-0 text-primary-light-foreground" aria-hidden />
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</p>
        <div className="text-sm text-foreground">{children}</div>
      </div>
    </div>
  );
}

export function HabitSummary({ habits }: { habits: PathingHabits }) {
  const n = habits.games.length;
  const started = habits.startBuff.blue + habits.startBuff.red;
  const laned = habits.firstLane.near + habits.firstLane.far + habits.firstLane.mid;
  const firstObjective = habits.firstObjective[0];

  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Stat icon={Footprints} title="Start">
        {habits.favouriteBuff ? (
          <>
            Starts on their <strong>{habits.favouriteBuff} buff</strong> side in{" "}
            {out(habits.startBuff[habits.favouriteBuff], started)}.
          </>
        ) : started ? (
          <>
            No fixed start: blue buff side {habits.startBuff.blue}×, red buff side {habits.startBuff.red}×.
          </>
        ) : (
          "Start couldn't be read from these timelines."
        )}
        {habits.invades > 0 && (
          <span className="mt-1 block text-muted-foreground">
            Opened in the enemy jungle in {out(habits.invades, n)}.
          </span>
        )}
      </Stat>
      <Stat icon={Swords} title="First lane visit">
        {habits.favouriteGank ? (
          <>
            Usually {GANK_LABEL[habits.favouriteGank]} ({out(habits.firstLane[habits.favouriteGank], laned)})
          </>
        ) : laned ? (
          <>
            Mixed: same side {habits.firstLane.near}×, opposite side {habits.firstLane.far}×, mid{" "}
            {habits.firstLane.mid}×
          </>
        ) : (
          "No lane visit before 8:30 in these games"
        )}
        {habits.firstLaneMinute !== null && (
          <span className="mt-1 block text-muted-foreground">
            Typically around {clock(habits.firstLaneMinute * 60_000)}.
          </span>
        )}
      </Stat>
      <Stat icon={Flag} title="First objective">
        {firstObjective ? (
          <>
            {OBJECTIVE_LABEL[firstObjective.type] ?? firstObjective.type} in{" "}
            {out(firstObjective.count, n)}
          </>
        ) : (
          "Doesn't take an epic monster early"
        )}
      </Stat>
    </div>
  );
}

export function SidePrediction({ habits, teamId }: { habits: PathingHabits; teamId: 100 | 200 }) {
  const prediction = predictPath(habits, teamId);
  const side = teamId === 100 ? "Blue side" : "Red side";
  return (
    <div className={cn("flex flex-col gap-1 rounded-xl p-4 ring-1 ring-inset", teamId === 100 ? "bg-primary-light ring-primary-ring" : "bg-danger-light ring-danger-ring")}>
      <p className="text-sm font-semibold text-foreground">{side}</p>
      <p className="text-sm text-muted-foreground">
        {prediction.startSide ? (
          <>
            Expect them <strong className="text-foreground">{prediction.startSide}-side</strong> at the first camp
          </>
        ) : (
          "No reliable start side"
        )}
        {prediction.firstLane ? (
          <>
            , first showing up <strong className="text-foreground">{LANE_LABEL[prediction.firstLane]}</strong>
            {habits.firstLaneMinute !== null && ` around ${clock(habits.firstLaneMinute * 60_000)}`}.
          </>
        ) : (
          "."
        )}
      </p>
    </div>
  );
}

const pt = (p: MapPoint) => `${(p.u * 100).toFixed(2)},${((1 - p.v) * 100).toFixed(2)}`;

export function RouteMap({ habits, dd }: { habits: PathingHabits; dd: StaticData }) {
  // Draw every game as if played on blue side, so habits line up.
  const { routes } = predictPath(habits, 100);
  return (
    <Panel
      id="routes"
      title="Opening clears"
      description="Where they were at 1:00, 2:00 and 3:00 in each game, drawn as if on blue side (their base bottom-left)."
    >
      <div className="flex flex-col gap-3">
        <Minimap src={minimapUrl(dd.version)} label={`Early jungle routes from ${routes.length} games`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            {routes.map((route, i) =>
              route.length > 1 ? (
                <polyline
                  key={i}
                  points={route.map(pt).join(" ")}
                  fill="none"
                  stroke="hsl(var(--primary-light-foreground))"
                  strokeOpacity={0.75}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null,
            )}
          </svg>
          {routes.flatMap((route, i) =>
            route.map((point, minute) => (
              <span
                key={`${i}-${minute}`}
                title={`Game ${i + 1} at ${minute + 1}:00`}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card",
                  minute === 0 ? "size-3 bg-[#ea580c]" : "size-2 bg-primary-light-foreground",
                )}
                style={{ left: `${point.u * 100}%`, top: `${(1 - point.v) * 100}%` }}
              />
            )),
          )}
        </Minimap>
        <div className="flex flex-wrap gap-4">
          <LegendDot className="bg-[#ea580c]" label="At 1:00 (first camp)" />
          <LegendDot className="bg-primary-light-foreground" label="At 2:00 and 3:00" />
        </div>
      </div>
    </Panel>
  );
}

export function JungleGames({ habits, dd }: { habits: PathingHabits; dd: StaticData }) {
  return (
    <Panel id="jungle-games" title="Game by game">
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-left">
              <th scope="col" className="pb-2 font-medium">Champion</th>
              <th scope="col" className="pb-2 font-medium">Side</th>
              <th scope="col" className="pb-2 font-medium">Start</th>
              <th scope="col" className="pb-2 font-medium">First lane</th>
              <th scope="col" className="pb-2 font-medium">First objective</th>
            </tr>
          </thead>
          <tbody>
            {habits.games.map((g) => (
              <tr key={g.matchId} className="border-t border-border/60">
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <ChampionIcon dd={dd} id={g.championId} size={28} />
                    <span className={g.win ? "text-primary-light-foreground" : "text-danger-light-foreground"}>
                      {g.win ? "Win" : "Loss"}
                    </span>
                  </span>
                </th>
                <td className="py-2 pr-3 text-muted-foreground">{g.teamId === 100 ? "Blue" : "Red"}</td>
                <td className="py-2 pr-3 text-foreground">
                  {g.startBuff ? `${g.startBuff[0].toUpperCase()}${g.startBuff.slice(1)} buff` : "—"}
                  {g.invaded && <span className="ml-1 text-xs text-warning-light-foreground">invade</span>}
                </td>
                <td className="py-2 pr-3 text-foreground">
                  {g.firstLane ? `${LANE_LABEL[g.firstLane.lane]} · ${clock(g.firstLane.t)}` : "—"}
                </td>
                <td className="py-2 text-foreground">
                  {g.firstObjective
                    ? `${OBJECTIVE_LABEL[g.firstObjective.type] ?? g.firstObjective.type} · ${clock(g.firstObjective.t)}`
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
