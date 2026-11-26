"use client";

import Link from "next/link";
import { CircleAlert, RotateCw } from "lucide-react";
import { ProblemCard } from "./states";

/** Shown by error boundaries for anything the pages didn't handle themselves. */
export function ErrorFallback({
  error,
  retry,
  context,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  context: string;
}) {
  return (
    <div className="px-4 py-12 sm:px-6">
      <ProblemCard
        icon={CircleAlert}
        title="Something went wrong"
        timer={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={retry}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <RotateCw className="size-4" aria-hidden />
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-md bg-secondary px-5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary-hover"
            >
              Back to search
            </Link>
          </div>
        }
      >
        <p>We couldn&apos;t load {context}. Trying again usually fixes it.</p>
        {process.env.NODE_ENV === "development" && (
          <pre className="mt-4 max-h-40 overflow-auto rounded-lg bg-background p-3 text-left font-mono text-xs whitespace-pre-wrap text-danger-light-foreground">
            {error.message}
          </pre>
        )}
        {error.digest && <p className="mt-2 text-xs">Reference: {error.digest}</p>}
      </ProblemCard>
    </div>
  );
}
