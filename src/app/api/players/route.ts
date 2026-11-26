import type { NextRequest } from "next/server";
import { suggestPlayers } from "@/lib/lol/search";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";

/** Typeahead for the search box: `GET /api/players?region=kr&q=faker`. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const region = getRegion(params.get("region") ?? "") ?? DEFAULT_REGION;
  const query = (params.get("q") ?? "").slice(0, 40);

  const players = await suggestPlayers(region, query).catch(() => []);
  return Response.json(
    { players },
    { headers: { "Cache-Control": "private, max-age=30" } },
  );
}
