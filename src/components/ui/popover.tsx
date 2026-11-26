"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Closes the surface on outside pointer-down or Escape. */
export function useDismiss<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
) {
  const ref = React.useRef<T>(null);

  React.useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Marked as handled so an enclosing modal or drawer stays open.
      event.preventDefault();
      onClose();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    // Capture phase, so this runs before the overlay's own Escape listener.
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, onClose]);

  return ref;
}

export type PopoverAlign = "start" | "center" | "end";
export type PopoverSide = "top" | "bottom";

export interface PopoverPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: PopoverAlign;
  side?: PopoverSide;
}

const alignClasses: Record<PopoverAlign, string> = {
  start: "left-0",
  center: "left-1/2 -translate-x-1/2",
  end: "right-0",
};

const sideClasses: Record<PopoverSide, string> = {
  bottom: "top-full mt-2",
  top: "bottom-full mb-2",
};

/** Floating surface. Position it inside a `relative` anchor. */
export const PopoverPanel = React.forwardRef<HTMLDivElement, PopoverPanelProps>(
  function PopoverPanel(
    { className, align = "start", side = "bottom", children, ...props },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={cn(
          "absolute z-50 min-w-[12rem] rounded-xl bg-popover text-popover-foreground",
          "ring-1 ring-inset ring-border shadow-xl shadow-black/40",
          "animate-slide-down origin-top",
          alignClasses[align],
          sideClasses[side],
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);

export interface PopoverProps {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: React.ReactNode | ((props: { close: () => void }) => React.ReactNode);
  align?: PopoverAlign;
  side?: PopoverSide;
  panelClassName?: string;
  className?: string;
  defaultOpen?: boolean;
}

/** Uncontrolled trigger + panel pair with dismiss behaviour wired up. */
export function Popover({
  trigger,
  children,
  align = "start",
  side = "bottom",
  panelClassName,
  className,
  defaultOpen = false,
}: PopoverProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const close = React.useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  return (
    <div ref={ref} className={cn("relative", className)}>
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open && (
        <PopoverPanel align={align} side={side} className={panelClassName}>
          {typeof children === "function" ? children({ close }) : children}
        </PopoverPanel>
      )}
    </div>
  );
}

export function Tooltip({
  content,
  children,
  side = "top",
  className,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: PopoverSide;
  className?: string;
}) {
  return (
    <span className={cn("group/tooltip relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute left-1/2 z-50 w-max max-w-xs -translate-x-1/2 rounded-lg px-2.5 py-1.5",
          "bg-popover text-xs text-popover-foreground ring-1 ring-inset ring-border shadow-lg shadow-black/40",
          "opacity-0 transition-opacity group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
        )}
      >
        {content}
      </span>
    </span>
  );
}
