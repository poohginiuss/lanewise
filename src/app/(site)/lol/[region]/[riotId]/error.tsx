"use client";

import { ErrorFallback } from "@/components/lol/error-fallback";

/** A tab failed; the player header above it stays. */
export default function ProfileTabError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorFallback error={error} retry={retry} context="this section" />;
}
