"use client";

import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputVariants } from "@/components/ui/variants";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    VariantProps<typeof inputVariants> {
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    { className, size, invalid, iconLeft, iconRight, ...props },
    ref,
  ) {
    const padLeft = iconLeft ? (size === "sm" ? "pl-9" : "pl-10") : "";
    const padRight = iconRight ? (size === "sm" ? "pr-9" : "pr-10") : "";

    return (
      <div className="relative w-full">
        {iconLeft && (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground [&_svg]:size-4">
            {iconLeft}
          </span>
        )}
        <input
          ref={ref}
          className={cn(
            inputVariants({ size, invalid }),
            padLeft,
            padRight,
            className,
          )}
          {...props}
        />
        {iconRight && (
          <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground [&_svg]:size-4">
            {iconRight}
          </span>
        )}
      </div>
    );
  },
);

export interface SearchInputProps extends Omit<InputProps, "iconLeft" | "type"> {
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(
    { className, value, onClear, placeholder = "Search...", ...props },
    ref,
  ) {
    const showClear = Boolean(onClear && String(value ?? "").length > 0);

    return (
      <Input
        ref={ref}
        type="search"
        value={value}
        placeholder={placeholder}
        iconLeft={<Search />}
        iconRight={
          showClear ? (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear search"
              className="pointer-events-auto rounded-full p-0.5 transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          ) : undefined
        }
        className={cn("[&::-webkit-search-cancel-button]:hidden", className)}
        {...props}
      />
    );
  },
);

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(
        "block w-full resize-y rounded-md border-0 bg-field px-4 py-3 text-sm text-foreground shadow-xs transition-shadow",
        "ring-1 ring-inset ring-field-ring placeholder:text-muted-foreground",
        "hover:ring-field-ring-hover focus:ring-2 focus:ring-field-ring-hover focus:outline-hidden",
        "disabled:pointer-events-none disabled:opacity-50",
        invalid && "ring-danger-ring hover:ring-danger focus:ring-danger",
        className,
      )}
      {...props}
    />
  );
});

/** Label + helper/error text wrapper shared by the form controls. */
export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-sm font-medium text-foreground"
        >
          {label}
          {required && <span className="ml-0.5 text-danger-light-foreground">*</span>}
        </label>
      )}
      {children}
      {(error || hint) && (
        <p
          className={cn(
            "text-xs",
            error ? "text-danger-light-foreground" : "text-muted-foreground",
          )}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
