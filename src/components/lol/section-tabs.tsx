"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { cn } from "@/lib/utils";

export interface SectionTab {
  /** The child route segment, or null for the layout's own page. */
  segment: string | null;
  label: string;
}

/** Underlined tabs for the pages under one layout; each tab is its own URL. */
export function SectionTabs({ label, basePath, tabs }: { label: string; basePath: string; tabs: SectionTab[] }) {
  const active = useSelectedLayoutSegment();

  return (
    <nav aria-label={label} className="border-b border-border">
      <ul className="-mb-px flex gap-1 overflow-x-auto scroll-sm">
        {tabs.map((tab) => {
          const current = tab.segment === active;
          return (
            <li key={tab.label}>
              <Link
                href={tab.segment ? `${basePath}/${tab.segment}` : basePath}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center border-b-2 px-4 text-sm font-medium whitespace-nowrap transition-colors",
                  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                  current
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
