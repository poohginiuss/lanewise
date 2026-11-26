import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { badgeVariants } from "@/components/ui/variants";

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  icon?: React.ReactNode;
}

export function Badge({
  className,
  variant,
  size,
  shape,
  uppercase,
  icon,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        badgeVariants({ variant, size, shape, uppercase }),
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </span>
  );
}

/** Small coloured dot for online/offline style status. */
export function StatusDot({
  status = "online",
  pulse = true,
  className,
}: {
  status?: "online" | "away" | "offline" | "busy";
  pulse?: boolean;
  className?: string;
}) {
  const colors: Record<string, string> = {
    online: "bg-success-light-foreground",
    away: "bg-warning-light-foreground",
    offline: "bg-muted-foreground",
    busy: "bg-danger-light-foreground",
  };

  return (
    <span className={cn("relative flex size-2 shrink-0", className)}>
      {pulse && status === "online" && (
        <span
          className={cn(
            "absolute inline-flex size-full animate-ping rounded-full opacity-60",
            colors[status],
          )}
        />
      )}
      <span
        className={cn(
          "relative inline-flex size-2 rounded-full",
          colors[status],
        )}
      />
    </span>
  );
}
