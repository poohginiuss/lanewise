export const SITE = {
  name: "Lanewise",
  tagline: "League of Legends coaching from your own match history",
  description:
    "See why you lose, not just that you lost: every game compared with your lane opponent, tilt patterns, where you die, and jungle habits.",
} as const;

/** Wording required by Riot's developer policies, visible on every page. */
export const RIOT_LEGAL = `${SITE.name} is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.`;
