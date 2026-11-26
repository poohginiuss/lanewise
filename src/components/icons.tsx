import * as React from "react";
import { cn } from "@/lib/utils";

export type IconProps = React.SVGProps<SVGSVGElement>;

/**
 * Original icon set drawn on a 24x24 grid to pair with `lucide-react`.
 * Shapes use `currentColor` so they inherit text colour from their container.
 */
function createIcon(
  displayName: string,
  path: React.ReactNode,
  options: { fill?: boolean } = {},
) {
  const Icon = React.forwardRef<SVGSVGElement, IconProps>(function Icon(
    { className, ...props },
    ref,
  ) {
    return (
      <svg
        ref={ref}
        viewBox="0 0 24 24"
        fill={options.fill ? "currentColor" : "none"}
        stroke={options.fill ? "none" : "currentColor"}
        strokeWidth={options.fill ? undefined : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("size-6 shrink-0", className)}
        {...props}
      >
        {path}
      </svg>
    );
  });
  Icon.displayName = displayName;
  return Icon;
}

/* -------------------------------------------------------------------------- */
/* Service category icons                                                      */
/* -------------------------------------------------------------------------- */

export const AccountsIcon = createIcon(
  "AccountsIcon",
  <>
    <path d="M12 2.5 4.5 5.4v5.3c0 4.4 3 8.5 7.5 10.8 4.5-2.3 7.5-6.4 7.5-10.8V5.4L12 2.5Z" />
    <circle cx="12" cy="10" r="2.4" />
    <path d="M8.2 16.6a4 4 0 0 1 7.6 0" />
  </>,
);

export const CurrenciesIcon = createIcon(
  "CurrenciesIcon",
  <>
    <ellipse cx="9" cy="7" rx="5.5" ry="2.6" />
    <path d="M3.5 7v4c0 1.44 2.46 2.6 5.5 2.6s5.5-1.16 5.5-2.6V7" />
    <path d="M3.5 11v4c0 1.44 2.46 2.6 5.5 2.6 1 0 1.95-.12 2.78-.35" />
    <circle cx="16.5" cy="15.5" r="5" />
    <path d="M16.5 13.2v4.6M15.1 14.4h2a1.1 1.1 0 0 1 0 2.2h-1.6a1.1 1.1 0 0 0 0 2.2h2" />
  </>,
);

export const TopUpsIcon = createIcon(
  "TopUpsIcon",
  <>
    <path d="M20.5 12.5V18a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V8A2.5 2.5 0 0 1 6 5.5h6" />
    <path d="M3.5 10h9" />
    <circle cx="18" cy="6.5" r="4" />
    <path d="M18 4.7v3.6M16.2 6.5h3.6" />
  </>,
);

export const ItemsIcon = createIcon(
  "ItemsIcon",
  <>
    <path d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5v-7Z" />
    <path d="M3.5 8.5 12 13l8.5-4.5M12 13v7" />
    <path d="M7.75 6.25 16.25 10.75" />
  </>,
);

export const BoostingIcon = createIcon(
  "BoostingIcon",
  <>
    <path d="M13.8 3.6c3 1.2 5.4 4 6.2 7.4.2.8-.4 1.5-1.2 1.4l-2-.2-4.6 4.6-3.4-3.4L13.4 8.8l-.2-2c-.1-.8.6-1.4 1.4-1.2" />
    <path d="M8.8 13.4 6 16.2M10.6 15.2 8.4 17.4" />
    <path d="M6.5 17.5c-1 1-1.3 3.2-1.3 3.2s2.2-.3 3.2-1.3a1.4 1.4 0 1 0-1.9-1.9Z" />
    <circle cx="15.3" cy="8.7" r="1.3" />
  </>,
);

export const GiftCardsIcon = createIcon(
  "GiftCardsIcon",
  <>
    <rect x="3" y="8.5" width="18" height="12" rx="2.2" />
    <path d="M3 13h18M12 8.5v12" />
    <path d="M12 8.5S10.6 4 8.4 4a2.2 2.2 0 0 0 0 4.5Z" />
    <path d="M12 8.5S13.4 4 15.6 4a2.2 2.2 0 0 1 0 4.5Z" />
  </>,
);

export const GameKeysIcon = createIcon(
  "GameKeysIcon",
  <>
    <rect x="2.5" y="7.5" width="19" height="10" rx="4" />
    <path d="M7 11v3M5.5 12.5h3" />
    <circle cx="16" cy="11.8" r="1.1" />
    <circle cx="18.4" cy="14.2" r="1.1" />
  </>,
);

export const BoostRankIcon = createIcon(
  "BoostRankIcon",
  <>
    <path d="M4 20V13M9.3 20V9M14.7 20v-6M20 20V5" />
  </>,
);

/* -------------------------------------------------------------------------- */
/* Platform icons                                                              */
/* -------------------------------------------------------------------------- */

export const PcIcon = createIcon(
  "PcIcon",
  <>
    <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
    <path d="M8 20.5h8M12 16.5v4" />
  </>,
);

export const PlayStationIcon = createIcon(
  "PlayStationIcon",
  <path d="M10.3 3.2v14.3l3.2 1V7.9c0-.6.2-1 .6-.9.6.2.7.8.7 1.4v4.2c2 1 3.6.1 3.6-2.5 0-2.7-1-3.9-3.8-4.9-1.1-.4-3-.9-4.3-1.1Zm4.5 15.2 5.2-1.9c.6-.2.7-.5.2-.7-.5-.2-1.4-.2-2 0l-3.4 1.2v-2l.2-.1c.2-.1.5-.1.8-.2 1.7-.4 3.7-.3 5.3.3 1.8.6 2 1.6.4 2.2l-6.7 2.4v-1.2Zm-9-.2c-1.8-.5-2.1-1.6-1.3-2.2.8-.6 2.1-1 2.1-1l5.5-2v2.2l-4 1.4c-.7.3-.8.6-.2.8.6.2 1.6.1 2.3-.1l1.9-.7v2c-.1 0-.3.1-.4.1-1.9.3-3.9.2-5.9-.5Z" />,
  { fill: true },
);

export const XboxIcon = createIcon(
  "XboxIcon",
  <>
    <circle cx="12" cy="12" r="9.3" />
    <path d="M5.6 19.1c1.4-3 3.9-6.4 6.4-8.6 2.5 2.2 5 5.6 6.4 8.6" />
    <path d="M4.4 5.9c1.4.2 3.4 1.3 5.1 2.6M19.6 5.9c-1.4.2-3.4 1.3-5.1 2.6" />
  </>,
);

export const SwitchIcon = createIcon(
  "SwitchIcon",
  <>
    <rect x="2.8" y="3" width="8" height="18" rx="3" />
    <rect x="13.2" y="3" width="8" height="18" rx="3" />
    <circle cx="6.8" cy="7.5" r="1.2" />
    <circle cx="17.2" cy="16.5" r="1.2" />
  </>,
);

export const SteamIcon = createIcon(
  "SteamIcon",
  <>
    <circle cx="12" cy="12" r="9.3" />
    <circle cx="15.6" cy="9" r="2.6" />
    <circle cx="8.6" cy="14.8" r="2.2" />
    <path d="M13.6 10.6 10.4 13.4" />
  </>,
);

export const MobileIcon = createIcon(
  "MobileIcon",
  <>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
    <path d="M10.6 5.4h2.8" />
    <circle cx="12" cy="18" r="1" />
  </>,
);

/* -------------------------------------------------------------------------- */
/* Trust / marketing icons                                                     */
/* -------------------------------------------------------------------------- */

export const ShieldCheckIcon = createIcon(
  "ShieldCheckIcon",
  <>
    <path d="M12 2.5 4.5 5.4v5.3c0 4.4 3 8.5 7.5 10.8 4.5-2.3 7.5-6.4 7.5-10.8V5.4L12 2.5Z" />
    <path d="m8.8 11.8 2.2 2.2 4.2-4.2" />
  </>,
);

export const LightningIcon = createIcon(
  "LightningIcon",
  <path d="M13.2 2.5 4.8 13.2h5.6l-.6 8.3 8.4-10.7h-5.6l.6-8.3Z" />,
);

export const HeadsetIcon = createIcon(
  "HeadsetIcon",
  <>
    <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
    <rect x="2.5" y="13.2" width="4.2" height="6" rx="2.1" />
    <rect x="17.3" y="13.2" width="4.2" height="6" rx="2.1" />
    <path d="M19.4 19.2v.4a2.6 2.6 0 0 1-2.6 2.6h-2.4" />
  </>,
);

export const CashbackIcon = createIcon(
  "CashbackIcon",
  <>
    <circle cx="12" cy="12" r="9.3" />
    <path d="M14.8 9.2h-3.6a1.9 1.9 0 0 0 0 3.8h1.6a1.9 1.9 0 0 1 0 3.8H9.2" />
    <path d="M12 7.2v1.9M12 16.8v1.9" />
  </>,
);

export const TrophyIcon = createIcon(
  "TrophyIcon",
  <>
    <path d="M7.5 3.5h9v5a4.5 4.5 0 0 1-9 0v-5Z" />
    <path d="M7.5 5.5H5a2 2 0 0 0 0 4h2.5M16.5 5.5H19a2 2 0 0 1 0 4h-2.5" />
    <path d="M12 13v3.5M8.8 20.5h6.4M9.8 16.5h4.4l1 4H8.8l1-4Z" />
  </>,
);

/* -------------------------------------------------------------------------- */
/* Brand mark                                                                  */
/* -------------------------------------------------------------------------- */

export function CrownGlyph({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("size-5", className)}
      {...props}
    >
      <path d="M3.2 7.4a1.4 1.4 0 0 1 2.2-1.1l3.1 2.2 2.3-3.9a1.4 1.4 0 0 1 2.4 0l2.3 3.9 3.1-2.2a1.4 1.4 0 0 1 2.2 1.4l-1.9 7.6a1.4 1.4 0 0 1-1.36 1.06H6.44A1.4 1.4 0 0 1 5.08 15L3.2 7.4Z" />
      <rect x="5" y="17.4" width="14" height="2.4" rx="1.2" />
    </svg>
  );
}

export function Logo({
  className,
  wordmark = true,
  name = "GAME",
  subName = "BOOST",
}: {
  className?: string;
  wordmark?: boolean;
  name?: string;
  subName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg shadow-primary/25">
        <CrownGlyph className="size-5" />
      </span>
      {wordmark && (
        <span className="font-display text-[19px] leading-[0.92] font-extrabold tracking-tight">
          <span className="block text-primary-light-foreground">{name}</span>
          <span className="block text-foreground">{subName}</span>
        </span>
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Social icons                                                                */
/* -------------------------------------------------------------------------- */

const socialIcon = (path: React.ReactNode) =>
  createIcon("SocialIcon", path, { fill: true });

export const DiscordIcon = socialIcon(
  <path d="M19.3 5.4A16.6 16.6 0 0 0 15.2 4l-.3.6c-1.9-.3-3.8-.3-5.7 0L8.8 4a16.6 16.6 0 0 0-4.1 1.4C2.1 9.3 1.4 13 1.7 16.7a16.7 16.7 0 0 0 5.1 2.6l1-1.7c-.6-.2-1.1-.5-1.6-.8l.4-.3a11.9 11.9 0 0 0 10.8 0l.4.3c-.5.3-1 .6-1.6.8l1 1.7a16.6 16.6 0 0 0 5.1-2.6c.4-4.3-.7-8-2.9-11.3ZM8.5 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Zm7 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Z" />,
);

export const FacebookIcon = socialIcon(
  <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12Z" />,
);

export const InstagramIcon = createIcon(
  "InstagramIcon",
  <>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
  </>,
);

export const XIcon = socialIcon(
  <path d="M17.5 3h3l-6.6 7.5L21.8 21h-5.9l-4.6-6-5.3 6H3l7-8L2.6 3h6l4.2 5.5L17.5 3Zm-1 16.2h1.6L7.6 4.7H5.8l10.7 14.5Z" />,
);

export const YoutubeIcon = socialIcon(
  <path d="M22 12s0-3.3-.4-4.9a2.6 2.6 0 0 0-1.8-1.8C18.2 4.9 12 4.9 12 4.9s-6.2 0-7.8.4a2.6 2.6 0 0 0-1.8 1.8C2 8.7 2 12 2 12s0 3.3.4 4.9a2.6 2.6 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8c.4-1.6.4-4.9.4-4.9ZM10 15.1V8.9l5.2 3.1-5.2 3.1Z" />,
);

export const TiktokIcon = socialIcon(
  <path d="M16.5 2h-3v13.2a2.6 2.6 0 1 1-2.2-2.6V9.5A5.7 5.7 0 1 0 16.5 15V8.9a6.6 6.6 0 0 0 4 1.3V7.1a3.7 3.7 0 0 1-4-3.7V2Z" />,
);

export const RedditIcon = socialIcon(
  <path d="M22 12a2.2 2.2 0 0 0-3.7-1.6 10.8 10.8 0 0 0-5.6-1.8l1-4.5 3.1.7a1.7 1.7 0 1 0 .2-1.4l-3.8-.8a.7.7 0 0 0-.8.5l-1.2 5.4a10.8 10.8 0 0 0-5.5 1.8A2.2 2.2 0 1 0 3.4 14 4.4 4.4 0 0 0 3.3 15c0 3.5 4 6.3 8.7 6.3s8.7-2.8 8.7-6.3a4.3 4.3 0 0 0-.1-1c.8-.4 1.4-1.1 1.4-2ZM8 13.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0Zm7.9 4c-1 1-2.6 1.1-3.9 1.1s-2.9-.1-3.9-1.1a.5.5 0 0 1 .7-.7c.7.7 2 .9 3.2.9s2.5-.2 3.2-.9a.5.5 0 0 1 .7.7Zm-.4-2.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />,
);
