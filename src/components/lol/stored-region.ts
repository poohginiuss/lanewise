"use client";

import * as React from "react";

/** The region the visitor last searched; region pickers start from it. */
const STORAGE_KEY = "lanewise:region";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The stored region slug, or null (also during server rendering). */
export function useStoredRegion(): string | null {
  return React.useSyncExternalStore(subscribe, read, () => null);
}

export function rememberRegion(slug: string) {
  try {
    localStorage.setItem(STORAGE_KEY, slug);
  } catch {
    // Private mode: the region just won't be remembered.
  }
}
