import type { ReactNode } from "react";

export interface ServiceCategory {
  slug: string;
  label: string;
  href: string;
  description: string;
  /** Set when the nav should show a "new"-style dot. */
  highlight?: boolean;
}

export const serviceCategories: ServiceCategory[] = [
  {
    slug: "accounts",
    label: "Accounts",
    href: "/services/accounts",
    description: "Ready-to-play accounts with full access",
  },
  {
    slug: "currencies",
    label: "Currencies",
    href: "/services/currencies",
    description: "In-game gold, coins and credits",
  },
  {
    slug: "top-ups",
    label: "Top Ups",
    href: "/services/top-ups",
    description: "Direct recharges to your own account",
  },
  {
    slug: "items",
    label: "Items",
    href: "/services/items",
    description: "Skins, pets, weapons and rare drops",
  },
  {
    slug: "boosting",
    label: "Boosting",
    href: "/services/boosting",
    description: "Rank and level services by pro players",
  },
  {
    slug: "gift-cards",
    label: "Gift Cards",
    href: "/gift-cards",
    description: "Store credit for every major platform",
    highlight: true,
  },
  {
    slug: "game-keys",
    label: "Game Keys",
    href: "/keys",
    description: "Instant delivery CD keys at a discount",
  },
];

export interface GameSummary {
  slug: string;
  name: string;
  /** Tailwind gradient used as the artwork placeholder. */
  gradient: string;
  services: string[];
  isNew?: boolean;
  offers?: number;
}

export const popularGames: GameSummary[] = [
  {
    slug: "fortnite",
    name: "Fortnite",
    gradient: "from-amber-500 via-orange-600 to-purple-800",
    services: ["Accounts", "Items", "V-Bucks"],
    offers: 12840,
  },
  {
    slug: "valorant",
    name: "Valorant",
    gradient: "from-rose-500 via-red-700 to-slate-900",
    services: ["Boosting", "Accounts", "Valorant Points", "Gift Cards"],
    offers: 6210,
  },
  {
    slug: "steal-a-brainrot",
    name: "Steal a Brainrot",
    gradient: "from-fuchsia-500 via-purple-600 to-indigo-800",
    services: ["Robux", "Accounts", "Items"],
    isNew: true,
    offers: 3190,
  },
  {
    slug: "grow-a-garden-2",
    name: "Grow a Garden 2",
    gradient: "from-lime-400 via-green-600 to-emerald-900",
    services: ["Robux", "Sheckles", "Items", "Accounts"],
    isNew: true,
    offers: 2480,
  },
  {
    slug: "league-of-legends",
    name: "League of Legends",
    gradient: "from-yellow-500 via-amber-700 to-blue-950",
    services: ["Boosting", "Accounts", "Items", "Riot Points", "Gift Cards"],
    offers: 9130,
  },
  {
    slug: "grand-theft-auto-v",
    name: "Grand Theft Auto V",
    gradient: "from-sky-400 via-blue-600 to-slate-900",
    services: ["Accounts", "Items"],
    offers: 4560,
  },
  {
    slug: "call-of-duty",
    name: "Call of Duty",
    gradient: "from-zinc-400 via-slate-700 to-black",
    services: ["Accounts", "Items", "CoD Points"],
    offers: 5320,
  },
  {
    slug: "clash-of-clans",
    name: "Clash of Clans",
    gradient: "from-yellow-400 via-orange-600 to-green-900",
    services: ["Accounts", "Clans", "Gems"],
    offers: 3870,
  },
  {
    slug: "brawl-stars",
    name: "Brawl Stars",
    gradient: "from-cyan-400 via-blue-600 to-indigo-900",
    services: ["Accounts", "Boosting", "Gems"],
    offers: 2940,
  },
  {
    slug: "roblox",
    name: "Roblox",
    gradient: "from-red-500 via-rose-700 to-zinc-900",
    services: ["Accounts", "Robux", "Items", "Gift Cards"],
    offers: 15220,
  },
];

export interface GameKeyOffer {
  id: string;
  title: string;
  region: string;
  platform: string;
  price: number;
  originalPrice: number;
  gradient: string;
  /** Region availability warnings render in a warmer colour. */
  regionRestricted?: boolean;
}

export const gameKeys: GameKeyOffer[] = [
  {
    id: "far-far-west",
    title: "Far Far West (Steam)",
    region: "Global",
    platform: "Steam",
    price: 15.49,
    originalPrice: 20.84,
    gradient: "from-orange-400 via-amber-600 to-yellow-900",
  },
  {
    id: "forza-horizon-6",
    title: "Forza Horizon 6 (Xbox/PC)",
    region: "Global",
    platform: "Xbox Live",
    price: 62.15,
    originalPrice: 81.09,
    gradient: "from-sky-300 via-blue-600 to-slate-900",
  },
  {
    id: "arc-raiders",
    title: "ARC Raiders (Steam)",
    region: "Global",
    platform: "Steam",
    price: 26.02,
    originalPrice: 46.33,
    gradient: "from-emerald-400 via-teal-600 to-indigo-900",
  },
  {
    id: "clair-obscur",
    title: "Clair Obscur: Expedition 33 (Steam)",
    region: "Global",
    platform: "Steam",
    price: 23.94,
    originalPrice: 57.92,
    gradient: "from-amber-300 via-stone-600 to-neutral-950",
    regionRestricted: true,
  },
  {
    id: "marathon",
    title: "Marathon (Steam)",
    region: "Global",
    platform: "Steam",
    price: 23.13,
    originalPrice: 46.33,
    gradient: "from-lime-300 via-emerald-600 to-cyan-900",
  },
];

export interface AccountOffer {
  id: string;
  slug: string;
  platform: string;
  headline: string;
  title: string;
  price: number;
  originalPrice?: number;
  currency: string;
  deliveryTime: string;
  gradient: string;
  attributes: { label: string; icon?: ReactNode }[];
  seller: {
    name: string;
    orders: number;
    rating: number;
    verified?: boolean;
  };
  images: number;
}

export const accountOffers: AccountOffer[] = [
  {
    id: "5509814",
    slug: "og-ghoul-trooper-renegade-raider",
    platform: "PC",
    headline: "PC · 920 Skins",
    title:
      "920 skins + 1100 emotes + RARE EMOTES + OG GHOUL TROOPER + OG RENEGADE RAIDER + BLACK KNIGHT",
    price: 17246.4,
    originalPrice: 18325.73,
    currency: "USD",
    deliveryTime: "6 h",
    gradient: "from-purple-600 via-indigo-700 to-slate-950",
    attributes: [
      { label: "13,400 V-Bucks" },
      { label: "Account Level 412" },
      { label: "Full Access" },
    ],
    seller: { name: "METAMMO", orders: 325, rating: 100, verified: true },
    images: 4,
  },
  {
    id: "5509815",
    slug: "stacked-og-account",
    platform: "PC",
    headline: "PC · 214 Skins",
    title:
      "OG Season 2 account · Skull Trooper · Merry Mint Axe · Honor Guard · email changeable",
    price: 489.99,
    originalPrice: 620.0,
    currency: "USD",
    deliveryTime: "Instant",
    gradient: "from-cyan-500 via-blue-700 to-slate-950",
    attributes: [
      { label: "2,800 V-Bucks" },
      { label: "Account Level 180" },
      { label: "Email Changeable" },
    ],
    seller: { name: "SkinVault", orders: 1204, rating: 99, verified: true },
    images: 8,
  },
  {
    id: "5509816",
    slug: "starter-account",
    platform: "Xbox",
    headline: "Xbox · 42 Skins",
    title: "Budget starter account with Galaxy skin and 12 rare emotes",
    price: 34.5,
    currency: "USD",
    deliveryTime: "1 h",
    gradient: "from-emerald-500 via-green-700 to-zinc-950",
    attributes: [{ label: "500 V-Bucks" }, { label: "Account Level 46" }],
    seller: { name: "QuickGoods", orders: 88, rating: 96 },
    images: 2,
  },
];

export interface FooterColumn {
  title: string;
  links: { label: string; href: string; external?: boolean }[];
}

export const footerColumns: FooterColumn[] = [
  {
    title: "Company",
    links: [
      { label: "Help Center", href: "/help" },
      { label: "Work with us", href: "https://jobs.example.com", external: true },
      { label: "Blog", href: "/blog" },
      { label: "Game Reviews", href: "/reviews/games" },
      { label: "Definitions", href: "/definitions" },
      { label: "Product Guides", href: "/product-guides" },
      { label: "Site Map", href: "/sitemap" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of service", href: "/legal/terms" },
      { label: "Privacy policy", href: "/legal/privacy" },
      { label: "Code of honor", href: "/legal/code-of-honor" },
      { label: "Report Abuse", href: "/abuse" },
    ],
  },
];

export interface CountryOption {
  code: string;
  label: string;
  flag: string;
}

export const languages: CountryOption[] = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "de", label: "Deutsch", flag: "🇩🇪" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "pt", label: "Português", flag: "🇵🇹" },
  { code: "tr", label: "Türkçe", flag: "🇹🇷" },
  { code: "pl", label: "Polski", flag: "🇵🇱" },
  { code: "ar", label: "العربية", flag: "🇸🇦" },
];

export const currencies: CountryOption[] = [
  { code: "USD", label: "US Dollar", flag: "$" },
  { code: "EUR", label: "Euro", flag: "€" },
  { code: "GBP", label: "British Pound", flag: "£" },
  { code: "TRY", label: "Turkish Lira", flag: "₺" },
  { code: "BRL", label: "Brazilian Real", flag: "R$" },
  { code: "JPY", label: "Japanese Yen", flag: "¥" },
];
