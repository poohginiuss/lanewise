"use client";

import * as React from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/toggles";
import { PopoverPanel, useDismiss, type PopoverAlign } from "@/components/ui/popover";

export interface SelectOption {
  value: string;
  label: string;
  /** Leading visual — an icon, flag or game thumbnail. */
  icon?: React.ReactNode;
  description?: string;
  count?: number;
  disabled?: boolean;
  group?: string;
}

/* -------------------------------------------------------------------------- */
/* Shared trigger                                                             */
/* -------------------------------------------------------------------------- */

const triggerSizes = {
  sm: "h-9 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-[42px] px-4 text-sm",
} as const;

export interface DropdownTriggerProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  open?: boolean;
  size?: keyof typeof triggerSizes;
  active?: boolean;
  icon?: React.ReactNode;
}

export const DropdownTrigger = React.forwardRef<
  HTMLButtonElement,
  DropdownTriggerProps
>(function DropdownTrigger(
  { className, open, size = "lg", active, icon, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      className={cn(
        "inline-flex w-full items-center justify-between gap-2 rounded-md bg-field font-medium text-foreground",
        "ring-1 ring-inset ring-field-ring transition-colors",
        "hover:ring-field-ring-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:pointer-events-none disabled:opacity-50",
        triggerSizes[size],
        open && "ring-field-ring-hover",
        active && "ring-primary-ring bg-primary-light text-primary-light-foreground",
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 items-center gap-2">
        {icon && <span className="shrink-0 [&_svg]:size-4">{icon}</span>}
        <span className="truncate">{children}</span>
      </span>
      <ChevronDown
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform",
          open && "rotate-180",
        )}
      />
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* Option row                                                                  */
/* -------------------------------------------------------------------------- */

function OptionRow({
  option,
  selected,
  onSelect,
}: {
  option: SelectOption;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={option.disabled}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
        "hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden",
        "disabled:pointer-events-none disabled:opacity-40",
        selected && "bg-primary-light text-primary-light-foreground",
      )}
    >
      {option.icon && (
        <span className="shrink-0 [&_svg]:size-4 [&_img]:size-5 [&_img]:rounded">
          {option.icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{option.label}</span>
        {option.description && (
          <span className="truncate text-xs text-muted-foreground">
            {option.description}
          </span>
        )}
      </span>
      {option.count !== undefined && (
        <span className="shrink-0 text-xs text-muted-foreground">
          {option.count}
        </span>
      )}
      {selected && <Check className="size-4 shrink-0" />}
    </button>
  );
}

function EmptyState({ label = "No results found" }: { label?: string }) {
  return (
    <p className="px-3 py-6 text-center text-sm text-muted-foreground">{label}</p>
  );
}

/* -------------------------------------------------------------------------- */
/* Menu dropdown                                                               */
/* -------------------------------------------------------------------------- */

export interface DropdownMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  destructive?: boolean;
  disabled?: boolean;
  /** Draws a divider above this item. */
  separated?: boolean;
}

export function DropdownMenu({
  label,
  items,
  align = "start",
  className,
  triggerClassName,
  icon,
}: {
  label: React.ReactNode;
  items: DropdownMenuItem[];
  align?: PopoverAlign;
  className?: string;
  triggerClassName?: string;
  icon?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  return (
    <div ref={ref} className={cn("relative", className)}>
      <DropdownTrigger
        open={open}
        icon={icon}
        onClick={() => setOpen((v) => !v)}
        className={triggerClassName}
      >
        {label}
      </DropdownTrigger>

      {open && (
        <PopoverPanel align={align} className="w-max min-w-[13rem] p-1.5">
          {items.map((item, i) => {
            const Tag = item.href ? "a" : "button";
            return (
              <React.Fragment key={`${item.label}-${i}`}>
                {item.separated && <div className="my-1.5 h-px bg-border" />}
                <Tag
                  // A disabled link drops its href so it leaves the tab order
                  // and can't be followed from the keyboard.
                  {...(item.href
                    ? item.disabled
                      ? { "aria-disabled": true }
                      : { href: item.href }
                    : { type: "button" as const, disabled: item.disabled })}
                  onClick={() => {
                    if (item.disabled) return;
                    item.onClick?.();
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    "hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden",
                    "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
                    item.destructive &&
                      "text-danger-light-foreground hover:bg-danger-light [&_svg]:text-danger-light-foreground",
                    item.disabled && "pointer-events-none opacity-40",
                  )}
                >
                  {item.icon}
                  {item.label}
                </Tag>
              </React.Fragment>
            );
          })}
        </PopoverPanel>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Single select                                                               */
/* -------------------------------------------------------------------------- */

export interface SelectProps {
  options: SelectOption[];
  value?: string | null;
  onChange?: (value: string) => void;
  placeholder?: string;
  align?: PopoverAlign;
  size?: keyof typeof triggerSizes;
  className?: string;
  /** Classes for the trigger button, e.g. to sit flush inside another control. */
  triggerClassName?: string;
  panelClassName?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  /** Submits the value with a surrounding form, like a native `<select>`. */
  name?: string;
  /** Accessible name for the trigger when no `<label>` points at it. */
  "aria-label"?: string;
}

export function Select({
  options,
  value,
  onChange,
  placeholder = "Select…",
  align = "start",
  size = "lg",
  className,
  triggerClassName,
  panelClassName,
  icon,
  disabled,
  name,
  "aria-label": ariaLabel,
}: SelectProps) {
  const [open, setOpen] = React.useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className={cn("relative", className)}>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <DropdownTrigger
        open={open}
        size={size}
        disabled={disabled}
        icon={selected?.icon ?? icon}
        active={Boolean(selected)}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={cn(!selected && "text-muted-foreground font-normal", triggerClassName)}
      >
        {selected?.label ?? placeholder}
      </DropdownTrigger>

      {open && (
        <PopoverPanel
          align={align}
          className={cn(
            "max-h-72 w-full overflow-y-auto p-1.5 scroll-sm",
            panelClassName,
          )}
          role="listbox"
        >
          {options.length === 0 && <EmptyState />}
          {options.map((option) => (
            <OptionRow
              key={option.value}
              option={option}
              selected={option.value === value}
              onSelect={() => {
                onChange?.(option.value);
                setOpen(false);
              }}
            />
          ))}
        </PopoverPanel>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Searchable select                                                           */
/* -------------------------------------------------------------------------- */

export interface SearchableSelectProps extends SelectProps {
  searchPlaceholder?: string;
  emptyLabel?: string;
  /** Groups options under their `group` key when true. */
  grouped?: boolean;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyLabel = "No results found",
  align = "start",
  size = "lg",
  className,
  triggerClassName,
  panelClassName,
  icon,
  disabled,
  name,
  "aria-label": ariaLabel,
  grouped = false,
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  // Clearing the query on close keeps the next open starting from a clean list.
  const close = React.useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  const selected = options.find((o) => o.value === value);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.description?.toLowerCase().includes(q),
    );
  }, [options, query]);

  const groups = React.useMemo(() => {
    if (!grouped) return null;
    return filtered.reduce<Record<string, SelectOption[]>>((acc, option) => {
      const key = option.group ?? "Other";
      (acc[key] ??= []).push(option);
      return acc;
    }, {});
  }, [filtered, grouped]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <DropdownTrigger
        open={open}
        size={size}
        disabled={disabled}
        icon={selected?.icon ?? icon}
        active={Boolean(selected)}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(!selected && "text-muted-foreground font-normal", triggerClassName)}
      >
        {selected?.label ?? placeholder}
      </DropdownTrigger>

      {open && (
        <PopoverPanel
          align={align}
          className={cn("w-full min-w-[16rem] p-0", panelClassName)}
        >
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-md bg-field pr-8 pl-9 text-sm text-foreground ring-1 ring-inset ring-field-ring outline-hidden placeholder:text-muted-foreground focus:ring-field-ring-hover"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1.5 scroll-sm" role="listbox">
            {filtered.length === 0 && <EmptyState label={emptyLabel} />}

            {groups
              ? Object.entries(groups).map(([group, groupOptions]) => (
                  <div key={group} className="mb-1">
                    <p className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {group}
                    </p>
                    {groupOptions.map((option) => (
                      <OptionRow
                        key={option.value}
                        option={option}
                        selected={option.value === value}
                        onSelect={() => {
                          onChange?.(option.value);
                          close();
                        }}
                      />
                    ))}
                  </div>
                ))
              : filtered.map((option) => (
                  <OptionRow
                    key={option.value}
                    option={option}
                    selected={option.value === value}
                    onSelect={() => {
                      onChange?.(option.value);
                      close();
                    }}
                  />
                ))}
          </div>
        </PopoverPanel>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Multi select                                                                */
/* -------------------------------------------------------------------------- */

export interface MultiSelectProps {
  options: SelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  align?: PopoverAlign;
  size?: keyof typeof triggerSizes;
  className?: string;
  panelClassName?: string;
  icon?: React.ReactNode;
  /** Show selected values as removable chips beneath the trigger. */
  showChips?: boolean;
  maxLabelCount?: number;
}

export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "Any",
  searchable = true,
  searchPlaceholder = "Search…",
  align = "start",
  size = "lg",
  className,
  panelClassName,
  icon,
  showChips = false,
  maxLabelCount = 1,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const selectedOptions = options.filter((o) => value.includes(o.value));

  const toggle = (optionValue: string) => {
    onChange(
      value.includes(optionValue)
        ? value.filter((v) => v !== optionValue)
        : [...value, optionValue],
    );
  };

  const label =
    selectedOptions.length === 0
      ? placeholder
      : selectedOptions.length <= maxLabelCount
        ? selectedOptions.map((o) => o.label).join(", ")
        : `${selectedOptions.length} selected`;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <DropdownTrigger
        open={open}
        size={size}
        icon={icon}
        active={selectedOptions.length > 0}
        onClick={() => setOpen((v) => !v)}
        className={
          selectedOptions.length === 0
            ? "text-muted-foreground font-normal"
            : undefined
        }
      >
        {label}
      </DropdownTrigger>

      {open && (
        <PopoverPanel
          align={align}
          className={cn("w-full min-w-[16rem] p-0", panelClassName)}
        >
          {searchable && (
            <div className="border-b border-border p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-9 w-full rounded-md bg-field pr-3 pl-9 text-sm text-foreground ring-1 ring-inset ring-field-ring outline-hidden placeholder:text-muted-foreground focus:ring-field-ring-hover"
                />
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto p-1.5 scroll-sm">
            {filtered.length === 0 && <EmptyState />}
            {filtered.map((option) => (
              <div
                key={option.value}
                className="rounded-lg px-2 transition-colors hover:bg-accent"
              >
                <Checkbox
                  label={option.label}
                  count={option.count}
                  disabled={option.disabled}
                  checked={value.includes(option.value)}
                  onChange={() => toggle(option.value)}
                />
              </div>
            ))}
          </div>

          {value.length > 0 && (
            <div className="flex items-center justify-between border-t border-border px-3 py-2">
              <span className="text-xs text-muted-foreground">
                {value.length} selected
              </span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs font-medium text-primary-light-foreground transition-colors hover:underline"
              >
                Clear all
              </button>
            </div>
          )}
        </PopoverPanel>
      )}

      {showChips && selectedOptions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selectedOptions.map((option) => (
            <Badge
              key={option.value}
              variant="secondary"
              className="cursor-pointer gap-1 pr-1"
              onClick={() => toggle(option.value)}
            >
              {option.label}
              <X className="size-3" />
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
