import { ZONE_LABEL, type Zone } from "@/lib/lol/map";
import type { Position } from "@/lib/lol/model";
import type { MetricKey, MetricSummary } from "./lane";

/* Turns metric gaps into coaching copy that quotes the player's own numbers. */

const DECIMALS: Partial<Record<MetricKey, number>> = { vision: 2 };

export function formatMetric(key: MetricKey, value: number, format: MetricSummary["format"]): string {
  switch (format) {
    case "percent":
      return `${Math.round(value * 100)}%`;
    case "gold":
    case "number":
      return Math.round(value).toLocaleString("en-US");
    case "decimal":
      return value.toFixed(DECIMALS[key] ?? 1);
  }
}

/** Signed difference, e.g. "+12", "−0.4", "+8 pts" for percentages. */
export function formatDiff(m: MetricSummary): string {
  const sign = m.diff > 0 ? "+" : m.diff < 0 ? "−" : "±";
  const abs = Math.abs(m.diff);
  if (m.format === "percent") return `${sign}${Math.round(abs * 100)} pts`;
  if (m.format === "decimal") return `${sign}${abs.toFixed(DECIMALS[m.key] ?? 1)}`;
  return `${sign}${Math.round(abs).toLocaleString("en-US")}`;
}

export interface Advice {
  key: MetricKey;
  title: string;
  body: string;
  drill: string;
}

export interface AdviceContext {
  mainPosition: Position | null;
  /** Most common zone for deaths before 14:00, if known. */
  earlyDeathZone?: Zone;
}

const games = (m: MetricSummary) => `behind in ${m.behind} of ${m.games} games`;

export function leverAdvice(m: MetricSummary, ctx: AdviceContext): Advice {
  const you = formatMetric(m.key, m.you, m.format);
  const opp = formatMetric(m.key, m.opponent, m.format);
  const gap = formatMetric(m.key, Math.abs(m.diff), m.format);
  const jungle = ctx.mainPosition === "JUNGLE";
  const support = ctx.mainPosition === "UTILITY";

  switch (m.key) {
    case "csAt10":
      return {
        key: m.key,
        title: jungle ? "Clear faster in the first 10 minutes" : "Farm better in the first 10 minutes",
        body: `At 10:00 you have ${you} CS to your opponent's ${opp} (${games(m)}).`,
        drill: jungle
          ? "Plan your full clear before loading in, and never walk past a camp that's up."
          : "Last-hit first, trade second. Never miss a cannon, and shove the wave before you recall so you don't lose one.",
      };
    case "goldAt15":
      return {
        key: m.key,
        title: "Stop losing gold before 15:00",
        body: `You're ${gap} gold behind your lane opponent at 15:00 on average (${games(m)}).`,
        drill:
          "Recall on a crashed wave, not a building one, and skip trades when the enemy wave is bigger than yours.",
      };
    case "xpAt15":
      return {
        key: m.key,
        title: "Keep up on levels",
        body: `You're ${gap} XP behind at 15:00 — about a level in close games (${games(m)}).`,
        drill: "Stay for full waves; only roam or recall when your wave is pushed into their tower.",
      };
    case "earlyDeaths": {
      const where = ctx.earlyDeathZone ? ` Most of them happen in ${ZONE_LABEL[ctx.earlyDeathZone]}.` : "";
      return {
        key: m.key,
        title: "Die less before 14:00",
        body: `You die ${you} times before 14:00 per game; your opponents die ${opp} times.${where}`,
        drill: ctx.earlyDeathZone
          ? `Before stepping into ${ZONE_LABEL[ctx.earlyDeathZone]}, check where the enemy jungler was last seen and have a ward there.`
          : "Track the enemy jungler: note their last sighting and don't extend past your ward coverage when they could be near.",
      };
    }
    case "leadAt14":
      return {
        key: m.key,
        title: "Win more lanes",
        body: `You end laning 20%+ ahead in ${you} of games; your opponents do it in ${opp}.`,
        drill:
          "Pick the matchup you lose most often and review the first three levels: who has lane priority and when.",
      };
    case "deaths":
      return {
        key: m.key,
        title: "Die less overall",
        body: `You die ${you} times a game; your opponents die ${opp} times (${games(m)}).`,
        drill: "Before pushing a side lane, ward the side you're pushing towards and leave when enemies go missing.",
      };
    case "vision":
      return {
        key: m.key,
        title: "Light up the map",
        body: `Your vision score is ${you} a minute to your opponent's ${opp} (${games(m)}).`,
        drill: support || jungle
          ? "Swap to Oracle Lens after your first item and clear wards before every objective spawns."
          : "Buy a Control Ward on every recall and drop your trinket before the enemy jungler's likely gank path.",
      };
    case "killParticipation":
      return {
        key: m.key,
        title: "Show up to more fights",
        body: `You take part in ${you} of your team's kills; your counterpart takes part in ${opp}.`,
        drill: jungle
          ? "Path towards the lane with priority, and be next to fights instead of farming the far side."
          : support
            ? "After a bot-lane recall, roam mid or into the river with your jungler."
            : "When your wave is pushed, rotate towards the next objective with your jungler.",
      };
    case "damageShare":
      return {
        key: m.key,
        title: "Deal more of your team's damage",
        body: `You deal ${you} of your team's damage; your opponents deal ${opp} of theirs.`,
        drill: "In fights, hit the closest safe target and stay alive to keep dealing damage, rather than diving the backline.",
      };
    case "soloKills":
      return {
        key: m.key,
        title: "Win more 1v1s",
        body: `You get ${you} solo kills a game to your opponent's ${opp}.`,
        drill: "Learn your champion's level 2, 3 and 6 power spikes and trade when you hit them first.",
      };
    case "objectives":
      return {
        key: m.key,
        title: "Be there for objectives",
        body: `You take part in ${you} dragon, Baron or Herald kills a game; your opponents take part in ${opp}.`,
        drill: jungle
          ? "Track spawn timers and reset about a minute before dragon or Baron spawns, so you arrive with full health and items."
          : "When an objective is about to spawn, shove your wave first, then move to the pit with your jungler.",
      };
  }
}

export function strengthLine(m: MetricSummary): string {
  const you = formatMetric(m.key, m.you, m.format);
  const opp = formatMetric(m.key, m.opponent, m.format);
  const ahead = m.games - m.behind;
  return `${m.label}: ${you} vs ${opp} — ahead in ${ahead} of ${m.games} games`;
}
