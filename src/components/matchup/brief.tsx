import type { ReactElement, ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import type { ChampionDetail, ChampionSpell, MatchupPlan, Role, SkillSlot } from "@/lib/coach/types";
import { ROLE_LABELS } from "@/lib/coach/types";
import type { StaticData } from "@/lib/ddragon";
import { cn } from "@/lib/utils";
import { GameImage } from "@/components/lol/game-image";
import { ChampionIcon } from "@/components/lol/icons";
import { Panel } from "@/components/lol/states";

/*
  The top of the matchup page: who is fighting whom, the one ability that
  decides the lane, and the enemy's whole kit.

  Two of the three layers meet here, and the reader has to be able to tell
  them apart at a glance: Riot's numbers and prose carry a "Riot data" chip,
  anything the model wrote carries an "AI" chip. Nothing here invents a
  figure — every number is printed straight off the props.
*/

/** Riot ships plenty of blank burn strings; a dash keeps the column readable. */
const DASH = "—";

/*
  Difficulty is a word first and a colour second, so a colour-blind reader —
  or anyone skimming a greyscale screenshot — gets the same answer.
*/
const DIFFICULTY: Record<MatchupPlan["difficulty"], { label: string; className: string }> = {
  free: { label: "Free lane", className: "bg-primary-light text-primary-light-foreground" },
  even: { label: "Even lane", className: "bg-secondary text-secondary-foreground" },
  hard: { label: "Hard lane", className: "bg-warning-light text-warning-light-foreground" },
  "very-hard": { label: "Very hard lane", className: "bg-danger-light text-danger-light-foreground" },
};

/**
 * Layer 3. Every id in a plan was checked against Data Dragon, but the
 * reasoning never was — so everything built from `plan` says so on its face.
 */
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

/** Layer 1: Riot's own numbers and wording, which need no hedging. */
function RiotChip() {
  return (
    <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">
      Riot data
    </span>
  );
}

/** "26/23.5/21" is one value per rank; spacing them stops the run-on. */
function perRank(burn: string): string {
  const ranks = burn
    .split("/")
    .map((value) => value.trim())
    .filter(Boolean);
  return ranks.length ? ranks.join(" / ") : DASH;
}

/** Cooldowns arrive as 26 or as 23.5; neither should gain a trailing zero. */
function seconds(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}s`;
}

function SlotBadge({ slot }: { slot: SkillSlot | "P" }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-secondary font-display text-[11px] font-bold text-secondary-foreground">
      {/* The letter is a glyph to the eye and a word to a screen reader. */}
      <span aria-hidden>{slot}</span>
      <span className="sr-only">{slot === "P" ? "Passive" : `${slot} ability`}</span>
    </span>
  );
}

function Prose({ label, ai = false, children }: { label: string; ai?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
        {ai && <AiChip />}
      </p>
      <p className="text-sm text-foreground">{children}</p>
    </div>
  );
}

function Side({ dd, champion, label }: { dd: StaticData; champion: ChampionDetail; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <ChampionIcon dd={dd} id={champion.key} size={44} />
      <span className="flex min-w-0 flex-col">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
        <span className="truncate font-display text-base font-bold text-foreground">{champion.name}</span>
      </span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* The matchup identity                                                        */
/* -------------------------------------------------------------------------- */

export function MatchupBrief({
  dd,
  me,
  them,
  role,
  plan,
  patch,
}: {
  dd: StaticData;
  me: ChampionDetail;
  them: ChampionDetail;
  role: Role;
  /** Null when there is no AI plan: the identity below still stands alone. */
  plan: MatchupPlan | null;
  patch: string;
}): ReactElement {
  const difficulty = plan ? DIFFICULTY[plan.difficulty] : null;
  const summary = plan?.summary.trim();
  const winCondition = plan?.winCondition.trim();

  return (
    <Panel
      id="brief"
      title="Matchup"
      description={`${ROLE_LABELS[role]} · Patch ${patch}`}
      action={
        difficulty && (
          <span className="flex items-center gap-2">
            <AiChip />
            <span className={cn("rounded-md px-2 py-1 text-xs font-semibold", difficulty.className)}>
              <span className="sr-only">Difficulty: </span>
              {difficulty.label}
            </span>
          </span>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Side dd={dd} champion={me} label="You" />
          <span className="font-display text-xs font-bold tracking-wide text-muted-foreground uppercase">vs</span>
          <Side dd={dd} champion={them} label="Enemy" />
        </div>

        {summary || winCondition ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {summary && (
              <div className="min-w-0 rounded-md bg-card-alt p-3">
                <Prose label="The matchup" ai>
                  {summary}
                </Prose>
              </div>
            )}
            {winCondition && (
              <div className="min-w-0 rounded-md bg-card-alt p-3">
                <Prose label="Win condition" ai>
                  {winCondition}
                </Prose>
              </div>
            )}
          </div>
        ) : null}

        {!plan && (
          <p className="text-sm text-muted-foreground">
            There is no AI plan for this matchup, so the rest of the page is Riot&apos;s own data:{" "}
            {them.name}&apos;s abilities with their cooldowns, ranges and costs, and the tips Riot writes for
            both sides of the lane.
          </p>
        )}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* The one ability to respect                                                  */
/* -------------------------------------------------------------------------- */

export function ThreatCard({
  dd,
  them,
  plan,
}: {
  dd: StaticData;
  them: ChampionDetail;
  plan: MatchupPlan | null;
}): ReactElement {
  const threat = plan?.enemyThreat ?? null;
  // The plan names a slot; the ability's real name only ever comes from Riot.
  const threatSlot = threat?.slot ?? null;
  const threatName =
    threatSlot === null
      ? null
      : threatSlot === "P"
        ? them.passive.name
        : (them.spells.find((spell) => spell.slot === threatSlot)?.name ?? null);

  return (
    <Panel
      id="threat"
      title="Play around this"
      description={`Cooldowns, ranges and costs as Riot publishes them for ${them.name}.`}
    >
      <div className="flex flex-col gap-5">
        {threat && (
          <div className="flex flex-col gap-3 rounded-md bg-card-alt p-4 ring-1 ring-inset ring-border">
            <div className="flex flex-wrap items-center gap-2">
              <TriangleAlert className="size-4 shrink-0 text-warning-light-foreground" aria-hidden />
              <span className="text-[11px] font-semibold tracking-wide text-warning-light-foreground uppercase">
                Biggest threat
              </span>
              <AiChip />
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <ChampionIcon dd={dd} id={them.key} size={32} />
              <SlotBadge slot={threat.slot} />
              {threatName && (
                <span className="min-w-0 font-display text-base font-bold text-foreground">{threatName}</span>
              )}
              {/*
                A null cooldown failed the cross-check against Riot's data and
                was stripped, so no number is shown at all — the table below
                still carries every cooldown Riot does publish.
              */}
              {threat.cooldownSeconds !== null && (
                <span className="rounded-md bg-warning-light px-2 py-0.5 text-xs font-semibold text-warning-light-foreground tabular-nums">
                  {seconds(threat.cooldownSeconds)} cooldown
                  {threat.slot !== "P" && threat.rank >= 1 ? ` at rank ${threat.rank}` : ""}
                </span>
              )}
            </div>

            {threat.whatItDoes.trim() && <Prose label="What it does">{threat.whatItDoes}</Prose>}
            {threat.howToPunish.trim() && <Prose label="How to punish it">{threat.howToPunish}</Prose>}
          </div>
        )}

        <section aria-labelledby="threat-abilities" className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="threat-abilities" className="font-display text-sm font-bold text-foreground">
              Every cooldown they have
            </h3>
            <RiotChip />
          </div>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[32rem] text-xs">
              <caption className="sr-only">
                Cooldown, range and cost for each of {them.name}&apos;s abilities, one value per rank, from
                Riot&apos;s data.
              </caption>
              <thead className="text-muted-foreground">
                <tr className="text-left">
                  <th scope="col" className="pb-2 font-medium">
                    Slot
                  </th>
                  <th scope="col" className="pb-2 font-medium">
                    Ability
                  </th>
                  <th scope="col" className="pb-2 pl-3 font-medium">
                    Cooldown per rank
                  </th>
                  <th scope="col" className="pb-2 pl-3 font-medium">
                    Range
                  </th>
                  <th scope="col" className="pb-2 pl-3 font-medium">
                    Cost
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Riot publishes no cooldown, range or cost for a passive. */}
                <tr className="border-t border-border/60">
                  <td className="py-2">
                    <SlotBadge slot="P" />
                  </td>
                  <th scope="row" className="py-2 pr-3 text-left font-normal text-foreground">
                    {them.passive.name}
                  </th>
                  <td className="py-2 pl-3 text-muted-foreground">{DASH}</td>
                  <td className="py-2 pl-3 text-muted-foreground">{DASH}</td>
                  <td className="py-2 pl-3 text-muted-foreground">{DASH}</td>
                </tr>
                {them.spells.map((spell) => (
                  <tr key={spell.slot} className="border-t border-border/60">
                    <td className="py-2">
                      <SlotBadge slot={spell.slot} />
                    </td>
                    <th scope="row" className="py-2 pr-3 text-left font-normal text-foreground">
                      {spell.name}
                    </th>
                    <td className="py-2 pl-3 text-foreground tabular-nums">{perRank(spell.cooldownBurn)}</td>
                    <td className="py-2 pl-3 text-muted-foreground tabular-nums">{perRank(spell.rangeBurn)}</td>
                    <td className="py-2 pl-3 text-muted-foreground tabular-nums">{perRank(spell.costBurn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Their whole kit                                                             */
/* -------------------------------------------------------------------------- */

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground tabular-nums">{value}</dd>
    </div>
  );
}

function KitRow({
  slot,
  name,
  image,
  text,
  spell,
}: {
  slot: SkillSlot | "P";
  name: string;
  image: string;
  text: string;
  /** Left out for the passive, which has no numbers to print. */
  spell?: ChampionSpell;
}) {
  return (
    <li className="flex min-w-0 gap-3 border-t border-border/60 py-3 first:border-t-0 first:pt-0">
      {/* Decorative: the slot badge and name beside it already say which ability this is. */}
      <GameImage src={image} alt="" size={40} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <SlotBadge slot={slot} />
          <h3 className="min-w-0 font-display text-sm font-bold text-foreground">{name}</h3>
        </div>
        {spell && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <Stat label="Cooldown" value={perRank(spell.cooldownBurn)} />
            <Stat label="Range" value={perRank(spell.rangeBurn)} />
            <Stat label="Cost" value={perRank(spell.costBurn)} />
          </dl>
        )}
        {text && <p className="text-sm text-muted-foreground">{text}</p>}
      </div>
    </li>
  );
}

function TipList({ title, tips }: { title: string; tips: string[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-md bg-card-alt p-4">
      <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold text-foreground">
        {title}
        <RiotChip />
      </h3>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
        {tips.map((tip, index) => (
          <li key={index}>{tip}</li>
        ))}
      </ul>
    </section>
  );
}

export function EnemyKit({ them, mine }: { them: ChampionDetail; mine: ChampionDetail }): ReactElement {
  // Riot dropped its tips for ~25 champions: an empty array gets no heading.
  const hasTips = them.allytips.length > 0 || mine.enemytips.length > 0;

  return (
    <Panel
      id="kit"
      title="Their kit"
      description={`Every ability ${them.name} has, in Riot's words.`}
      action={<RiotChip />}
    >
      <div className="flex flex-col gap-5">
        <ul className="flex flex-col">
          <KitRow slot="P" name={them.passive.name} image={them.passive.image} text={them.passive.text} />
          {them.spells.map((spell) => (
            <KitRow
              key={spell.slot}
              slot={spell.slot}
              name={spell.name}
              image={spell.image}
              text={spell.description}
              spell={spell}
            />
          ))}
        </ul>

        {hasTips && (
          <div className="grid gap-4 md:grid-cols-2">
            {them.allytips.length > 0 && <TipList title="What Riot tells them" tips={them.allytips} />}
            {mine.enemytips.length > 0 && (
              <TipList title="What Riot tells them about you" tips={mine.enemytips} />
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
