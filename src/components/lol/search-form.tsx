"use client";

import * as React from "react";
import Form from "next/form";
import { useParams, useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Select, type SelectOption } from "@/components/ui/dropdown";
import { PopoverPanel, useDismiss } from "@/components/ui/popover";
import { DEFAULT_REGION, REGIONS, getRegion } from "@/lib/riot/regions";
import { cn } from "@/lib/utils";
import { GameImage } from "./game-image";
import { rememberRegion, useStoredRegion } from "./stored-region";
import { searchable, usePlayerSuggestions, type Suggestion } from "./use-player-suggestions";

const REGION_OPTIONS: SelectOption[] = REGIONS.map((r) => ({
  value: r.slug,
  label: r.short,
  description: r.label,
}));

/**
 * Riot ID search with player suggestions. Still a plain GET form to
 * `/search`, so it works before hydration and handles names typed without
 * a tag. `tab` sends the result straight to one profile section.
 */
export function SearchForm({
  size = "lg",
  className,
  tab,
}: {
  size?: "lg" | "sm";
  className?: string;
  tab?: string;
}) {
  const params = useParams<{ region?: string }>();
  const router = useRouter();
  const stored = useStoredRegion();
  const [picked, setPicked] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const id = React.useId();

  const region =
    getRegion(picked ?? "") ??
    getRegion(params.region ?? "") ??
    getRegion(stored ?? "") ??
    DEFAULT_REGION;
  const large = size === "lg";

  const { players, settled } = usePlayerSuggestions(region.slug, query);
  const containerRef = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const showList = open && players.length > 0;
  const activeIndex = active < players.length ? active : -1;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-option-${i}`;

  const remember = () => rememberRegion(region.slug);

  const choose = (player: Suggestion) => {
    remember();
    setOpen(false);
    setQuery(`${player.gameName}#${player.tagLine}`);
    router.push(tab ? `${player.path}/${tab}` : player.path);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // While an IME is composing (Thai, Korean, Chinese…), Enter confirms text.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive(Math.min(players.length - 1, activeIndex + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(Math.max(-1, activeIndex - 1));
    } else if (event.key === "Enter" && showList && activeIndex >= 0) {
      event.preventDefault();
      choose(players[activeIndex]);
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full", className)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Form
        action="/search"
        role="search"
        onSubmit={remember}
        className={cn(
          "flex w-full items-center bg-field ring-1 ring-inset ring-field-ring transition-shadow",
          "focus-within:ring-2 focus-within:ring-primary/70",
          large ? "h-14 rounded-2xl" : "h-10 rounded-xl",
        )}
      >
        {tab && <input type="hidden" name="tab" value={tab} />}
        <Select
          options={REGION_OPTIONS}
          value={region.slug}
          onChange={(value) => {
            setPicked(value);
            setActive(-1);
          }}
          name="region"
          aria-label={`Region: ${region.label}`}
          size={large ? "lg" : "sm"}
          className="h-full shrink-0"
          triggerClassName={cn(
            "h-full w-auto gap-1.5 rounded-none border-r border-field-ring bg-transparent font-semibold text-foreground ring-0",
            "hover:bg-secondary-light hover:ring-0",
            large ? "rounded-l-2xl pr-3 pl-5 text-base" : "rounded-l-xl pr-2 pl-3 text-sm",
          )}
          panelClassName="w-60"
        />

        <label htmlFor={`${id}-q`} className="sr-only">
          Riot ID
        </label>
        <input
          id={`${id}-q`}
          name="q"
          type="text"
          role="combobox"
          required
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={large ? `Game name, or name #${region.defaultTag}` : `Name #${region.defaultTag}`}
          className={cn(
            // w-0 + flex-1: fills the space left but never forces the form
            // wider than the screen (inputs have an intrinsic width).
            "h-full w-0 min-w-0 flex-1 bg-transparent text-base text-foreground outline-hidden placeholder:text-muted-foreground",
            large ? "px-5" : "px-3 sm:text-sm",
          )}
        />

        <button
          type="submit"
          aria-label="Search player"
          className={cn(
            "mr-1.5 inline-flex shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary-hover",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
            large ? "h-11 gap-2 px-5 text-sm font-semibold" : "size-7 rounded-lg",
          )}
        >
          <Search className={large ? "size-4" : "size-3.5"} aria-hidden />
          {large && <span>Search</span>}
        </button>
      </Form>

      {showList && (
        <PopoverPanel className="w-full p-1.5">
          <ul id={listId} role="listbox" aria-label="Matching players" className="flex flex-col">
            {players.map((player, i) => (
              <li
                key={player.path}
                id={optionId(i)}
                role="option"
                aria-selected={i === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(player)}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  i === activeIndex ? "bg-accent" : "hover:bg-accent",
                )}
              >
                <GameImage src={player.icon ?? undefined} alt="" size={28} className="rounded-full" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold text-foreground">{player.gameName}</span>{" "}
                  <span className="text-muted-foreground">#{player.tagLine}</span>
                </span>
                {player.level !== null && (
                  <span className="shrink-0 text-xs text-muted-foreground">Lv {player.level}</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-1 border-t border-border px-2.5 pt-2 pb-1 text-[11px] text-muted-foreground">
            ↑ ↓ to choose · Enter to open · Search checks every tag for the name
          </p>
        </PopoverPanel>
      )}

      <p className="sr-only" aria-live="polite">
        {open && settled && searchable(query)
          ? `${players.length} matching player${players.length === 1 ? "" : "s"}`
          : ""}
      </p>
    </div>
  );
}
