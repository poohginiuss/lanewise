"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  History,
  Menu,
  ShoppingCart,
  X,
} from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";
import { Button, IconButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Drawer } from "@/components/ui/overlay";
import { useDismiss } from "@/components/ui/popover";
import { SearchInput } from "@/components/ui/input";
import {
  Logo,
  AccountsIcon,
  BoostingIcon,
  CurrenciesIcon,
  GameKeysIcon,
  GiftCardsIcon,
  ItemsIcon,
  TopUpsIcon,
} from "@/components/icons";
import {
  currencies,
  languages,
  popularGames,
  serviceCategories,
  type CountryOption,
} from "@/lib/data";

const serviceIcons: Record<string, React.ReactNode> = {
  accounts: <AccountsIcon />,
  currencies: <CurrenciesIcon />,
  "top-ups": <TopUpsIcon />,
  items: <ItemsIcon />,
  boosting: <BoostingIcon />,
  "gift-cards": <GiftCardsIcon />,
  "game-keys": <GameKeysIcon />,
};

/* -------------------------------------------------------------------------- */
/* Mega menu                                                                   */
/* -------------------------------------------------------------------------- */

function NavTrigger({
  label,
  open,
  onClick,
}: {
  label: string;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={cn(
        "group inline-flex h-16 w-max items-center justify-center gap-1.5 py-2 text-sm font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        open ? "text-foreground" : "text-foreground/90 hover:text-foreground",
      )}
    >
      {label}
      <ChevronDown
        className={cn(
          "size-4 text-muted-foreground transition-transform",
          open && "rotate-180",
        )}
      />
    </button>
  );
}

function GamesMegaMenu({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="grid w-[min(56rem,90vw)] grid-cols-1 gap-6 p-6 sm:grid-cols-[1fr_auto]">
      <div>
        <p className="mb-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Popular games
        </p>
        <div className="grid grid-cols-2 gap-1 md:grid-cols-3">
          {popularGames.slice(0, 9).map((game) => (
            <a
              key={game.slug}
              href={`/${game.slug}`}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-accent"
            >
              <span
                className={cn(
                  "size-9 shrink-0 rounded-md bg-gradient-to-br",
                  game.gradient,
                )}
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-foreground">
                  {game.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatNumber(game.offers ?? 0)} offers
                </span>
              </span>
              {game.isNew && (
                <Badge variant="danger" size="sm" uppercase className="ml-auto">
                  New
                </Badge>
              )}
            </a>
          ))}
        </div>
      </div>

      <div className="sm:w-56 sm:border-l sm:border-border sm:pl-6">
        <p className="mb-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Browse
        </p>
        <a
          href="/games"
          onClick={onNavigate}
          className="flex items-center justify-between rounded-lg bg-primary-light p-3 text-sm font-medium text-primary-light-foreground transition-colors hover:bg-primary-light-hover"
        >
          All games
          <ArrowRight className="size-4" />
        </a>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Over 180 titles supported, with new games added every week.
        </p>
      </div>
    </div>
  );
}

function ServicesMegaMenu({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="grid w-[min(44rem,90vw)] grid-cols-1 gap-1 p-4 sm:grid-cols-2">
      {serviceCategories.map((service) => (
        <a
          key={service.slug}
          href={service.href}
          onClick={onNavigate}
          className="flex items-start gap-3 rounded-lg p-3 transition-colors hover:bg-accent"
        >
          <span className="relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary-light-foreground [&_svg]:size-5">
            {serviceIcons[service.slug]}
            {service.highlight && (
              <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-warning ring-2 ring-popover" />
            )}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">
              {service.label}
            </span>
            <span className="text-xs text-muted-foreground">
              {service.description}
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Locale switcher                                                             */
/* -------------------------------------------------------------------------- */

/** Controlled so the header and mobile drawer copies stay in sync. */
function LocaleSwitcher({
  language,
  currency,
  onLanguageChange,
  onCurrencyChange,
}: {
  language: CountryOption;
  currency: CountryOption;
  onLanguageChange: (language: CountryOption) => void;
  onCurrencyChange: (currency: CountryOption) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label="Change language and currency"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-secondary-light px-4 text-sm font-medium text-secondary-light-foreground transition-colors hover:bg-secondary-light-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="text-base leading-none">{language.flag}</span>
        <span className="hidden sm:inline">{language.label}</span>
        <span className="text-muted-foreground">/</span>
        <span>{currency.code}</span>
      </button>

      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 flex w-[min(30rem,90vw)] animate-slide-down flex-col gap-4 rounded-xl bg-popover p-4 ring-1 ring-inset ring-border shadow-xl shadow-black/40 sm:flex-row">
          <div className="flex-1">
            <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Language
            </p>
            <div className="max-h-56 overflow-y-auto scroll-sm">
              {languages.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onLanguageChange(item)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent",
                    item.code === language.code &&
                      "bg-primary-light text-primary-light-foreground",
                  )}
                >
                  <span className="text-base leading-none">{item.flag}</span>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 sm:border-l sm:border-border sm:pl-4">
            <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Currency
            </p>
            <div className="max-h-56 overflow-y-auto scroll-sm">
              {currencies.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onCurrencyChange(item)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent",
                    item.code === currency.code &&
                      "bg-primary-light text-primary-light-foreground",
                  )}
                >
                  <span className="w-5 text-center font-mono text-muted-foreground">
                    {item.flag}
                  </span>
                  <span className="flex-1">{item.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Announcement bar                                                            */
/* -------------------------------------------------------------------------- */

export function AnnouncementBar({
  children,
  onDismiss,
}: {
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div className="relative flex h-14 items-center justify-center overflow-hidden bg-gradient-to-r from-indigo-900 via-primary to-purple-900 px-12 text-center">
      <p className="font-display text-lg font-extrabold tracking-tight text-white uppercase sm:text-2xl">
        {children}
      </p>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss announcement"
          onClick={onDismiss}
          className="absolute right-3 rounded-full p-1.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-5" />
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Header                                                                      */
/* -------------------------------------------------------------------------- */

export function Header({
  loggedIn = false,
  cartCount = 0,
  className,
}: {
  loggedIn?: boolean;
  cartCount?: number;
  className?: string;
}) {
  const [menu, setMenu] = React.useState<"games" | "services" | null>(null);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [language, setLanguage] = React.useState(languages[0]);
  const [currency, setCurrency] = React.useState(currencies[0]);
  const navRef = useDismiss<HTMLDivElement>(menu !== null, () => setMenu(null));

  const localeSwitcher = (
    <LocaleSwitcher
      language={language}
      currency={currency}
      onLanguageChange={setLanguage}
      onCurrencyChange={setCurrency}
    />
  );

  const toggle = (key: "games" | "services") =>
    setMenu((current) => (current === key ? null : key));

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b border-border bg-background/85 backdrop-blur-lg",
          className,
        )}
      >
        <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-4 px-4 sm:px-6">
          <IconButton
            aria-label="Open menu"
            variant="secondary"
            size="sm"
            shape="rounded"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu />
          </IconButton>

          <Link href="/" className="shrink-0">
            <Logo />
          </Link>

          <div ref={navRef} className="relative hidden lg:block">
            <nav className="flex items-center gap-6">
              <NavTrigger
                label="Games"
                open={menu === "games"}
                onClick={() => toggle("games")}
              />
              <NavTrigger
                label="Services"
                open={menu === "services"}
                onClick={() => toggle("services")}
              />
              <a
                href="/fc-27"
                className="inline-flex h-16 items-center gap-2 text-sm font-semibold text-success-light-foreground transition-opacity hover:opacity-80"
              >
                <span className="size-2 rounded-full bg-success-light-foreground" />
                EA FC 27
              </a>
            </nav>

            {menu && (
              <div className="absolute top-full left-0 z-50 animate-slide-down rounded-xl bg-popover ring-1 ring-inset ring-border shadow-2xl shadow-black/50">
                {menu === "games" ? (
                  <GamesMegaMenu onNavigate={() => setMenu(null)} />
                ) : (
                  <ServicesMegaMenu onNavigate={() => setMenu(null)} />
                )}
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div className="hidden xl:block xl:w-64">
              <SearchInput
                size="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery("")}
                placeholder="Search games…"
              />
            </div>

            <IconButton
              aria-label="Recently viewed"
              variant="ghost"
              size="md"
              className="hidden sm:inline-flex"
            >
              <History />
            </IconButton>

            <div className="relative">
              <IconButton aria-label="Cart" variant="ghost" size="md">
                <ShoppingCart />
              </IconButton>
              {cartCount > 0 && (
                <span className="pointer-events-none absolute -top-0.5 -right-0.5 flex size-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </div>

            <div className="hidden md:block">{localeSwitcher}</div>

            {loggedIn ? (
              <Button variant="secondary" shape="pill" size="md">
                Dashboard
              </Button>
            ) : (
              <Button shape="pill" size="md" iconRight={<ArrowRight className="size-4" />}>
                Log in
              </Button>
            )}
          </div>
        </div>
      </header>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Menu"
        side="left"
      >
        <div className="flex flex-col gap-6">
          <SearchInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            placeholder="Search games, services…"
          />

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Services
            </p>
            <div className="flex flex-col">
              {serviceCategories.map((service) => (
                <a
                  key={service.slug}
                  href={service.href}
                  className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm transition-colors hover:bg-accent"
                >
                  <span className="text-primary-light-foreground [&_svg]:size-5">
                    {serviceIcons[service.slug]}
                  </span>
                  {service.label}
                </a>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              Popular games
            </p>
            <div className="flex flex-col">
              {popularGames.slice(0, 6).map((game) => (
                <a
                  key={game.slug}
                  href={`/${game.slug}`}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-accent"
                >
                  <span
                    className={cn(
                      "size-7 rounded-md bg-gradient-to-br",
                      game.gradient,
                    )}
                  />
                  {game.name}
                </a>
              ))}
            </div>
          </div>

          {localeSwitcher}
        </div>
      </Drawer>
    </>
  );
}
