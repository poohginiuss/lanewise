import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Game art comes from Riot's Data Dragon CDN and CommunityDragon.
    remotePatterns: [
      { protocol: "https", hostname: "ddragon.leagueoflegends.com", pathname: "/cdn/**" },
      { protocol: "https", hostname: "raw.communitydragon.org", pathname: "/latest/**" },
    ],
  },
};

export default nextConfig;
