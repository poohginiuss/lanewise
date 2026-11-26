/*
  Reads the end-of-game scoreboard out of a League replay file (.rofl).
  Since the 2023 "ROFL2" format, a replay ends with a metadata JSON — game
  length plus a `statsJson` string holding every player's final stats —
  followed by a 4-byte little-endian length of that JSON. Only that tail is
  read, so a 20 MB replay costs a few hundred KB of work in the browser.
*/

export interface ReplayPlayer {
  gameName: string;
  tagLine: string;
  /** Riot's raw player id in replays (not the API's encrypted PUUID). */
  replayId: string;
  /** Champion's Data Dragon id, e.g. "MonkeyKing". */
  champion: string;
  team: 100 | 200;
  win: boolean;
  position: string;
  kills: number;
  deaths: number;
  assists: number;
  gold: number;
  cs: number;
  damage: number;
  damageTaken: number;
  vision: number;
  wardsPlaced: number;
  ccSeconds: number;
  level: number;
  items: number[];
}

export interface ReplayGame {
  durationSeconds: number;
  players: ReplayPlayer[];
}

type RawStats = Record<string, string | undefined>;

const TAIL_FALLBACK = 2 * 1024 * 1024;

const num = (raw: RawStats, key: string) => {
  const value = Number(raw[key] ?? 0);
  return Number.isFinite(value) && value >= 0 ? value : 0;
};

function toPlayer(raw: RawStats): ReplayPlayer {
  return {
    gameName: raw.RIOT_ID_GAME_NAME || raw.NAME || "Unknown",
    tagLine: raw.RIOT_ID_TAG_LINE ?? "",
    replayId: raw.PUUID ?? "",
    champion: raw.SKIN ?? "",
    team: raw.TEAM === "200" ? 200 : 100,
    win: raw.WIN === "Win",
    position: raw.TEAM_POSITION || raw.INDIVIDUAL_POSITION || "",
    kills: num(raw, "CHAMPIONS_KILLED"),
    deaths: num(raw, "NUM_DEATHS"),
    assists: num(raw, "ASSISTS"),
    gold: num(raw, "GOLD_EARNED"),
    cs: num(raw, "MINIONS_KILLED") + num(raw, "NEUTRAL_MINIONS_KILLED"),
    damage: num(raw, "TOTAL_DAMAGE_DEALT_TO_CHAMPIONS"),
    damageTaken: num(raw, "TOTAL_DAMAGE_TAKEN") + num(raw, "TOTAL_DAMAGE_SELF_MITIGATED"),
    vision: num(raw, "VISION_SCORE"),
    wardsPlaced: num(raw, "WARD_PLACED"),
    ccSeconds: num(raw, "TIME_CCING_OTHERS"),
    level: num(raw, "LEVEL"),
    items: [0, 1, 2, 3, 4, 5, 6].map((i) => num(raw, `ITEM${i}`)),
  };
}

function fromMetadata(json: string): ReplayGame {
  const meta = JSON.parse(json) as { gameLength?: number; statsJson?: string };
  // The client only writes the scoreboard for games played to the end.
  if (typeof meta.statsJson !== "string" || !meta.statsJson.trim()) {
    throw new Error("No scoreboard in this replay — was the game finished?");
  }
  const stats: unknown = JSON.parse(meta.statsJson);
  if (!Array.isArray(stats)) throw new Error("No scoreboard in this replay");
  const players = (stats as RawStats[]).map(toPlayer);
  if (players.length < 2 || players.length > 10) throw new Error("Unexpected number of players");
  return { durationSeconds: Math.round((meta.gameLength ?? 0) / 1000), players };
}

/** Parses a replay `File` (or `Blob`) in the browser, reading only its tail. */
export async function readReplay(file: Blob): Promise<ReplayGame> {
  if (file.size < 16) throw new Error("File is too small to be a replay");
  const magic = new TextDecoder("latin1").decode(await file.slice(0, 4).arrayBuffer());
  if (magic !== "RIOT") throw new Error("Not a League of Legends replay (.rofl)");

  // Preferred: the trailing length says exactly where the metadata starts.
  const lengthBytes = new DataView(await file.slice(file.size - 4).arrayBuffer());
  const length = lengthBytes.getUint32(0, true);
  if (length > 0 && length < file.size - 4 && length < 8 * 1024 * 1024) {
    const json = await file.slice(file.size - 4 - length, file.size - 4).text();
    if (json.startsWith("{")) return fromMetadata(json);
  }

  // Fallback: search the last few MB for the metadata object.
  const tail = await file.slice(Math.max(0, file.size - TAIL_FALLBACK)).text();
  const start = tail.lastIndexOf('{"gameLength"');
  const end = tail.lastIndexOf("}");
  if (start === -1 || end < start) throw new Error("Couldn't find the scoreboard in this replay");
  return fromMetadata(tail.slice(start, end + 1));
}
