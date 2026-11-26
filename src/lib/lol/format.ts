const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

export function timeAgo(timestamp: number, now: number): string {
  const seconds = (timestamp - now) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

/** 1465 → "24m 25s". */
export function gameLength(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

export function kdaRatio(kills: number, deaths: number, assists: number): string {
  return deaths === 0 ? "Perfect" : ((kills + assists) / deaths).toFixed(2);
}

export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

const TIER_NAMES: Record<string, string> = {
  IRON: "Iron",
  BRONZE: "Bronze",
  SILVER: "Silver",
  GOLD: "Gold",
  PLATINUM: "Platinum",
  EMERALD: "Emerald",
  DIAMOND: "Diamond",
  MASTER: "Master",
  GRANDMASTER: "Grandmaster",
  CHALLENGER: "Challenger",
};

const APEX = new Set(["MASTER", "GRANDMASTER", "CHALLENGER"]);

/** "GOLD" + "II" → "Gold II"; apex tiers have no division. */
export function tierLabel(tier: string, rank: string): string {
  const name = TIER_NAMES[tier] ?? tier;
  return APEX.has(tier) ? name : `${name} ${rank}`;
}

export function queueTypeLabel(queueType: string): string {
  if (queueType === "RANKED_SOLO_5x5") return "Ranked Solo/Duo";
  if (queueType === "RANKED_FLEX_SR") return "Ranked Flex";
  return queueType;
}
