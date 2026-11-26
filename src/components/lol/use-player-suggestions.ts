"use client";

import * as React from "react";

/** Mirrors `PlayerSuggestion` from the server search module. */
export interface Suggestion {
  gameName: string;
  tagLine: string;
  level: number | null;
  icon: string | null;
  path: string;
}

export const searchable = (query: string) => query.replace("#", "").trim().length >= 2;

/** Debounced typeahead against `/api/players`; keeps the last list while typing. */
export function usePlayerSuggestions(region: string, query: string) {
  const [result, setResult] = React.useState<{ key: string; players: Suggestion[] }>({
    key: "",
    players: [],
  });
  const q = query.trim();
  const key = `${region}|${q}`;

  React.useEffect(() => {
    if (!searchable(q)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/players?region=${region}&q=${encodeURIComponent(q)}`,
          { signal: controller.signal },
        );
        if (!response.ok) return;
        const data = (await response.json()) as { players: Suggestion[] };
        setResult({ key, players: data.players });
      } catch {
        // Aborted by a newer keystroke, or offline.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [region, q, key]);

  return {
    players: searchable(q) ? result.players : [],
    settled: result.key === key,
  };
}
