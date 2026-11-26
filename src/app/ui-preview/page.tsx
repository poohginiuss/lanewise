"use client";

import * as React from "react";
import {
  ArrowRight,
  CreditCard,
  Flag,
  Gamepad2,
  PartyPopper,
  Play,
  Search,
  Settings,
  Star,
  Trash2,
  TriangleAlert,
  User,
} from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";
import { Header, AnnouncementBar } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { FilterBar } from "@/components/layout/filter-bar";
import { Button, IconButton } from "@/components/ui/button";
import { Badge, StatusDot } from "@/components/ui/badge";
import { Field, Input, SearchInput, Textarea } from "@/components/ui/input";
import { Checkbox, Radio, RangeSlider, Switch } from "@/components/ui/toggles";
import {
  DropdownMenu,
  MultiSelect,
  SearchableSelect,
  Select,
  type SelectOption,
} from "@/components/ui/dropdown";
import { Tabs, Stepper } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/popover";
import {
  Alert,
  Avatar,
  Breadcrumbs,
  Divider,
  Pagination,
  Rating,
  Skeleton,
} from "@/components/ui/misc";
import { Drawer, Modal, ToastProvider, useToast } from "@/components/ui/overlay";
import {
  GameCard,
  GameKeyCard,
  ServiceCard,
  ServiceIconNav,
} from "@/components/cards/game-card";
import { OfferCard, OfferCardSkeleton } from "@/components/cards/offer-card";
import {
  AccountsIcon,
  BoostingIcon,
  CashbackIcon,
  CurrenciesIcon,
  GameKeysIcon,
  GiftCardsIcon,
  HeadsetIcon,
  ItemsIcon,
  LightningIcon,
  MobileIcon,
  PcIcon,
  PlayStationIcon,
  ShieldCheckIcon,
  SteamIcon,
  SwitchIcon,
  TopUpsIcon,
  TrophyIcon,
  XboxIcon,
} from "@/components/icons";
import { accountOffers, gameKeys, popularGames } from "@/lib/data";

/* -------------------------------------------------------------------------- */
/* Page chrome                                                                 */
/* -------------------------------------------------------------------------- */

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 py-12">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-bold text-foreground">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-border py-4 last:border-0 sm:flex-row sm:items-center sm:gap-6">
      <p className="w-40 shrink-0 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <div className={cn("flex flex-wrap items-center gap-3", className)}>
        {children}
      </div>
    </div>
  );
}

function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-card p-5 ring-1 ring-inset ring-border",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Demo data                                                                   */
/* -------------------------------------------------------------------------- */

const gameOptions: SelectOption[] = popularGames.map((game) => ({
  value: game.slug,
  label: game.name,
  description: `${formatNumber(game.offers ?? 0)} offers`,
  group: game.isNew ? "New arrivals" : "Popular",
}));

const platformOptions: SelectOption[] = [
  { value: "pc", label: "PC", icon: <PcIcon />, count: 8420 },
  { value: "playstation", label: "PlayStation", icon: <PlayStationIcon />, count: 3110 },
  { value: "xbox", label: "Xbox", icon: <XboxIcon />, count: 2740 },
  { value: "switch", label: "Nintendo Switch", icon: <SwitchIcon />, count: 980 },
  { value: "steam", label: "Steam", icon: <SteamIcon />, count: 6230 },
  { value: "mobile", label: "Mobile", icon: <MobileIcon />, count: 4150 },
];

const accountTypeOptions: SelectOption[] = [
  { value: "full-access", label: "Full Access", count: 5210 },
  { value: "email-changeable", label: "Email Changeable", count: 3180 },
  { value: "og", label: "OG Account", count: 940 },
  { value: "stacked", label: "Stacked", count: 1420 },
  { value: "starter", label: "Starter", count: 2670 },
];

const skinOptions: SelectOption[] = [
  ["Renegade Raider", 142],
  ["Ghoul Trooper", 318],
  ["Black Knight", 87],
  ["Galaxy", 654],
  ["Honor Guard", 39],
  ["Merry Mint Axe", 205],
  ["Astro Jack", 412],
  ["Psycho Bandit", 733],
  ["Arcane Vi", 168],
  ["Chun-Li", 291],
  ["Ryu", 244],
  ["Polo Prodigy", 96],
].map(([label, count]) => ({
  value: String(label).toLowerCase().replace(/\s+/g, "-"),
  label: String(label),
  count: Number(count),
}));

const sortOptions: SelectOption[] = [
  { value: "recommended", label: "Recommended" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "newest", label: "Newest first" },
  { value: "rating", label: "Top rated sellers" },
];

const serviceNavItems = [
  { label: "Accounts", icon: <AccountsIcon />, href: "#" },
  { label: "Currencies", icon: <CurrenciesIcon />, href: "#" },
  { label: "Top Ups", icon: <TopUpsIcon />, href: "#" },
  { label: "Items", icon: <ItemsIcon />, href: "#" },
  { label: "Boosting", icon: <BoostingIcon />, href: "#" },
  { label: "Gift Cards", icon: <GiftCardsIcon />, href: "#", dot: true },
  { label: "Game Keys", icon: <GameKeysIcon />, href: "#" },
];

const iconGallery = [
  { name: "Accounts", Icon: AccountsIcon },
  { name: "Currencies", Icon: CurrenciesIcon },
  { name: "TopUps", Icon: TopUpsIcon },
  { name: "Items", Icon: ItemsIcon },
  { name: "Boosting", Icon: BoostingIcon },
  { name: "GiftCards", Icon: GiftCardsIcon },
  { name: "GameKeys", Icon: GameKeysIcon },
  { name: "Pc", Icon: PcIcon },
  { name: "PlayStation", Icon: PlayStationIcon },
  { name: "Xbox", Icon: XboxIcon },
  { name: "Switch", Icon: SwitchIcon },
  { name: "Steam", Icon: SteamIcon },
  { name: "Mobile", Icon: MobileIcon },
  { name: "ShieldCheck", Icon: ShieldCheckIcon },
  { name: "Lightning", Icon: LightningIcon },
  { name: "Headset", Icon: HeadsetIcon },
  { name: "Cashback", Icon: CashbackIcon },
  { name: "Trophy", Icon: TrophyIcon },
];

const swatches = [
  { name: "background", className: "bg-background" },
  { name: "card", className: "bg-card" },
  { name: "card-surface", className: "bg-card-surface" },
  { name: "field", className: "bg-field" },
  { name: "popover", className: "bg-popover" },
  { name: "secondary", className: "bg-secondary" },
  { name: "accent", className: "bg-accent" },
  { name: "border", className: "bg-border" },
  { name: "primary", className: "bg-primary" },
  { name: "success", className: "bg-success" },
  { name: "warning", className: "bg-warning" },
  { name: "danger", className: "bg-danger" },
  { name: "info", className: "bg-info" },
  { name: "muted-foreground", className: "bg-muted-foreground" },
];

/* -------------------------------------------------------------------------- */
/* Showcase                                                                    */
/* -------------------------------------------------------------------------- */

function Showcase() {
  const { toast } = useToast();

  const [tab, setTab] = React.useState("accounts");
  const [underlineTab, setUnderlineTab] = React.useState("overview");
  const [segment, setSegment] = React.useState("grid");
  const [step, setStep] = React.useState(3);

  const [game, setGame] = React.useState<string | null>("fortnite");
  const [platform, setPlatform] = React.useState<string | null>(null);
  const [skins, setSkins] = React.useState<string[]>(["galaxy", "black-knight"]);

  const [search, setSearch] = React.useState("");
  const [range, setRange] = React.useState<[number, number]>([25, 780]);

  const [filters, setFilters] = React.useState<Record<string, string[]>>({
    platform: ["pc"],
    type: [],
    skins: [],
  });
  const [priceRange, setPriceRange] = React.useState<[number, number]>([0, 1000]);
  const [sort, setSort] = React.useState("recommended");
  const [page, setPage] = React.useState(3);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [announce, setAnnounce] = React.useState(true);

  return (
    <div className="min-h-screen bg-background">
      {announce && (
        <AnnouncementBar onDismiss={() => setAnnounce(false)}>
          September price drop on accounts
        </AnnouncementBar>
      )}

      <Header cartCount={3} />

      <main className="mx-auto max-w-[90rem] px-4 sm:px-6">
        {/* Hero ------------------------------------------------------------ */}
        <section className="py-16 text-center">
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
            The <span className="text-primary-light-foreground">All-In-One</span>
            <br />
            Platform for Gamers
          </h1>
          <p className="mt-4 text-base text-muted-foreground">
            High-Quality Accounts · Premium Gaming Services · In-Game Currencies
          </p>

          <div className="mx-auto mt-8 max-w-3xl">
            <SearchInput
              size="lg"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch("")}
              placeholder="Search for games, services or keys…"
              className="h-14 rounded-full text-base"
            />
          </div>

          <ServiceIconNav items={serviceNavItems} className="mt-10" />
        </section>

        <Divider />

        {/* Foundations ----------------------------------------------------- */}
        <Section
          id="foundations"
          title="Foundations"
          description="Colour tokens and type scale extracted from the live marketplace theme."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">Palette</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {swatches.map((swatch) => (
                  <div key={swatch.name} className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "size-9 shrink-0 rounded-lg ring-1 ring-inset ring-border",
                        swatch.className,
                      )}
                    />
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {swatch.name}
                    </span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">
                Typography
              </p>
              <div className="flex flex-col gap-3">
                <p className="font-display text-4xl font-extrabold tracking-tight">
                  Display / Red Hat Display
                </p>
                <p className="font-display text-2xl font-bold">Heading 2 · Bold</p>
                <p className="text-base">
                  Body / Manrope — buying boosting, accounts and currencies has
                  never been this easy.
                </p>
                <p className="text-sm text-muted-foreground">
                  Small · muted-foreground
                </p>
                <p className="font-mono text-sm">Mono / JetBrains · $17,246.40</p>
              </div>
            </Panel>
          </div>
        </Section>

        {/* Buttons --------------------------------------------------------- */}
        <Section
          id="buttons"
          title="Buttons"
          description="Twelve colour variants across five sizes, with pill and rounded shapes."
        >
          <Panel>
            <Row label="Solid">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="success">Success</Button>
              <Button variant="warning">Warning</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="info">Info</Button>
            </Row>

            <Row label="Light">
              <Button variant="primary-light">Primary</Button>
              <Button variant="secondary-light">Secondary</Button>
              <Button variant="success-light">Success</Button>
              <Button variant="warning-light">Warning</Button>
              <Button variant="danger-light">Danger</Button>
            </Row>

            <Row label="Low emphasis">
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="field">Field</Button>
              <Button variant="link">Link button</Button>
            </Row>

            <Row label="Sizes">
              <Button size="xs">XS</Button>
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button size="xl">Extra large</Button>
            </Row>

            <Row label="Pill">
              <Button shape="pill" iconRight={<ArrowRight className="size-4" />}>
                Log in
              </Button>
              <Button
                shape="pill"
                variant="secondary-light"
                iconLeft={<Play className="size-4" />}
              >
                View All Game Keys
              </Button>
              <Button shape="pill" variant="outline">
                Show More
              </Button>
            </Row>

            <Row label="States">
              <Button loading>Processing</Button>
              <Button disabled>Disabled</Button>
              <Button variant="danger" iconLeft={<Trash2 className="size-4" />}>
                Delete
              </Button>
              <Button block className="max-w-56">
                Full width
              </Button>
            </Row>

            <Row label="Icon buttons">
              <IconButton aria-label="Search" size="xs" variant="secondary">
                <Search />
              </IconButton>
              <IconButton aria-label="Settings" size="sm" variant="secondary">
                <Settings />
              </IconButton>
              <IconButton aria-label="Profile" size="md" variant="ghost">
                <User />
              </IconButton>
              <IconButton aria-label="Star" size="lg" variant="primary">
                <Star />
              </IconButton>
              <IconButton aria-label="Report" size="md" variant="danger-light">
                <Flag />
              </IconButton>
            </Row>
          </Panel>
        </Section>

        {/* Badges ---------------------------------------------------------- */}
        <Section
          id="badges"
          title="Badges & chips"
          description="Status pills, discount tags and the flat attribute chips used inside offer cards."
        >
          <Panel>
            <Row label="Variants">
              <Badge variant="primary">Primary</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="muted">Muted</Badge>
              <Badge variant="success">Success</Badge>
              <Badge variant="warning">Warning</Badge>
              <Badge variant="danger">Danger</Badge>
              <Badge variant="info">Info</Badge>
              <Badge variant="solid">Solid</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="accent" shape="rounded">
                Accent chip
              </Badge>
            </Row>

            <Row label="Marketplace">
              <Badge variant="warning" size="lg" uppercase shape="rounded">
                -26%
              </Badge>
              <Badge variant="secondary" size="lg" uppercase shape="rounded">
                6 H
              </Badge>
              <Badge variant="danger" size="sm" uppercase>
                New
              </Badge>
              <Badge variant="success" icon={<ShieldCheckIcon />}>
                Verified seller
              </Badge>
              <Badge variant="accent" shape="rounded">
                13,400 V-Bucks
              </Badge>
              <Badge variant="accent" shape="rounded">
                Account Level 412
              </Badge>
            </Row>

            <Row label="Status">
              <span className="inline-flex items-center gap-2 text-sm">
                <StatusDot status="online" /> Online
              </span>
              <span className="inline-flex items-center gap-2 text-sm">
                <StatusDot status="away" /> Away
              </span>
              <span className="inline-flex items-center gap-2 text-sm">
                <StatusDot status="busy" /> Busy
              </span>
              <span className="inline-flex items-center gap-2 text-sm">
                <StatusDot status="offline" /> Offline
              </span>
            </Row>

            <Row label="Rating">
              <Rating value={4.8} count={1204} />
              <Rating value={3.5} size="sm" showValue={false} />
            </Row>

            <Row label="Avatars">
              <Avatar name="Meta Ammo" size="xs" />
              <Avatar name="Skin Vault" size="sm" />
              <Avatar name="Quick Goods" size="md" />
              <Avatar name="Pro Booster" size="lg" ring />
            </Row>
          </Panel>
        </Section>

        {/* Form controls --------------------------------------------------- */}
        <Section
          id="forms"
          title="Inputs & controls"
          description="Field-styled inputs with ring focus states, plus checkboxes, radios, switches and a dual range slider."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel className="flex flex-col gap-5">
              <Field label="Email address" htmlFor="demo-email" required>
                <Input id="demo-email" placeholder="you@example.com" />
              </Field>

              <Field
                label="Search"
                htmlFor="demo-search"
                hint="Clears with the trailing button once you type."
              >
                <SearchInput
                  id="demo-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onClear={() => setSearch("")}
                  placeholder="Search games, services or keys…"
                />
              </Field>

              <Field
                label="Coupon code"
                htmlFor="demo-coupon"
                error="That coupon has expired."
              >
                <Input id="demo-coupon" defaultValue="SEPT-DROP" invalid />
              </Field>

              <Field label="Order notes" htmlFor="demo-notes">
                <Textarea
                  id="demo-notes"
                  placeholder="Anything the seller should know…"
                />
              </Field>

              <Row label="Sizes">
                <Input size="sm" placeholder="Small" className="w-32" />
                <Input size="md" placeholder="Medium" className="w-36" />
                <Input size="lg" placeholder="Large" className="w-40" />
              </Row>
            </Panel>

            <Panel className="flex flex-col gap-6">
              <div>
                <p className="mb-2 text-sm font-semibold text-foreground">
                  Checkboxes
                </p>
                <Checkbox label="Full access" count={5210} defaultChecked />
                <Checkbox label="Email changeable" count={3180} />
                <Checkbox label="OG account" count={940} />
                <Checkbox label="Indeterminate" indeterminate />
                <Checkbox label="Unavailable" disabled />
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-foreground">
                  Radios
                </p>
                <Radio name="delivery" label="Instant delivery" defaultChecked />
                <Radio name="delivery" label="Within 6 hours" />
                <Radio
                  name="delivery"
                  label="Within 24 hours"
                  description="Cheapest option"
                />
              </div>

              <div className="flex flex-col gap-3">
                <p className="text-sm font-semibold text-foreground">Switches</p>
                <Switch
                  label="Free 14 days warranty"
                  description="Covers account recovery issues"
                  defaultChecked
                />
                <Switch label="Free 24/7 customer support" defaultChecked />
                <Switch label="Email notifications" size="sm" />
              </div>

              <div>
                <p className="mb-3 text-sm font-semibold text-foreground">
                  Range slider
                </p>
                <RangeSlider
                  min={0}
                  max={1000}
                  value={range}
                  onChange={setRange}
                  format={(v) => `$${v}`}
                />
              </div>
            </Panel>
          </div>
        </Section>

        {/* Dropdowns ------------------------------------------------------- */}
        <Section
          id="dropdowns"
          title="Dropdowns & selects"
          description="Menu, single select, searchable select with groups, and multi-select with checkbox rows and chips."
        >
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel className="flex flex-col gap-5">
              <Field label="Action menu">
                <DropdownMenu
                  label="Manage listing"
                  icon={<Settings />}
                  items={[
                    { label: "Edit listing", icon: <Settings /> },
                    { label: "Duplicate", icon: <CreditCard /> },
                    { label: "View as buyer", icon: <User /> },
                    {
                      label: "Delete listing",
                      icon: <Trash2 />,
                      destructive: true,
                      separated: true,
                    },
                  ]}
                />
              </Field>

              <Field label="Select" hint="Single choice with an icon per option.">
                <Select
                  options={platformOptions}
                  value={platform}
                  onChange={setPlatform}
                  placeholder="Choose a platform"
                  icon={<Gamepad2 />}
                />
              </Field>

              <Field
                label="Searchable select"
                hint="Filters as you type and groups results."
              >
                <SearchableSelect
                  options={gameOptions}
                  value={game}
                  onChange={setGame}
                  placeholder="Choose a game"
                  searchPlaceholder="Search 180+ games…"
                  grouped
                />
              </Field>
            </Panel>

            <Panel className="flex flex-col gap-5">
              <Field
                label="Multi-select"
                hint="Checkbox rows with counts and a clear-all footer."
              >
                <MultiSelect
                  options={skinOptions}
                  value={skins}
                  onChange={setSkins}
                  placeholder="Any skins"
                  showChips
                />
              </Field>

              <Field label="Multi-select (no search)">
                <MultiSelect
                  options={accountTypeOptions}
                  value={filters.type ?? []}
                  onChange={(next) =>
                    setFilters((f) => ({ ...f, type: next }))
                  }
                  placeholder="Account type"
                  searchable={false}
                />
              </Field>

              <Field label="Tooltip">
                <Tooltip content="Cashback is credited after the order completes.">
                  <Button variant="secondary-light" size="sm">
                    Hover for details
                  </Button>
                </Tooltip>
              </Field>
            </Panel>
          </div>
        </Section>

        {/* Tabs ------------------------------------------------------------ */}
        <Section
          id="tabs"
          title="Tabs & navigation"
          description="Pill, underline and segmented tab bars, plus the vertical stepper, breadcrumbs and pagination."
        >
          <Panel>
            <Row label="Pill tabs">
              <Tabs
                items={[
                  { value: "accounts", label: "Accounts", count: 8420 },
                  { value: "items", label: "Items", count: 3110 },
                  { value: "currency", label: "Currency", count: 940 },
                  { value: "boosting", label: "Boosting" },
                  { value: "keys", label: "Game Keys", disabled: true },
                ]}
                value={tab}
                onChange={setTab}
              />
            </Row>

            <Row label="Underline">
              <Tabs
                variant="underline"
                items={[
                  { value: "overview", label: "Overview" },
                  { value: "reviews", label: "Reviews", count: 214 },
                  { value: "faq", label: "FAQ" },
                ]}
                value={underlineTab}
                onChange={setUnderlineTab}
              />
            </Row>

            <Row label="Segmented">
              <Tabs
                variant="segmented"
                size="sm"
                items={[
                  { value: "grid", label: "Grid" },
                  { value: "list", label: "List" },
                  { value: "compact", label: "Compact" },
                ]}
                value={segment}
                onChange={setSegment}
              />
            </Row>

            <Row label="Breadcrumbs">
              <Breadcrumbs
                items={[
                  { label: "Home", href: "/" },
                  { label: "Fortnite", href: "/fortnite" },
                  { label: "Accounts" },
                ]}
              />
            </Row>

            <Row label="Pagination">
              <Pagination page={page} totalPages={20} onChange={setPage} />
            </Row>
          </Panel>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Panel>
              <p className="mb-4 text-sm font-semibold text-foreground">
                Stepper
              </p>
              <Stepper
                current={step}
                onSelect={setStep}
                steps={[
                  {
                    label: "Select Service",
                    description: "Select the game, service and customize your order",
                    icon: <Gamepad2 />,
                  },
                  { label: "Secure Payment", icon: <CreditCard /> },
                  { label: "Order Starts", icon: <Play /> },
                  { label: "Order Completed", icon: <PartyPopper /> },
                ]}
              />
            </Panel>

            <Panel className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-foreground">Alerts</p>
              <Alert variant="info" title="Heads up" icon={<LightningIcon />}>
                Delivery usually completes within 6 hours.
              </Alert>
              <Alert variant="success" title="Payment received" icon={<CashbackIcon />}>
                $15 cashback has been added to your balance.
              </Alert>
              <Alert variant="warning" title="Region locked" icon={<TriangleAlert />}>
                This key cannot be activated in your region.
              </Alert>
              <Alert variant="danger" title="Order failed" icon={<TriangleAlert />}>
                The seller cancelled this order. You have been refunded.
              </Alert>
            </Panel>
          </div>
        </Section>

        {/* Overlays -------------------------------------------------------- */}
        <Section
          id="overlays"
          title="Overlays"
          description="Modal, slide-over drawer and stacking toasts, all portalled with scroll locking."
        >
          <Panel>
            <Row label="Triggers">
              <Button onClick={() => setModalOpen(true)}>Open modal</Button>
              <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
                Open drawer
              </Button>
              <Button
                variant="success-light"
                onClick={() =>
                  toast({
                    variant: "success",
                    title: "Added to cart",
                    description: "Fortnite OG account · $489.99",
                  })
                }
              >
                Success toast
              </Button>
              <Button
                variant="danger-light"
                onClick={() =>
                  toast({
                    variant: "danger",
                    title: "Payment declined",
                    description: "Please try a different payment method.",
                  })
                }
              >
                Error toast
              </Button>
            </Row>
          </Panel>

          <Modal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            title="Confirm your purchase"
            description="You are buying a Fortnite account with full access."
            footer={
              <>
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => setModalOpen(false)}>Pay $489.99</Button>
              </>
            }
          >
            <div className="flex flex-col gap-4">
              <Alert variant="info" icon={<ShieldCheckIcon />}>
                Covered by a 14-day warranty and 24/7 support.
              </Alert>
              <Switch label="Add order insurance (+$4.99)" />
              <Switch label="Notify me by email" defaultChecked />
            </div>
          </Modal>

          <Drawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            title="Filters"
            side="right"
            footer={
              <Button block onClick={() => setDrawerOpen(false)}>
                Show 8,420 results
              </Button>
            }
          >
            <div className="flex flex-col gap-4">
              <Select
                options={platformOptions}
                value={platform}
                onChange={setPlatform}
                placeholder="Platform"
              />
              <MultiSelect
                options={accountTypeOptions}
                value={filters.type ?? []}
                onChange={(next) => setFilters((f) => ({ ...f, type: next }))}
                placeholder="Account type"
                searchable={false}
              />
              <RangeSlider
                min={0}
                max={1000}
                value={priceRange}
                onChange={setPriceRange}
                format={(v) => `$${v}`}
              />
            </div>
          </Drawer>
        </Section>

        {/* Filter bar ------------------------------------------------------ */}
        <Section
          id="filter-bar"
          title="Filter bar"
          description="The listing toolbar: multi-select filters, a price popover, sort dropdown and removable active chips. Collapses into a sheet below lg."
        >
          <Panel>
            <FilterBar
              filters={[
                { key: "platform", label: "Platform", options: platformOptions },
                { key: "type", label: "Account Type", options: accountTypeOptions },
                {
                  key: "skins",
                  label: "Outfits/Skins",
                  options: skinOptions,
                  searchable: true,
                },
              ]}
              value={filters}
              onChange={setFilters}
              priceRange={priceRange}
              priceBounds={[0, 1000]}
              onPriceChange={setPriceRange}
              sortOptions={sortOptions}
              sort={sort}
              onSortChange={setSort}
              resultCount={8420}
            />
          </Panel>
        </Section>

        {/* Cards ----------------------------------------------------------- */}
        <Section
          id="cards"
          title="Cards"
          description="Game tiles, discounted key cards and the full marketplace offer card."
        >
          <p className="mb-4 text-sm font-semibold text-foreground">Game cards</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {popularGames.slice(0, 5).map((game) => (
              <GameCard key={game.slug} game={game} />
            ))}
          </div>

          <p className="mt-12 mb-4 text-sm font-semibold text-foreground">
            Game key cards
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {gameKeys.map((offer) => (
              <GameKeyCard key={offer.id} offer={offer} />
            ))}
          </div>

          <p className="mt-12 mb-4 text-sm font-semibold text-foreground">
            Offer cards
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {accountOffers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
            <OfferCardSkeleton />
          </div>

          <p className="mt-12 mb-4 text-sm font-semibold text-foreground">
            Service cards
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ServiceCard
              icon={<ShieldCheckIcon />}
              title="Buyer protection"
              description="Every order is covered end to end."
            />
            <ServiceCard
              icon={<LightningIcon />}
              title="Instant delivery"
              description="Most orders complete in minutes."
            />
            <ServiceCard
              icon={<HeadsetIcon />}
              title="24/7 human support"
              description="Real people, any time zone."
            />
            <ServiceCard
              icon={<CashbackIcon />}
              title="Cashback rewards"
              description="Earn credit on every purchase."
              badge="New"
            />
          </div>
        </Section>

        {/* Icons ----------------------------------------------------------- */}
        <Section
          id="icons"
          title="Icon set"
          description="Original 24px icons for the gaming-specific concepts, designed to sit alongside lucide-react."
        >
          <Panel>
            <div className="grid grid-cols-3 gap-4 sm:grid-cols-6 lg:grid-cols-9">
              {iconGallery.map(({ name, Icon }) => (
                <div
                  key={name}
                  className="flex flex-col items-center gap-2 rounded-lg bg-card-surface p-4 ring-1 ring-inset ring-border"
                >
                  <Icon className="size-6 text-primary-light-foreground" />
                  <span className="truncate text-center font-mono text-[10px] text-muted-foreground">
                    {name}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </Section>

        {/* Skeletons ------------------------------------------------------- */}
        <Section
          id="skeletons"
          title="Loading states"
          description="Shimmer placeholders sized to the real components."
        >
          <Panel className="flex flex-col gap-3">
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <div className="mt-2 flex gap-3">
              <Skeleton className="size-12 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          </Panel>
        </Section>
      </main>

      <Footer />
    </div>
  );
}

export default function Page() {
  return (
    <ToastProvider>
      <Showcase />
    </ToastProvider>
  );
}
