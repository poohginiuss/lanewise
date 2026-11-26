import type { StaticData } from "@/lib/ddragon";
import { rankCrestUrl } from "@/lib/ddragon";
import { cn } from "@/lib/utils";
import { GameImage } from "./game-image";

/* Server-side icon helpers: each resolves art and a name from Data Dragon. */

interface IconProps {
  dd: StaticData;
  id: number | null;
  size?: number;
  className?: string;
}

export function ChampionIcon({ dd, id, size = 32, className }: IconProps) {
  const champion = id === null ? undefined : dd.champions.get(id);
  const name = champion?.name ?? "Unknown champion";
  return (
    <GameImage
      src={champion?.image}
      alt={name}
      title={name}
      size={size}
      className={cn("rounded-lg", className)}
    />
  );
}

export function ItemIcon({ dd, id, size = 24, className }: IconProps) {
  if (!id) {
    return (
      <span
        aria-hidden
        className={cn("inline-block shrink-0 rounded-md bg-secondary/70", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  const item = dd.items.get(id);
  const name = item?.name ?? `Item ${id}`;
  return <GameImage src={item?.image} alt={name} title={name} size={size} className={className} />;
}

export function SpellIcon({ dd, id, size = 20, className }: IconProps) {
  const spell = id === null ? undefined : dd.spells.get(id);
  const name = spell?.name ?? "Summoner spell";
  return <GameImage src={spell?.image} alt={name} title={name} size={size} className={className} />;
}

export function RuneIcon({ dd, id, size = 20, className }: IconProps) {
  const rune = id === null ? undefined : dd.runes.get(id);
  const name = rune?.name ?? "Rune";
  return (
    <GameImage
      src={rune?.image}
      alt={name}
      title={name}
      size={size}
      className={cn("rounded-full bg-black/40 p-px", className)}
    />
  );
}

/** Stat shards live in their own map: Data Dragon leaves them out of the rune file. */
export function ShardIcon({ dd, id, size = 20, className }: IconProps) {
  const shard = id === null ? undefined : dd.shards.get(id);
  const name = shard?.name ?? "Stat shard";
  return (
    <GameImage
      src={shard?.image}
      alt={name}
      title={name}
      size={size}
      className={cn("rounded-full bg-black/40", className)}
    />
  );
}

export function RankCrest({ tier, size = 40, className }: { tier: string; size?: number; className?: string }) {
  return (
    <GameImage
      src={rankCrestUrl(tier)}
      alt=""
      size={size}
      className={cn("rounded-none bg-transparent object-contain", className)}
    />
  );
}
