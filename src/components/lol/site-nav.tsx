"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Swords, Users } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { FEATURES, type Feature } from "@/lib/features";
import { cn } from "@/lib/utils";
import { SearchForm } from "./search-form";

/**
 * Feature links. On a player's profile they open that player's section;
 * elsewhere they open the feature's explainer page.
 */
function useFeatureLinks() {
  const pathname = usePathname();
  const profile = pathname.match(/^\/lol\/[^/]+\/[^/]+/)?.[0];
  return FEATURES.map((feature) => {
    const href = profile ? `${profile}/${feature.tab}` : `/features/${feature.slug}`;
    const current = profile
      ? pathname === href
      : pathname === `/features/${feature.slug}`;
    return { feature, href, current };
  });
}

const navLink = (current: boolean) =>
  cn(
    "rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    current
      ? "bg-secondary-light text-foreground"
      : "text-muted-foreground hover:bg-secondary-light hover:text-foreground",
  );

export function DesktopNav() {
  const links = useFeatureLinks();
  const pathname = usePathname();
  const inCrews = pathname.startsWith("/crews");
  const inMatchup = pathname.startsWith("/matchup");
  return (
    <nav aria-label="Features" className="hidden items-center gap-1 lg:flex">
      {links.map(({ feature, href, current }) => (
        <Link key={feature.slug} href={href} aria-current={current ? "page" : undefined} className={navLink(current)}>
          {feature.nav}
        </Link>
      ))}
      <span aria-hidden className="mx-1 h-5 w-px bg-border" />
      <Link
        href="/matchup"
        aria-current={inMatchup ? "page" : undefined}
        className={cn(navLink(inMatchup), "inline-flex items-center gap-1.5")}
      >
        <Swords className="size-4" aria-hidden />
        Matchup
      </Link>
      <Link href="/crews" aria-current={inCrews ? "page" : undefined} className={cn(navLink(inCrews), "inline-flex items-center gap-1.5")}>
        <Users className="size-4" aria-hidden />
        Crews
      </Link>
    </nav>
  );
}

function FeatureRow({ feature, href, current, onNavigate }: { feature: Feature; href: string; current: boolean; onNavigate: () => void }) {
  const Icon = feature.icon;
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-xl p-3 transition-colors",
        current ? "bg-secondary-light" : "hover:bg-accent",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary-light-foreground">
        <Icon className="size-4.5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold text-foreground">{feature.title}</span>
        <span className="text-xs text-muted-foreground">{feature.lead}</span>
      </span>
    </Link>
  );
}

export function MobileNav() {
  const [open, setOpen] = React.useState(false);
  const links = useFeatureLinks();
  const close = React.useCallback(() => setOpen(false), []);

  return (
    <>
      <IconButton
        aria-label="Open menu"
        variant="ghost"
        size="md"
        shape="rounded"
        className="lg:hidden"
        onClick={() => setOpen(true)}
      >
        <Menu />
      </IconButton>
      <Drawer open={open} onClose={close} title="Lanewise" side="right">
        <div className="flex flex-col gap-5">
          <SearchForm size="sm" />
          <nav aria-label="Features" className="flex flex-col gap-1">
            {links.map(({ feature, href, current }) => (
              <FeatureRow key={feature.slug} feature={feature} href={href} current={current} onNavigate={close} />
            ))}
            <Link
              href="/matchup"
              onClick={close}
              className="mt-2 flex items-start gap-3 rounded-xl border-t border-border p-3 pt-4 transition-colors hover:bg-accent"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary-light-foreground">
                <Swords className="size-4.5" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-foreground">Matchup coach</span>
                <span className="text-xs text-muted-foreground">Beat the champion you are against</span>
              </span>
            </Link>
            <Link
              href="/crews"
              onClick={close}
              className="mt-2 flex items-start gap-3 rounded-xl border-t border-border p-3 pt-4 transition-colors hover:bg-accent"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary-light-foreground">
                <Users className="size-4.5" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-foreground">Crews</span>
                <span className="text-xs text-muted-foreground">Rank your custom-game group</span>
              </span>
            </Link>
          </nav>
        </div>
      </Drawer>
    </>
  );
}
