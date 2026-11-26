/* Queue ids from https://static.developer.riotgames.com/docs/lol/queues.json */

const QUEUE_NAMES: Record<number, string> = {
  0: "Custom",
  400: "Normal Draft",
  420: "Ranked Solo/Duo",
  430: "Normal Blind",
  440: "Ranked Flex",
  450: "ARAM",
  480: "Swiftplay",
  490: "Quickplay",
  700: "Clash",
  720: "ARAM Clash",
  900: "ARURF",
  1020: "One for All",
  1300: "Nexus Blitz",
  1400: "Ultimate Spellbook",
  1700: "Arena",
  1710: "Arena",
  1810: "Swarm",
  1820: "Swarm",
  1830: "Swarm",
  1840: "Swarm",
  1900: "URF",
  2300: "Brawl",
  2400: "ARAM: Mayhem",
};

export function queueName(queueId: number): string {
  return QUEUE_NAMES[queueId] ?? "Special mode";
}

/** Matchmade 5v5 Summoner's Rift queues with lanes — the ones worth coaching on. */
export const RIFT_QUEUES = new Set([400, 420, 430, 440, 480, 490, 700]);
