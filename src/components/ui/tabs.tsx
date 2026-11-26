"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
  count?: number | string;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  /**
   * `pill`      – filled track with a raised active chip (listing headers)
   * `underline` – transparent with an accent bar under the active tab
   * `segmented` – compact equal-width control for binary/tertiary switches
   */
  variant?: "pill" | "underline" | "segmented";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  className?: string;
}

const sizes = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
} as const;

export function Tabs({
  items,
  value,
  onChange,
  variant = "pill",
  size = "md",
  fullWidth = false,
  className,
}: TabsProps) {
  const listRef = React.useRef<HTMLDivElement>(null);

  // Arrow keys move between tabs, matching the WAI-ARIA tabs pattern.
  const onKeyDown = (event: React.KeyboardEvent) => {
    const enabled = items.filter((i) => !i.disabled);
    const index = enabled.findIndex((i) => i.value === value);
    if (index === -1) return;

    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % enabled.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + enabled.length) % enabled.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = enabled.length - 1;
    else return;

    event.preventDefault();
    onChange(enabled[next].value);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(
      '[role="tab"]:not(:disabled)',
    );
    buttons?.[next]?.focus();
  };

  const container = {
    pill: "inline-flex gap-1 rounded-xl bg-tab p-1 ring-1 ring-inset ring-tab-ring",
    underline: "inline-flex gap-1 border-b border-border",
    segmented:
      "inline-flex gap-0.5 rounded-lg bg-tab p-0.5 ring-1 ring-inset ring-tab-ring",
  }[variant];

  return (
    <div
      ref={listRef}
      role="tablist"
      onKeyDown={onKeyDown}
      className={cn(
        container,
        fullWidth && "flex w-full",
        variant !== "underline" && "overflow-x-auto scroll-sm",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;

        const base = cn(
          "relative inline-flex shrink-0 items-center justify-center gap-2 font-medium whitespace-nowrap transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          "disabled:pointer-events-none disabled:opacity-40",
          "[&_svg]:size-4 [&_svg]:shrink-0",
          sizes[size],
          fullWidth && "flex-1",
        );

        const skin = {
          pill: active
            ? "rounded-lg bg-tab-active text-foreground ring-1 ring-inset ring-tab-ring-active shadow-sm"
            : "rounded-lg text-muted-foreground hover:bg-accent/60 hover:text-foreground",
          underline: active
            ? "border-b-2 border-primary text-foreground -mb-px"
            : "border-b-2 border-transparent text-muted-foreground hover:text-foreground -mb-px",
          segmented: active
            ? "rounded-md bg-tab-active text-foreground ring-1 ring-inset ring-tab-ring-active"
            : "rounded-md text-muted-foreground hover:text-foreground",
        }[variant];

        return (
          <button
            key={item.value}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            className={cn(base, skin)}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold",
                  active
                    ? "bg-primary-light text-primary-light-foreground"
                    : "bg-secondary-light text-muted-foreground",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface StepItem {
  label: string;
  description?: string;
  icon?: React.ReactNode;
}

/**
 * Vertical progress list used on the marketing sections, where the active step
 * is a filled primary card and the rest are outlined.
 */
export function Stepper({
  steps,
  current,
  onSelect,
  className,
}: {
  steps: StepItem[];
  current: number;
  onSelect?: (index: number) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex w-full flex-col gap-3", className)}>
      {steps.map((step, index) => {
        const active = index === current;
        const interactive = Boolean(onSelect);

        return (
          <button
            key={step.label}
            type="button"
            disabled={!interactive}
            aria-current={active ? "step" : undefined}
            onClick={() => onSelect?.(index)}
            className={cn(
              "flex w-full items-start gap-4 rounded-xl px-5 py-4 text-left transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-card-alt text-foreground ring-1 ring-inset ring-border",
              interactive && !active && "hover:bg-accent",
              !interactive && "cursor-default",
            )}
          >
            {step.icon && (
              <span
                className={cn(
                  "mt-0.5 shrink-0 [&_svg]:size-5",
                  active ? "text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {step.icon}
              </span>
            )}
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-display text-lg font-bold">{step.label}</span>
              {step.description && (
                <span
                  className={cn(
                    "text-sm",
                    active
                      ? "text-primary-foreground/80"
                      : "text-muted-foreground",
                  )}
                >
                  {step.description}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
