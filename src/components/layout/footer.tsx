"use client";

import * as React from "react";
import { ChevronDown, MessageCircle, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Divider } from "@/components/ui/misc";
import {
  DiscordIcon,
  FacebookIcon,
  InstagramIcon,
  Logo,
  RedditIcon,
  TiktokIcon,
  XIcon,
  YoutubeIcon,
} from "@/components/icons";
import { footerColumns, popularGames, serviceCategories } from "@/lib/data";

const socials = [
  { label: "Discord", href: "#", Icon: DiscordIcon },
  { label: "Facebook", href: "#", Icon: FacebookIcon },
  { label: "Instagram", href: "#", Icon: InstagramIcon },
  { label: "X", href: "#", Icon: XIcon },
  { label: "Youtube", href: "#", Icon: YoutubeIcon },
  { label: "Tiktok", href: "#", Icon: TiktokIcon },
  { label: "Reddit", href: "#", Icon: RedditIcon },
];

/*
  The theme lives on <html>, which outlives any one Footer across client-side
  navigation, so read it from there instead of keeping a copy in state.
*/
type Theme = "dark" | "light";

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

const getTheme = (): Theme =>
  document.documentElement.classList.contains("light") ? "light" : "dark";

/** Matches the `dark` class the root layout renders. */
const getServerTheme = (): Theme => "dark";

/** Per-game link cluster in the SEO block at the bottom of the footer. */
function GameLinkColumn({
  name,
  slug,
  services,
}: {
  name: string;
  slug: string;
  services: string[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <a
        href={`/${slug}`}
        className="text-sm font-semibold text-foreground transition-colors hover:text-primary-light-foreground"
      >
        {name}
      </a>
      {services.map((service) => (
        <a
          key={service}
          href={`/${slug}/${service.toLowerCase().replace(/\s+/g, "-")}`}
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          {name} {service}
        </a>
      ))}
    </div>
  );
}

export function Footer({ className }: { className?: string }) {
  const [expanded, setExpanded] = React.useState(false);
  const theme = React.useSyncExternalStore(
    subscribeToTheme,
    getTheme,
    getServerTheme,
  );

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
  };

  const visibleGames = expanded ? popularGames : popularGames.slice(0, 8);

  return (
    <footer
      className={cn("border-t border-border bg-card-alt", className)}
    >
      <div className="mx-auto max-w-[90rem] px-4 py-12 sm:px-6">
        {/* Service links */}
        <div className="flex flex-wrap gap-x-6 gap-y-3 pb-8">
          {serviceCategories.map((service) => (
            <a
              key={service.slug}
              href={service.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {service.label}
            </a>
          ))}
        </div>

        <Divider />

        {/* Brand + link columns + support */}
        <div className="grid grid-cols-1 gap-10 py-10 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div className="flex flex-col gap-4">
            <Logo />
            <p className="font-display text-lg font-bold text-foreground">
              The All-In-One Platform for Gamers
            </p>
            <p className="text-sm text-muted-foreground">
              Changing the lives of everyday gamers, one game at a time.
            </p>
            <address className="text-xs leading-relaxed text-muted-foreground not-italic">
              Headquarter: Strmec Stubički 124, Stubičke Toplice, Croatia
              <br />
              Office: Petrovaradinska 1, 4th floor, 10 000 Zagreb, Croatia
              <br />
              Registration Number: 081421549
            </address>
          </div>

          {footerColumns.map((column) => (
            <div key={column.title} className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-foreground">
                {column.title}
              </p>
              {column.links.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  {...(link.external
                    ? { target: "_blank", rel: "noreferrer" }
                    : {})}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </a>
              ))}
            </div>
          ))}

          <div className="flex flex-col gap-4">
            <p className="font-display text-lg font-bold text-foreground">
              Need Help?
            </p>
            <p className="text-sm text-muted-foreground">
              We&apos;re here to help. Our expert human-support team is at your
              service 24/7.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                shape="pill"
                iconLeft={<MessageCircle className="size-4" />}
              >
                Let&apos;s Chat
              </Button>
              <Button
                variant="secondary"
                shape="pill"
                iconLeft={<DiscordIcon className="size-4" />}
              >
                Join Discord
              </Button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="mt-2 inline-flex w-max items-center gap-2 rounded-full bg-secondary-light px-4 py-2 text-sm font-medium text-secondary-light-foreground transition-colors hover:bg-secondary-light-hover"
            >
              {theme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
              Switch Theme
            </button>
          </div>
        </div>

        <Divider />

        {/* SEO game grid */}
        <div className="py-10">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {visibleGames.map((game) => (
              <GameLinkColumn
                key={game.slug}
                name={game.name}
                slug={game.slug}
                services={game.services}
              />
            ))}
          </div>

          {popularGames.length > 8 && (
            <div className="mt-8 flex justify-center">
              <Button
                variant="secondary-light"
                shape="pill"
                onClick={() => setExpanded((v) => !v)}
                iconRight={
                  <ChevronDown
                    className={cn(
                      "size-4 transition-transform",
                      expanded && "rotate-180",
                    )}
                  />
                }
              >
                {expanded ? "Show Less" : "Show All"}
              </Button>
            </div>
          )}
        </div>

        <Divider />

        <div className="flex flex-col-reverse items-center justify-between gap-6 pt-8 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            Copyright © {new Date().getFullYear()} Global Gaming Services d.o.o.
            All rights reserved.
          </p>

          <div className="flex items-center gap-1">
            {socials.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Icon className="size-4.5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
