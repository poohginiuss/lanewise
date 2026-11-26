import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { RIOT_LEGAL, SITE } from "@/lib/site";
import { HeaderSearch } from "./header-search";
import { DesktopNav, MobileNav } from "./site-nav";

/**
 * The product mark (`public/lane.png`, also the favicon): the Rift as a
 * diamond with mid lane across it. Next resizes the 540px file for display.
 */
export function Logo({ size = 32, eager = false, className }: { size?: number; eager?: boolean; className?: string }) {
  return (
    <Image
      src="/lane.png"
      alt=""
      width={size}
      height={size}
      loading={eager ? "eager" : undefined}
      className={cn("shrink-0", className)}
    />
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-lg">
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-5 sm:px-6">
        <Link href="/" aria-label={`${SITE.name} home`} className="flex shrink-0 items-center gap-2.5 rounded-lg">
          <Logo eager />
          <span
            aria-hidden
            className="hidden font-display text-lg font-extrabold tracking-tight text-foreground sm:inline"
          >
            {SITE.name}
          </span>
        </Link>
        <DesktopNav />
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          <HeaderSearch />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card-alt">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto]">
        <div className="flex max-w-2xl flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <Logo size={28} />
            <span className="font-display font-bold text-foreground">{SITE.name}</span>
          </div>
          <p className="text-sm text-muted-foreground">{SITE.tagline}.</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{RIOT_LEGAL}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-2 text-sm md:items-end">
          <Link href="/" className="text-muted-foreground transition-colors hover:text-foreground">
            Search a player
          </Link>
          <Link href="/matchup" className="text-muted-foreground transition-colors hover:text-foreground">
            Matchup coach
          </Link>
          <Link
            href="/ui-preview"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            UI kit
          </Link>
          <a
            href="https://developer.riotgames.com"
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Riot Developer Portal
          </a>
        </nav>
      </div>
    </footer>
  );
}
