import { cva } from "class-variance-authority";

/*
  Style variants live outside the component modules on purpose. Those modules
  are marked "use client", and a Server Component can only receive client
  exports as components — it cannot call them. Keeping the plain `cva`
  definitions here lets server-rendered markup (a `next/link` styled as a
  button, for example) reuse the same styles.
*/

export const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium",
    "overflow-hidden transition-colors outline-hidden select-none",
    "active:translate-y-px",
    "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2",
    "disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:outline-primary",
        "primary-light":
          "bg-primary-light text-primary-light-foreground hover:bg-primary-light-hover focus-visible:outline-primary",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary-hover focus-visible:outline-secondary",
        "secondary-light":
          "bg-secondary-light text-secondary-light-foreground hover:bg-secondary-light-hover focus-visible:outline-secondary",
        success:
          "bg-success text-success-foreground hover:bg-success-hover focus-visible:outline-success",
        "success-light":
          "bg-success-light text-success-light-foreground hover:bg-success-light-hover focus-visible:outline-success",
        warning:
          "bg-warning text-warning-foreground hover:bg-warning-hover focus-visible:outline-warning",
        "warning-light":
          "bg-warning-light text-warning-light-foreground hover:bg-warning-light-hover focus-visible:outline-warning",
        danger:
          "bg-danger text-danger-foreground hover:bg-danger-hover focus-visible:outline-danger",
        "danger-light":
          "bg-danger-light text-danger-light-foreground hover:bg-danger-light-hover focus-visible:outline-danger",
        info: "bg-info text-info-foreground hover:bg-info-hover focus-visible:outline-info",
        outline:
          "bg-transparent text-foreground ring-1 ring-inset ring-secondary-ring hover:bg-secondary-light focus-visible:outline-secondary",
        ghost:
          "bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-secondary",
        link: "bg-transparent text-primary-light-foreground underline-offset-4 hover:underline active:translate-y-0",
        /* Matches the filter-bar triggers: darker than the card, defined by a ring. */
        field:
          "bg-field text-foreground ring-1 ring-inset ring-field-ring hover:ring-field-ring-hover focus-visible:outline-primary",
      },
      size: {
        xs: "h-7 px-2 text-xs",
        sm: "h-9 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-6 text-sm",
        xl: "h-12 px-8 text-base",
      },
      shape: {
        rounded: "rounded-md",
        pill: "rounded-full",
        square: "rounded-none",
      },
      block: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      shape: "rounded",
      block: false,
    },
  },
);

export const iconButtonVariants = cva("", {
  variants: {
    size: {
      xs: "size-7 [&_svg]:size-3.5",
      sm: "size-9 [&_svg]:size-4",
      md: "size-10 [&_svg]:size-4",
      lg: "size-11 [&_svg]:size-5",
      xl: "size-12 [&_svg]:size-5",
    },
  },
  defaultVariants: { size: "md" },
});

export const badgeVariants = cva(
  "inline-flex items-center justify-center gap-1.5 font-medium ring-1 ring-inset whitespace-nowrap [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-primary-light text-primary-light-foreground ring-primary-ring",
        secondary:
          "bg-secondary-light text-secondary-light-foreground ring-secondary-ring",
        muted: "bg-secondary-light text-muted-foreground ring-secondary-ring",
        success:
          "bg-success-light text-success-light-foreground ring-success-ring",
        warning:
          "bg-warning-light text-warning-light-foreground ring-warning-ring",
        danger: "bg-danger-light text-danger-light-foreground ring-danger-ring",
        info: "bg-info-light text-info-light-foreground ring-info-ring",
        solid: "bg-primary text-primary-foreground ring-transparent",
        outline: "bg-transparent text-foreground ring-border",
        /* Flat chip used for account attributes inside offer cards. */
        accent:
          "bg-accent text-foreground ring-transparent hover:brightness-125",
      },
      size: {
        sm: "h-5 px-1.5 text-[11px]",
        md: "h-6 px-2 text-xs",
        lg: "h-7 px-2.5 text-xs",
      },
      shape: {
        rounded: "rounded-md",
        pill: "rounded-full",
      },
      uppercase: {
        true: "uppercase tracking-wide font-semibold",
        false: "",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
      shape: "pill",
      uppercase: false,
    },
  },
);

export const inputVariants = cva(
  [
    "block w-full border-0 bg-field text-foreground shadow-xs transition-shadow",
    "ring-1 ring-inset ring-field-ring",
    "placeholder:text-muted-foreground",
    "hover:ring-field-ring-hover focus:ring-2 focus:ring-field-ring-hover focus:outline-hidden",
    "disabled:pointer-events-none disabled:opacity-50",
  ],
  {
    variants: {
      size: {
        sm: "h-9 rounded-md px-3 text-xs",
        md: "h-10 rounded-md px-4 text-sm",
        lg: "h-12 rounded-md px-4 text-sm",
      },
      invalid: {
        true: "ring-danger-ring focus:ring-danger hover:ring-danger",
        false: "",
      },
    },
    defaultVariants: { size: "md", invalid: false },
  },
);
