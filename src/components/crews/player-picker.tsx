"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverPanel, useDismiss } from "@/components/ui/popover";
import { GameImage } from "@/components/lol/game-image";
import { usePlayerSuggestions, type Suggestion } from "@/components/lol/use-player-suggestions";
import { addMemberAction, type ActionResult } from "@/lib/crews/actions";
import { cn } from "@/lib/utils";

/** Adds a crew member by Riot ID, with the same suggestions as the main search. */
export function PlayerPicker({
  crewId,
  region,
  defaultTag,
  disabled,
}: {
  crewId: string;
  region: string;
  defaultTag: string;
  disabled?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [result, setResult] = React.useState<ActionResult | null>(null);
  const [pending, startTransition] = React.useTransition();
  const id = React.useId();

  const { players } = usePlayerSuggestions(region, query);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const showList = open && players.length > 0;
  const activeIndex = active < players.length ? active : -1;

  const add = (riotId: string) => {
    setOpen(false);
    startTransition(async () => {
      const outcome = await addMemberAction(crewId, riotId);
      setResult(outcome);
      if (outcome.ok) setQuery("");
    });
  };
  const choose = (p: Suggestion) => add(`${p.gameName}#${p.tagLine}`);

  return (
    <div ref={ref} className="relative flex flex-col gap-2">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (showList && activeIndex >= 0) choose(players[activeIndex]);
          else if (query.trim()) add(query);
        }}
      >
        <label htmlFor={`${id}-member`} className="sr-only">
          Add a member by Riot ID
        </label>
        <Input
          id={`${id}-member`}
          size="sm"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={`Name #${defaultTag}`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
            setResult(null);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive(Math.min(players.length - 1, activeIndex + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive(Math.max(-1, activeIndex - 1));
            }
          }}
          className="text-base sm:text-xs"
        />
        <Button
          type="submit"
          size="sm"
          loading={pending}
          disabled={disabled || !query.trim()}
          iconLeft={<UserPlus className="size-4" />}
        >
          Add
        </Button>
      </form>

      {showList && (
        <PopoverPanel className="top-10 w-full p-1.5">
          <ul id={`${id}-list`} role="listbox" aria-label="Matching players">
            {players.map((p, i) => (
              <li
                key={p.path}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(p)}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm",
                  i === activeIndex ? "bg-accent" : "hover:bg-accent",
                )}
              >
                <GameImage src={p.icon ?? undefined} alt="" size={24} className="rounded-full" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold text-foreground">{p.gameName}</span>{" "}
                  <span className="text-muted-foreground">#{p.tagLine}</span>
                </span>
                {p.level !== null && <span className="text-xs text-muted-foreground">Lv {p.level}</span>}
              </li>
            ))}
          </ul>
        </PopoverPanel>
      )}

      <p
        role="status"
        className={cn(
          "min-h-4 text-xs",
          result?.ok ? "text-primary-light-foreground" : "text-danger-light-foreground",
        )}
      >
        {result ? (result.ok ? result.message : result.error) : ""}
      </p>
    </div>
  );
}
