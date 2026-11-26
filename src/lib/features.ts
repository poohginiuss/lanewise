import {
  Crosshair,
  MapPin,
  Route,
  Swords,
  Timer,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

/*
  The special features, in navigation order. `tab` is the profile route
  segment (`/lol/[region]/[riotId]/<tab>`); `slug` is the landing page
  (`/features/<slug>`) used when no player is selected yet.
*/

export interface Feature {
  slug: string;
  tab: string;
  /** Short label for navigation. */
  nav: string;
  title: string;
  lead: string;
  body: string;
  points: string[];
  /** Where the numbers come from, stated plainly. */
  data: string;
  icon: LucideIcon;
}

export const FEATURES: Feature[] = [
  {
    slug: "coach",
    tab: "coach",
    nav: "Coach",
    title: "Lane coach",
    lead: "Your three biggest levers",
    body: "Every game compared with your direct lane opponent — a player matched to your MMR — then the gaps ranked by how much they cost you, each with a drill and a 10-game target.",
    points: [
      "CS, gold and XP at 10 and 15 minutes, early deaths, vision, kill participation, damage and objectives",
      "A training plan: which comparisons you won in each of your last 10 games",
      "Your trend: last 15 games against the 15 before",
    ],
    data: "Match stats and timelines of your latest games.",
    icon: Crosshair,
  },
  {
    slug: "tilt",
    tab: "tilt",
    nav: "Tilt guard",
    title: "Tilt & timing",
    lead: "Know when to stop queueing",
    body: "Your win rate by game number in a session and after losses in the same session, with a stop rule written from your own results — plus how game length and time of day change your odds.",
    points: [
      "A stop rule that only fires when the gap is real",
      "Live nudge while you're mid-session",
      "Win rate for short, average and long games, and by time of day",
    ],
    data: "Start and end times of your latest games.",
    icon: Timer,
  },
  {
    slug: "deaths",
    tab: "deaths",
    nav: "Deaths",
    title: "Death map",
    lead: "Where — and to whom — you die",
    body: "Deaths from recent timelines plotted on the Rift and grouped by zone, with how many were 1v1s, how often the enemy jungler was involved, and which champions kill you most.",
    points: [
      "Early deaths (before 14:00) highlighted",
      "Solo deaths vs ganks, and enemy-jungler involvement",
      "The champions that kill you most",
    ],
    data: "Kill events from your latest match timelines.",
    icon: MapPin,
  },
  {
    slug: "leads",
    tab: "leads",
    nav: "Leads",
    title: "Throws & comebacks",
    lead: "Do you close out your leads?",
    body: "Your team's gold lead minute by minute in every recent game: how often a 3,000-gold lead became a win, how often you climbed back from a deficit, and what being ahead at 15 minutes is worth to you.",
    points: [
      "Every game's gold swing on one chart",
      "Throws and comebacks called out",
      "Win rate when ahead vs behind at 15:00",
    ],
    data: "Team gold from your latest match timelines.",
    icon: TrendingUp,
  },
  {
    slug: "matchups",
    tab: "matchups",
    nav: "Matchups",
    title: "Matchups & duos",
    lead: "Who you beat, who beats you, who you win with",
    body: "Your record and lane stats against each champion you faced in your role, the teammates you keep queueing with, your champion pool verdicts, and what autofill costs you.",
    points: [
      "Toughest and easiest lane matchups, with CS@10 difference",
      "Win rate with repeat teammates",
      "Champion pool: core, promising, struggling",
    ],
    data: "Your latest games with a lane opponent.",
    icon: Swords,
  },
  {
    slug: "jungle",
    tab: "jungle",
    nav: "Jungle",
    title: "Jungle habits",
    lead: "Read a jungler's early game",
    body: "Which buff a jungler starts on, the side of their first gank and their first objective, turned into a blue-side and red-side forecast — for your own path or any jungler you look up.",
    points: [
      "Start buff and invade rate",
      "First lane visit: same side, far side or mid, and when",
      "Opening clears drawn on the map",
    ],
    data: "Positions from the timelines of recent jungle games.",
    icon: Route,
  },
];

export function getFeature(slug: string): Feature | undefined {
  return FEATURES.find((f) => f.slug === slug);
}

export const FEATURE_TABS = new Set(FEATURES.map((f) => f.tab));
