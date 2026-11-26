"use client";

import * as React from "react";
import { BadgeCheck, Clock, Images, Percent, Tag } from "lucide-react";
import { cn, discountPercent, formatNumber, formatPrice } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, Divider } from "@/components/ui/misc";
import { MobileIcon, PcIcon, PlayStationIcon, XboxIcon } from "@/components/icons";
import type { AccountOffer } from "@/lib/data";

const platformIcons: Record<string, React.ReactNode> = {
  PC: <PcIcon />,
  Xbox: <XboxIcon />,
  PlayStation: <PlayStationIcon />,
  Mobile: <MobileIcon />,
};

export function SellerBadge({
  name,
  orders,
  rating,
  verified,
  className,
}: {
  name: string;
  orders: number;
  rating: number;
  verified?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      <Avatar name={name} size="xs" />
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="flex items-center gap-1 truncate text-xs font-semibold text-foreground">
          {name}
          {verified && (
            <BadgeCheck className="size-3.5 shrink-0 text-primary-light-foreground" />
          )}
        </span>
        <span className="truncate text-[11px] text-muted-foreground">
          {formatNumber(orders)} orders ·{" "}
          <span className="text-success-light-foreground">{rating}%</span>
        </span>
      </div>
    </div>
  );
}

/**
 * Listing tile for a marketplace account offer. Mirrors the live layout:
 * corner badges, platform header, preview image, attribute chips, then a
 * price row with the seller underneath.
 */
export function OfferCard({
  offer,
  className,
}: {
  offer: AccountOffer;
  className?: string;
}) {
  const discount = offer.originalPrice
    ? discountPercent(offer.originalPrice, offer.price)
    : 0;

  return (
    <article
      className={cn(
        "group relative flex h-full w-full min-w-0 flex-col justify-between overflow-clip rounded-xl bg-card ring-1 ring-inset ring-border transition-colors hover:bg-accent/30 hover:ring-field-ring-hover",
        className,
      )}
    >
      <div className="absolute top-2 right-2 z-10 flex flex-row-reverse items-end justify-end gap-1">
        {discount > 0 && (
          <Badge variant="warning" size="lg" uppercase shape="rounded" icon={<Tag />}>
            -{discount}
            <Percent className="size-2.5" />
          </Badge>
        )}
        <Badge variant="secondary" size="lg" uppercase shape="rounded" icon={<Clock />}>
          {offer.deliveryTime}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 px-4 py-4 sm:px-5">
        <div className="flex items-center gap-x-3 pt-1.5">
          <span className="size-6 shrink-0 text-muted-foreground [&_svg]:size-6">
            {platformIcons[offer.platform] ?? <PcIcon />}
          </span>
          <p className="truncate font-display text-base font-medium text-foreground">
            {offer.headline}
          </p>
        </div>

        <p className="line-clamp-2 h-10 text-sm text-foreground/80">
          {offer.title}
        </p>

        <div className="relative h-[175px] cursor-zoom-in overflow-clip rounded-lg ring-1 ring-inset ring-secondary-ring transition-all hover:ring-2">
          <div
            className={cn(
              "size-full bg-gradient-to-br",
              offer.gradient,
            )}
          />
          <Button
            variant="secondary-light"
            size="xs"
            className="absolute right-2 bottom-2 backdrop-blur-md"
            iconLeft={<Images className="size-3.5" />}
          >
            {offer.images}
          </Button>
        </div>

        <div className="flex h-[55px] flex-wrap gap-1.5 overflow-y-auto scroll-sm">
          {offer.attributes.map((attribute) => (
            <Badge
              key={attribute.label}
              variant="accent"
              shape="rounded"
              size="md"
              className="h-min shrink-0"
              icon={attribute.icon}
            >
              {attribute.label}
            </Badge>
          ))}
        </div>

        <Divider />

        <div className="relative flex items-center justify-between gap-1 pt-1">
          {offer.originalPrice && (
            <span className="strikethrough-diagonal absolute -top-4 left-1 px-0.5 text-base font-semibold tracking-tight text-warning-light-foreground">
              {formatPrice(offer.originalPrice, offer.currency)}
            </span>
          )}

          <div className="flex min-w-0 items-baseline gap-x-1 truncate">
            <span className="price-gradient font-display text-3xl font-bold tracking-tight">
              {formatPrice(offer.price, offer.currency)}
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              {offer.currency}
            </span>
          </div>

          <Button size="md" shape="rounded" className="shrink-0">
            Buy Now
          </Button>
        </div>

        <SellerBadge {...offer.seller} />
      </div>
    </article>
  );
}

/** Compact loading placeholder matching `OfferCard`'s footprint. */
export function OfferCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col gap-4 rounded-xl bg-card p-5 ring-1 ring-inset ring-border",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <div className="size-6 animate-pulse rounded bg-muted" />
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-10 w-full animate-pulse rounded bg-muted" />
      <div className="h-[175px] w-full animate-pulse rounded-lg bg-muted" />
      <div className="flex gap-1.5">
        <div className="h-6 w-24 animate-pulse rounded bg-muted" />
        <div className="h-6 w-28 animate-pulse rounded bg-muted" />
      </div>
      <div className="divider-fade" />
      <div className="flex items-center justify-between">
        <div className="h-8 w-28 animate-pulse rounded bg-muted" />
        <div className="h-10 w-24 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
  );
}
