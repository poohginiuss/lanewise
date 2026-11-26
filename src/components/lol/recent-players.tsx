"use client";

import * as React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { GameImage } from "./game-image";

/* Recently viewed profiles, kept in this browser only. */

const KEY = "lanewise:recent";
const MAX = 8;

export interface RecentPlayer {
  path: string;
  name: string;
  tag: string;
  region: string;
  icon?: string;
}

const listeners = new Set<() => void>();

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function write(list: RecentPlayer[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    // Storage unavailable: nothing to remember.
  }
  listeners.forEach((notify) => notify());
}

function parse(raw: string): RecentPlayer[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** Records the current profile at the front of the recent list. */
export function RememberPlayer({ player }: { player: RecentPlayer }) {
  React.useEffect(() => {
    const rest = parse(read()).filter((p) => p.path !== player.path);
    write([player, ...rest]);
  }, [player]);
  return null;
}

export function RecentPlayers() {
  const raw = React.useSyncExternalStore(subscribe, read, () => "[]");
  const players = React.useMemo(() => parse(raw), [raw]);
  if (!players.length) return null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Recently viewed
      </p>
      <ul className="flex flex-wrap gap-2">
        {players.map((p) => (
          <li key={p.path} className="flex items-center rounded-md bg-secondary-light ring-1 ring-inset ring-secondary-ring">
            <Link
              href={p.path}
              className="flex items-center gap-2 rounded-md py-1 pr-1 pl-1 text-sm text-foreground transition-colors hover:text-primary-light-foreground"
            >
              <GameImage src={p.icon} alt="" size={22} className="rounded-full" />
              <span className="max-w-40 truncate">{p.name}</span>
              <span className="text-muted-foreground">#{p.tag}</span>
              <span className="rounded bg-secondary px-1 text-[10px] font-semibold text-muted-foreground">
                {p.region}
              </span>
            </Link>
            <button
              type="button"
              aria-label={`Remove ${p.name} from recently viewed`}
              onClick={() => write(players.filter((x) => x.path !== p.path))}
              className="mr-1 rounded-full p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
