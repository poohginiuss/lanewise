"use client";

import { ErrorFallback } from "@/components/lol/error-fallback";

export default function MatchupError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorFallback error={error} retry={retry} context="the matchup coach" />;
}
