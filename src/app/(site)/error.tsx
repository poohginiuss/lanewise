"use client";

import { ErrorFallback } from "@/components/lol/error-fallback";

/** Anything else under the site layout; the header and footer stay. */
export default function SiteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorFallback error={error} retry={retry} context="this page" />;
}
