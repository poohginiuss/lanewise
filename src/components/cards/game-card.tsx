"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { cn, discountPercent, formatPrice } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { GameKeyOffer, GameSummary } from "@/lib/data";

/**
 * Artwork placeholder. Swap the gradient for an `<Image>` once real cover art
 * is available — the surrounding layout is unchanged.
 */
function Artwork({
  gradient,
  label,
  className,
}: {
  gradient: string;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-gradient-to-br",
        gradient,
        className,
      )}
    >
      <span className="px-3 text-center font-display text-lg font-extrabold tracking-tight text-white/90 uppercase drop-shadow-lg">
        {label}
      </span>
      <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Game card                                                                   */
/* -------------------------------------------------------------------------- */

export function GameCard({
  game,
  className,
}: {
  game: GameSummary;
  className?: string;
}) {
  return (
    <a
      href={`/${game.slug}`}
      className={cn("group flex w-full min-w-0 flex-col gap-3", className)}
    >
      <div className="relative">
        <Artwork
          gradient={game.gradient}
          label={game.name}
          className="aspect-[3/4] rounded-xl ring-1 ring-inset ring-border transition-all group-hover:ring-2 group-hover:ring-field-ring-hover"
        />
        {game.isNew && (
          <Badge
            variant="danger"
            size="sm"
            uppercase
            shape="rounded"
            icon={<Sparkles />}
            className="absolute top-2 right-2"
          >
            New
          </Badge>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="truncate font-display text-base font-semibold text-foreground">
          {game.name}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {game.services.map((service) => (
            <Badge key={service} variant="muted" size="md">
              {service}
            </Badge>
          ))}
        </div>
      </div>
    </a>
  );
}

/* -------------------------------------------------------------------------- */
/* Game key card                                                               */
/* -------------------------------------------------------------------------- */

export function GameKeyCard({
  offer,
  currency = "USD",
  className,
}: {
  offer: GameKeyOffer;
  currency?: string;
  className?: string;
}) {
  const discount = discountPercent(offer.originalPrice, offer.price);

  return (
    <a
      href={`/keys/${offer.id}`}
      className={cn("group flex w-full min-w-0 flex-col gap-2.5", className)}
    >
      <Artwork
        gradient={offer.gradient}
        label={offer.title}
        className="aspect-[3/4] rounded-xl ring-1 ring-inset ring-border transition-all group-hover:ring-2 group-hover:ring-field-ring-hover"
      />

      <p className="text-xs text-muted-foreground">
        <span className={offer.regionRestricted ? "text-danger-light-foreground" : undefined}>
          {offer.region}
        </span>
        {" · "}
        {offer.platform}
      </p>

      <p className="line-clamp-2 text-sm font-medium text-foreground">
        {offer.title}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-bold text-foreground">
          {formatPrice(offer.price, currency)}
        </span>
        <span className="strikethrough-diagonal text-sm text-muted-foreground">
          {formatPrice(offer.originalPrice, currency)}
        </span>
        {discount > 0 && (
          <Badge variant="solid" size="md" className="font-semibold">
            -{discount}%
          </Badge>
        )}
      </div>
    </a>
  );
}

/* -------------------------------------------------------------------------- */
/* Service card                                                                */
/* -------------------------------------------------------------------------- */

export function ServiceCard({
  icon,
  title,
  description,
  href = "#",
  badge,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  href?: string;
  badge?: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        "group relative flex flex-col gap-3 rounded-xl bg-card p-5 ring-1 ring-inset ring-border transition-colors hover:bg-accent/40 hover:ring-field-ring-hover",
        className,
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-lg bg-secondary text-primary-light-foreground transition-colors group-hover:bg-primary-light [&_svg]:size-5.5">
        {icon}
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-display text-base font-semibold text-foreground">
          {title}
        </p>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {badge && (
        <Badge variant="warning" size="sm" uppercase className="absolute top-3 right-3">
          {badge}
        </Badge>
      )}
    </a>
  );
}

/**
 * Circular icon shortcuts under the hero search — the row of category links
 * on the marketplace home page.
 */
export function ServiceIconNav({
  items,
  className,
}: {
  items: { label: string; icon: React.ReactNode; href: string; dot?: boolean }[];
  className?: string;
}) {
  return (
    <nav
      className={cn(
        "flex flex-wrap items-start justify-center gap-x-4 gap-y-5 sm:gap-x-8",
        className,
      )}
    >
      {items.map((item) => (
        <a
          key={item.label}
          href={item.href}
          className="group flex w-16 flex-col items-center gap-2 sm:w-20"
        >
          <span className="relative flex size-12 items-center justify-center rounded-xl bg-secondary text-primary-light-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground [&_svg]:size-6">
            {item.icon}
            {item.dot && (
              <span className="absolute -top-1 -right-1 size-3 rounded-full bg-warning ring-2 ring-background" />
            )}
          </span>
          <span className="text-center text-xs font-medium text-foreground sm:text-sm">
            {item.label}
          </span>
        </a>
      ))}
    </nav>
  );
}
