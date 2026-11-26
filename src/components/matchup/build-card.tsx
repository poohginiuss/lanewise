import { Ban } from "lucide-react";
import type { BeatMarker, MatchupPlan, PlanBeat, PlanRunes, SkillSlot } from "@/lib/coach/types";
import type { StaticData } from "@/lib/ddragon";
import { cn, formatNumber } from "@/lib/utils";
import { ItemIcon, RuneIcon, ShardIcon, SpellIcon } from "@/components/lol/icons";
import { EmptyNote, Panel } from "@/components/lol/states";

/*
  What the player actually does: what to lock in, what to buy, how the lane
  runs, and what to watch for.

  Every panel in this file is built from `plan`, so every panel is Layer 3.
  The ids inside it were checked against Data Dragon before they got here, but
  the reasoning was not, so each panel wears an AI chip. Nothing is derived
  from the plan beyond labels: names and gold come from Data Dragon, and
  cooldowns and damage appear nowhere at all.
*/

/** Layer 3 marker: validated ids, unverified reasoning — say so on the panel. */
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

/* These repeat the fallbacks the icons use, so a label can never disagree with
   the tooltip on the art beside it. */
const itemName = (dd: StaticData, id: number) => dd.items.get(id)?.name ?? `Item ${id}`;
const runeName = (dd: StaticData, id: number) => dd.runes.get(id)?.name ?? "Rune";
const shardName = (dd: StaticData, id: number) => dd.shards.get(id)?.name ?? "Stat shard";
const spellName = (dd: StaticData, id: number) => dd.spells.get(id)?.name ?? "Summoner spell";

/** "6, 11 and 16" — for a sentence read aloud, where commas alone go flat. */
function andList(values: (string | number)[]): string {
  if (values.length <= 1) return String(values[0] ?? "");
  return `${values.slice(0, -1).join(", ")} and ${values[values.length - 1]}`;
}

function SubHead({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{children}</h3>;
}

/** The model's own aside. An empty string is normal here, and renders nothing. */
function PlanNote({ text }: { text: string }) {
  return text ? <p className="text-sm text-muted-foreground">{text}</p> : null;
}

function SpellList({ dd, ids, size = 24 }: { dd: StaticData; ids: number[]; size?: number }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {ids.map((id, index) => (
        <li key={`${id}-${index}`} className="flex min-w-0 items-center gap-2 text-sm">
          <SpellIcon dd={dd} id={id} size={size} />
          <span className="min-w-0 font-medium text-foreground">{spellName(dd, id)}</span>
        </li>
      ))}
    </ul>
  );
}

function ItemList({ dd, ids, size = 28 }: { dd: StaticData; ids: number[]; size?: number }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {ids.map((id, index) => (
        // Starters repeat — two potions is a build — so the id alone is no key.
        <li key={`${id}-${index}`} className="flex min-w-0 items-center gap-2 text-sm">
          <ItemIcon dd={dd} id={id} size={size} />
          <span className="min-w-0 text-foreground">{itemName(dd, id)}</span>
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* Champ select                                                                */
/* -------------------------------------------------------------------------- */

function RuneColumn({
  dd,
  treeId,
  keystone,
  runes,
}: {
  dd: StaticData;
  treeId: number;
  /** Only the primary tree has one; the secondary column starts at the minors. */
  keystone?: number;
  runes: number[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-md bg-card-alt p-3 ring-1 ring-inset ring-border">
      <p className="text-xs font-semibold text-muted-foreground">{runeName(dd, treeId)}</p>
      {keystone !== undefined && (
        <p className="flex min-w-0 items-center gap-2.5">
          <RuneIcon dd={dd} id={keystone} size={42} />
          <span className="min-w-0 font-display text-sm font-bold text-foreground">{runeName(dd, keystone)}</span>
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {runes.map((id) => (
          <li key={id} className="flex min-w-0 items-center gap-2.5 text-sm">
            <RuneIcon dd={dd} id={id} size={24} />
            <span className="min-w-0 text-muted-foreground">{runeName(dd, id)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RunePage({ dd, runes }: { dd: StaticData; runes: PlanRunes }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <RuneColumn dd={dd} treeId={runes.primaryStyle} keystone={runes.keystone} runes={runes.primary} />
        <RuneColumn dd={dd} treeId={runes.secondaryStyle} runes={runes.secondary} />
      </div>
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {runes.shards.map((id, index) => (
          // The same shard is offered in two rows, so position is the key.
          <li key={`${id}-${index}`} className="flex min-w-0 items-center gap-2 text-xs">
            <ShardIcon dd={dd} id={id} size={22} />
            <span className="min-w-0 text-muted-foreground">{shardName(dd, id)}</span>
          </li>
        ))}
      </ul>
      <PlanNote text={runes.note} />
    </div>
  );
}

const SKILL_ROWS: SkillSlot[] = ["Q", "W", "E", "R"];
/** Ringed levels: the points that are already spent by the first real trade. */
const RINGED_LEVELS = 3;

function SkillGrid({ grid }: { grid: SkillSlot[] }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[30rem] text-xs">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="pb-1 pr-2 text-left font-medium">
              Skill
            </th>
            {grid.map((_, level) => (
              <th
                key={level}
                scope="col"
                className={cn("pb-1 text-center font-medium tabular-nums", level < RINGED_LEVELS && "text-foreground")}
              >
                {level + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SKILL_ROWS.map((slot) => (
            <tr key={slot}>
              <th scope="row" className="py-0.5 pr-2 text-left font-display text-sm font-bold text-foreground">
                {slot}
              </th>
              {grid.map((taken, level) => (
                <td key={level} className="px-0.5 py-0.5">
                  {/* The letter, not the fill alone, says which point this is. */}
                  <span
                    className={cn(
                      "mx-auto flex size-5 items-center justify-center rounded-md text-[10px] font-bold",
                      taken === slot ? "bg-primary-light text-primary-light-foreground" : "bg-secondary/60",
                      level < RINGED_LEVELS && "ring-1 ring-inset ring-primary-light-foreground/50",
                    )}
                  >
                    {taken === slot ? slot : ""}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LockIn({
  dd,
  plan,
  skillGrid,
}: {
  dd: StaticData;
  plan: MatchupPlan;
  /** All 18 levels, derived by the caller from `plan.skillOrder`. */
  skillGrid: SkillSlot[];
}): React.ReactElement {
  const { runes, skillOrder } = plan;
  const ultimateLevels = skillGrid.flatMap((slot, level) => (slot === "R" ? [level + 1] : []));

  return (
    <Panel
      id="lockin"
      title="Lock these in"
      description="The thirty-second read: spells, runes, skill order and your first buy."
      action={<AiChip />}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <SubHead>Summoner spells</SubHead>
          <SpellList dd={dd} ids={plan.summonerSpells} />
          <PlanNote text={plan.spellNote} />
        </div>

        <div className="flex flex-col gap-2">
          <SubHead>Runes</SubHead>
          {runes ? (
            <RunePage dd={dd} runes={runes} />
          ) : (
            // A rune page is legal or it is not: a broken one is dropped whole,
            // because half a page is worse than none.
            <EmptyNote title="The rune page didn't check out">
              The page came back illegal for this patch, so it was dropped rather than shown half-right. Run the
              page you normally take on this champion.
            </EmptyNote>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <SubHead>Skill order</SubHead>
          {skillOrder ? (
            <>
              <p className="font-display text-sm font-bold text-foreground">{skillOrder.maxOrder.join(" → ")}</p>
              <SkillGrid grid={skillGrid} />
              <p className="sr-only">
                Max order {skillOrder.maxOrder.join(" then ")}; first three points {skillOrder.firstThree.join(", ")}
                {ultimateLevels.length > 0 && `; ultimate at ${andList(ultimateLevels)}`}.
              </p>
              <p className="text-xs text-muted-foreground">Ringed: the first three levels.</p>
              <PlanNote text={skillOrder.note} />
            </>
          ) : (
            <EmptyNote title="The skill order didn't check out">
              It came back with points the game would refuse, so it isn&apos;t shown.
            </EmptyNote>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <SubHead>Starting items</SubHead>
          <ItemList dd={dd} ids={plan.startingItems} />
          <PlanNote text={plan.startingNote} />
        </div>
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Build                                                                       */
/* -------------------------------------------------------------------------- */

export function BuildPanel({ dd, plan }: { dd: StaticData; plan: MatchupPlan }): React.ReactElement {
  const { coreBuild, firstBack, situational } = plan;
  const hasFirstBack = firstBack.gold > 0 || firstBack.itemIds.length > 0 || firstBack.note !== "";

  return (
    <Panel id="build" title="Build" description="In this order, top to bottom." action={<AiChip />}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <SubHead>Core items</SubHead>
          {coreBuild.length > 0 ? (
            // Ordered, because the order is the advice: the list carries it for
            // screen readers and the badge repeats it on screen.
            <ol className="flex flex-col gap-2">
              {coreBuild.map((entry, index) => {
                const item = dd.items.get(entry.itemId);
                return (
                  <li
                    key={`${entry.itemId}-${index}`}
                    className="flex min-w-0 gap-3 rounded-md bg-card-alt p-3 ring-1 ring-inset ring-border"
                  >
                    <span
                      aria-hidden
                      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-bold text-foreground tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <ItemIcon dd={dd} id={entry.itemId} size={32} />
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-semibold text-foreground">{itemName(dd, entry.itemId)}</span>
                        {item && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatNumber(item.gold)} gold
                          </span>
                        )}
                      </p>
                      {entry.why && <p className="text-sm text-muted-foreground">{entry.why}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <EmptyNote title="The build didn't check out">
              Nothing in it survived the check against this patch&apos;s shop, so no core items are shown.
            </EmptyNote>
          )}
        </div>

        {hasFirstBack && (
          <div className="flex flex-col gap-2">
            <SubHead>First back</SubHead>
            {firstBack.gold > 0 && (
              <p className="text-sm text-muted-foreground">
                <span className="font-display text-base font-bold text-foreground tabular-nums">
                  {formatNumber(firstBack.gold)}
                </span>{" "}
                gold
              </p>
            )}
            {firstBack.itemIds.length > 0 && <ItemList dd={dd} ids={firstBack.itemIds} size={26} />}
            <PlanNote text={firstBack.note} />
          </div>
        )}

        {situational.length > 0 && (
          <div className="flex flex-col gap-2">
            <SubHead>Situational</SubHead>
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="text-left">
                    <th scope="col" className="pb-2 font-medium">
                      Item
                    </th>
                    <th scope="col" className="pb-2 pl-3 font-medium">
                      Buy it when
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {situational.map((entry, index) => (
                    <tr key={`${entry.itemId}-${index}`} className="border-t border-border/60">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        <span className="flex min-w-0 items-center gap-2">
                          <ItemIcon dd={dd} id={entry.itemId} size={24} />
                          <span className="text-foreground">{itemName(dd, entry.itemId)}</span>
                        </span>
                      </th>
                      <td className="py-2 pl-3 text-muted-foreground">{entry.trigger}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* How the lane goes                                                           */
/* -------------------------------------------------------------------------- */

const MARKER_LABELS: Record<BeatMarker, string> = {
  "level-1": "Level 1",
  "level-2": "Level 2",
  "level-3": "Level 3",
  "level-6": "Level 6",
  "first-back": "First back",
  "level-9": "Level 9",
  "11-minutes": "11 minutes",
  "after-lane": "After lane",
};

/** Who wins the fight, in a word as well as a colour. */
const EDGES: Record<PlanBeat["edge"], { label: string; className: string }> = {
  you: { label: "You're stronger", className: "bg-primary-light text-primary-light-foreground" },
  them: { label: "They're stronger", className: "bg-danger-light text-danger-light-foreground" },
  even: { label: "Even", className: "bg-secondary text-secondary-foreground" },
};

export function LanePlanPanel({ plan }: { plan: MatchupPlan }): React.ReactElement {
  const { beats, wavePlan } = plan;
  const waves = [
    { label: "Early waves", value: wavePlan.earlyWaves },
    { label: "After six", value: wavePlan.afterSix },
    { label: "Recall window", value: wavePlan.recallWindow },
  ].filter((row) => row.value);

  return (
    <Panel
      id="beats"
      title="How the lane goes"
      description="In order, from the first wave to the end of laning."
      action={<AiChip />}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {beats.length > 0 ? (
          <ol className="flex min-w-0 flex-col">
            {beats.map((beat, index) => {
              const edge = EDGES[beat.edge];
              return (
                <li key={`${beat.marker}-${index}`} className="relative flex min-w-0 gap-3">
                  {/* The rail joins this dot to the next beat, so the last one has none. */}
                  {index < beats.length - 1 && (
                    <span aria-hidden className="absolute top-3 bottom-0 left-[5px] w-px bg-border" />
                  )}
                  <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
                  <div className="min-w-0 flex-1 pb-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-foreground">
                        {MARKER_LABELS[beat.marker]}
                      </h3>
                      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", edge.className)}>
                        {edge.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{beat.advice}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <EmptyNote title="No lane timeline came back">
            The plan didn&apos;t name a moment in the lane worth calling out.
          </EmptyNote>
        )}

        {waves.length > 0 && (
          <div className="flex min-w-0 flex-col gap-2">
            <SubHead>Waves</SubHead>
            <dl className="flex flex-col gap-3 rounded-md bg-card-alt p-4 ring-1 ring-inset ring-border">
              {waves.map((row) => (
                <div key={row.label} className="min-w-0">
                  <dt className="text-xs font-semibold text-muted-foreground">{row.label}</dt>
                  <dd className="mt-0.5 text-sm text-foreground">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Tips                                                                        */
/* -------------------------------------------------------------------------- */

export function TipsPanel({ dd, plan }: { dd: StaticData; plan: MatchupPlan }): React.ReactElement {
  const { alternative, avoid, tips } = plan;

  return (
    <Panel id="tips" title="Tips" description="What to do, and what to skip." action={<AiChip />}>
      <div className="flex flex-col gap-6">
        {tips.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {tips.map((tip, index) => (
              <li
                key={`${tip.title}-${index}`}
                className="flex min-w-0 flex-col gap-1 rounded-md bg-card-alt p-3 ring-1 ring-inset ring-border"
              >
                <h3 className="font-display text-sm font-bold text-foreground">{tip.title}</h3>
                <p className="text-sm text-muted-foreground">{tip.detail}</p>
              </li>
            ))}
          </ul>
        )}

        {avoid.length > 0 && (
          <div className="flex flex-col gap-2 rounded-md bg-danger-light p-4 ring-1 ring-inset ring-danger-ring">
            <h3 className="font-display text-sm font-bold text-danger-light-foreground">Don&apos;t</h3>
            <ul className="flex flex-col gap-1.5">
              {avoid.map((line, index) => (
                <li key={`${line}-${index}`} className="flex min-w-0 gap-2 text-sm text-foreground">
                  <Ban className="mt-0.5 size-4 shrink-0 text-danger-light-foreground" aria-hidden />
                  <span className="min-w-0">{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Always rendered: a plan that shows one setup and no alternative reads
            as the only way to play the matchup, which it never is. */}
        <div className="flex flex-col gap-3 rounded-md bg-card-alt p-4 ring-1 ring-inset ring-border">
          <SubHead>Second option</SubHead>
          {alternative.when ? (
            <p className="text-sm text-foreground">When {alternative.when}</p>
          ) : (
            <p className="text-sm text-muted-foreground">The plan didn&apos;t say when to switch to this one.</p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {alternative.keystone !== null && (
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <RuneIcon dd={dd} id={alternative.keystone} size={28} />
                <span className="min-w-0 font-medium text-foreground">{runeName(dd, alternative.keystone)}</span>
              </span>
            )}
            {alternative.summonerSpells.length > 0 && <SpellList dd={dd} ids={alternative.summonerSpells} size={22} />}
          </div>
          <PlanNote text={alternative.note} />
        </div>
      </div>
    </Panel>
  );
}
