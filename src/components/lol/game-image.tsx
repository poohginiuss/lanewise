import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Game art from Riot's CDN. Served unoptimized: the files are already small
 * icons, and optimizing hundreds of them per page would only add latency.
 */
export function GameImage({
  src,
  alt,
  size,
  className,
  title,
  eager = false,
}: {
  src: string | undefined;
  alt: string;
  size: number;
  className?: string;
  title?: string;
  /** Load immediately — for art above the fold. */
  eager?: boolean;
}) {
  if (!src) {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        title={title}
        className={cn("inline-block shrink-0 rounded-md bg-secondary", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  // Size is pinned in CSS too, so Tailwind's `height: auto` reset can't
  // distort art whose file isn't square (rank crests).
  return (
    <Image
      src={src}
      alt={alt}
      title={title}
      width={size}
      height={size}
      unoptimized
      loading={eager ? "eager" : undefined}
      style={{ width: size, height: size }}
      className={cn("shrink-0 rounded-md bg-secondary object-cover", className)}
    />
  );
}
