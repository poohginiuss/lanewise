import { Eye, Swords, Users } from "lucide-react";
import type { StaticData } from "@/lib/ddragon";
import { minimapUrl } from "@/lib/ddragon";
import type { DeathReport } from "@/lib/analysis/deaths";
import { ZONE_LABEL, toPercent } from "@/lib/lol/map";
import { LegendDot, Minimap } from "./charts";
import { ChampionIcon } from "./icons";
import { EmptyNote, Panel } from "./states";

/* The early-death accent: validated against the dark card surface. */
const EARLY = "bg-[#ea580c]";

const clock = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

export function DeathMap({ deaths, dd }: { deaths: DeathReport; dd: StaticData }) {
  if (!deaths.games) {
    return (
      <Panel id="deaths" title="Death map">
        <EmptyNote title="No timelines loaded">Death positions come from match timelines.</EmptyNote>
      </Panel>
    );
  }

  const early = deaths.deaths.filter((d) => d.phase === "early");
  const later = deaths.deaths.filter((d) => d.phase !== "early");
  const topZone = deaths.earlyZones[0];

  return (
    <Panel
      id="deaths"
      title="Death map"
      description={`${deaths.deaths.length} deaths across your last ${deaths.games} games (${deaths.perGame.toFixed(1)} a game).`}
    >
      <div className="flex flex-col gap-4">
        <Minimap
          src={minimapUrl(dd.version)}
          label={`Map of ${deaths.deaths.length} deaths: ${early.length} before 14 minutes, ${later.length} later.`}
        >
          {later.map((d, i) => (
            <span
              key={`l${i}`}
              title={`${clock(d.t)} · ${ZONE_LABEL[d.zone]}`}
              className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300/70 ring-2 ring-card"
              style={toPercent(d.point)}
            />
          ))}
          {early.map((d, i) => (
            <span
              key={`e${i}`}
              title={`${clock(d.t)} · ${ZONE_LABEL[d.zone]}${d.killerChampionId ? ` · killed by ${dd.champions.get(d.killerChampionId)?.name ?? "?"}` : ""}${d.solo ? " · 1v1" : ""}`}
              className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${EARLY}`}
              style={toPercent(d.point)}
            />
          ))}
        </Minimap>

        <div className="flex flex-wrap gap-4">
          <LegendDot className={EARLY} label={`Before 14:00 (${early.length})`} />
          <LegendDot className="bg-zinc-300/70" label={`After 14:00 (${later.length})`} />
        </div>

        {early.length > 0 && (
          <div className="flex flex-col gap-2 text-sm">
            {topZone && (
              <p className="text-muted-foreground">
                Most deaths before 14:00 happen in{" "}
                <span className="font-semibold text-foreground">{ZONE_LABEL[topZone.zone]}</span> (
                {topZone.deaths} of {early.length}).
              </p>
            )}
            <ul className="flex flex-col gap-1">
              {deaths.earlyZones.slice(0, 5).map((z) => (
                <li key={z.zone} className="grid grid-cols-[1fr_6rem_2rem] items-center gap-2 text-xs">
                  <span className="text-foreground">{ZONE_LABEL[z.zone]}</span>
                  <span className="h-1.5 rounded-full bg-secondary" aria-hidden>
                    <span
                      className={`block h-full rounded-full ${EARLY}`}
                      style={{ width: `${(z.deaths / early.length) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-muted-foreground tabular-nums">{z.deaths}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}

function ShareRow({
  icon: Icon,
  label,
  count,
  total,
  note,
}: {
  icon: typeof Eye;
  label: string;
  count: number;
  total: number;
  note: string;
}) {
  const share = total ? count / total : 0;
  return (
    <li className="flex flex-col gap-1.5 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Icon className="size-4 text-primary-light-foreground" aria-hidden />
          {label}
        </span>
        <span className="text-sm font-semibold text-foreground tabular-nums">
          {count} of {total}
        </span>
      </div>
      <span className="h-1.5 rounded-full bg-secondary" aria-hidden>
        <span className={`block h-full rounded-full ${EARLY}`} style={{ width: `${share * 100}%` }} />
      </span>
      <p className="text-xs text-muted-foreground">{note}</p>
    </li>
  );
}

export function DeathAttribution({ deaths, dd }: { deaths: DeathReport; dd: StaticData }) {
  if (!deaths.games) return null;
  const { early } = deaths;

  return (
    <Panel id="who" title="How you die" description="Early deaths are the ones before 14:00, while lanes still matter most.">
      <div className="flex flex-col gap-5">
        {early.total > 0 ? (
          <ul className="flex flex-col gap-3">
            <ShareRow
              icon={Swords}
              label="Lost 1v1s"
              count={early.solo}
              total={early.total}
              note={
                early.solo / early.total >= 0.4
                  ? "Many early deaths are straight duels: respect the enemy's level spikes and trade only with the wave on your side."
                  : "Most early deaths involve more than one enemy."
              }
            />
            {deaths.laner && (
              <ShareRow
                icon={Eye}
                label="Enemy jungler involved"
                count={early.jungler}
                total={early.total}
                note={
                  early.jungler / early.total >= 0.4
                    ? "The enemy jungler is behind a large share of your early deaths. Track their start (see the Jungle tab on their profile) and ward before you push."
                    : "The enemy jungler isn't your main problem early on."
                }
              />
            )}
          </ul>
        ) : (
          <EmptyNote title="No deaths before 14:00 in these games">Nice and safe early on.</EmptyNote>
        )}

        {deaths.killers.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Users className="size-4 text-primary-light-foreground" aria-hidden />
              Champions that kill you most
            </p>
            <ul className="flex flex-wrap gap-2">
              {deaths.killers.map((k) => (
                <li
                  key={k.championId}
                  className="flex items-center gap-2 rounded-md bg-card-alt py-1 pr-3 pl-1 text-sm ring-1 ring-inset ring-border"
                >
                  <ChampionIcon dd={dd} id={k.championId} size={24} className="rounded-full" />
                  <span className="text-foreground">{dd.champions.get(k.championId)?.name ?? "Unknown"}</span>
                  <span className="text-muted-foreground tabular-nums">×{k.deaths}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}
