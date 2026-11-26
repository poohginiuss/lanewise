"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "@/components/ui/button";

const noopSubscribe = () => () => {};

/** False on the server and during hydration, true once the client takes over. */
function useMounted() {
  return React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * Portals into `document.body`, but only after hydration so the server and
 * first client render agree.
 */
function Portal({ children }: { children: React.ReactNode }) {
  return useMounted() ? createPortal(children, document.body) : null;
}

/** Open overlays, newest last, so only the top one answers the keyboard. */
const overlayStack: HTMLElement[] = [];

/**
 * Makes an open overlay modal: locks page scroll, moves focus into the panel,
 * makes the rest of the page inert, closes on Escape, and returns focus to
 * whatever was focused before it opened.
 */
function useOverlay(
  open: boolean,
  onClose: () => void,
  panelRef: React.RefObject<HTMLDivElement | null>,
) {
  const mounted = useMounted();
  // Reading `onClose` through an effect event keeps callers' inline arrows
  // from re-running the effect, which would pull focus back on every render.
  const close = React.useEffectEvent(onClose);

  React.useEffect(() => {
    const panel = panelRef.current;
    if (!open || !mounted || !panel) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // The overlay is portalled into <body>, so every other child of <body> is
    // background. Skip ones already inert so nested overlays restore cleanly.
    let root: HTMLElement = panel;
    while (root.parentElement && root.parentElement !== document.body) {
      root = root.parentElement;
    }
    const background = Array.from(document.body.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== root && !el.inert,
    );
    background.forEach((el) => (el.inert = true));

    const returnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    overlayStack.push(panel);
    panel.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      // A popover inside the overlay handles Escape first and marks it as
      // handled (see `useDismiss`), so one press closes one layer.
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        overlayStack[overlayStack.length - 1] === panel
      ) {
        close();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      overlayStack.splice(overlayStack.indexOf(panel), 1);
      document.body.style.overflow = previousOverflow;
      // Lift inert before restoring focus; inert elements can't take focus.
      background.forEach((el) => (el.inert = false));
      returnFocus?.focus();
    };
  }, [open, mounted, panelRef]);
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                       */
/* -------------------------------------------------------------------------- */

const modalSizes = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-2xl",
  full: "max-w-5xl",
} as const;

export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  size = "md",
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  footer?: React.ReactNode;
  size?: keyof typeof modalSizes;
  children?: React.ReactNode;
  className?: string;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  useOverlay(open, onClose, panelRef);
  if (!open) return null;

  return (
    <Portal>
      <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
        <div
          className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className={cn(
            "relative z-10 w-full animate-zoom-in rounded-2xl bg-card text-card-foreground outline-hidden",
            "ring-1 ring-inset ring-border shadow-2xl shadow-black/60",
            modalSizes[size],
            className,
          )}
        >
          {(title || description) && (
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div className="flex flex-col gap-1">
                {title && (
                  <h2 className="font-display text-lg font-bold">{title}</h2>
                )}
                {description && (
                  <p className="text-sm text-muted-foreground">{description}</p>
                )}
              </div>
              <IconButton
                aria-label="Close dialog"
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                <X />
              </IconButton>
            </div>
          )}

          {children && <div className="p-5">{children}</div>}

          {footer && (
            <div className="flex items-center justify-end gap-2 border-t border-border p-5">
              {footer}
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}

/* -------------------------------------------------------------------------- */
/* Drawer / sheet                                                              */
/* -------------------------------------------------------------------------- */

export function Drawer({
  open,
  onClose,
  title,
  side = "left",
  footer,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  side?: "left" | "right" | "bottom";
  footer?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  useOverlay(open, onClose, panelRef);
  if (!open) return null;

  const position = {
    left: "inset-y-0 left-0 h-full w-[min(22rem,90vw)] rounded-r-2xl",
    right: "inset-y-0 right-0 h-full w-[min(22rem,90vw)] rounded-l-2xl",
    bottom: "inset-x-0 bottom-0 max-h-[85vh] w-full rounded-t-2xl",
  }[side];

  return (
    <Portal>
      <div className="fixed inset-0 z-100">
        <div
          className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className={cn(
            "absolute flex flex-col bg-card text-card-foreground outline-hidden",
            "ring-1 ring-inset ring-border shadow-2xl shadow-black/60",
            position,
            className,
          )}
        >
          <div className="flex items-center justify-between gap-4 border-b border-border p-4">
            {title && (
              <h2 className="font-display text-base font-bold">{title}</h2>
            )}
            <IconButton
              aria-label="Close panel"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="ml-auto"
            >
              <X />
            </IconButton>
          </div>

          <div className="flex-1 overflow-y-auto p-4 scroll-sm">{children}</div>

          {footer && (
            <div className="border-t border-border p-4">{footer}</div>
          )}
        </div>
      </div>
    </Portal>
  );
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                       */
/* -------------------------------------------------------------------------- */

export type ToastVariant = "info" | "success" | "warning" | "danger";

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

const ToastContext = React.createContext<{
  toast: (t: Omit<Toast, "id">) => void;
} | null>(null);

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

const toastIcons: Record<ToastVariant, React.ReactNode> = {
  info: <Info />,
  success: <CheckCircle2 />,
  warning: <TriangleAlert />,
  danger: <XCircle />,
};

const toastSkins: Record<ToastVariant, string> = {
  info: "text-info-light-foreground",
  success: "text-success-light-foreground",
  warning: "text-warning-light-foreground",
  danger: "text-danger-light-foreground",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    (t: Omit<Toast, "id">) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((list) => [...list, { ...t, id }]);
      window.setTimeout(() => dismiss(id), t.duration ?? 4000);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <Portal>
        <div className="pointer-events-none fixed right-4 bottom-4 z-100 flex w-[min(22rem,90vw)] flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex animate-slide-up-in items-start gap-3 rounded-xl bg-popover p-4 ring-1 ring-inset ring-border shadow-xl shadow-black/50"
            >
              <span
                className={cn(
                  "shrink-0 [&_svg]:size-5",
                  toastSkins[t.variant ?? "info"],
                )}
              >
                {toastIcons[t.variant ?? "info"]}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-muted-foreground">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(t.id)}
                className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
      </Portal>
    </ToastContext.Provider>
  );
}
