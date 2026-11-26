"use client";

import * as React from "react";
import { CircleCheck, CircleX, CopyCheck, FileUp, Info, TriangleAlert, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/toggles";
import {
  addGamesAction,
  addPlayersAction,
  setCrewRegionAction,
  type AddGamesResult,
  type AddPlayersResult,
} from "@/lib/crews/actions";
import { gameFingerprint } from "@/lib/crews/fingerprint";
import { readReplay, type ReplayPlayer } from "@/lib/crews/replay";
import type { UploadedGame } from "@/lib/crews/types";
import { regionOfPlatform } from "@/lib/riot/regions";
import { cn } from "@/lib/utils";

interface Pending {
  key: string;
  name: string;
  /** Server from the file name, e.g. `SG2`. */
  platform?: string;
  game?: UploadedGame;
  /** The game's fingerprint, the same id the server stores. */
  id?: string;
  error?: string;
}

interface Newcomer {
  key: string;
  gameName: string;
  tagLine: string;
  replayId: string;
  games: number;
}

const idKey = (riotId: string) => riotId.toLowerCase().replace(/\s+/g, "");
const riotIdKey = (name: string, tag: string) => idKey(`${name}#${tag}`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The client names replays PLATFORM-GAMEID.rofl, e.g. `SG2-174910721.rofl`. */
function fromFileName(name: string) {
  const match = /^([a-z]+\d*)-(\d{1,15})\b/i.exec(name);
  return { platform: match?.[1].toUpperCase(), riotGameId: Number(match?.[2]) || undefined };
}

function lineup(game: UploadedGame) {
  const blue = game.players.filter((p) => p.team === 100).length;
  return `${blue}v${game.players.length - blue}`;
}

/**
 * Reads replays in the browser and uploads only their scoreboards. A 20 MB
 * .rofl becomes a few KB, so there's nothing big to send. Players who aren't
 * in the crew yet can be added straight from the files.
 */
export function ReplayUpload({
  crewId,
  members,
  gameIds,
  region,
}: {
  crewId: string;
  members: { riotId: string; replayId?: string }[];
  /** Fingerprints of the games already in the crew. */
  gameIds: string[];
  /** The crew's server. */
  region: { slug: string; label: string };
}) {
  const [files, setFiles] = React.useState<Pending[]>([]);
  const [choices, setChoices] = React.useState<Map<string, boolean>>(() => new Map());
  const [dragging, setDragging] = React.useState(false);
  const [gamesResult, setGamesResult] = React.useState<AddGamesResult | null>(null);
  const [playersResult, setPlayersResult] = React.useState<AddPlayersResult | null>(null);
  const [movingTo, setMovingTo] = React.useState<string | null>(null);
  const [addingGames, startAddingGames] = React.useTransition();
  const [addingPlayers, startAddingPlayers] = React.useTransition();
  const [moving, startMoving] = React.useTransition();
  const inputId = React.useId();
  const playersId = React.useId();

  const read = async (list: FileList | File[]) => {
    setGamesResult(null);
    setPlayersResult(null);
    const parsed = await Promise.all(
      [...list].slice(0, 30).map(async (file): Promise<Pending> => {
        const key = `${file.name}:${file.size}`;
        const { platform, riotGameId } = fromFileName(file.name);
        try {
          const replay = await readReplay(file);
          return {
            key,
            name: file.name,
            platform,
            game: { riotGameId, playedAt: file.lastModified || Date.now(), ...replay },
            id: gameFingerprint(replay.durationSeconds, replay.players),
          };
        } catch (error) {
          return { key, name: file.name, error: (error as Error).message };
        }
      }),
    );
    setFiles((current) => [...current.filter((f) => !parsed.some((p) => p.key === f.key)), ...parsed]);
  };

  const clear = () => {
    setFiles([]);
    setChoices(new Map());
  };

  // Everything below follows the current members, so it updates as players join.
  const known = new Set(members.map((m) => m.riotId));
  const replayIds = new Set(members.flatMap((m) => (m.replayId ? [m.replayId] : [])));
  const isMember = (p: ReplayPlayer) => replayIds.has(p.replayId) || known.has(riotIdKey(p.gameName, p.tagLine));
  const needed = Math.min(4, Math.max(1, members.length)); // the server's rule
  const crewIn = (game: UploadedGame) => game.players.filter(isMember).length;

  // A game already in the crew, or one that's in this upload twice (a
  // renamed copy, or a teammate's download of the same game).
  const stored = new Set(gameIds);
  const firstFile = new Map<string, string>();
  const duplicates = new Map<string, string>();
  for (const f of files) {
    if (!f.id) continue;
    if (stored.has(f.id)) duplicates.set(f.key, "Already in the crew.");
    else if (firstFile.has(f.id)) duplicates.set(f.key, `Same game as ${firstFile.get(f.id)}.`);
    else firstFile.set(f.id, f.name);
  }
  const fresh = files.filter((f) => f.game && !duplicates.has(f.key));
  const ready = fresh.filter((f) => members.length > 0 && crewIn(f.game!) >= needed);
  // The action returns before the refreshed page arrives: until the new
  // members show up in props, keep the button busy and the result back.
  const syncing = Boolean(playersResult?.added.some((id) => !known.has(idKey(id))));

  const newcomers = new Map<string, Newcomer>();
  for (const f of fresh) {
    for (const p of f.game?.players ?? []) {
      if (isMember(p)) continue;
      const key = riotIdKey(p.gameName, p.tagLine);
      const entry = newcomers.get(key) ?? { key, gameName: p.gameName, tagLine: p.tagLine, replayId: p.replayId, games: 0 };
      entry.games++;
      newcomers.set(key, entry);
    }
  }
  const candidates = [...newcomers.values()].sort((a, b) => b.games - a.games || a.gameName.localeCompare(b.gameName));
  // A new crew wants everyone in its games; later on, new faces are usually guests.
  const isChecked = (n: Newcomer) => choices.get(n.key) ?? members.length === 0;
  const selected = candidates.filter(isChecked);

  const platform = files.find((f) => f.game && f.platform)?.platform;
  const playedOn = platform ? regionOfPlatform(platform) : undefined;
  const elsewhere = playedOn && playedOn.slug !== region.slug ? playedOn : undefined;
  // With members, the crew moves only when asked; an empty crew follows its replays.
  const blocked = Boolean(elsewhere && members.length > 0);

  const addPlayers = () =>
    startAddingPlayers(async () => {
      const result = await addPlayersAction(
        crewId,
        platform ?? "",
        selected.map(({ gameName, tagLine, replayId }) => ({ gameName, tagLine, replayId })),
      );
      setPlayersResult(result);
    });

  const move = (slug: string) => {
    setMovingTo(slug);
    startMoving(async () => {
      const result = await setCrewRegionAction(crewId, slug);
      if (!result.ok) setMovingTo(null);
    });
  };

  const addGames = () =>
    startAddingGames(async () => {
      setGamesResult(await addGamesAction(crewId, ready.map((f) => f.game)));
      setPlayersResult(null);
      clear();
    });

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void read(event.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
          dragging ? "border-primary bg-primary-light" : "border-border bg-card-alt",
        )}
      >
        <FileUp className="size-7 text-primary-light-foreground" aria-hidden />
        <p className="text-sm font-medium text-foreground">Drop replay files (.rofl) here</p>
        <input
          id={inputId}
          type="file"
          accept=".rofl"
          multiple
          className="peer sr-only"
          onChange={(event) => {
            if (event.target.files) void read(event.target.files);
            event.target.value = "";
          }}
        />
        <label
          htmlFor={inputId}
          className="cursor-pointer rounded-md bg-secondary px-4 py-1.5 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-secondary-hover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
        >
          or choose files
        </label>
      </div>

      <details className="rounded-lg text-xs text-muted-foreground">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 hover:text-foreground [&::-webkit-details-marker]:hidden">
          <Info className="size-3.5" aria-hidden />
          Where do I find replays?
        </summary>
        <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
          <li>In the League client, open your profile → Match History.</li>
          <li>Click the download icon on the custom game.</li>
          <li>
            The file is saved in <span className="font-mono">Documents\League of Legends\Replays</span>.
          </li>
        </ol>
        <p className="mt-1">One person can upload for everyone: a replay has every player&apos;s stats.</p>
        <p className="mt-1">
          The client only offers your last 20 games, and replays expire with each patch, so upload after
          every session.
        </p>
      </details>

      {files.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Replays">
          {files.map((f) => {
            const inCrew = f.game ? crewIn(f.game) : 0;
            const duplicate = duplicates.get(f.key);
            const isReady = ready.includes(f);
            return (
              <li key={f.key} className="flex items-start gap-2 rounded-lg bg-card-alt px-3 py-2 text-xs">
                {f.error ? (
                  <CircleX className="mt-0.5 size-4 shrink-0 text-danger-light-foreground" aria-hidden />
                ) : duplicate ? (
                  <CopyCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                ) : isReady ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
                ) : (
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-light-foreground" aria-hidden />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-foreground">{f.name}</span>
                  {f.game ? (
                    <>
                      <span className="text-muted-foreground">
                        {clock(f.game.durationSeconds)} · {lineup(f.game)} · {plural(inCrew, "crew member")}
                      </span>
                      {duplicate ? (
                        <span className="text-muted-foreground">{duplicate}</span>
                      ) : !isReady && (
                        <span className="text-warning-light-foreground">
                          {members.length
                            ? `Needs ${needed} crew members to count.`
                            : "Add its players to the crew first."}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-danger-light-foreground">{f.error}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {blocked && elsewhere && (
        <div className="flex flex-col items-start gap-2 rounded-lg bg-warning-light p-3 text-xs text-warning-light-foreground ring-1 ring-inset ring-warning-ring">
          <p>
            These games were played on {elsewhere.label}, but this crew is set to {region.label}. Members are
            looked up on the crew&apos;s server.
          </p>
          <Button
            size="xs"
            variant="warning"
            loading={moving || movingTo === elsewhere.slug}
            onClick={() => move(elsewhere.slug)}
          >
            Move the crew to {elsewhere.label}
          </Button>
        </div>
      )}

      {candidates.length > 0 && (
        <div
          role="group"
          aria-labelledby={playersId}
          className="flex flex-col gap-2 rounded-lg bg-card-alt p-3 ring-1 ring-inset ring-border"
        >
          <p id={playersId} className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <UserPlus className="size-3.5 text-primary-light-foreground" aria-hidden />
            Not in the crew yet
          </p>
          <p className="text-xs text-muted-foreground">
            Tick your regulars. Only add people who agreed to be ranked.
          </p>
          <div className="flex flex-col">
            {candidates.map((n) => (
              <Checkbox
                key={n.key}
                checked={isChecked(n)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setChoices((current) => new Map(current).set(n.key, checked));
                }}
                label={
                  <>
                    {n.gameName}
                    <span className="text-muted-foreground">#{n.tagLine}</span>
                  </>
                }
                count={plural(n.games, "game")}
              />
            ))}
          </div>
          {elsewhere && !blocked && (
            <p className="text-xs text-muted-foreground">
              These games were played on {elsewhere.label}, so the crew moves there.
            </p>
          )}
          <Button
            size="sm"
            variant="secondary"
            block
            loading={addingPlayers || syncing}
            disabled={!selected.length || blocked}
            onClick={addPlayers}
          >
            Add {plural(selected.length, "player")} to the crew
          </Button>
        </div>
      )}

      {playersResult && !syncing && (
        <div role="status" className="flex flex-col gap-1 text-xs">
          {playersResult.added.length > 0 && (
            <p className="text-primary-light-foreground">
              Added {plural(playersResult.added.length, "player")}.
              {playersResult.movedTo && ` The crew now plays on ${playersResult.movedTo}.`}
            </p>
          )}
          {playersResult.problems.map((problem) => (
            <p key={problem} className="text-danger-light-foreground">
              {problem}
            </p>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="flex gap-2">
          {ready.length > 0 && (
            <Button size="sm" block loading={addingGames} onClick={addGames}>
              Add {plural(ready.length, "game")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={clear} disabled={addingGames} className={cn(!ready.length && "ml-auto")}>
            Clear
          </Button>
        </div>
      )}

      {gamesResult && (
        <div role="status" className="flex flex-col gap-1 text-xs">
          <p className={gamesResult.added ? "text-primary-light-foreground" : "text-muted-foreground"}>
            {gamesResult.added ? `Added ${plural(gamesResult.added, "game")}.` : "No new games added."}
            {gamesResult.duplicates > 0 &&
              ` ${gamesResult.duplicates} ${gamesResult.duplicates === 1 ? "was" : "were"} already in the crew.`}
          </p>
          {gamesResult.rejected.map((reason) => (
            <p key={reason} className="text-danger-light-foreground">
              {reason}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
