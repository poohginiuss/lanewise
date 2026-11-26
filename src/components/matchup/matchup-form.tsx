"use client";

import * as React from "react";
import Form from "next/form";
import { ArrowLeftRight, Pencil } from "lucide-react";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/coach/types";
import { DEFAULT_REGION, REGIONS, getRegion, type Region } from "@/lib/riot/regions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, type SelectOption } from "@/components/ui/dropdown";
import { PopoverPanel, useDismiss } from "@/components/ui/popover";
import { GameImage } from "@/components/lol/game-image";
import { rememberRegion, useStoredRegion } from "@/components/lol/stored-region";
import { searchable, usePlayerSuggestions } from "@/components/lol/use-player-suggestions";

/*
  The input for the matchup coach. Two sides, each with a champion field and a
  Riot ID field, all four optional — a player can be called "Ahri", so one
  combined box could never tell a champion from a name.

  It stays a plain GET form to /matchup: it works before hydration, and every
  result is a URL someone can share or bookmark.
*/

export interface MatchupFormValues {
  region: string;
  champ: string;
  me: string;
  vschamp: string;
  vs: string;
  role: string;
}

interface Champion {
  key: number;
  name: string;
  id: string;
  image: string;
}

/** The four fields the swap button exchanges, plus the role. */
interface Sides {
  champ: string;
  me: string;
  vschamp: string;
  vs: string;
  role: Role;
}

/** Long enough to recognise a champion, short enough to stay scannable. */
const LIST_LIMIT = 8;

const REGION_OPTIONS: SelectOption[] = REGIONS.map((r) => ({
  value: r.slug,
  label: r.short,
  description: r.label,
}));

const isRole = (value: string): value is Role => (ROLES as string[]).includes(value);

function findChampion(champions: Champion[], raw: string): Champion | undefined {
  const needle = raw.trim().toLowerCase();
  if (!needle) return undefined;
  return champions.find(
    (c) => c.name.toLowerCase() === needle || c.id.toLowerCase() === needle,
  );
}

/** `?champ=MonkeyKing` and `?champ=ahri` both show their real name in the box. */
function championLabel(champions: Champion[], raw: string): string {
  return findChampion(champions, raw)?.name ?? raw.trim();
}

/** Prefix matches first: typing "kat" should not bury Katarina under Rakan. */
function matchChampions(champions: Champion[], query: string): Champion[] {
  const q = query.trim().toLowerCase();
  if (!q) return champions;
  const leading: Champion[] = [];
  const rest: Champion[] = [];
  for (const champion of champions) {
    const name = champion.name.toLowerCase();
    if (name.startsWith(q) || champion.id.toLowerCase().startsWith(q)) leading.push(champion);
    else if (name.includes(q)) rest.push(champion);
  }
  return [...leading, ...rest];
}

function initialSides(champions: Champion[], values: MatchupFormValues): Sides {
  return {
    champ: championLabel(champions, values.champ),
    me: values.me.trim(),
    vschamp: championLabel(champions, values.vschamp),
    vs: values.vs.trim(),
    // A segmented control always shows a choice, so fall back to the lane
    // with the most one-on-one matchups.
    role: isRole(values.role) ? values.role : "MIDDLE",
  };
}

/* -------------------------------------------------------------------------- */
/* Shared combobox                                                             */
/* -------------------------------------------------------------------------- */

interface ComboOption {
  /** React key and DOM id suffix. */
  key: string;
  /** Written into the input when the option is chosen. */
  value: string;
  icon: React.ReactNode;
  label: React.ReactNode;
  meta?: React.ReactNode;
}

function ComboField({
  name,
  label,
  hint,
  placeholder,
  value,
  onChange,
  options,
  total,
  noun,
  announce,
  leading,
}: {
  name: string;
  label: string;
  hint: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Already trimmed to what should be rendered. */
  options: ComboOption[];
  /** Matches before trimming, so the footer can admit to hiding some. */
  total: number;
  /** Singular noun for the listbox name and the live count. */
  noun: string;
  /** False while a lookup is still in flight — nothing worth announcing yet. */
  announce: boolean;
  leading?: React.ReactNode;
}) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const close = React.useCallback(() => setOpen(false), []);
  const containerRef = useDismiss<HTMLDivElement>(open, close);

  const showList = open && options.length > 0;
  const activeIndex = active < options.length ? active : -1;
  const inputId = `${uid}-input`;
  const hintId = `${uid}-hint`;
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-option-${i}`;

  const choose = (option: ComboOption) => {
    onChange(option.value);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // While an IME is composing (Thai, Korean, Chinese…), Enter confirms text.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive(Math.min(options.length - 1, activeIndex + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(Math.max(-1, activeIndex - 1));
    } else if (event.key === "Enter" && showList && activeIndex >= 0) {
      // Enter picks the highlighted row instead of submitting the whole form.
      event.preventDefault();
      choose(options[activeIndex]);
    }
  };

  return (
    <div
      ref={containerRef}
      className="flex min-w-0 flex-col gap-1"
      onBlur={(event) => {
        // A relatedTarget inside the field means focus only moved to the list.
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={inputId} className="text-xs font-medium text-foreground">
        {label}
      </label>

      <div className="relative">
        {leading && (
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2">
            {leading}
          </span>
        )}
        <input
          id={inputId}
          name={name}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-describedby={hintId}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className={cn(
            "h-10 w-full min-w-0 rounded-md bg-field text-sm text-foreground shadow-xs transition-shadow",
            "ring-1 ring-inset ring-field-ring placeholder:text-muted-foreground",
            "hover:ring-field-ring-hover focus:ring-2 focus:ring-field-ring-hover focus:outline-hidden",
            leading ? "pr-3 pl-9" : "px-3",
          )}
        />

        {showList && (
          <PopoverPanel className="max-h-72 w-full overflow-y-auto p-1.5 scroll-sm">
            <ul id={listId} role="listbox" aria-label={`Matching ${noun}s`} className="flex flex-col">
              {options.map((option, i) => (
                <li
                  key={option.key}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === activeIndex}
                  // Mouse-down would blur the input and close the list before
                  // the click ever lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(option)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                    i === activeIndex ? "bg-accent" : "hover:bg-accent",
                  )}
                >
                  {option.icon}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.meta && (
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {option.meta}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {total > options.length && (
              <p className="mt-1 border-t border-border px-2 pt-1.5 pb-0.5 text-[11px] text-muted-foreground">
                Showing {options.length} of {total} — keep typing to narrow it down
              </p>
            )}
          </PopoverPanel>
        )}
      </div>

      <p id={hintId} className="text-[11px] text-muted-foreground">
        {hint}
      </p>

      <p className="sr-only" aria-live="polite">
        {open && announce ? `${total} matching ${noun}${total === 1 ? "" : "s"}` : ""}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* The two field kinds                                                         */
/* -------------------------------------------------------------------------- */

function ChampionField({
  champions,
  name,
  value,
  onChange,
}: {
  champions: Champion[];
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  // Every champion is already in the browser, so filtering never waits on a
  // request.
  const matches = React.useMemo(() => matchChampions(champions, value), [champions, value]);
  const picked = findChampion(champions, value);

  return (
    <ComboField
      name={name}
      label="Champion"
      hint="Optional if you give a Riot ID."
      placeholder="Champion"
      value={value}
      onChange={onChange}
      options={matches.slice(0, LIST_LIMIT).map((champion) => ({
        key: champion.id,
        value: champion.name,
        icon: <GameImage src={champion.image} alt="" size={22} />,
        label: <span className="font-medium text-foreground">{champion.name}</span>,
      }))}
      total={matches.length}
      noun="champion"
      announce
      leading={picked ? <GameImage src={picked.image} alt="" size={22} /> : undefined}
    />
  );
}

function PlayerField({
  region,
  name,
  value,
  onChange,
}: {
  region: Region;
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { players, settled } = usePlayerSuggestions(region.slug, value);

  return (
    <ComboField
      name={name}
      label="Riot ID"
      hint="Optional — we'll use their most-played champion."
      placeholder={`Name #${region.defaultTag}`}
      value={value}
      onChange={onChange}
      options={players.map((player) => ({
        key: player.path,
        value: `${player.gameName}#${player.tagLine}`,
        icon: <GameImage src={player.icon ?? undefined} alt="" size={22} className="rounded-full" />,
        label: (
          <>
            <span className="font-medium text-foreground">{player.gameName}</span>{" "}
            <span className="text-muted-foreground">#{player.tagLine}</span>
          </>
        ),
        meta: player.level === null ? undefined : `Lv ${player.level}`,
      }))}
      total={players.length}
      noun="player"
      announce={settled && searchable(value)}
    />
  );
}

function Side({
  title,
  champions,
  region,
  champName,
  champValue,
  onChampChange,
  playerName,
  playerValue,
  onPlayerChange,
}: {
  title: string;
  champions: Champion[];
  region: Region;
  champName: string;
  champValue: string;
  onChampChange: (value: string) => void;
  playerName: string;
  playerValue: string;
  onPlayerChange: (value: string) => void;
}) {
  return (
    // The legend is what tells a screen reader which side a plain "Champion"
    // label belongs to.
    <fieldset className="min-w-0 rounded-md bg-card-alt p-3 ring-1 ring-inset ring-border">
      <legend className="px-1 font-display text-xs font-bold tracking-wide text-muted-foreground uppercase">
        {title}
      </legend>
      <div className="flex flex-col gap-3">
        <ChampionField
          champions={champions}
          name={champName}
          value={champValue}
          onChange={onChampChange}
        />
        <PlayerField
          region={region}
          name={playerName}
          value={playerValue}
          onChange={onPlayerChange}
        />
      </div>
    </fieldset>
  );
}

function RoleField({ value, onChange }: { value: Role; onChange: (role: Role) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-medium text-foreground">Role</legend>
      <div className="flex max-w-full gap-0.5 overflow-x-auto rounded-md bg-tab p-0.5 ring-1 ring-inset ring-tab-ring scroll-sm">
        {ROLES.map((role) => (
          <label key={role} className="shrink-0 cursor-pointer">
            <input
              type="radio"
              name="role"
              value={role}
              checked={value === role}
              onChange={() => onChange(role)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "inline-flex h-8 items-center justify-center rounded-md px-3 text-xs font-medium",
                "text-muted-foreground transition-colors hover:text-foreground",
                "peer-checked:bg-tab-active peer-checked:text-foreground peer-checked:ring-1 peer-checked:ring-tab-ring-active peer-checked:ring-inset",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary",
              )}
            >
              {ROLE_LABELS[role]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** One side of the collapsed line: the champion if we know it, else the name. */
function SideSummary({ champion, fallback }: { champion: Champion | undefined; fallback: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {champion && <GameImage src={champion.image} alt="" size={20} />}
      <span className="truncate font-display font-semibold text-foreground">
        {champion?.name ?? fallback}
      </span>
    </span>
  );
}

const Dot = () => (
  <span aria-hidden className="text-muted-foreground">
    ·
  </span>
);

/* -------------------------------------------------------------------------- */
/* The form                                                                    */
/* -------------------------------------------------------------------------- */

export function MatchupForm({
  champions,
  values,
  collapsed,
}: {
  champions: Champion[];
  values: MatchupFormValues;
  collapsed?: boolean;
}): React.ReactElement {
  const stored = useStoredRegion();
  const [expanded, setExpanded] = React.useState(false);
  const [pickedRegion, setPickedRegion] = React.useState<string | null>(null);
  const [sides, setSides] = React.useState<Sides>(() => initialSides(champions, values));

  // The URL is the source of truth. When a new plan lands, drop any half-typed
  // edits and fold the editor away again rather than leaving it open over the
  // result the visitor just asked for.
  const signature = [values.region, values.champ, values.me, values.vschamp, values.vs, values.role]
    .join("|");
  const [lastSignature, setLastSignature] = React.useState(signature);
  if (signature !== lastSignature) {
    setLastSignature(signature);
    setSides(initialSides(champions, values));
    setPickedRegion(null);
    setExpanded(false);
  }

  // `stored` is null on the server and on the first client render, so it can
  // only ever be the last fallback — never a hydration mismatch.
  const region =
    getRegion(pickedRegion ?? "") ??
    getRegion(values.region) ??
    getRegion(stored ?? "") ??
    DEFAULT_REGION;

  const update = (patch: Partial<Sides>) => setSides((current) => ({ ...current, ...patch }));

  const swap = () =>
    setSides((current) => ({
      ...current,
      champ: current.vschamp,
      vschamp: current.champ,
      me: current.vs,
      vs: current.me,
    }));

  if (collapsed && !expanded) {
    return (
      <div
        id="matchup-form"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-card px-3 py-2 text-sm ring-1 ring-inset ring-border"
      >
        <SideSummary
          champion={findChampion(champions, sides.champ)}
          fallback={sides.me || "Any champion"}
        />
        <span className="text-muted-foreground">vs</span>
        <SideSummary
          champion={findChampion(champions, sides.vschamp)}
          fallback={sides.vs || "Any champion"}
        />
        <Dot />
        <span className="font-medium text-foreground">{ROLE_LABELS[sides.role]}</span>
        <Dot />
        <span className="text-muted-foreground">
          <span className="sr-only">Region </span>
          {region.short}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(true)}
          iconLeft={<Pencil aria-hidden />}
          className="ml-auto"
        >
          Edit
        </Button>
      </div>
    );
  }

  return (
    <Form
      id="matchup-form"
      action="/matchup"
      onSubmit={() => rememberRegion(region.slug)}
      className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-inset ring-border sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-start sm:gap-4">
        <Side
          title="You"
          champions={champions}
          region={region}
          champName="champ"
          champValue={sides.champ}
          onChampChange={(value) => update({ champ: value })}
          playerName="me"
          playerValue={sides.me}
          onPlayerChange={(value) => update({ me: value })}
        />

        <div className="flex justify-center sm:pt-14">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Swap sides"
            onClick={swap}
            className="size-9 shrink-0 px-0"
          >
            {/* The columns stack on a phone, so the arrow points along them. */}
            <ArrowLeftRight className="size-4 rotate-90 sm:rotate-0" aria-hidden />
          </Button>
        </div>

        <Side
          title="Them"
          champions={champions}
          region={region}
          champName="vschamp"
          champValue={sides.vschamp}
          onChampChange={(value) => update({ vschamp: value })}
          playerName="vs"
          playerValue={sides.vs}
          onPlayerChange={(value) => update({ vs: value })}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <RoleField value={sides.role} onChange={(role) => update({ role })} />

        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-medium text-foreground">Region</span>
          <Select
            options={REGION_OPTIONS}
            value={region.slug}
            onChange={setPickedRegion}
            name="region"
            aria-label={`Region: ${region.label}`}
            size="md"
            className="w-28"
            panelClassName="w-56"
          />
        </div>

        <Button type="submit" className="ml-auto w-full sm:w-auto">
          Plan this lane
        </Button>
      </div>
    </Form>
  );
}
