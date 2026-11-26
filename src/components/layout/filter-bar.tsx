"use client";

import * as React from "react";
import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";
import { cn, formatNumber, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Drawer } from "@/components/ui/overlay";
import { RangeSlider } from "@/components/ui/toggles";
import { PopoverPanel, useDismiss } from "@/components/ui/popover";
import {
  DropdownTrigger,
  MultiSelect,
  Select,
  type SelectOption,
} from "@/components/ui/dropdown";

export interface FilterDefinition {
  key: string;
  label: string;
  options: SelectOption[];
  searchable?: boolean;
}

export interface FilterBarProps {
  filters: FilterDefinition[];
  value: Record<string, string[]>;
  onChange: (value: Record<string, string[]>) => void;
  priceRange?: [number, number];
  priceBounds?: [number, number];
  onPriceChange?: (range: [number, number]) => void;
  sortOptions: SelectOption[];
  sort: string;
  onSortChange: (sort: string) => void;
  currency?: string;
  resultCount?: number;
  className?: string;
}

/** Price filter lives in its own popover because it hosts a range slider. */
function PriceFilter({
  range,
  bounds,
  onChange,
  currency,
}: {
  range: [number, number];
  bounds: [number, number];
  onChange: (range: [number, number]) => void;
  currency: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const touched = range[0] !== bounds[0] || range[1] !== bounds[1];

  return (
    <div ref={ref} className="relative">
      <DropdownTrigger
        open={open}
        active={touched}
        onClick={() => setOpen((v) => !v)}
        className="w-auto min-w-[8rem]"
      >
        {touched
          ? `${formatPrice(range[0], currency)} – ${formatPrice(range[1], currency)}`
          : "Price"}
      </DropdownTrigger>

      {open && (
        <PopoverPanel className="w-72 p-4">
          <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Price range
          </p>
          <RangeSlider
            min={bounds[0]}
            max={bounds[1]}
            value={range}
            onChange={onChange}
            format={(v) => formatPrice(v, currency)}
          />
          <div className="mt-4 flex justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChange(bounds)}
              disabled={!touched}
            >
              Reset
            </Button>
            <Button size="sm" onClick={() => setOpen(false)}>
              Apply
            </Button>
          </div>
        </PopoverPanel>
      )}
    </div>
  );
}

export function FilterBar({
  filters,
  value,
  onChange,
  priceRange,
  priceBounds = [0, 1000],
  onPriceChange,
  sortOptions,
  sort,
  onSortChange,
  currency = "USD",
  resultCount,
  className,
}: FilterBarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const setFilter = (key: string, next: string[]) =>
    onChange({ ...value, [key]: next });

  const activeChips = filters.flatMap((filter) =>
    (value[filter.key] ?? []).map((v) => ({
      filterKey: filter.key,
      value: v,
      label: filter.options.find((o) => o.value === v)?.label ?? v,
    })),
  );

  const activeCount = activeChips.length;

  const clearAll = () =>
    onChange(Object.fromEntries(filters.map((f) => [f.key, []])));

  const filterControls = (
    <>
      {filters.map((filter) => (
        <MultiSelect
          key={filter.key}
          options={filter.options}
          value={value[filter.key] ?? []}
          onChange={(next) => setFilter(filter.key, next)}
          placeholder={filter.label}
          searchable={filter.searchable}
          className="w-auto min-w-[9rem]"
        />
      ))}

      {priceRange && onPriceChange && (
        <PriceFilter
          range={priceRange}
          bounds={priceBounds}
          onChange={onPriceChange}
          currency={currency}
        />
      )}
    </>
  );

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-2">
        {/* Mobile: collapse every filter into a sheet. */}
        <Button
          variant="secondary-light"
          size="md"
          className="lg:hidden"
          iconLeft={<SlidersHorizontal className="size-4" />}
          onClick={() => setMobileOpen(true)}
        >
          Filters
          {activeCount > 0 && (
            <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] leading-none font-bold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>

        <div className="hidden flex-wrap items-center gap-2 lg:flex">
          {filterControls}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {resultCount !== undefined && (
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {formatNumber(resultCount)} results
            </span>
          )}
          <Select
            options={sortOptions}
            value={sort}
            onChange={onSortChange}
            align="end"
            icon={<ArrowUpDown />}
            className="w-auto min-w-[11rem]"
          />
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map((chip) => (
            <Badge
              key={`${chip.filterKey}-${chip.value}`}
              variant="primary"
              className="cursor-pointer gap-1 pr-1"
              onClick={() =>
                setFilter(
                  chip.filterKey,
                  (value[chip.filterKey] ?? []).filter((v) => v !== chip.value),
                )
              }
            >
              {chip.label}
              <X className="size-3" />
            </Badge>
          ))}
          <button
            type="button"
            onClick={clearAll}
            className="ml-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Clear all
          </button>
        </div>
      )}

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Filters"
        side="left"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={clearAll}>
              Clear all
            </Button>
            <Button block onClick={() => setMobileOpen(false)}>
              Show results
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">{filterControls}</div>
      </Drawer>
    </div>
  );
}
