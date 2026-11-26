"use client";

import * as React from "react";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: React.ReactNode;
  description?: string;
  indeterminate?: boolean;
  /** Trailing text such as a result count in a filter list. */
  count?: number | string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    { className, label, description, indeterminate, count, id, ...props },
    ref,
  ) {
    const reactId = React.useId();
    const inputId = id ?? reactId;

    // `indeterminate` only exists as a DOM property, so it has to be set here;
    // without it `:indeterminate` never matches and screen readers miss "mixed".
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
    React.useEffect(() => {
      if (inputRef.current) inputRef.current.indeterminate = Boolean(indeterminate);
    }, [indeterminate]);

    return (
      <label
        htmlFor={inputId}
        className={cn(
          "group flex w-full cursor-pointer items-start gap-2.5 rounded-md py-1 select-none",
          props.disabled && "cursor-not-allowed opacity-50",
          className,
        )}
      >
        <span className="relative flex size-[18px] shrink-0 items-center justify-center">
          <input
            ref={inputRef}
            id={inputId}
            type="checkbox"
            className="peer size-[18px] cursor-pointer appearance-none rounded-[5px] bg-radio ring-1 ring-inset ring-field-ring transition-colors hover:bg-radio-hover checked:bg-primary checked:ring-primary indeterminate:bg-primary indeterminate:ring-primary checked:hover:bg-primary-hover indeterminate:hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
            {...props}
          />
          {/* Icons follow the live input state, so a click that clears `indeterminate` shows the check. */}
          <Minus
            className="pointer-events-none absolute size-3 stroke-[3] text-primary-foreground opacity-0 transition-opacity peer-indeterminate:opacity-100"
            aria-hidden
          />
          <Check
            className="pointer-events-none absolute size-3 stroke-[3] text-primary-foreground opacity-0 transition-opacity peer-checked:opacity-100 peer-indeterminate:opacity-0"
            aria-hidden
          />
        </span>

        {(label || description) && (
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center justify-between gap-2 text-sm text-foreground">
              <span className="truncate">{label}</span>
              {count !== undefined && (
                <span className="shrink-0 text-xs text-muted-foreground">
                  {count}
                </span>
              )}
            </span>
            {description && (
              <span className="text-xs text-muted-foreground">{description}</span>
            )}
          </span>
        )}
      </label>
    );
  },
);

export interface RadioProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: React.ReactNode;
  description?: string;
}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  function Radio({ className, label, description, id, ...props }, ref) {
    const reactId = React.useId();
    const inputId = id ?? reactId;

    return (
      <label
        htmlFor={inputId}
        className={cn(
          "group flex w-full cursor-pointer items-start gap-2.5 py-1 select-none",
          props.disabled && "cursor-not-allowed opacity-50",
          className,
        )}
      >
        <span className="relative flex size-[18px] shrink-0 items-center justify-center">
          <input
            ref={ref}
            id={inputId}
            type="radio"
            className="peer size-[18px] cursor-pointer appearance-none rounded-full bg-radio ring-1 ring-inset ring-field-ring transition-colors hover:bg-radio-hover checked:bg-primary checked:ring-primary checked:hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
            {...props}
          />
          <span className="pointer-events-none absolute size-1.5 rounded-full bg-primary-foreground opacity-0 transition-opacity peer-checked:opacity-100" />
        </span>

        {(label || description) && (
          <span className="flex min-w-0 flex-col">
            <span className="text-sm text-foreground">{label}</span>
            {description && (
              <span className="text-xs text-muted-foreground">{description}</span>
            )}
          </span>
        )}
      </label>
    );
  },
);

export interface SwitchProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: React.ReactNode;
  description?: string;
  size?: "sm" | "md";
}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  function Switch(
    { className, label, description, size = "md", id, ...props },
    ref,
  ) {
    const reactId = React.useId();
    const inputId = id ?? reactId;

    const track = size === "sm" ? "h-5 w-9" : "h-6 w-11";
    const knob = size === "sm" ? "size-4" : "size-5";
    const shift = size === "sm" ? "peer-checked:translate-x-4" : "peer-checked:translate-x-5";

    return (
      <label
        htmlFor={inputId}
        className={cn(
          "flex w-full cursor-pointer items-center justify-between gap-3 select-none",
          props.disabled && "cursor-not-allowed opacity-50",
          className,
        )}
      >
        {(label || description) && (
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">{label}</span>
            {description && (
              <span className="text-xs text-muted-foreground">{description}</span>
            )}
          </span>
        )}

        <span className={cn("relative inline-flex shrink-0 items-center", track)}>
          <input
            ref={ref}
            id={inputId}
            type="checkbox"
            role="switch"
            className={cn(
              "peer size-full cursor-pointer appearance-none rounded-full bg-radio transition-colors",
              "ring-1 ring-inset ring-field-ring hover:bg-radio-hover",
              "checked:bg-primary checked:ring-primary checked:hover:bg-primary-hover",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              "disabled:cursor-not-allowed",
            )}
            {...props}
          />
          <span
            className={cn(
              "pointer-events-none absolute left-0.5 rounded-full bg-white shadow-sm transition-transform",
              knob,
              shift,
            )}
          />
        </span>
      </label>
    );
  },
);

export interface RangeSliderProps {
  min?: number;
  max?: number;
  step?: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  /** Renders each end of the range, e.g. as a currency amount. */
  format?: (value: number) => string;
  className?: string;
}

/**
 * Dual-handle range control built from two overlaid native inputs so it stays
 * keyboard accessible without pulling in a slider dependency.
 */
export function RangeSlider({
  min = 0,
  max = 100,
  step = 1,
  value,
  onChange,
  format = (v) => String(v),
  className,
}: RangeSliderProps) {
  const [low, high] = value;
  const range = max - min || 1;
  const leftPct = ((low - min) / range) * 100;
  const rightPct = ((high - min) / range) * 100;
  // When the thumbs overlap only the top one can be grabbed, and it can only
  // move away from the other. Past the midpoint the lower thumb goes on top so
  // a pair parked at `max` can still be dragged apart.
  const lowOnTop = low > min + range / 2;

  return (
    <div className={cn("w-full", className)}>
      <div className="relative h-6">
        <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-field ring-1 ring-inset ring-field-ring" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary"
          style={{ left: `${leftPct}%`, right: `${100 - rightPct}%` }}
        />
        {/*
          Both thumbs live on the same track; pointer events are re-enabled on
          the thumbs only so the lower input never swallows clicks meant for
          the upper one.
        */}
        <input
          type="range"
          aria-label="Minimum value"
          min={min}
          max={max}
          step={step}
          value={low}
          onChange={(e) =>
            onChange([Math.min(Number(e.target.value), high), high])
          }
          className={cn(
            "pointer-events-none absolute inset-0 h-6 w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-white",
            lowOnTop && "z-10",
          )}
        />
        <input
          type="range"
          aria-label="Maximum value"
          min={min}
          max={max}
          step={step}
          value={high}
          onChange={(e) =>
            onChange([low, Math.max(Number(e.target.value), low)])
          }
          className="pointer-events-none absolute inset-0 h-6 w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-white"
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-mono">{format(low)}</span>
        <span className="font-mono">{format(high)}</span>
      </div>
    </div>
  );
}
