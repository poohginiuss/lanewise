"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Counts down from `seconds`, then calls `onDone` once. */
function useCountdown(seconds: number, onDone: () => void) {
  const [left, setLeft] = React.useState(seconds);
  const done = React.useEffectEvent(onDone);

  React.useEffect(() => {
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => {
      const next = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(next);
      if (next === 0) {
        clearInterval(id);
        done();
      }
    }, 250);
    return () => clearInterval(id);
  }, [seconds]);

  return left;
}

function Ring({ left, total }: { left: number; total: number }) {
  const r = 30;
  const circumference = 2 * Math.PI * r;
  const remaining = total > 0 ? left / total : 0;
  return (
    <div className="relative size-20" aria-hidden>
      <svg viewBox="0 0 72 72" className="size-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" strokeWidth="5" className="stroke-secondary" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - remaining)}
          className="stroke-primary transition-[stroke-dashoffset] duration-300 ease-linear"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-lg font-bold text-foreground tabular-nums">
        {clock(left)}
      </span>
    </div>
  );
}

function Countdown({
  seconds,
  variant,
  onDone,
}: {
  seconds: number;
  variant: "page" | "banner";
  onDone: () => void;
}) {
  const left = useCountdown(seconds, onDone);
  return variant === "page" ? (
    <Ring left={left} total={seconds} />
  ) : (
    <span className="font-semibold text-foreground tabular-nums">{clock(left)}</span>
  );
}

/**
 * Waits out a rate limit, then refreshes the page's server data. If it's
 * still limited, the server sends a new wait and the countdown starts over.
 */
export function RetryTimer({
  seconds,
  variant = "page",
}: {
  seconds: number;
  variant?: "page" | "banner";
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [round, setRound] = React.useState(0);

  const retry = React.useCallback(() => {
    setRound((r) => r + 1);
    startTransition(() => router.refresh());
  }, [router]);

  const countdown = pending ? null : (
    <Countdown key={`${round}-${seconds}`} seconds={Math.max(1, seconds)} variant={variant} onDone={retry} />
  );

  if (variant === "banner") {
    return (
      <span className="inline-flex items-center gap-2">
        {pending ? <span className="text-muted-foreground">loading…</span> : countdown}
        <button
          type="button"
          onClick={retry}
          disabled={pending}
          className="rounded-md px-2 py-1 text-xs font-semibold text-primary-light-foreground transition-colors hover:bg-primary-light disabled:opacity-50"
        >
          Try now
        </button>
      </span>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {pending ? (
        <div className="flex size-20 items-center justify-center" aria-hidden>
          <RotateCw className="size-7 animate-spin text-primary-light-foreground motion-reduce:animate-none" />
        </div>
      ) : (
        countdown
      )}
      <p className="text-sm text-muted-foreground">
        {pending ? "Checking with Riot…" : "We'll retry automatically when the timer runs out."}
      </p>
      <button
        type="button"
        onClick={retry}
        disabled={pending}
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-md bg-secondary px-5 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary-hover",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50",
        )}
      >
        <RotateCw className="size-4" aria-hidden />
        Try now
      </button>
    </div>
  );
}
