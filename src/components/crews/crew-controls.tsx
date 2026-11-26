"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Link2, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/dropdown";
import { Field, Input } from "@/components/ui/input";
import { createCrewAction, removeGameAction, removeMemberAction, type ActionResult } from "@/lib/crews/actions";
import { DEFAULT_REGION, REGIONS, getRegion } from "@/lib/riot/regions";
import { cn } from "@/lib/utils";
import { useStoredRegion } from "@/components/lol/stored-region";

const noopSubscribe = () => () => {};
const useMounted = () => React.useSyncExternalStore(noopSubscribe, () => true, () => false);

/* -------------------------------------------------------------------------- */
/* Share link                                                                  */
/* -------------------------------------------------------------------------- */

export function ShareLink({ path }: { path: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      iconLeft={copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked: the address bar still has the link.
        }
      }}
    >
      {copied ? "Link copied" : "Copy invite link"}
    </Button>
  );
}

/* -------------------------------------------------------------------------- */
/* Remove (member or game) with an inline confirm                              */
/* -------------------------------------------------------------------------- */

export function RemoveButton({
  crewId,
  target,
  kind,
  label,
}: {
  crewId: string;
  target: string;
  kind: "member" | "game";
  label: string;
}) {
  const [confirming, setConfirming] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        aria-label={label}
        onClick={() => setConfirming(true)}
        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-danger-light hover:text-danger-light-foreground"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <Button
        size="xs"
        variant="danger-light"
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            await (kind === "member" ? removeMemberAction(crewId, target) : removeGameAction(crewId, target));
            setConfirming(false);
          })
        }
      >
        Remove
      </Button>
      <Button size="xs" variant="ghost" onClick={() => setConfirming(false)} disabled={pending}>
        Keep
      </Button>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Local date                                                                  */
/* -------------------------------------------------------------------------- */

/** A date in the viewer's own time zone (rendered after hydration). */
export function LocalDate({ timestamp }: { timestamp: number }) {
  const mounted = useMounted();
  if (!mounted) return <span className="text-muted-foreground">—</span>;
  return (
    <time dateTime={new Date(timestamp).toISOString()}>
      {new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
    </time>
  );
}

/* -------------------------------------------------------------------------- */
/* Crews remembered in this browser                                            */
/* -------------------------------------------------------------------------- */

const KEY = "lanewise:crews";
const listeners = new Set<() => void>();

interface SavedCrew {
  id: string;
  name: string;
  region: string;
}

function readSaved(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseSaved(raw: string): SavedCrew[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function subscribeSaved(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

export function RememberCrew({ crew }: { crew: SavedCrew }) {
  React.useEffect(() => {
    const rest = parseSaved(readSaved()).filter((c) => c.id !== crew.id);
    try {
      localStorage.setItem(KEY, JSON.stringify([crew, ...rest].slice(0, 10)));
    } catch {
      // Storage unavailable.
    }
    listeners.forEach((notify) => notify());
  }, [crew]);
  return null;
}

export function YourCrews() {
  const raw = React.useSyncExternalStore(subscribeSaved, readSaved, () => "[]");
  const crews = React.useMemo(() => parseSaved(raw), [raw]);
  if (!crews.length) return null;
  return (
    <section aria-labelledby="your-crews" className="flex flex-col gap-3">
      <h2 id="your-crews" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Your crews on this device
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {crews.map((c) => (
          <li key={c.id}>
            <Link
              href={`/crews/${c.id}`}
              className="flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-inset ring-border transition-colors hover:bg-accent/50"
            >
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary-light text-primary-light-foreground">
                <Users className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{c.name}</span>
              <span className="text-xs text-muted-foreground uppercase">{c.region}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Create                                                                      */
/* -------------------------------------------------------------------------- */

const REGION_OPTIONS: SelectOption[] = REGIONS.map((r) => ({ value: r.slug, label: r.label, description: r.short }));

export function CreateCrewForm() {
  const [state, action, pending] = React.useActionState<ActionResult | null, FormData>(createCrewAction, null);
  // Start from the server the visitor searches on (the header's region).
  const stored = useStoredRegion();
  const [picked, setPicked] = React.useState<string | null>(null);
  const region = picked ?? getRegion(stored ?? "")?.slug ?? DEFAULT_REGION.slug;

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="Crew name" htmlFor="crew-name" required>
        <Input id="crew-name" name="name" required maxLength={40} placeholder="e.g. Friday office customs" className="text-base sm:text-sm" />
      </Field>
      <Field label="Server" hint="Where your crew's accounts play.">
        <Select
          options={REGION_OPTIONS}
          value={region}
          onChange={setPicked}
          name="region"
          aria-label="Server"
          size="md"
          panelClassName="w-full"
        />
      </Field>
      <Button type="submit" loading={pending} iconLeft={<Plus className="size-4" />}>
        Create crew
      </Button>
      <p role="status" className={cn("min-h-4 text-sm text-danger-light-foreground", state?.ok && "hidden")}>
        {state && !state.ok ? state.error : ""}
      </p>
    </form>
  );
}
